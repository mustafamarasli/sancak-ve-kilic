import { aiControllers, type AiController } from '../ai/controller';
import { mission, type MissionDefinition } from '../campaign/missions';
import { evaluate, type MissionProgress, type MissionStatus } from '../campaign/objectives';
import { boxIntent, commandCue, tapIntent } from '../input/touch';
import { MatchRenderer } from '../render/match';
import { buildings, type BuildingId } from '../data/buildings';
import { canPlace } from '../sim/build';
import { addUnit } from '../sim/entities';
import { FP, TICK_MS, tileCenter, type Point } from '../sim/fixed';
import { buildingCost, canAfford } from '../sim/stats';
import type { Command, GameConfig, GameState } from '../sim/types';
import { updateVision } from '../sim/vision';
import { createGame, step } from '../sim/world';
import type { Lockstep } from '../net/lockstep';
import { TICKS_PER_TURN } from '../net/protocol';
import { SoundEvents } from '../audio/events';
import { sound, type VoiceEvent } from '../audio/sound';

const MAX_STEPS_PER_FRAME = 5;
const TURN_MS = TICK_MS * TICKS_PER_TURN;

export interface SessionStats {
  readonly tick: number;
  readonly frames: number;
  readonly units: number;
  readonly winner: number | null;
  /** Yüklenen CC0 model dosyası sayısı (0: hepsi kodla çiziliyor). */
  readonly models: number;
}

export type InputMode =
  | { kind: 'normal' }
  | { kind: 'place'; building: BuildingId; tile?: Point; valid: boolean }
  | { kind: 'patrol' };

/** Oyun döngüsü: sabit 20 tick/sn simülasyon, ara değerlemeli çizim. */
export class GameSession {
  readonly state: GameState;
  readonly renderer: MatchRenderer;
  readonly selected = new Set<number>();
  private readonly controllers: AiController[];
  private pending: Command[] = [];
  private accumulator = 0;
  private last = -1;
  private frames = 0;
  private readonly resize = () => this.renderer.engine.resize();
  mode: InputMode = { kind: 'normal' };

  readonly mission?: { definition: MissionDefinition; progress: MissionProgress };
  missionStatus?: MissionStatus;
  /** Çevrimiçi maçta diğer oyuncuların turu bekleniyor. */
  waiting = false;
  private readonly sounds: SoundEvents;

  /**
   * `net` verilirse çevrimiçi maç: durum lockstep çekirdeğinindir, komutlar sunucuya gider,
   * AI koltukları oda sahibinin lockstep'inde çalışır.
   */
  constructor(canvas: HTMLCanvasElement, source: GameConfig | GameState, readonly owner = 0, progress?: MissionProgress,
    readonly net?: Lockstep) {
    this.state = net ? net.state : 'tick' in source ? source : createGame(source);
    if (progress) {
      this.mission = { definition: mission(progress.id), progress };
      this.checkMission();
    }
    this.controllers = net ? [] : aiControllers(this.state);
    this.sounds = new SoundEvents(owner);
    this.sounds.observe(this.state);
    this.renderer = new MatchRenderer(canvas);
    this.renderer.load(this.state, owner);
  }

  queue(command: Command): void {
    if (this.net) this.net.issue(command);
    else this.pending.push(command);
    if (command.player !== this.owner) return;
    sound.effect('command');
    if ('units' in command && command.type !== 'delete') this.respond(command.units[0], voiceEvent(command.type));
  }

  advance(): void {
    const commands = this.pending;
    this.pending = [];
    for (const ai of this.controllers) commands.push(...ai.think(this.state));
    step(this.state, commands);
    if (this.mission && this.state.winner === null) this.checkMission();
    this.listen();
  }

  /** Görev hedefleri tick başına bir kez değerlendirilir; sonuç maçın kazananını belirler. */
  private checkMission(): void {
    const { definition, progress } = this.mission!;
    const status = this.missionStatus = evaluate(this.state, definition.objectives, progress, definition.protect);
    const team = this.state.players[this.owner].team;
    if (status.result === 'won') this.state.winner = team;
    else if (status.result === 'lost') this.state.winner = this.state.players.find(player => player.team !== team)!.team;
  }

  frame(now: number): void {
    if (this.last < 0) this.last = now;
    this.accumulator += Math.min(250, now - this.last);
    this.last = now;
    sound.music(this.state.players[this.owner].civilization);
    if (this.net) return this.frameOnline();
    let steps = 0;
    while (this.accumulator >= TICK_MS && steps < MAX_STEPS_PER_FRAME) {
      this.advance();
      this.accumulator -= TICK_MS;
      steps++;
    }
    if (steps === MAX_STEPS_PER_FRAME) this.accumulator = 0;
    this.renderer.frame(this.state, this.selected, this.accumulator / TICK_MS);
    this.frames++;
  }

  /** Durum farkından efektler (birim üretildi, bina bitti, hasar, çağ, maç sonu). */
  private listen(): void {
    for (const effect of this.sounds.observe(this.state)) sound.effect(effect);
  }

  private respond(id: number | undefined, event: VoiceEvent): void {
    const unit = this.state.entities.find(entity => entity.id === id);
    if (unit?.kind !== 'unit' || unit.owner !== this.owner) return;
    sound.respond(this.state.players[this.owner].civilization, unit.type, event);
  }

