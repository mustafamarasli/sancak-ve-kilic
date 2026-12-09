import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js';
import { expect, it } from 'vitest';
import { createScene } from '../src/render/scene';

it('boş Babylon sahnesi etkin kamerayla bir kare işler', () => {
  const engine = new NullEngine();
  try {
    const scene = createScene(engine);
    expect(scene.activeCamera?.name).toBe('camera');
    expect(scene.meshes).toHaveLength(0);
    expect(() => scene.render()).not.toThrow();
    expect(scene.getFrameId()).toBe(1);
  } finally {
    engine.dispose();
  }
});
