import * as T from "three";
import { save, add, box, mat, batch } from "./export.mjs";
let seed = 10;
const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const tree = new T.Group();
add(tree, new T.CylinderGeometry(0.06, 0.21, 7, 6), mat(0x382b2b), 0, 3.5, 0);
const leaves = [mat(0x14262a), mat(0x203739), mat(0x2e4340)];
for (let i = 0; i < 11; i++) {
  const h = 1.4 + i * 0.68,
    r = 2.1 - i * 0.155,
    points = [];
  for (let j = 0; j < 22; j++) {
    const a = (j * Math.PI) / 11,
      l = r * (0.6 + rand() * 0.4);
    points.push([Math.cos(a) * l, h + rand() * 0.55, Math.sin(a) * l]);
  }
  const vert = [];
  for (let j = 0; j < 22; j++)
    vert.push(0, h + 2, 0, ...points[(j + 1) % 22], ...points[j]);
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(vert, 3));
  g.computeVertexNormals();
  add(tree, g, leaves[i % 3], 0, 0, 0);
}
await save(batch(tree), "pine");
const lamp = new T.Group(),
  steel = mat(0x494456),
  light = mat(0xffeac5);
light.emissive.set(0xffc795);
light.emissiveIntensity = 3;
add(lamp, new T.CylinderGeometry(0.065, 0.12, 7, 8), steel, 0, 3.5, 0);
add(
  lamp,
  new T.TubeGeometry(
    new T.CatmullRomCurve3([
      new T.Vector3(0, 7, 0),
      new T.Vector3(-0.3, 7.9, 0),
      new T.Vector3(-1, 8.3, 0),
      new T.Vector3(-2, 8.45, 0),
    ]),
    10,
    0.068,
    6,
  ),
  steel,
  0,
  0,
  0,
);
box(lamp, steel, -2.4, 8.46, 0, 1.2, 0.16, 0.42);
box(lamp, light, -2.4, 8.35, 0, 1.1, 0.08, 0.38);
await save(batch(lamp), "lamp");
