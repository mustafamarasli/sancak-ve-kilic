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
  | { file: string; fit: 'footprint' | 'height'; size: number; x?: number; y?: number; z?: number; angle?: number }
  | { shape: 'disc' | 'horse' };

const castle = (name: string) => `castle-kit/${name}.glb`;
const people = (name: string) => `mini-characters/${name}.glb`;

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

// Binalar takım renkli çatılarıyla kodla çizilir; sur Kenney Castle Kit'ten.
const buildingParts: Partial<Record<string, PartSpec[]>> = {
  stoneWall: [{ file: castle('wall'), fit: 'footprint', size: 1 }],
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

const resourceParts: Partial<Record<string, PartSpec[][]>> = {
  tree: [[{ file: castle('tree-large'), fit: 'height', size: 2.3 }], [{ file: castle('tree-small'), fit: 'height', size: 1.8 }]],
  stone: [[{ file: castle('rocks-large'), fit: 'footprint', size: 0.95 }]],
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
  const all = [...Object.values(buildingParts), ...Object.values(unitParts), ...Object.values(resourceParts).flat()];
  return [...new Set(all.flatMap(parts => parts!.flatMap(part => 'file' in part ? [part.file] : [])))];
}

/** GLB modeller: `?model=glb` zorlar, `?model=basit` kapatır; yoksa yazılımsal çizicide kapalı. */
export function useModels(renderer: string, search = location.search): boolean {
  const choice = new URLSearchParams(search).get('model');
  if (choice === 'glb') return true;
  if (choice === 'basit') return false;
  return !/swiftshader|llvmpipe|software|softpipe/i.test(renderer);
}
