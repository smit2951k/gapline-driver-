import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { Race } from "./sim";
import { glow } from "./road";
import { center, heading } from "./tracks";

export function trafficModels(fleet: T.Group) {
  const group = new T.Group();
  const colors = [0xa0362e, 0x56657a, 0xcfc8bc, 0x244964, 0x45414d, 0x9d806a];
  const material = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.39,
    metalness: 0.22,
  });
  const cache = new Map<number, T.BufferGeometry>();
  function geometry(kind: number, shade: number) {
    const key = kind * 10 + shade;
    if (cache.has(key)) return cache.get(key)!;
    const source = fleet.getObjectByName("car" + kind)!;
    source.updateMatrixWorld();
    const parts: T.BufferGeometry[] = [];
    source.traverse((o) => {
      if (!(o instanceof T.Mesh)) return;
      const g = o.geometry.clone().applyMatrix4(o.matrixWorld);
      const color =
        o.material.name === "paint"
          ? new T.Color(colors[shade])
          : o.material.name === "rear"
            ? new T.Color(4, 0.015, 0.015)
            : o.material.color;
      const attribute = new T.BufferAttribute(
        new Float32Array(g.attributes.position.count * 3),
        3,
      );
      for (let i = 0; i < attribute.count; i++)
        attribute.setXYZ(i, color.r, color.g, color.b);
      g.setAttribute("color", attribute);
      parts.push(g);
    });
    const merged = mergeGeometries(parts);
    cache.set(key, merged);
    return merged;
  }
  const shape = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const shade = new T.MeshBasicMaterial({
    color: 0,
    map: glow(),
    transparent: true,
    depthWrite: false,
    opacity: 1.8,
  });
  const pool = Array.from({ length: 28 }, () => {
    const mesh = new T.Mesh(geometry(6, 0), material),
      shadow = new T.Mesh(shape, shade);
    shadow.position.y = 0.046;
    mesh.add(shadow);
    group.add(mesh);
    return mesh;
  });
  return {
    group,
    move(r: Race) {
      r.traffic.forEach((t, i) => {
        const obj = pool[i];
        obj.visible = t.active && t.d - r.d < 300;
        if (!obj.visible) return;
        obj.position.set(t.x + center(t.d, r.track), 0, -t.d);
        obj.rotation.y =
          heading(t.d, r.track) +
          (t.from - t.lane) * Math.sin(t.change * Math.PI) * 0.11;
        obj.geometry = geometry(t.kind, t.shade);
        obj.children[0].scale.set(4, 1, t.length * 1.5);
      });
    },
  };
}
