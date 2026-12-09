import { aiControllers, type AiController } from '../ai/controller';
import { boxIntent, tapIntent } from '../input/touch';
import { MatchRenderer } from '../render/match';
import { addUnit } from '../sim/entities';
import { TICK_MS, tileCenter, type Point } from '../sim/fixed';
import type { Command, GameConfig, GameState } from '../sim/types';
import { updateVision } from '../sim/vision';
import { createGame, step } from '../sim/world';

const MAX_STEPS_PER_FRAME = 5;

export interface SessionStats {
  readonly tick: number;
  readonly frames: number;
  readonly units: number;
  readonly winner: number | null;
}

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

  constructor(canvas: HTMLCanvasElement, config: GameConfig, readonly owner = 0) {
    this.state = createGame(config);
    this.controllers = aiControllers(this.state);
    this.renderer = new MatchRenderer(canvas);
    this.renderer.load(this.state, owner);
  }

  queue(command: Command): void {
    this.pending.push(command);
  }

  advance(): void {
    const commands = this.pending;
    this.pending = [];
    for (const ai of this.controllers) commands.push(...ai.think(this.state));
    step(this.state, commands);
  }

  frame(now: number): void {
    if (this.last < 0) this.last = now;
    this.accumulator += Math.min(250, now - this.last);
    this.last = now;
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

  start(): void {
    this.renderer.engine.runRenderLoop(() => this.frame(performance.now()));
    window.addEventListener('resize', () => this.renderer.engine.resize());
  }

  /** Ekran noktasına dokunuş: seçim ya da komut. */
  tap(screen: Point): void {
    const intent = tapIntent(this.state, this.owner, this.selected, this.renderer.pick(screen.x, screen.y));
    if (!intent) return;
    if (intent.kind === 'select') {
      this.selected.clear();
      for (const id of intent.ids) this.selected.add(id);
      return;
    }
    this.queue(intent.command);
    this.renderer.signal(intent.at);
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
