import * as T from "three";

import type { Track } from "./tracks";
function curveRoad(shader: T.WebGLProgramParametersWithUniforms, track: Track) {
  const [a, k, b, l] = track.curve;
  shader.uniforms.bends = { value: new T.Vector4(a, k, b, l) };
  shader.uniforms.rate = { value: (Math.PI * 2) / track.length };
  const projection = T.ShaderChunk.project_vertex.replace(
    "mvPosition = modelViewMatrix * mvPosition;",
    `
 vec4 roadPosition = modelMatrix * mvPosition;
 float phase = -roadPosition.z * rate;
 roadPosition.x += bends.x*sin(bends.y*phase) + bends.z*sin(bends.w*phase);
 mvPosition = viewMatrix * roadPosition;
 `,
  );
  shader.vertexShader =
    "uniform vec4 bends; uniform float rate;\n" +
    shader.vertexShader.replace("#include <project_vertex>", projection);
}

type Placement = [number, number, number, number?, number?, number?, number?];
function instances(
  parent: T.Group,
  geometry: T.BufferGeometry,
  material: T.Material,
  positions: Placement[],
) {
  if (geometry instanceof T.BoxGeometry) {
    positions = positions.flatMap<Placement>((p) => {
      const [x, y, z, w, h, length = 1] = p;
      if (length < 14) return [p];
      const count = Math.ceil(length / 6),
        segment = length / count;
      return Array.from({ length: count }, (_, i): Placement => [
        x,
        y,
        z - length / 2 + (i + 0.5) * segment,
        w,
        h,
        segment,
      ]);
    });
  }
  const mesh = new T.InstancedMesh(geometry, material, positions.length);
  const obj = new T.Object3D();
  positions.forEach(([x, y, z, w = 1, h = 1, d = 1, r = 0], i) => {
    obj.position.set(x, y, z);
    obj.scale.set(w, h, d);
    obj.rotation.y = r;
    obj.updateMatrix();
    mesh.setMatrixAt(i, obj.matrix);
  });
  parent.add(mesh);
}
export function canvasMap(
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D) => void,
) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d")!);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  return t;
}
function asphalt() {
  const t = canvasMap(1024, 1024, (c) => {
    const pic = c.createImageData(1024, 1024);
    for (let x = 0; x < 1024; x++) {
      const u = ((x / 1024) * 4.6 + 0.2) % 1;
      const tone =
        65 +
        Math.random() * 7 -
        13 * Math.exp(-((Math.abs(u - 0.5) - 0.235) ** 2) * 230);
      for (let y = 0; y < 1024; y++) {
        const n =
          tone + (Math.random() - 0.5) * 54 + 4 * Math.sin(y * 0.05 + x * 0.12);
        const k = (y * 1024 + x) * 4;
        pic.data.set([n, n, n + 12, 255], k);
      }
    }
    c.putImageData(pic, 0, 0);
    for (let i = 0; i < 1900; i++) {
      c.fillStyle = Math.random() < 0.5 ? "#ffffff09" : "#00000010";
      c.fillRect(
        Math.random() * 1024,
        Math.random() * 1024,
        Math.random() * 3,
        Math.random() * 90,
      );
    }
  });
  t.wrapT = T.RepeatWrapping;
  t.repeat.y = 24;
  t.anisotropy = 8;
  return t;
}
export function glow() {
  return canvasMap(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, "white");
    g.addColorStop(0.23, "#ffffff60");
    g.addColorStop(1, "#ffffff00");
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
  });
}
export function road(
  tree: T.Group,
  lamp: T.Group,
  fir: T.Texture,
  endless: boolean,
  track: Track,
) {
  const { night, length, region } = track;
  const coastal = [1, 4, 5, 7].includes(region);
  fir.colorSpace = T.SRGBColorSpace;
  const root = new T.Group(),
    loop = new T.Group(),
    fixed = new T.Group();
  root.add(loop, fixed);
  const cube = new T.BoxGeometry(),
    basic = (color: number) => new T.MeshBasicMaterial({ color }),
    paint = (color: number) => new T.MeshStandardMaterial({ color });
  const boxes = (p: T.Group, col: number, list: Placement[], lit = false) =>
    instances(p, cube, lit ? basic(col) : paint(col), list);
  const ground = new T.Mesh(
    new T.PlaneGeometry(18.4, 480, 1, 120),
    new T.MeshStandardMaterial({
      map: asphalt(),
      roughness: night ? 0.44 : 0.68,
      metalness: 0.09,
    }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.z = -180;
  loop.add(ground);
  const lines: Placement[] = [],
    rails: Placement[] = [],
    stripe: Placement[] = [],
    trees: Placement[] = [],
    lights: Placement[] = [],
    hills: Placement[] = [],
    lamps: Placement[] = [],
    reflect: Placement[] = [];
  let seed = track.seed;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let z = 60; z > -420; z -= 12) {
    for (const x of [-4, 0, 4]) lines.push([x, 0.014, z, 0.135, 0.012, 5]);
    for (const s of [-1, 1]) {
      for (let j = 0; j < 3; j++)
        rails.push([9 * s, 0.47, z - 4 * j, 0.13, 0.94, 0.14]);
      stripe.push([s * 8.87, 0.79, z, 0.1, 0.11, 0.25]);
      for (let j = 0; j < 6; j++) {
        const size = 0.42 + rand() * 0.84;
        trees.push([
          s * (12 + rand() * 33),
          -0.7,
          z - rand() * 12,
          size,
          size,
          size,
          rand() * 6,
        ]);
      }
      hills.push([
        s * (70 + rand() * 65),
        -6,
        z,
        22 + rand() * 24,
        8 + rand() * 15,
        34,
      ]);
      if (z % (night ? 24 : 48) === 0) {
        lamps.push([s * 9.5, 0, z, 1, 1, 1, s > 0 ? 0 : Math.PI]);
        lights.push([s * 7.1, 8.35, z, 3, 2, 1]);
        reflect.push([s * 7.1, 0.009, z, 3, 1, 18]);
      }
    }
  }
  for (const s of [-1, 1]) {
    lines.push([s * 8, 0.01, -180, 0.18, 0.01, 480]);
    for (const y of [0.43, 0.75])
      rails.push([8.97 * s, y, -180, 0.18, 0.21, 480]);
  }
  boxes(loop, 0xece5da, lines);
  boxes(loop, 0x737689, rails);
  boxes(loop, 0xff8651, stripe, true);
  if (coastal) {
    lamp.traverse((o) => {
      if (o instanceof T.Mesh)
        instances(loop, o.geometry, o.material.clone(), lamps);
    });
    boxes(loop, 0x233149, [
      [-9.1, -0.43, -180, 0.56, 0.96, 480],
      [9.1, -0.43, -180, 0.56, 0.96, 480],
    ]);
    for (const side of [-1, 1]) {
      const color =
        region === 5
          ? 0x44ffce
          : region === 7
            ? 0xff9547
            : region === 4
              ? 0xffffff
              : side < 0
                ? 0x41ccff
                : 0xfc589c;
      boxes(loop, color, [[side * 8.85, 0.69, -180, 0.04, 0.044, 480]], true);
      const edge = new T.MeshBasicMaterial({
        color,
        map: glow(),
        depthWrite: false,
        transparent: true,
        opacity: 0.46,
        blending: T.AdditiveBlending,
      });
      instances(
        loop,
        new T.PlaneGeometry().rotateX(-Math.PI / 2),
        edge,
        reflect
          .filter(([x]) => x * side > 0)
          .map(([x, , z]) => [x, 0.03, z, 4, 1, 43]),
      );
    }
  } else {
    const verge = canvasMap(512, 512, (c) => {
      c.fillStyle = [
        "#192727",
        "",
        "#d2deed",
        "#a66137",
        "",
        "",
        "#654121",
        "",
        "#69475a",
        "#231821",
      ][region];
      c.fillRect(0, 0, 512, 512);
      for (let j = 0; j < 44000; j++) {
        c.fillStyle = j % 2 ? "#68795633" : "#03091355";
        c.fillRect(rand() * 512, rand() * 512, 1 + rand() * 4, 1 + rand() * 2);
      }
    });
    verge.wrapT = verge.wrapS = T.RepeatWrapping;
    verge.repeat.set(20, 24);
    const land = new T.Mesh(
      new T.PlaneGeometry(400, 480, 1, 80),
      new T.MeshStandardMaterial({ map: verge, roughness: 1 }),
    );
    land.rotation.x = -Math.PI / 2;
    land.position.set(0, -0.028, -180);
    loop.add(land);
    const treeShadows = trees.map(([x, , z, w = 1]): Placement => [
      x - 0.75,
      -0.015,
      z + 0.83,
      7 * w,
      1,
      10 * w,
    ]);
    instances(
      loop,
      new T.PlaneGeometry().rotateX(-Math.PI / 2),
      new T.MeshBasicMaterial({
        map: glow(),
        color: 0x02030b,
        transparent: true,
        depthWrite: false,
        opacity: 0.96,
      }),
      treeShadows,
    );
    const rock = region === 3 || region === 9;
    instances(
      loop,
      new T.IcosahedronGeometry(1, 1),
      paint(
        [
          0x253038, 0, 0xb9c5cc, 0xaf5828, 0, 0, 0x98451f, 0, 0x713d59,
          0x351829,
        ][region],
      ),
      hills,
    );
    if (rock || region === 6 || region === 8) {
      const tile = fir.clone();
      tile.repeat.set(0.496, 0.496);
      tile.offset.set(
        [8, 9].includes(region) ? 0.502 : 0.002,
        rock ? 0.002 : 0.502,
      );
      tile.needsUpdate = true;
      const formations: Placement[] = [];
      for (const [x, , z, w = 1] of trees) {
        if (rand() < (rock ? 0.68 : 0.39)) continue;
        const height = w * (rock ? 6 + Math.abs(x) * rand() * 0.55 : 11);
        const width = height * (0.73 + rand() * 0.55);
        const side = Math.sign(x);
        formations.push([
          side * Math.max(Math.abs(x), 11 + width * 0.55),
          height * (rock ? 0.385 : 0.425),
          z,
          width,
          height,
          1,
          -side * (0.45 + rand() * 0.36),
        ]);
      }
      const sprites = new T.MeshBasicMaterial({
        map: tile,
        alphaTest: 0.48,
        color:
          region === 6
            ? 0xe9b6aa
            : region === 8
              ? 0xf1ccea
              : region === 3
                ? 0xffd8b2
                : 0xb0485e,
      });
      instances(loop, new T.PlaneGeometry(), sprites, formations);
      trees.length = 0;
    }
    for (const [asset, places] of [
      [tree, trees.filter((t) => Math.abs(t[0]) > 34)],
      [lamp, lamps],
    ] as const)
      asset.traverse((o) => {
        if (o instanceof T.Mesh)
          instances(loop, o.geometry, o.material.clone(), places);
      });
    const firs: Placement[] = trees
      .filter((t) => Math.abs(t[0]) < 34)
      .map(([x, y, z, w = 1]) => [
        x,
        4.8 * w - 0.58,
        z,
        5.1 * w,
        10 * w,
        1,
        -Math.sign(x) * 0.64,
      ]);
    instances(
      loop,
      new T.PlaneGeometry(),
      new T.MeshBasicMaterial({
        map: fir,
        alphaTest: 0.44,
        color: region === 2 ? 0xe8f7ff : 0xb1abc7,
      }),
      firs,
    );
  }
  const halo = new T.MeshBasicMaterial({
    map: glow(),
    color: night ? 0x8fcfff : 0xffab60,
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    opacity: 0.68,
  });
  instances(loop, new T.PlaneGeometry(), halo, lights);
  const reflection = halo.clone();
  reflection.opacity = night ? 0.35 : 0.22;
  instances(
    loop,
    new T.PlaneGeometry().rotateX(-Math.PI / 2),
    reflection,
    reflect,
  );
  const shade: Placement[] = [],
    ribs: Placement[] = [],
    wash: Placement[] = [],
    concrete: Placement[] = [],
    dark: Placement[] = [],
    white: Placement[] = [],
    buildings: Placement[] = [],
    amber: Placement[] = [],
    work: Placement[] = [];
  for (const z of track.overpasses) {
    concrete.push([0, 6.6, -z, 68, 1.4, 11], [0, 7.65, -z + 5, 68, 0.75, 0.3]);
    for (const x of [-11, 11]) concrete.push([x, 3, -z, 1.5, 6, 9]);
    shade.push([0, 0.006, -z + 2, 18, 0.002, 12]);
  }
  for (const z of track.tunnels) {
    dark.push([0, 8, -z, 22, 1, 160]);
    shade.push([0, 0.006, -z, 18, 0.002, 160]);
    for (const s of [-1, 1]) {
      concrete.push([10.6 * s, 4, -z, 1.5, 8, 160]);
      for (let k = -78; k <= 78; k += 6) {
        ribs.push(
          [s * 9.67, 3.75, -z + k, 0.36, 7.5, 0.17],
          [s * 9.66, 1, -z + k, 0.39, 1.95, 6],
          [s * 9.66, 6.9, -z + k, 0.39, 1.2, 6],
        );
        wash.push([s * 5, 0.01, -z + k, 4, 1, 7]);
        white.push([s * 5, 7.45, -z + k, 0.3, 0.06, 3]);
        amber.push([s * 9.44, 2, -z + k, 0.2, 0.19, 5.98]);
      }
    }
  }
  for (let z = track.works; z < track.works + 300; z += 4) {
    work.push([8.47, 0.55, -z, 0.58, 1.1, 3.98]);
    white.push([8.45, 0.65, -z, 0.66, 0.48, 2]);
    amber.push([8.46, 1.24, -z, 0.25, 0.29, 0.25]);
  }
  if (coastal) {
    const neon: Placement[] = [],
      steel: Placement[] = [],
      beacons: Placement[] = [];
    const cable = basic(0x87cdfc);
    for (const [base, span] of track.bridges) {
      for (const side of [-1, 1]) {
        const x = side * 11.2;
        const height = (u: number) => 6 + 26 * (2 * u - 1) ** 2;
        const points = [];
        for (let i = 0; i <= 48; i++) {
          const u = i / 48,
            y = height(u),
            z = -base - span * u;
          points.push(new T.Vector3(x, y, z));
          if (i % 2 === 0) {
            steel.push([x, y / 2, z, 0.086, y, 0.086]);
            beacons.push([x, y, z, 0.35, 0.35, 0.35]);
          }
        }
        fixed.add(
          new T.Mesh(
            new T.TubeGeometry(new T.CatmullRomCurve3(points), 64, 0.16, 6),
            cable,
          ),
        );
        for (const z of [-base, -base - span]) {
          steel.push([x, 13, z, 2.1, 44, 3.4], [x, 27, z, 2.68, 1.4, 4]);
          neon.push(
            [x - side * 1.07, 16, z, 0.07, 32, 1.1],
            [x, 17, z + 1.72, 0.28, 33, 0.07],
          );
          amber.push([x, 35.2, z, 0.42, 0.55, 0.42]);
          if (side === 1) {
            for (const h of [16, 30]) {
              steel.push([0, h, z, 22, 1.65, 2.15]);
              neon.push([0, h - 0.5, z + 1.11, 22, 0.18, 0.08]);
            }
          }
        }
      }
    }
    boxes(fixed, 0x384466, steel);
    boxes(fixed, 0x61ddff, neon, true);
    boxes(fixed, 0xff679a, beacons, true);
    const crowns: Placement[] = [],
      masts: Placement[] = [];
    for (const start of region === 1
      ? [0.2, 0.29, 0.48, 0.73, 0.83].map((n) => n * length)
      : region === 7
        ? [0.15, 0.44, 0.66].map((n) => n * length)
        : []) {
      for (let j = 0; j < 26; j++) {
        const x = (j % 2 ? 1 : -1) * (23 + rand() * 43),
          z = -start - j * 10;
        const h = 16 + rand() * 58;
        for (let floor = -1; floor < h / 16; floor++)
          buildings.push([x, floor * 16 + 8, z, 14, 16, 14]);
        const top = Math.ceil(h / 16) * 16;
        crowns.push([x, top, z, 14.2, 0.42, 14.2]);
        masts.push([x, top + 1, z, 10, 2, 10], [x, top + 4, z, 0.15, 7, 0.15]);
        amber.push([x, top + 7.65, z, 0.52, 0.52, 0.52]);
      }
    }
    boxes(fixed, region === 7 ? 0xff9731 : 0x975cff, crowns, true);
    if (region === 7) {
      const cranes: Placement[] = [];
      for (let z = 90; z < length; z += 190) {
        const s = rand() > 0.5 ? -1 : 1;
        cranes.push(
          [s * 40, 16, -z, 3, 40, 3],
          [s * 40, 29, -z, 40, 2, 2],
          [s * 25, 22, -z, 0.16, 14, 0.16],
          [s * 25, 15, -z, 2, 1, 1],
        );
        amber.push([s * 40, 36, -z, 0.6, 0.7, 0.6]);
      }
      boxes(fixed, 0xed792f, cranes);
    }
    boxes(fixed, 0x0f1933, masts);
  } else
    for (const z of (region === 8
      ? [0.035, 0.13, 0.19, 0.25, 0.45, 0.5, 0.52, 0.64, 0.69, 0.77, 0.89, 0.93]
      : region === 9 || region === 3
        ? [0.36, 0.76]
        : [0.077, 0.2, 0.35, 0.4, 0.61, 0.82, 0.95]
    ).map((n) => n * length))
      for (let j = 0; j < 7; j++) {
        const x = (j % 2 ? 1 : -1) * (22 + rand() * 20),
          h = 6 + rand() * 16;
        buildings.push([x, h / 2, -z - j * 12, 10, h, 10]);
        dark.push(
          [x, h, -z - j * 12, 10.32, 0.4, 10.32],
          [x, h + 0.55, -z - j * 12, 6, 1.3, 4],
        );
        if (j % 3 === 0) {
          dark.push([x, h + 2, -z - j * 12, 0.1, 3.6, 0.1]);
          amber.push([x, h + 3.85, -z - j * 12, 0.14, 0.16, 0.14]);
        }
      }
  const decks: Placement[] = [];
  for (const [z, title] of [
    ...track.signs,
    [length, endless ? track.name : "FINISH"],
  ] as const) {
    const finish = z === length && !endless;
    const map = canvasMap(1024, 192, (c) => {
      c.fillStyle = finish
        ? "#6733da"
        : z === track.works - 60
          ? "#b94710"
          : night
            ? "#124795"
            : "#075959";
      c.fillRect(0, 0, 1024, 192);
      c.strokeStyle = "white";
      c.lineWidth = 5;
      c.strokeRect(7, 7, 1010, 178);
      c.fillStyle = "white";
      c.font = "bold 96px Arial";
      c.textAlign = "center";
      c.fillText(title, 512, 126, 740);
      c.fillText("\u2191", 92, 123);
      c.fillText("\u2191", 932, 123);
    });
    const sign = new T.Mesh(
      new T.PlaneGeometry(11, 2.05),
      new T.MeshBasicMaterial({ map }),
    );
    sign.position.set(0, 6.6, -z + 0.2);
    fixed.add(sign);
    decks.push(
      [0, 6.6, -z, 19, 0.22, 0.3],
      [-9.4, 3.5, -z, 0.3, 7, 0.3],
      [9.4, 3.5, -z, 0.3, 7, 0.3],
    );
    if (finish)
      for (let i = 0; i < 36; i++)
        for (let j = 0; j < 3; j++)
          ((i + j) % 2 ? white : dark).push([
            i * 0.5 - 8.75,
            0.04,
            -z + j * 0.5,
            0.5,
            0.03,
            0.5,
          ]);
  }
  boxes(fixed, 0x414052, ribs);
  instances(
    fixed,
    cube,
    new T.MeshBasicMaterial({
      color: 0x050617,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    }),
    shade,
  );
  const spill = reflection.clone();
  spill.color.set(0xffe0b0);
  spill.opacity = 0.36;
  instances(fixed, new T.PlaneGeometry().rotateX(-Math.PI / 2), spill, wash);
  boxes(fixed, 0x8e8a91, concrete);
  boxes(fixed, 0x292c3f, dark, true);
  boxes(fixed, 0xffe6bc, white, true);
  boxes(fixed, 0xfc9d32, amber, true);
  boxes(fixed, 0xff5516, work);
  boxes(fixed, 0x42475b, decks);
  const facade = canvasMap(384, 512, (c) => {
    const sky = c.createLinearGradient(0, 0, 0, 512);
    sky.addColorStop(0, "#565368");
    sky.addColorStop(0.38, "#44415a");
    sky.addColorStop(1, "#1b1d29");
    c.fillStyle = sky;
    c.fillRect(0, 0, 384, 512);
    for (let j = 0; j < 8; j++) {
      const top = 64 * j;
      c.fillStyle = "#141222";
      c.fillRect(0, top, 384, 6);
      c.fillStyle = "#77717c";
      c.fillRect(0, top + 6, 384, 3);
      for (let i = 0; i < 8; i++) {
        const left = i * 48;
        c.fillStyle = night
          ? rand() < 0.25
            ? "#f4c58c"
            : rand() < 0.18
              ? "#88caff"
              : "#0a1328"
          : rand() < 0.19
            ? "#f6bc85"
            : rand() < 0.4
              ? "#62596b"
              : "#22263a";
        c.fillRect(left + 5, top + 12, 40, 36);
        c.fillStyle = "#121329b0";
        c.fillRect(left + 23, top + 12, 3, 36);
        c.fillRect(left + 5, top + 18, 40, 2);
        c.fillRect(left, top, 2, 64);
      }
    }
  });
  instances(
    fixed,
    cube,
    new T.MeshStandardMaterial({
      map: facade,
      emissive: 0xffffff,
      emissiveMap: facade,
      emissiveIntensity: night ? 0.9 : 0.28,
      metalness: 0.33,
      roughness: 0.46,
    }),
    buildings,
  );
  root.traverse((o) => {
    if (o instanceof T.Mesh) {
      o.material.onBeforeCompile = (
        shader: T.WebGLProgramParametersWithUniforms,
      ) => curveRoad(shader, track);
      // The CPU bounds are straight. Include the displacement for frustum tests.
      if (o instanceof T.InstancedMesh) {
        o.computeBoundingSphere();
        o.boundingSphere!.radius +=
          Math.abs(track.curve[0]) + Math.abs(track.curve[2]);
      } else o.frustumCulled = false;
    }
  });
  const repeat = loop.clone();
  root.add(repeat);
  const next = fixed.clone();
  if (endless) root.add(next);
  return {
    root,
    move(d: number) {
      loop.position.z = -Math.floor(d / 480) * 480;
      repeat.position.z = loop.position.z - 480;
      repeat.visible = d % 480 > 142;
      fixed.position.z = endless ? -Math.floor(d / length) * length : 0;
      next.position.z = fixed.position.z - length;
    },
  };
}
