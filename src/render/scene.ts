import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera.js';
import type { AbstractEngine } from '@babylonjs/core/Engines/abstractEngine.js';
import { Engine } from '@babylonjs/core/Engines/engine.js';
import { Color4 } from '@babylonjs/core/Maths/math.color.js';
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js';
import { Scene } from '@babylonjs/core/scene.js';

export function createScene(engine: AbstractEngine): Scene {
  const scene = new Scene(engine);
  scene.clearColor = new Color4(0.0625, 0.125, 0.1875, 1);

  const camera = new FreeCamera('camera', new Vector3(0, 10, -10), scene);
  camera.setTarget(Vector3.Zero());
  return scene;
}

export function startScene(canvas: HTMLCanvasElement): void {
  const engine = new Engine(canvas, true);
  const scene = createScene(engine);
  engine.runRenderLoop(() => scene.render());
  window.addEventListener('resize', () => engine.resize());
}
