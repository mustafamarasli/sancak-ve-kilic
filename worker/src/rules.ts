import { civilizations, type CivilizationId } from '../../src/data/civs';
import type { AiLevel } from '../../src/sim/types';

export const mapTypes: readonly string[] = ['plains', 'forest', 'river', 'mountains', 'island'];
export const mapSizes: readonly string[] = ['small', 'medium', 'large'];
export const aiLevels: readonly AiLevel[] = ['easy', 'normal', 'hard', 'expert'];
export const civilizationIds = Object.keys(civilizations) as CivilizationId[];
