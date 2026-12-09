import { units } from '../data/units';
import type { Entity } from '../sim/types';

/**
 * CC0 model kataloğu (Kenney; lisanslar `public/models/<set>/License.txt`).
 * Dosya parçası GLB'dir; ölçü `fit` ile normalleştirilir: `footprint` en geniş yatay
 * kenarı, `height` yüksekliği `size` (karo) yapar. Konum/açı şablona işlenir.
 * `shape` parçaları kodla çizilir (takım rengi halkası, at).
 * Katalogda olmayan ya da dosyası yüklenemeyen tür kodla çizilen modele düşer.
 */
export type PartSpec =
  | { file: string; fit: 'footprint' | 'height' | 'scale'; size: number; x?: number; y?: number; z?: number; angle?: number }
  | { shape: 'disc' | 'horse' | 'flag' | 'gold' | 'berries'; x?: number; y?: number; z?: number; size?: number };

const castle = (name: string) => `castle-kit/${name}.glb`;
const people = (name: string) => `mini-characters/${name}.glb`;
const town = (name: string) => `town-kit/${name}.glb`;
const nature = (name: string) => `nature-kit/${name}.glb`;
/** Kit ölçüsünde (1 birim = 1 hücre) parça; `size` ölçek çarpanıdır. */
const piece = (file: string, size: number, x = 0, y = 0, z = 0, angle = 0): PartSpec =>
  ({ file, fit: 'scale', size, x, y, z, angle });
const flag = (x: number, y: number, z: number, size = 1): PartSpec => ({ shape: 'flag', x, y, z, size });

// Mini karakterler 0.75 birim boyunda; silahlar aynı ölçekte çizilmiş. Yaya 0.95 karo (×1.27),
// atlı 0.8 karo (×1.07). Kollar yana açık: eller gövde ekseninden ~0.45 karo, yerden ~0.42 karo.
const FOOT = 0.95 / 0.75;
const RIDER = 0.8 / 0.75;
const SADDLE = 0.62;
const body = (file: string, mounted = false): PartSpec =>
  ({ file: people(file), fit: 'height', size: mounted ? 0.8 : 0.95, y: mounted ? SADDLE : 0 });
const held = (file: string, height: number, side: 1 | -1, grip: number, mounted = false, length = 1): PartSpec => {
  const scale = mounted ? RIDER : FOOT;
  const hand = (mounted ? SADDLE : 0) + 0.33 * scale;
  return { file: people(file), fit: 'height', size: height * scale * length, x: side * 0.36 * scale, y: hand - grip * scale, z: 0.04 };
};
const sword = (mounted = false) => held('weapon-sword', 0.45, 1, 0.1, mounted);
const spear = (mounted = false) => held('weapon-spear', 0.6, 1, 0.25, mounted, 1.5);
const bow = (mounted = false) => held('weapon-bow', 0.48, -1, 0.24, mounted);
const shield = held('shield-round', 0.38, -1, 0.19);
const disc: PartSpec = { shape: 'disc' };

/*
 * Binalar Kenney Fantasy Town ve Castle Kit parçalarından kurulur. Model uzayında bina tabanı
 * 1×1'dir (merkez 0,0); çizimde `sizeInTiles` ile ölçeklenir. Ön yüz +z (kameraya bakar).
 * Town Kit duvarı hücrenin +x kenarında durur; `SIDE` açısı onu istenen kenara döndürür.
 */
const SIDE = { east: 0, south: -Math.PI / 2, west: Math.PI, north: Math.PI / 2 } as const;
type Side = keyof typeof SIDE;

interface HallOptions {
  /** Hücre sayısı (x, z), hücre ölçüsü, kat sayısı. */
  cols: number; rows: number; cell: number; floors?: number;
  wall: 'stone' | 'wood'; roof?: 'gable' | 'high' | 'point'; x?: number; z?: number;
  chimney?: boolean;
}

