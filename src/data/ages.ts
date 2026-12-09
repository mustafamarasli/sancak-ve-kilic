import type { ResourceAmounts } from './resources';
import type { dataStrings } from './strings';

export type Age = keyof typeof dataStrings.ages;

interface AgeAdvance {
  readonly cost: ResourceAmounts;
  readonly durationSeconds: number;
}

export const ageAdvances: Readonly<Record<Exclude<Age, 1>, AgeAdvance>> = {
  2: { cost: { food: 500 }, durationSeconds: 60 },
  3: { cost: { food: 800, gold: 200 }, durationSeconds: 90 },
  4: { cost: { food: 1000, gold: 800 }, durationSeconds: 120 },
};
