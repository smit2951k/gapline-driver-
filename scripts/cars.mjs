import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { add, mat, box, batch, save } from "./export.mjs";
const paint = mat(0x8221ef, "paint", 0.52, 0.23),
  carbon = mat(0x171421, "carbon", 0.32, 0.42),
  glass = mat(0x101123, "glass", 0.42, 0.13),
  rim = mat(0x898694, "alloy", 0.82, 0.28),
  rubber = mat(0x0c0b11, "tyre", 0, 0.95),
  red = mat(0xb10013, "rear"),
  white = mat(0xffffff, "beam");
red.emissive.set(0xff0011);
red.emissiveIntensity = 2;
white.emissive.set(0xffe9dd);
const wheel = new T.Group();
for (const [r, len, m] of [
  [0.357, 0.28, rubber],
  [0.275, 0.29, rim],
  [0.255, 0.295, carbon],
  [0.08, 0.322, rim],
])
  add(wheel, new T.CylinderGeometry(r, r, len, 28), m, 0, 0, 0).rotation.z =
    Math.PI / 2;
for (let i = 0; i < 10; i++)
  box(wheel, rim, 0, 0, 0, 0.31, 0.034, 0.49).rotation.x = (i * Math.PI) / 10;
batch(wheel);
function loft(group, m, sections) {
  const points = [],
    faces = [];
  for (const [i, [z, w, b, h, top = 0.88]] of sections.entries()) {
    const profile = [
      [0.0, 0],
      [0.86, 0],
      [0.96, 0.05],
      [1, 0.25],
      [1, 0.62],
      [0.98, 0.8],
      [top, 0.95],
      [top * 0.73, 0.99],
      [0, 1],
    ];
    const full = profile.concat(
      profile
        .slice(1, -1)
        .reverse()
        .map(([x, y]) => [-x, y]),
    );
    const n = full.length;
    full.forEach(([x, y], j) => {
      points.push(w * x, b + y * (h - b), z);
      if (i) {
        const a = i * n + j,
          k = i * n + ((j + 1) % n);
        faces.push(a - n, k - n, a, k - n, k, a);
      }
    });
    if (!i || i === sections.length - 1) {
      const o = i * n;
      for (let j = 1; j < n - 1; j++)
        faces.push(...(i ? [o, o + j, o + j + 1] : [0, j + 1, j]));
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(points, 3));
  g.setIndex(faces);
  g.computeVertexNormals();
  add(group, g, m, 0, 0, 0);
}
function make(id) {
  const g = new T.Group(),
    car = new T.Group();
  const round = (m, x, y, z, w, h, d, r = 0.05) =>
    add(g, new RoundedBoxGeometry(w, h, d, 1, r), m, x, y, z);
  const shootingBrake = id === 12,
    spider = id === 13;
  const heavy = id >= 9 && id <= 11,
    suv = id === 7,
    sedan = id === 6,
    van = id === 9,
    truck = id === 10,
    bus = id === 11;
  const l = truck ? 4.35 : bus ? 5.15 : van ? 2.68 : 2.24;
  const w = heavy ? 1.15 : suv ? 0.99 : 0.97;
  const h = shootingBrake
    ? 1.49
    : spider
      ? 1.16
      : truck
        ? 3.65
        : bus
          ? 3.25
          : van
            ? 2.48
            : suv
              ? 1.87
              : sedan
                ? 1.55
                : [1.34, 1.29, 1.42, 1.22, 1.39, 1.26][id] || 1.33;
  if (heavy) {
    round(carbon, 0, 0.54, 0, w * 2, 0.65, l * 2);
    if (truck) {
      round(paint, 0, 2.17, 0.95, 2 * w, 2.94, l * 2 - 1.9);
      round(paint, 0, 1.55, -l + 0.89, 2 * w, 2.45, 1.78);
      round(glass, 0, 2, -l + 0.84, 2 * w + 0.02, 0.86, 1.7);
      for (let j = 0; j < 12; j++)
        box(g, rim, 0, 1 + j * 0.217, l + 0.01, w * 1.89, 0.03, 0.04);
    } else {
      round(paint, 0, h / 2 + 0.22, 0, w * 2, h - 0.44, l * 2, 0.18);
      round(
        glass,
        0,
        h * 0.72,
        0,
        w * 2 + 0.015,
        h * 0.34,
        l * 2 + 0.015,
        0.16,
      );
      for (let j = -l + 1; j < l; j += 1.6)
        box(g, carbon, 0, h * 0.72, j, w * 2 + 0.03, h * 0.36, 0.09);
    }
    box(g, rim, 0, h * 0.55, l + 0.02, 0.05, h * 0.8, 0.04);
    round(carbon, 0, 0.416, l + 0.025, 2.31, 0.176, 0.144);
    round(white, 0, 0.593, l + 0.105, 0.391, 0.113, 0.016);
    for (const s of [-1, 1]) {
      round(carbon, s * 0.973, 1.073, l + 0.023, 0.21, 0.81, 0.059);
      round(red, s * 0.973, 1.16, l + 0.062, 0.094, 0.452, 0.022);
      round(white, s * 0.973, 1.019, l + 0.079, 0.111, 0.047, 0.018);
      round(carbon, s * 1.23, h * 0.65, -l + 0.68, 0.194, 0.34, 0.17);
      round(red, s * 0.974, h - 0.136, l + 0.019, 0.196, 0.049, 0.057);
      round(rim, s * 0.478, h * 0.45, l + 0.028, 0.214, 0.044, 0.06);
      if (truck) {
        box(g, rim, s * 0.72, h * 0.562, l + 0.055, 0.033, h * 0.753, 0.028);
        box(g, red, s * 0.562, 0.46, l + 0.106, 0.723, 0.05, 0.02);
      }
      if (bus) {
        for (let j = 0; j < 4; j++)
          box(
            g,
            carbon,
            s * 0.527,
            1.24 + j * 0.092,
            l + 0.022,
            0.836,
            0.058,
            0.028,
          );
        round(carbon, 0, h - 0.28, l + 0.01, 1.36, 0.25, 0.06);
      }
    }
  } else {
    const belt = suv
      ? 1.24
      : sedan
        ? 1.12
        : shootingBrake
          ? 1.07
          : spider
            ? 0.955
            : 0.99;
    loft(g, paint, [
      [-2.28, 0.74, 0.21, 0.69],
      [-2.22, 0.91, 0.17, 0.8],
      [-2.02, 0.97, 0.16, 0.87],
      [-1.56, 1, 0.16, 0.96],
      [-1.21, 0.986, 0.16, 0.96],
      [-0.69, 0.95, 0.17, belt * 0.97],
      [0.36, 0.96, 0.17, belt],
      [1.23, 1.025, 0.17, belt + 0.065],
      [1.78, 1.02, 0.17, belt + 0.04],
      [2.13, 0.984, 0.19, belt],
      [2.24, 0.9, 0.25, belt - 0.07],
      [2.25, 0.85, 0.3, belt - 0.13],
    ]);
    const end = shootingBrake
        ? 2.16
        : spider
          ? 0.86
          : suv
            ? 2.12
            : id === 3
              ? 1.4
              : 1.74,
      roof = shootingBrake
        ? 1.86
        : spider
          ? 0.46
          : suv
            ? 1.69
            : sedan
              ? 0.94
              : id === 4
                ? 1.15
                : id === 1
                  ? 0.55
                  : 0.72;
    loft(g, glass, [
      [-1.21, 0.86, 0.87, 0.94],
      [-0.42, 0.814, 0.9, h - 0.06],
      [-0.16, 0.79, 0.91, h],
      [roof, 0.79, 0.91, h - 0.01],
      [end - 0.28, 0.875, 0.9, belt + 0.14],
      [end, 0.884, 0.9, belt],
    ]);
    if (id === 3 || id === 6) {
      for (const side of [-1, 1])
        round(carbon, side * 0.154, h + 0.02, 0.21, 0.2, 0.015, 0.78);
    }
    if (shootingBrake) {
      round(carbon, 0, h + 0.015, 2, 1.78, 0.074, 0.38);
      round(red, 0, h - 0.027, 2.1, 0.67, 0.025, 0.026);
      for (const s of [-1, 1]) {
        round(carbon, 0.59 * s, h + 0.037, 0.85, 0.065, 0.053, 1.84);
        round(paint, 0.83 * s, h - 0.236, 1.2, 0.064, 0.365, 0.097);
        round(rim, 0.968 * s, 0.866, 1, 0.045, 0.04, 0.21);
      }
    }
    if (spider) {
      round(carbon, 0, 1.046, 1.43, 1.41, 0.06, 1.32);
      for (let j = 0; j < 8; j++)
        round(rim, 0, 1.085, 1.03 + j * 0.122, 1.03 - j * 0.036, 0.021, 0.04);
      for (const s of [-1, 1]) {
        round(paint, s * 0.65, 1.11, 1.24, 0.225, 0.105, 1.61).rotation.x =
          0.068;
        round(carbon, s * 0.986, 0.538, 0.746, 0.075, 0.305, 0.465).rotation.x =
          0.24;
      }
      round(paint, 0, 1.055, 2.119, 1.9, 0.077, 0.17).rotation.x = -0.22;
    }
    round(
      spider || id === 5 ? carbon : paint,
      0,
      h - 0.016,
      (roof - 0.21) / 2,
      1.36,
      0.065,
      roof + 0.25,
    );
    for (const s of [-1, 1]) {
      const pillar = box(
        g,
        paint,
        0.73 * s,
        (h + belt) * 0.5,
        (roof + end) / 2,
        0.14,
        0.082,
        Math.hypot(end - roof, h - belt),
      );
      pillar.rotation.x = Math.atan2(h - belt, end - roof);
      round(carbon, s * 0.978, 0.205, 0, 0.108, 0.15, 3.1);
      round(paint, s * 1.03, belt + 0.04, -0.64, 0.29, 0.13, 0.21);
      round(glass, s * 1.05, belt + 0.04, -0.532, 0.19, 0.094, 0.02);
      box(g, carbon, 0.84 * s, 1.06, 0.2, 0.045, 0.29, 0.09);
      round(rim, 0.966 * s, 0.858, 0.41, 0.04, 0.04, 0.21);
      round(white, s * 0.66, 0.67, -2.23, 0.43, 0.065, 0.065);
      for (const axle of [-1, 1]) {
        const z = axle * l * 0.647;
        add(
          g,
          new T.CylinderGeometry(0.386, 0.386, 0.052, 24),
          rubber,
          s * 1.01,
          0.36,
          z,
        ).rotation.z = Math.PI / 2;
        const arch = add(
          g,
          new T.TorusGeometry(0.395, 0.033, 5, 18, Math.PI),
          paint,
          s * 1.03,
          0.36,
          z,
        );
        arch.rotation.y = Math.PI / 2;
      }
      if (id === 1 || id === 5)
        round(carbon, s * 0.976, 0.475, 0.87, 0.1, 0.31, 0.23).rotation.x =
          0.33;
    }
    // Split rear valance, side ducts and recessed reflectors.
    for (const sign of [-1, 1]) {
      round(carbon, sign * 0.756, 0.586, 2.249, 0.29, 0.138, 0.038, 0.022);
      for (let rib = 0; rib < 3; rib++) {
        box(
          g,
          rim,
          sign * 0.746,
          0.542 + rib * 0.042,
          2.27,
          0.243,
          0.009,
          0.014,
        );
      }
      round(red, sign * 0.798, 0.454, 2.293, 0.154, 0.022, 0.016, 0.008);
      round(carbon, sign * 0.91, 0.387, 2.156, 0.063, 0.236, 0.152, 0.024);
      round(carbon, sign * 0.939, 0.436, 0.018, 0.035, 0.092, 1.84, 0.018);
      round(carbon, sign * 0.75, 0.467, -2.227, 0.336, 0.242, 0.078);
      round(carbon, sign * 0.665, 0.675, -2.225, 0.545, 0.147, 0.067);
      for (let drl = 0; drl < 3; drl++)
        round(
          white,
          sign * (0.48 + drl * 0.135),
          0.68,
          -2.27,
          0.1,
          0.036,
          0.018,
          0.008,
        );
      if (!spider) {
        round(
          carbon,
          sign * 0.741,
          h - 0.045,
          roof * 0.38,
          0.048,
          0.036,
          roof + 0.066,
        );
        // Fine heater wires follow the slope of the rear glass.
        for (let j = 1; sign === 1 && j < 8; j++) {
          const q = j / 8;
          box(
            g,
            carbon,
            0,
            h - 0.006 + (belt + 0.14 - h + 0.01) * q,
            roof + (end - 0.28 - roof) * q,
            0.98,
            0.007,
            0.006,
          );
        }
      }
    }
    if (!spider) {
      round(
        carbon,
        0,
        h + 0.014,
        roof - 0.19,
        0.052,
        0.076,
        0.16,
        0.024,
      ).rotation.x = -0.26;
      round(red, 0, belt + 0.086, end - 0.025, 0.57, 0.021, 0.045, 0.01);
    }
    round(carbon, 0, 0.43, -2.25, 1.51, 0.34, 0.08);
    round(carbon, 0, 0.34, 2.205, 1.82, 0.319, 0.17, 0.07);
    round(carbon, 0, 0.18, 2.14, 1.9, 0.082, 0.35);
    for (let j = -2; j <= 2; j++) {
      const x = spider
        ? (j < 0 ? -1 : 1) * (0.35 + Math.abs(j) * 0.15)
        : j * 0.172;
      box(g, carbon, x, 0.182, 2.232, 0.032, 0.166, 0.31).rotation.x = -0.23;
      box(g, rim, x, 0.18, 2.384, 0.012, 0.126, 0.008).rotation.x = -0.23;
    }
    for (const s of [-1, 1])
      for (const p of spider
        ? [0.106]
        : id === 1 || shootingBrake
          ? [0.667]
          : [0.56, 0.748]) {
        add(
          g,
          new T.CylinderGeometry(0.09, 0.09, 0.16, 16),
          rim,
          s * p,
          0.306,
          2.265,
        ).rotation.x = Math.PI / 2;
        add(
          g,
          new T.CylinderGeometry(0.071, 0.071, 0.17, 16),
          rubber,
          s * p,
          0.306,
          2.268,
        ).rotation.x = Math.PI / 2;
      }
    if ([0, 2, 3, 5].includes(id)) {
      const high = id === 3 || id === 5;
      for (const s of [-1, 1]) {
        box(
          g,
          carbon,
          s * 0.61,
          1.075 + (high ? 0.09 : 0),
          1.92,
          0.056,
          high ? 0.33 : 0.18,
          0.19,
        ).rotation.x = 0.31;
        if (high) box(g, carbon, s * 1.01, 1.25, 1.97, 0.042, 0.17, 0.36);
      }
      round(
        carbon,
        0,
        high ? 1.26 : 1.15,
        1.96,
        high ? 2.08 : 1.85,
        0.057,
        0.253,
      ).rotation.x = -0.09;
    }
  }
  const z = heavy ? l + 0.05 : 2.245,
    y = heavy ? 0.81 : suv ? 1 : 0.796;
  round(carbon, 0, y, z, w * 1.84, 0.181, 0.083);
  for (const s of [-1, 1]) {
    if (shootingBrake) {
      round(red, 0.45 * s, y + 0.022, z + 0.056, 0.87, 0.037, 0.039);
      round(red, 0.837 * s, y, z + 0.055, 0.074, 0.134, 0.05);
      continue;
    }
    if (spider) {
      for (let j = 0; j < 5; j++)
        round(
          red,
          s * (0.39 + j * 0.113),
          y,
          z + 0.055,
          0.058,
          0.123,
          0.047,
        ).rotation.z = -s * 0.43;
      continue;
    }
    if (id === 1 || id === 5) {
      for (let j = 0; j < (id === 1 ? 2 : 1); j++)
        round(
          red,
          s * 0.464,
          y + 0.024 - j * 0.064,
          z + 0.053,
          0.893,
          0.029,
          0.032,
          0.01,
        );
      round(
        red,
        s * 0.86,
        y - 0.01,
        z + 0.06,
        0.036,
        0.119,
        0.032,
        0.01,
      ).rotation.z = s * 0.24;
      continue;
    }
    if (id === 2 || id === 4 || id === 6) {
      for (const offs of [0.55, 0.79])
        add(
          g,
          new T.TorusGeometry(0.061, 0.016, 6, 18),
          red,
          s * offs,
          y,
          z + 0.063,
        );
      continue;
    }
    round(
      red,
      s * w * 0.633,
      y + 0.02,
      z + 0.051,
      0.62,
      0.033,
      0.04,
    ).rotation.z = s * 0.08;
    round(
      red,
      s * w * 0.71,
      y - 0.042,
      z + 0.051,
      0.45,
      0.026,
      0.04,
    ).rotation.z = s * 0.025;
    for (let i = 0; i < 3; i++)
      box(
        g,
        red,
        s * (w * 0.91 - 0.057 * i),
        y + 0.02,
        z + 0.057,
        0.025,
        0.105,
        0.025,
      ).rotation.z = -s * 0.41;
  }
  round(carbon, 0, y - 0.206, z + 0.015, 0.504, 0.18, 0.05);
  box(g, rim, 0, y, z + 0.06, 0.101, 0.04, 0.03);
  batch(g);
  g.name = "shell";
  car.add(g);
  for (const s of [-1, 1])
    for (const axle of [-1, 1]) {
      const wh = wheel.clone();
      wh.name = axle < 0 ? "front" : "back";
      wh.position.set(s * (heavy ? w - 0.124 : 0.92), 0.361, axle * l * 0.647);
      if (heavy) {
        wh.scale.setScalar(1.19);
        wh.position.y = 0.43;
      }
      car.add(wh);
    }
  car.name = "car" + id;
  return car;
}
const fleet = new T.Group();
for (let i = 0; i < 14; i++) fleet.add(make(i));
await save(fleet, "fleet");