/** Hücre ızgarasından duvarlar, ön ortada kapı, yanlarda pencereler ve çatı. */
function hall(o: HallOptions): PartSpec[] {
  const parts: PartSpec[] = [];
  const floors = o.floors ?? 1;
  const kind = o.wall === 'wood' ? 'wall-wood' : 'wall';
  const originX = (o.x ?? 0) - (o.cols - 1) * o.cell / 2;
  const originZ = (o.z ?? 0) - (o.rows - 1) * o.cell / 2;
  const door = Math.floor((o.cols - 1) / 2);
  for (let floor = 0; floor < floors; floor++) {
    const y = floor * o.cell;
    for (let c = 0; c < o.cols; c++) for (let r = 0; r < o.rows; r++) {
      const cx = originX + c * o.cell;
      const cz = originZ + r * o.cell;
      const edges: Side[] = [];
      if (r === o.rows - 1) edges.push('south');
      if (r === 0) edges.push('north');
      if (c === 0) edges.push('west');
      if (c === o.cols - 1) edges.push('east');
      for (const edge of edges) {
        const front = edge === 'south' && floor === 0 && c === door;
        const window = floor > 0 || edge === 'east' || edge === 'west' || (edge === 'south' && (c + r) % 2 === 1);
        const file = front ? `${kind}-door` : window ? `${kind}-window-shutters` : kind;
        parts.push(piece(town(file), o.cell, cx, y, cz, SIDE[edge]));
      }
    }
  }
  const top = floors * o.cell;
  const roof = o.roof === 'point' ? 'roof-point' : o.roof === 'high' ? 'roof-high-gable' : 'roof-gable';
  for (let c = 0; c < o.cols; c++) for (let r = 0; r < o.rows; r++) {
    parts.push(piece(town(roof), o.cell, originX + c * o.cell, top, originZ + r * o.cell, 0));
  }
  if (o.chimney) parts.push(piece(town('chimney'), o.cell, originX, top - 0.2 * o.cell, originZ, Math.PI));
  return parts;
}

/** Castle Kit kulesi: taban, `mids` ara kat, çatı. */
function tower(x: number, z: number, cell: number, mids: number, kind: 'square' | 'hexagon' = 'square'): PartSpec[] {
  const parts: PartSpec[] = [];
  const base = kind === 'square' ? 'tower-square-base' : 'tower-hexagon-base';
  const mid = kind === 'square' ? 'tower-square-mid-windows' : 'tower-hexagon-mid';
  const roof = kind === 'square' ? 'tower-square-top-roof' : 'tower-hexagon-roof';
  const baseHeight = kind === 'square' ? 1.01 : 1.31;
  const midHeight = kind === 'square' ? 1.01 : 0.46;
  parts.push(piece(castle(base), cell, x, 0, z));
  let y = baseHeight * cell;
  for (let i = 0; i < mids; i++) {
    parts.push(piece(castle(mid), cell, x, y, z));
    y += midHeight * cell;
  }
  parts.push(piece(castle(roof), cell, x, y, z));
  return parts;
}

