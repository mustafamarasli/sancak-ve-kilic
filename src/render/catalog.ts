import { units } from '../data/units';
import type { Entity } from '../sim/types';

/**
 * CC0 model kataloğu (Kenney ve Quaternius; lisanslar `public/models/<set>/License.txt`).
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
/** Quaternius Medieval Village MegaKit (CC0): gerçek PBR dokulu (sıva, tuğla, kiremit, ahşap) parçalar. */
const village = (name: string) => `village-kit/${name}.gltf`;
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

/*
 * Köy kiti ölçüleri metre: duvar 2 m genişlik, kat 3 m; çatı adı taban ölçüsünü verir (4x6 = 4 m × 6 m).
 * glTF yükleyicisi sağ/sol el dönüşümünde x eksenini aynalar (kapı kanadı menteşesi buna göre).
 * Duvarın dış yüzü yerel +z; `FACE` açısı onu istenen kenara çevirir.
 */
const WALL = 2;
const STOREY = 3;
const FACE = { south: 0, north: Math.PI, east: Math.PI / 2, west: -Math.PI / 2 } as const;
const ROOFS = new Set(['4x4', '4x6', '6x6', '8x8']);

interface VillageHall {
  /** Duvar sayısı (x yönü, z yönü), kat, ölçek (metre → karo), merkez. */
  w: 2 | 3 | 4; d: 2 | 3 | 4; floors?: number; scale: number; x?: number; z?: number;
  /** Zemin kat taş/tuğla mı; üst katlar ahşap çatkılı sıva. */
  stone?: boolean; chimney?: boolean;
}

