import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { expect, test } from 'vitest';
import { units, type UnitId } from '../src/data/units';
import { catalog, catalogFiles, useModels } from '../src/render/catalog';
import type { Entity } from '../src/sim/types';

const root = resolve(import.meta.dirname, '../public/models');

test('T-401: katalogdaki her GLB, CC0 lisansı ve dokusuyla public/models altında', () => {
  const files = catalogFiles();
  expect(files.length).toBeGreaterThanOrEqual(15);
  for (const file of files) {
    const path = join(root, file);
    expect(existsSync(path), file).toBe(true);
    expect(readFileSync(path).subarray(0, 4).toString()).toBe('glTF');
    const kit = dirname(path);
    expect(readFileSync(join(kit, 'License.txt'), 'utf8')).toContain('Creative Commons Zero, CC0');
    expect(existsSync(join(kit, 'Textures/colormap.png')), `${file} dokusu`).toBe(true);
  }
});

test('T-401: her birim türünün modeli var; takım rengi halkası her birimde', () => {
  for (const type of Object.keys(units) as UnitId[]) {
    const found = catalog({ kind: 'unit', type, owner: 0, id: 1 } as Entity);
    expect(found, type).toBeDefined();
    expect(found!.parts.some(part => 'shape' in part && part.shape === 'disc'), type).toBe(true);
  }
  // Ağaçta iki çeşit; katalogda olmayan tür (altın) kodla çizilir.
  expect(catalog({ kind: 'resource', type: 'tree', id: 1 } as Entity)!.name).not
    .toBe(catalog({ kind: 'resource', type: 'tree', id: 2 } as Entity)!.name);
  expect(catalog({ kind: 'resource', type: 'gold', id: 1 } as Entity)).toBeUndefined();
});

test('T-401: yazılımsal çizicide GLB kapalı, ?model ile zorlanabilir', () => {
  expect(useModels('Apple GPU', '')).toBe(true);
  expect(useModels('ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device))', '')).toBe(false);
  expect(useModels('llvmpipe (LLVM 15)', '')).toBe(false);
  expect(useModels('SwiftShader', '?model=glb')).toBe(true);
  expect(useModels('Apple GPU', '?model=basit')).toBe(false);
});
