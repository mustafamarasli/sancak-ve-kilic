import { AiController } from '../ai/controller';
import { hashState } from '../sim/serialize';
import type { Command, GameConfig, GameState } from '../sim/types';
import { createGame, step } from '../sim/world';
import { HASH_EVERY, TICKS_PER_TURN, TURN_DELAY, type ClientMessage } from './protocol';

/**
 * İstemci lockstep çekirdeği (DOM'suz). Sunucudan gelen turları sırayla
 * uygular; kendi komutlarını ve (oda sahibiyse) AI komutlarını `tur + TURN_DELAY`
 * için yollar. Her `HASH_EVERY` turda durum özetini bildirir.
 */
export class Lockstep {
  readonly state: GameState;
  /** Bir sonraki uygulanacak tur. */
  turn = 0;
  host = false;
  private readonly queue = new Map<number, Command[]>();
  private outgoing: Command[] = [];
  private readonly ais: AiController[];

  constructor(
    config: GameConfig,
    readonly you: number,
    private readonly send: (message: ClientMessage) => void,
    history: readonly Command[][] = [],
  ) {
    this.state = createGame(config);
    this.ais = this.state.players.flatMap(player => player.ai ? [new AiController(player.id, player.ai)] : []);
    // Yeniden bağlanırken kaçırılan turlar hızlıca yeniden oynatılır.
    for (const commands of history) this.execute(commands, false);
    for (let ahead = 0; ahead < TURN_DELAY; ahead++) this.send({ t: 'turn', turn: this.turn + ahead, commands: [] });
  }

  /**
   * Yeniden bağlanınca sunucunun tur geçmişiyle eşitlenir: kaçırılan turlar
   * kuyruğa girer, kopukken kaybolmuş olabilecek gönderimler boş olarak yinelenir
   * (sunucu aynı tur için ilk gönderimi tutar).
   */
  resync(history: readonly Command[][]): void {
    for (let turn = this.turn; turn < history.length; turn++) this.queue.set(turn, history[turn]);
    for (let turn = Math.max(history.length, this.turn); turn < this.turn + TURN_DELAY; turn++) {
      this.send({ t: 'turn', turn, commands: [] });
    }
  }

  /** Oyuncunun komutu bir sonraki gönderimde yollanır. */
  issue(command: Command): void {
    if (command.player === this.you) this.outgoing.push(command);
  }

  receive(turn: number, commands: Command[]): void {
    if (turn >= this.turn) this.queue.set(turn, commands);
  }

  /** Sıradaki tur geldiyse. */
  get ready(): boolean {
    return this.queue.has(this.turn);
  }

  /** Bekleyen tur sayısı (ağ gecikmesini telafi için). */
  get buffered(): number {
    let count = 0;
    while (this.queue.has(this.turn + count)) count++;
    return count;
  }

  /** Sıradaki turu uygular; tur yoksa `false` (diğer oyuncular bekleniyor). */
  advance(): boolean {
    const commands = this.queue.get(this.turn);
    if (!commands) return false;
    this.queue.delete(this.turn);
    this.execute(commands, true);
    return true;
  }

  private execute(commands: Command[], live: boolean): void {
    const turn = this.turn;
    for (let tick = 0; tick < TICKS_PER_TURN; tick++) {
      if (live && this.host) for (const ai of this.ais) this.outgoing.push(...ai.think(this.state));
      step(this.state, tick === 0 ? commands : []);
    }
    this.turn++;
    if (!live) return;
    const outgoing = this.outgoing.slice(0, 64);
    this.outgoing = this.outgoing.slice(64);
    this.send({ t: 'turn', turn: turn + TURN_DELAY, commands: outgoing });
    if (turn % HASH_EVERY === HASH_EVERY - 1) this.send({ t: 'hash', turn, hash: hashState(this.state) });
  }
}
