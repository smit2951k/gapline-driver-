import { writeFileSync } from "node:fs";
const hz = 24000;
function sound(file, seconds, sample) {
  const n = Math.round(seconds * hz);
  const b = Buffer.alloc(44 + n * 2);
  b.write("RIFF");
  b.writeUInt32LE(b.length - 8, 4);
  b.write("WAVEfmt ", 8);
  b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20);
  b.writeUInt16LE(1, 22);
  b.writeUInt32LE(hz, 24);
  b.writeUInt32LE(hz * 2, 28);
  b.writeUInt16LE(2, 32);
  b.writeUInt16LE(16, 34);
  b.write("data", 36);
  b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++)
    b.writeInt16LE(32000 * Math.tanh(sample(i / hz, i / n)), 44 + i * 2);
  writeFileSync("public/" + file + ".wav", b);
}
const sin = (f) => Math.sin(2 * Math.PI * f);
let low = 0,
  slow = 0;
function noise() {
  low = low * 0.78 + (Math.random() - 0.5) * 0.22;
  slow = slow * 0.965 + 0.035 * low;
  return low + slow * 5;
}
sound("motor", 2, (t) => {
  const p = 48 * t + 0.023 * sin(6 * t) + 0.013 * sin(16 * t);
  return (
    (0.42 * sin(p) +
      0.31 * sin(p * 2) +
      0.24 * sin(p * 3) +
      0.18 * sin(p * 4) +
      0.11 * sin(p * 6) +
      0.08 * sin(p * 10) +
      0.06 * sin(p * 15)) *
      (0.79 + 0.2 * sin(12 * t)) +
    0.34 * noise()
  );
});
sound("wind", 3, () => noise());
sound(
  "pass",
  0.75,
  (t, x) =>
    sin(0.5 * x) ** 4 * (1.8 * noise() + 0.17 * sin(166 * t - 64 * t * t)),
);
sound(
  "brake",
  1,
  (t) =>
    0.5 * noise() + 0.24 * sin(870 * t + sin(20 * t)) + 0.1 * sin(1040 * t),
);
sound(
  "hit",
  1,
  (t, x) =>
    (noise() * 7 + sin(73 * t - 28 * t * t) * 0.85 + Math.random() - 0.5) *
    Math.exp(-6 * x),
);
sound("beep", 0.19, (t, x) => sin(550 * t) * 0.4 * sin(0.5 * x));
sound(
  "finish",
  1.6,
  (t, x) =>
    (sin(440 * t) + sin(554 * t) + sin(659 * t) + sin(880 * t)) *
    0.25 *
    Math.exp(-3 * x),
);
