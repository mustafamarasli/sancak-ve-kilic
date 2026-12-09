export type Resource = 'food' | 'wood' | 'stone' | 'gold';

export type ResourceAmounts = Readonly<Partial<Record<Resource, number>>>;
