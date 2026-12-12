import * as T from "three";
import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js";
import {
  mergeGeometries,
  mergeVertices,
} from "three/addons/utils/BufferGeometryUtils.js";
import { writeFileSync } from "node:fs";
globalThis.FileReader = class {
  async readAsArrayBuffer(blob) {
    this.result = await blob.arrayBuffer();
    this.onloadend();
  }
};
export async function save(scene, name) {
  const data = await new GLTFExporter().parseAsync(scene, {
    binary: true,
    trs: true,
  });
  writeFileSync("public/" + name + ".glb", new Uint8Array(data));
}
export function batch(group) {
  const map = new Map();
  for (const part of group.children) {
    part.updateMatrix();
    let g = part.geometry.clone().applyMatrix4(part.matrix);
    if (g.index) g = g.toNonIndexed();
    g.deleteAttribute("uv");
    if (!map.has(part.material)) map.set(part.material, []);
    map.get(part.material).push(g);
  }
  group.clear();
  for (const [mat, geos] of map)
    group.add(new T.Mesh(mergeVertices(mergeGeometries(geos)), mat));
  return group;
}
export function mat(color, name = "", metalness = 0.1, roughness = 0.6) {
  const m = new T.MeshStandardMaterial({ color, metalness, roughness });
  m.name = name;
  return m;
}
export function add(group, g, m, x, y, z) {
  const part = new T.Mesh(g, m);
  part.position.set(x, y, z);
  group.add(part);
  return part;
}
export function box(group, m, x, y, z, w, h, d) {
  return add(group, new T.BoxGeometry(w, h, d), m, x, y, z);
}