const buildingParts: Partial<Record<string, PartSpec[]>> = {
  townCenter: [
    ...hall({ cols: 2, rows: 2, cell: 0.36, floors: 2, wall: 'stone', z: 0.08, chimney: true }),
    ...tower(-0.34, 0.3, 0.26, 3),
    ...tower(0.34, 0.3, 0.26, 3),
    piece(town('stall-red'), 0.3, 0.1, 0, 0.42, Math.PI / 2),
    flag(0.34, 1.32, 0.3, 0.9),
  ],
  house: [...hall({ cols: 1, rows: 1, cell: 0.62, wall: 'wood', chimney: true }), flag(0.36, 0.9, 0.36, 0.55)],
  lumberCamp: [
    ...[[-0.3, -0.2], [0.3, -0.2], [-0.3, 0.25], [0.3, 0.25]].map(([x, z]) => piece(town('pillar-wood'), 0.5, x, 0, z)),
    piece(town('roof-gable'), 0.6, 0, 0.5, 0.02, 0),
    piece(nature('log_stackLarge'), 0.9, 0, 0, 0.02, Math.PI / 2),
    piece(nature('stump_round'), 0.9, 0.36, 0, 0.42),
    flag(-0.4, 0.75, -0.35, 0.55),
  ],
  miningCamp: [
    ...[[-0.3, -0.2], [0.3, -0.2], [-0.3, 0.25], [0.3, 0.25]].map(([x, z]) => piece(town('pillar-wood'), 0.5, x, 0, z)),
    piece(town('roof-gable'), 0.6, 0, 0.5, 0.02, 0),
    piece(town('cart'), 0.45, -0.05, 0, 0.05, Math.PI / 2),
    piece(nature('rock_smallA'), 1.1, 0.3, 0, 0.36),
    flag(-0.4, 0.75, -0.35, 0.55),
  ],
  mill: [
    ...hall({ cols: 1, rows: 1, cell: 0.5, wall: 'stone', roof: 'point', z: -0.05 }),
    piece(town('windmill'), 0.32, 0, 0.42, 0.22, Math.PI / 2),
    piece(nature('crops_wheatStageB'), 0.8, 0.34, 0, 0.36),
    flag(-0.36, 0.7, -0.36, 0.55),
  ],
  farm: [
    ...[-1, 0, 1].flatMap(c => [-1, 0, 1].map(r => piece(nature('crops_dirtDoubleRow'), 0.32, c * 0.31, 0, r * 0.31))),
    ...[-1, 0, 1].flatMap(c => [-1, 1].map(r => piece(nature('crops_wheatStageB'), 0.55, c * 0.31, 0.01, r * 0.31))),
    piece(nature('crop_pumpkin'), 0.5, 0, 0.01, 0),
  ],
  barracks: [
    ...hall({ cols: 2, rows: 2, cell: 0.4, wall: 'stone', roof: 'high' }),
    piece(town('banner-red'), 0.4, 0.42, 0, 0.3, -Math.PI / 2),
    flag(0.44, 0.95, -0.4, 0.7),
  ],
  archeryRange: [
    ...hall({ cols: 2, rows: 1, cell: 0.4, wall: 'wood', z: -0.25 }),
    ...[-0.36, 0, 0.36].map(x => piece(town('fence'), 0.34, x, 0, 0.38, -Math.PI / 2)),
    piece(town('stall-green'), 0.35, 0.32, 0, 0.12, Math.PI / 2),
    flag(-0.44, 0.75, -0.42, 0.7),
  ],
  stable: [
    ...hall({ cols: 2, rows: 1, cell: 0.38, wall: 'wood', z: -0.27 }),
    ...[-0.36, 0, 0.36].map(x => piece(town('fence'), 0.34, x, 0, 0.4, -Math.PI / 2)),
    ...[-0.17, 0.17].map(z => piece(town('fence'), 0.34, -0.45, 0, z, Math.PI)),
    ...[-0.17, 0.17].map(z => piece(town('fence'), 0.34, 0.45, 0, z, 0)),
    piece(town('cart'), 0.34, 0.15, 0, 0.12, Math.PI / 2),
    flag(-0.44, 0.75, -0.42, 0.7),
  ],
  blacksmith: [
    ...hall({ cols: 2, rows: 1, cell: 0.42, wall: 'stone', z: -0.18, chimney: true }),
    piece(town('overhang'), 0.42, -0.2, 0.02, 0.03, -Math.PI / 2),
    piece(town('overhang'), 0.42, 0.22, 0.02, 0.03, -Math.PI / 2),
    piece(nature('rock_smallA'), 0.8, 0.3, 0, 0.36),
    flag(-0.44, 0.78, -0.38, 0.7),
  ],
  watchtower: [...tower(0, 0, 0.8, 2), flag(0, 3.05, 0, 0.6)],
  stoneWall: [{ file: castle('wall'), fit: 'footprint', size: 1 }],
  siegeWorkshop: [
    ...hall({ cols: 2, rows: 1, cell: 0.42, wall: 'wood', z: -0.24, chimney: true }),
    piece(castle('siege-ballista'), 0.24, -0.18, 0.05, 0.3),
    piece(nature('log_stack'), 0.6, 0.32, 0, 0.32),
    flag(0.44, 0.8, -0.42, 0.7),
  ],
  fortress: [
    ...tower(0, -0.05, 0.42, 2),
    ...[[-0.38, -0.38], [0.38, -0.38], [-0.38, 0.38], [0.38, 0.38]].flatMap(([x, z]) => tower(x, z, 0.26, 3, 'hexagon')),
    ...[-0.38, 0.38].map(x => piece(castle('wall'), 0.5, x, 0, 0, Math.PI / 2)),
    piece(castle('wall'), 0.5, 0, 0, -0.38),
    piece(castle('wall-doorway'), 0.5, 0, 0, 0.38),
    flag(0, 2.25, -0.05, 1),
  ],
};

