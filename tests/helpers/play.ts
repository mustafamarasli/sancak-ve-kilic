import { AiController, aiControllers } from '../../src/ai/controller';
import { mission, startMission } from '../../src/campaign/missions';
import { evaluate, type MissionStatus } from '../../src/campaign/objectives';
import type { Command, GameState } from '../../src/sim/types';
import { step } from '../../src/sim/world';

export type Script = (state: GameState, commands: Command[]) => Command[];

export interface PlayOptions {
  /** Rakip AI kapalı: birimleri kendini savunur, kuleleri ateş eder, ama plan yapmaz. */
  passive?: boolean;
  script?: Script;
  trace?: (state: GameState) => void;
}

/** Görevi oyuncu tarafında Uzman AI ekonomisi + görev betiğiyle sonuna kadar oynatır. */
export function playMission(id: number, minutes: number, options: PlayOptions = {}): { status: MissionStatus; minutes: number } {
  const definition = mission(id);
  const { state, progress } = startMission(id);
  if (options.passive) for (const player of state.players.slice(1)) delete player.ai;
  const player = new AiController(0, 'expert');
  const opponents = aiControllers(state);
  let status = evaluate(state, definition.objectives, progress, definition.protect);
  const limit = minutes * 60 * 20;
  while (state.tick < limit && status.result === 'active') {
    let own = player.think(state);
    if (options.script) own = options.script(state, own);
    step(state, [...own, ...opponents.flatMap(ai => ai.think(state))]);
    status = evaluate(state, definition.objectives, progress, definition.protect);
    if (options.trace && state.tick % 3000 === 0) options.trace(state);
    if (state.winner !== null && status.result === 'active') status = { ...status, result: state.winner === 0 ? 'won' : 'lost' };
  }
  return { status, minutes: Math.round(state.tick / 1200) };
}