  /** Tur başına 100 ms; tur gelmediyse beklenir, birikmişse yetişmek için fazladan uygulanır. */
  private frameOnline(): void {
    const net = this.net!;
    let steps = 0;
    while ((this.accumulator >= TURN_MS || net.buffered > 3) && steps < MAX_STEPS_PER_FRAME) {
      if (!net.advance()) break;
      this.listen();
      this.accumulator = Math.max(0, this.accumulator - TURN_MS);
      steps++;
    }
    this.waiting = this.accumulator >= TURN_MS && !net.ready;
    if (this.waiting) this.accumulator = TURN_MS;
    this.renderer.frame(this.state, this.selected, Math.min(1, this.accumulator / TURN_MS));
    this.frames++;
  }

  start(): void {
    this.renderer.engine.runRenderLoop(() => this.frame(performance.now()));
    window.addEventListener('resize', this.resize);
  }

  /** Ekran noktasına dokunuş: seçim ya da komut. */
  tap(screen: Point): void {
    const pick = this.renderer.pick(screen.x, screen.y);
    if (this.mode.kind === 'place') {
      if (!pick.at) return;
      const size = buildings[this.mode.building].sizeInTiles;
      const tile = { x: Math.round(pick.at.x / FP - size / 2), y: Math.round(pick.at.y / FP - size / 2) };
      const explored = (x: number, y: number) => this.state.players[this.owner].vision[y * this.state.map.width + x] > 0;
      const valid = canPlace(this.state, this.mode.building, tile)
        && explored(tile.x, tile.y) && explored(tile.x + size - 1, tile.y + size - 1)
        && canAfford(this.state.players[this.owner], buildingCost(this.state.players[this.owner], this.mode.building));
      this.mode = { ...this.mode, tile, valid };
      this.renderer.preview(tile, size, valid);
      return;
    }
    if (this.mode.kind === 'patrol') {
      this.mode = { kind: 'normal' };
      if (!pick.at) return;
      this.queue({ player: this.owner, type: 'patrol', units: this.ownUnits(), at: pick.at });
      this.renderer.signal(pick.at, { emoji: '🔁', label: 'Devriye' });
      return;
    }
    const intent = tapIntent(this.state, this.owner, this.selected, pick);
    if (!intent) return;
    if (intent.kind === 'select') {
      this.selected.clear();
      for (const id of intent.ids) this.selected.add(id);
      if (intent.ids.length) {
        sound.effect('select');
        this.respond(intent.ids[0], 'select');
      }
      return;
    }
    this.queue(intent.command);
    this.renderer.signal(intent.at, commandCue(this.state, intent));
  }

  private ownUnits(): number[] {
    return this.state.entities.filter(entity => entity.kind === 'unit' && entity.owner === this.owner
      && this.selected.has(entity.id)).map(entity => entity.id);
  }

  confirmPlacement(): boolean {
    if (this.mode.kind !== 'place' || !this.mode.tile || !this.mode.valid) return false;
    const villagers = this.state.entities.filter(entity => entity.kind === 'unit' && entity.owner === this.owner
      && entity.type === 'villager' && this.selected.has(entity.id)).map(entity => entity.id);
    this.queue({ player: this.owner, type: 'build', units: villagers, building: this.mode.building, tile: this.mode.tile });
    this.cancelMode();
    return true;
  }

  cancelMode(): void {
    this.mode = { kind: 'normal' };
    this.renderer.preview(undefined, 1, false);
  }

  select(ids: readonly number[], focus = false): void {
    this.selected.clear();
    for (const id of ids) this.selected.add(id);
    const first = this.state.entities.find(entity => entity.id === ids[0]);
    if (focus && first) this.renderer.center(first);
  }

  dispose(): void {
    window.removeEventListener('resize', this.resize);
    this.renderer.engine.stopRenderLoop();
    this.renderer.engine.dispose();
  }

  box(from: Point, to: Point): void {
    const left = Math.min(from.x, to.x);
    const right = Math.max(from.x, to.x);
    const top = Math.min(from.y, to.y);
    const bottom = Math.max(from.y, to.y);
    const ids = boxIntent(this.state, this.owner, at => {
      const screen = this.renderer.project(at);
      return screen.x >= left && screen.x <= right && screen.y >= top && screen.y <= bottom;
    });
    this.selected.clear();
    for (const id of ids) this.selected.add(id);
  }

  stats(): SessionStats {
    return {
      tick: this.state.tick, frames: this.frames, winner: this.state.winner,
      units: this.state.entities.filter(entity => entity.kind === 'unit').length,
      models: this.renderer.modelCount.loaded,
    };
  }

  /** Performans denemesi: haritanın ortasına iki takımdan toplam `count` asker koyar. */
  spawnArmies(count: number): void {
    const middle = Math.floor(this.state.map.width / 2);
    const columns = 10;
    for (let i = 0; i < count; i++) {
      const side = i % 2;
      const row = Math.floor(i / 2 / columns);
      const column = Math.floor(i / 2) % columns;
      const x = middle - 5 + column;
      const y = side ? middle + 2 + row : middle - 2 - row;
      addUnit(this.state, side, i % 3 ? 'swordsman' : 'archer', tileCenter(x, y));
    }
    updateVision(this.state);
  }
}

export const defaultSkirmish: GameConfig = {
  seed: 1453, mapType: 'plains', mapSize: 'small',
  players: [{ civilization: 'ottomans', team: 0 }, { civilization: 'english', team: 1, ai: 'normal' }],
};

/** Komut türünden birim cevabı olayı. */
function voiceEvent(type: Command['type']): VoiceEvent {
  if (type === 'move' || type === 'patrol') return 'move';
  if (type === 'attack') return 'attack';
  if (type === 'gather' || type === 'build' || type === 'repair') return 'work';
  return 'select';
}