const unitParts: Partial<Record<string, PartSpec[]>> = {
  villager: [body('character-worker'), disc],
  swordsman: [body('character-soldier'), sword(), disc],
  spearman: [body('character-soldier'), spear(), disc],
  janissary: [body('character-soldier'), sword(), shield, disc],
  legionary: [body('character-knight'), sword(), shield, disc],
  archer: [body('character-male-b'), bow(), disc],
  longbowman: [body('character-male-b'), held('weapon-bow', 0.48, -1, 0.34, false, 1.4), disc],
  repeatingCrossbowman: [body('character-male-b'), bow(), disc],
  scoutCavalry: [{ shape: 'horse' }, body('character-raider', true), sword(true), disc],
  steppeArcher: [{ shape: 'horse' }, body('character-raider', true), bow(true), disc],
  knight: [{ shape: 'horse' }, body('character-knight', true), sword(true), disc],
  armoredKnight: [{ shape: 'horse' }, body('character-knight', true), spear(true), disc],
  batteringRam: [{ file: castle('siege-ram'), fit: 'footprint', size: 1.25 }, disc],
  catapult: [{ file: castle('siege-catapult'), fit: 'footprint', size: 1.2 }, disc],
};

const tree = (file: string, size: number, angle = 0): PartSpec[] => [{ file: nature(file), fit: 'height', size, angle }];
const resourceParts: Partial<Record<string, PartSpec[][]>> = {
  tree: [tree('tree_oak', 2.1), tree('tree_default', 2.4, 1.3), tree('tree_detailed', 2.2, 2.4),
    tree('tree_pineTallA_detailed', 2.6), tree('tree_fat', 2.2, 0.7), tree('tree_pineRoundC', 2.3, 2)],
  stone: [
    [{ file: nature('stone_tallA'), fit: 'height', size: 0.75 }, { file: nature('rock_largeA'), fit: 'footprint', size: 0.7, x: 0.2, z: 0.15 }],
    [{ file: nature('stone_largeB'), fit: 'footprint', size: 0.95, angle: 1 }],
  ],
  gold: [[{ file: nature('rock_largeC'), fit: 'footprint', size: 0.9 }, { shape: 'gold' }]],
  berries: [[{ file: nature('plant_bushLarge'), fit: 'footprint', size: 0.9 }, { shape: 'berries' }]],
};

/** Varlığın model parçaları ve önbellek anahtarı (ağaçlarda iki çeşit). */
export function catalog(entity: Entity): { name: string; parts: PartSpec[] } | undefined {
  if (entity.kind === 'building') {
    const parts = buildingParts[entity.type];
    return parts && { name: entity.type, parts };
  }
  if (entity.kind === 'unit') {
    const parts = unitParts[entity.type] ?? (units[entity.type].category === 'infantry' ? unitParts.swordsman : undefined);
    return parts && { name: entity.type, parts };
  }
  const variants = resourceParts[entity.type];
  if (!variants) return undefined;
  const variant = entity.id % variants.length;
  return { name: `${entity.type}#${variant}`, parts: variants[variant] };
}

/** Katalogdaki tüm GLB dosyaları (önceden yükleme için). */
export function catalogFiles(): string[] {
  const all = [...Object.values(buildingParts), ...Object.values(unitParts), ...Object.values(resourceParts).flat(), decorParts];
  return [...new Set(all.flatMap(parts => parts!.flatMap(part => 'file' in part ? [part.file] : [])))];
}

/** GLB modeller: `?model=glb` zorlar, `?model=basit` kapatır; yoksa yazılımsal çizicide kapalı. */
export function useModels(renderer: string, search = location.search): boolean {
  const choice = new URLSearchParams(search).get('model');
  if (choice === 'glb') return true;
  if (choice === 'basit') return false;
  return !/swiftshader|llvmpipe|software|softpipe/i.test(renderer);
}

/** Süs bitkileri ve taşlar: oynanışa etkisiz, araziye serpilir (`decor.ts`). */
export const decor = {
  grass: [nature('grass'), nature('grass_large')],
  flowers: [nature('flower_redA'), nature('flower_yellowA'), nature('flower_purpleA')],
  bush: [nature('plant_bush'), nature('plant_bushDetailed'), nature('mushroom_redGroup')],
  rocks: [nature('rock_smallA'), nature('stone_largeB')],
};
const decorParts: PartSpec[] = Object.values(decor).flat().map(file => piece(file, 1));
