import { ESLint } from 'eslint';
import { describe, expect, it } from 'vitest';

const eslint = new ESLint();

describe('Simülasyon lint kuralları', () => {
  it.each([
    ['Math.random()', 'no-restricted-properties'],
    ['Date.now()', 'no-restricted-globals'],
    ['globalThis.performance.now()', 'no-restricted-globals'],
    ['document.createElement("canvas")', 'no-restricted-globals'],
    ['import "@babylonjs/core/scene.js"', 'no-restricted-imports'],
    ['import "../../render/scene"', 'no-restricted-imports'],
  ])('simülasyonda %s kullanımını engeller', async (code, ruleId) => {
    const [result] = await eslint.lintText(code, { filePath: 'src/sim/map/probe.ts' });
    expect(result.messages).toEqual([expect.objectContaining({ ruleId, severity: 2 })]);
  });

  it('deterministik hesaplara ve veri katmanına izin verir', async () => {
    const [result] = await eslint.lintText(
      'import "../../data/strings"; Math.imul(2, 3);',
      { filePath: 'src/sim/map/probe.ts' },
    );
    expect(result.errorCount).toBe(0);
  });
});
