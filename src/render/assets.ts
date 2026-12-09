import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js';
import type { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture.js';
import { MultiMaterial } from '@babylonjs/core/Materials/multiMaterial.js';
import { Color3 } from '@babylonjs/core/Maths/math.color.js';
import { Mesh } from '@babylonjs/core/Meshes/mesh.js';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer.js';
import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader.js';
import type { Material } from '@babylonjs/core/Materials/material.js';
import type { Scene } from '@babylonjs/core/scene.js';

let loader: Promise<unknown> | undefined;

/** glTF yükleyicisi yalnız gerektiğinde, ayrı parça olarak indirilir. */
function gltf(): Promise<unknown> {
  // Yalnız çekirdek glTF 2.0 yükleyicisi ve Kenney modellerinin kullandığı doku dönüşümü uzantısı.
  loader ??= Promise.all([
    import('@babylonjs/loaders/glTF/glTFFileLoader.js'),
    import('@babylonjs/loaders/glTF/2.0/glTFLoader.js'),
    import('@babylonjs/loaders/glTF/2.0/Extensions/KHR_texture_transform.js'),
  ]);
  return loader;
}

const standard = new WeakMap<Scene, Map<BaseTexture | string, StandardMaterial>>();

/** PBR yerine ışık hesabı ucuz, dokulu standart malzeme (mobil GPU için). */
function simple(scene: Scene, source: Material | null): StandardMaterial {
  let cache = standard.get(scene);
  if (!cache) standard.set(scene, cache = new Map());
  const pbr = source as (Material & { albedoTexture?: BaseTexture | null; albedoColor?: Color3 }) | null;
  const texture = pbr?.albedoTexture ?? null;
  const cacheKey = texture ?? pbr?.albedoColor?.toHexString() ?? 'boş';
  let material = cache.get(cacheKey);
  if (!material) {
    material = new StandardMaterial(`model:${typeof cacheKey === 'string' ? cacheKey : texture?.name}`, scene);
    if (texture) material.diffuseTexture = texture;
    else material.diffuseColor = pbr?.albedoColor ?? Color3.White();
    material.specularColor = Color3.Black();
    cache.set(cacheKey, material);
  }
  return material;
}

/**
 * GLB'yi yükler ve tek, iskeletsiz (duruş pozunda), dünya dönüşümü köşelere işlenmiş
 * gizli bir şablon ağa çevirir. Dokular GLB'nin yanındaki `Textures/` klasöründen gelir.
 */
export async function loadTemplate(scene: Scene, base: string, file: string): Promise<Mesh> {
  await gltf();
  const container = await LoadAssetContainerAsync(`${base}models/${file}`, scene);
  for (const group of container.animationGroups) group.dispose();
  container.addAllToScene();
  const meshes: Mesh[] = [];
  for (const mesh of container.meshes) {
    if (!(mesh instanceof Mesh) || mesh.getTotalVertices() === 0) continue;
    const world = mesh.computeWorldMatrix(true).clone();
    if (mesh.skeleton) {
      // İskeletli karakter: duruş pozunu köşelere işle, sonra iskeleti kaldır (örnekleme için statik).
      mesh.skeleton.prepare(true);
      mesh.applySkeleton(mesh.skeleton);
    }
    mesh.skeleton = null;
    for (const kind of [VertexBuffer.MatricesIndicesKind, VertexBuffer.MatricesWeightsKind,
      VertexBuffer.MatricesIndicesExtraKind, VertexBuffer.MatricesWeightsExtraKind]) mesh.removeVerticesData(kind);
    mesh.makeGeometryUnique();
    mesh.setParent(null);
    mesh.position.setAll(0);
    mesh.rotationQuaternion = null;
    mesh.rotation.setAll(0);
    mesh.scaling.setAll(1);
    mesh.bakeTransformIntoVertices(world);
    const material = mesh.material instanceof MultiMaterial ? mesh.material.subMaterials[0] ?? null : mesh.material;
    mesh.material = simple(scene, material);
    meshes.push(mesh);
  }
  if (!meshes.length) throw new Error(`boş model: ${file}`);
  const merged = meshes.length === 1 ? meshes[0] : Mesh.MergeMeshes(meshes, true, true, undefined, false, true)!;
  merged.name = file;
  merged.isVisible = false;
  merged.isPickable = false;
  for (const node of container.transformNodes) node.dispose();
  for (const skeleton of container.skeletons) skeleton.dispose();
  // PBR malzemeler kullanılmıyor; dokuları standart malzemede yaşar.
  for (const material of container.materials) material.dispose(false, false);
  for (const mesh of container.meshes) if (!meshes.includes(mesh as Mesh) && mesh !== merged) mesh.dispose();
  return merged;
}