/** Köy kiti binası: kapı önde ortada, pencereler, köşe dikmeleri, kiremit çatı. */
function vhall(o: VillageHall): PartSpec[] {
  const parts: PartSpec[] = [];
  const s = o.scale;
  const ox = o.x ?? 0;
  const oz = o.z ?? 0;
  const floors = o.floors ?? 1;
  const W = o.w * WALL;
  const D = o.d * WALL;
  const at = (file: string, x: number, y: number, z: number, angle = 0) => piece(village(file), s, ox + x * s, y * s, oz + z * s, angle);
  const door = Math.floor((o.w - 1) / 2);
  // Duvar + açıklığını kapatan kapı kanadı ya da camlı pencere (ve açık kepenk).
  type Kind = 'Straight' | 'Door' | 'Window' | 'Thin';
  const side = (wall: (kind: Kind) => string, kind: Kind, x: number, y: number, z: number, angle: number): PartSpec[] => {
    const list = [at(wall(kind), x, y, z, angle)];
    if (kind === 'Door') list.push(at('Door_1_Round', x + 0.53, y, z, angle));
    if (kind === 'Window') list.push(at('Window_Wide_Round1', x, y, z, angle), at('WindowShutters_Wide_Round_Open', x, y, z, angle));
    if (kind === 'Thin') list.push(at('Window_Thin_Round1', x, y, z, angle));
    return list;
  };
  for (let floor = 0; floor < floors; floor++) {
    const y = floor * STOREY;
    const brick = o.stone && floor === 0;
    const wall = (kind: Kind) => brick
      ? { Straight: 'Wall_UnevenBrick_Straight', Door: 'Wall_UnevenBrick_Door_Round', Window: 'Wall_UnevenBrick_Window_Wide_Round', Thin: 'Wall_UnevenBrick_Window_Thin_Round' }[kind]
      : { Straight: 'Wall_Plaster_WoodGrid', Door: 'Wall_Plaster_Door_Round', Window: 'Wall_Plaster_Window_Wide_Round', Thin: 'Wall_Plaster_Window_Thin_Round' }[kind];
    for (let i = 0; i < o.w; i++) {
      const x = -W / 2 + WALL / 2 + i * WALL;
      const front = floor === 0 && i === door ? 'Door' : 'Window';
      parts.push(...side(wall, front, x, y, D / 2, FACE.south));
      parts.push(...side(wall, i % 2 ? 'Thin' : 'Straight', x, y, -D / 2, FACE.north));
    }
    for (let i = 0; i < o.d; i++) {
      const z = -D / 2 + WALL / 2 + i * WALL;
      parts.push(...side(wall, i % 2 ? 'Straight' : 'Thin', W / 2, y, z, FACE.east));
      parts.push(...side(wall, i % 2 ? 'Thin' : 'Straight', -W / 2, y, z, FACE.west));
    }
    for (const [cx, cz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) parts.push(at('Corner_Exterior_Wood', cx * W / 2, y, cz * D / 2));
  }
  const top = floors * STOREY;
  const key = `${W}x${D}`;
  // Çatı mahyası z boyunca; alınlık üçgenleri (sıva) mahyanın iki ucunu kapatır.
  if (ROOFS.has(key)) {
    parts.push(at(`Roof_RoundTiles_${key}`, 0, top, 0));
    parts.push(at(`Roof_Front_Brick${W}`, 0, top, D / 2, FACE.south), at(`Roof_Front_Brick${W}`, 0, top, -D / 2, FACE.north));
  } else {
    parts.push(at(`Roof_RoundTiles_${D}x${W}`, 0, top, 0, Math.PI / 2));
    parts.push(at(`Roof_Front_Brick${D}`, W / 2, top, 0, FACE.east), at(`Roof_Front_Brick${D}`, -W / 2, top, 0, FACE.west));
  }
  if (o.chimney) parts.push(at('Prop_Chimney', W / 2 - 0.8, top - 0.6, -D / 2 + 0.9));
  return parts;
}

/** Köy kiti kulesi: taş gövde, üstte sivri kiremit külah. */
function vtower(x: number, z: number, scale: number, floors: number): PartSpec[] {
  return [
    ...vhall({ w: 2, d: 2, floors, scale, x, z, stone: true }).filter(part => !('file' in part) || !part.file.includes('Roof_')),
    piece(village('Roof_Tower_RoundTiles'), scale, x, floors * STOREY * scale, z),
  ];
}

const buildingParts: Partial<Record<string, PartSpec[]>> = {
  townCenter: [
    ...vhall({ w: 3, d: 3, floors: 2, scale: 0.105, z: -0.06, stone: true, chimney: true }),
    ...vtower(-0.36, 0.3, 0.055, 4),
    ...vtower(0.36, 0.3, 0.055, 4),
    piece(village('Prop_Wagon'), 0.09, 0.08, 0, 0.44, Math.PI / 2),
    flag(0.36, 1.22, 0.3, 0.9),
  ],
  house: [...vhall({ w: 2, d: 2, scale: 0.155, stone: true, chimney: true }), flag(0.38, 0.9, 0.38, 0.55)],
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
    ...vhall({ w: 3, d: 2, floors: 2, scale: 0.115, z: -0.04, stone: true }),
    piece(town('banner-red'), 0.4, 0.44, 0, 0.36, -Math.PI / 2),
    flag(0.44, 1.05, -0.4, 0.7),
  ],
  archeryRange: [
    ...vhall({ w: 2, d: 2, scale: 0.11, x: -0.2, z: -0.2 }),
    ...[-0.3, 0.05].map(x => piece(village('Prop_WoodenFence_Single'), 0.17, x, 0, 0.42)),
    piece(town('stall-green'), 0.35, 0.32, 0, 0.12, Math.PI / 2),
    flag(0.44, 0.75, -0.42, 0.7),
  ],
  stable: [
    ...vhall({ w: 3, d: 2, scale: 0.105, z: -0.2 }),
    ...[-0.33, 0, 0.33].map(x => piece(village('Prop_WoodenFence_Single'), 0.16, x, 0, 0.42)),
    piece(village('Prop_Crate'), 0.15, 0.38, 0, 0.22),
    piece(village('Prop_Crate'), 0.12, 0.26, 0, 0.26, 0.5),
    flag(-0.44, 0.75, -0.42, 0.7),
  ],
  blacksmith: [
    ...vhall({ w: 2, d: 2, scale: 0.13, x: -0.08, z: -0.1, stone: true, chimney: true }),
    piece(village('Prop_Crate'), 0.15, 0.36, 0, 0.32),
    piece(nature('rock_smallA'), 0.8, 0.28, 0, 0.4),
    flag(-0.44, 0.78, -0.38, 0.7),
  ],
  watchtower: [...vtower(0, 0, 0.17, 3), flag(0, 2.65, 0, 0.6)],
  stoneWall: [{ file: castle('wall'), fit: 'footprint', size: 1 }],
  siegeWorkshop: [
    ...vhall({ w: 3, d: 2, scale: 0.105, z: -0.22, stone: true, chimney: true }),
    piece(castle('siege-ballista'), 0.24, -0.18, 0.05, 0.3),
    piece(village('Prop_Wagon'), 0.08, 0.3, 0, 0.42, Math.PI / 2),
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
