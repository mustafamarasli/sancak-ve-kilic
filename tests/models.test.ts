import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { expect, test } from 'vitest';
import { units, type UnitId } from '../src/data/units';
import { catalog, catalogFiles, useModels } from '../src/render/catalog';
import type { Entity } from '../src/sim/types';

const root = resolve(import.meta.dirname, '../public/models');

test('T-401: katalogdaki her model (GLB/glTF), CC0 lisansı ve dokusuyla public/models altında', () => {
  const files = catalogFiles();
  expect(files.length).toBeGreaterThanOrEqual(15);
  for (const file of files) {
    const path = join(root, file);
    expect(existsSync(path), file).toBe(true);
    const kit = dirname(path);
    expect(readFileSync(join(kit, 'License.txt'), 'utf8')).toMatch(/Creative Commons Zero, CC0|CC0 1\.0 Universal/);
    let json: { images?: { uri?: string }[]; buffers?: { uri?: string }[] };
    if (file.endsWith('.gltf')) json = JSON.parse(readFileSync(path, 'utf8'));
    else {
      const header = readFileSync(path);
      expect(header.subarray(0, 4).toString()).toBe('glTF');
      json = JSON.parse(header.subarray(20, 20 + header.readUInt32LE(12)).toString());
    }
    // Dokular ve (glTF'de) ikili veri dosyası yanında olmalı; Nature Kit dokusuz (malzeme renkli).
    for (const item of [...json.images ?? [], ...json.buffers ?? []]) {
      if (item.uri) expect(existsSync(join(kit, item.uri)), `${file} -> ${item.uri}`).toBe(true);
    }
  }
});

test('T-401: her birim türünün modeli var; takım rengi halkası her birimde', () => {
  for (const type of Object.keys(units) as UnitId[]) {
    const found = catalog({ kind: 'unit', type, owner: 0, id: 1 } as Entity);
    expect(found, type).toBeDefined();
    expect(found!.parts.some(part => 'shape' in part && part.shape === 'disc'), type).toBe(true);
  }
  // Ağaçta birden çok çeşit; katalogda olmayan tür (geyik) kodla çizilir.
  expect(catalog({ kind: 'resource', type: 'tree', id: 1 } as Entity)!.name).not
    .toBe(catalog({ kind: 'resource', type: 'tree', id: 2 } as Entity)!.name);
  expect(catalog({ kind: 'resource', type: 'deer', id: 1 } as Entity)).toBeUndefined();
});

test('Grafik: her bina türü kit parçalarıyla kurulur, taban 1×1 içinde kalır', async () => {
  const { buildings } = await import('../src/data/buildings');
  for (const type of Object.keys(buildings)) {
    const found = catalog({ kind: 'building', type, owner: 0, id: 1 } as Entity);
    expect(found, type).toBeDefined();
    for (const part of found!.parts) {
      if (!('file' in part)) continue;
      expect(Math.abs(part.x ?? 0), `${type} ${part.file}`).toBeLessThanOrEqual(0.5);
      expect(Math.abs(part.z ?? 0), `${type} ${part.file}`).toBeLessThanOrEqual(0.5);
    }
  }
});

test('T-401: yazılımsal çizicide GLB kapalı, ?model ile zorlanabilir', () => {
  expect(useModels('Apple GPU', '')).toBe(true);
  expect(useModels('ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device))', '')).toBe(false);
  expect(useModels('llvmpipe (LLVM 15)', '')).toBe(false);
  expect(useModels('SwiftShader', '?model=glb')).toBe(true);
  expect(useModels('Apple GPU', '?model=basit')).toBe(false);
});
