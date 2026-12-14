// Offline conversion of ollitei's Sketchfab GLB. See ASSET_CREDITS.md.
import assert from "node:assert/strict";
import { NodeIO } from "@gltf-transform/core";
import {
  ALL_EXTENSIONS,
  EXTTextureWebP,
  KHRMaterialsClearcoat,
} from "@gltf-transform/extensions";
import {
  compactPrimitive,
  getBounds,
  meshopt,
  prune,
  transformMesh,
} from "@gltf-transform/functions";
import { MeshoptEncoder } from "meshoptimizer";
import sharp from "sharp";
import { Matrix4, Vector3 } from "three";

await MeshoptEncoder.ready;
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ "meshopt.encoder": MeshoptEncoder });
assert(
  process.argv[2],
  "Pass the original V12 Goblin GLB as the first argument",
);
const doc = await io.read(process.argv[2]),
  root = doc.getRoot();
const credit = root.getAsset().extras;
assert(
  credit?.source?.endsWith("0a20e49ad5774d778567cb5c3f345786") &&
    credit.license.startsWith("CC-BY-4.0 "),
);
const nodes = root.listNodes();
const byName = (name) => nodes.find((n) => n.getName() === name);
const body = byName("car_body_car_body_0");
const textures = root.listTextures();
assert.deepEqual(textures[4].getSize(), [4096, 2048]);
const paint = doc
  .createMaterial("paint")
  .setMetallicFactor(0.54)
  .setRoughnessFactor(0.26);
const clear = doc.createExtension(KHRMaterialsClearcoat);
paint.setExtension(
  "KHR_materials_clearcoat",
  clear
    .createClearcoat()
    .setClearcoatFactor(0.95)
    .setClearcoatRoughnessFactor(0.14),
);
const [rubber, trim, glass] = root.listMaterials();
const raw = (t) => sharp(t.getImage()).raw().toBuffer();
const spec = await raw(textures[4]),
  base = await raw(textures[3]);
// The original green specular atlas identifies the body panels. Separate
// their faces so the garage tint doesn't recolour badges, wheels or lamps.
const mesh = body.getMesh(),
  prim = mesh.listPrimitives()[0];
const uv = prim.getAttribute("TEXCOORD_0").getArray(),
  indices = prim.getIndices().getArray();
const panels = [],
  details = [];
for (let i = 0; i < indices.length; i += 3) {
  const a = indices[i] * 2,
    b = indices[i + 1] * 2,
    c = indices[i + 2] * 2;
  const x = Math.floor(((uv[a] + uv[b] + uv[c]) * 4096) / 3);
  const y = Math.floor(((uv[a + 1] + uv[b + 1] + uv[c + 1]) * 2048) / 3);
  const j = 4 * (y * 4096 + x);
  const green = spec[j + 1] > 1.2 * Math.max(spec[j], spec[j + 2]);
  (green ? panels : details).push(a / 2, b / 2, c / 2);
}
assert(panels.length > 60000 && details.length > 50000);
const panel = prim.clone().setMaterial(paint);
mesh.addPrimitive(panel);
for (const [part, data] of [
  [prim, details],
  [panel, panels],
]) {
  part.setIndices(
    doc.createAccessor().setType("SCALAR").setArray(new Uint16Array(data)),
  );
  compactPrimitive(part);
}
// Convert the model's specular/glossiness values into packed roughness
// and metalness, keeping the original albedo, tyre normals and baked AO.
doc.createExtension(EXTTextureWebP).setRequired(true);
async function webp(image, width, quality = 92) {
  const bytes = await image
    .resize(width)
    .webp({ quality, effort: 5 })
    .toBuffer();
  return doc.createTexture().setImage(bytes).setMimeType("image/webp");
}
const rgb = (bytes) =>
  sharp(bytes, { raw: { width: 4096, height: 2048, channels: 3 } });
const mr = Buffer.alloc(base.length),
  lights = Buffer.alloc(base.length);
for (let i = 0, j = 0; i < base.length; i += 3, j += 4) {
  const s = Math.max(spec[j], spec[j + 1], spec[j + 2]);
  mr[i + 1] = Math.max(39, 255 - spec[j + 3]);
  mr[i + 2] = Math.min(240, s * 2);
  const x = (i / 3) % 4096,
    y = Math.floor(i / 3 / 4096);
  // The reflective lens has a white specular layer over red diodes.
  if (
    x > 2450 &&
    x < 3370 &&
    y > 1210 &&
    y < 1340 &&
    base[i] > base[i + 1] * 1.6
  ) {
    lights[i] = Math.min(255, base[i] * 1.6);
    lights[i + 1] = base[i] * 0.14;
    lights[i + 2] = base[i] * 0.12;
    mr[i + 2] = 40;
  } else
    for (let k = 0; k < 3; k++)
      base[i + k] = Math.max(base[i + k], spec[j + k] * 0.87);
}
assert(
  lights.some((v) => v > 180),
  "Expected illuminated rear lenses",
);
const ao = await webp(sharp(textures[5].getImage()).extractChannel(0), 2048);
paint.setOcclusionTexture(ao);
trim
  .setBaseColorTexture(await webp(rgb(base), 2048, 95))
  .setMetallicRoughnessTexture(await webp(rgb(mr), 2048))
  .setOcclusionTexture(ao)
  .setEmissiveTexture(await webp(rgb(lights), 1024))
  .setEmissiveFactor([1, 0.35, 0.32]);
rubber
  .setBaseColorFactor([0.018, 0.019, 0.023, 1])
  .setMetallicFactor(0.03)
  .setRoughnessFactor(0.77)
  .setNormalTexture(await webp(sharp(textures[1].getImage()), 1024, 96))
  .setOcclusionTexture(
    await webp(sharp(textures[2].getImage()).extractChannel(0), 1024),
  );
glass
  .setBaseColorFactor([0.011, 0.033, 0.042, 0.78])
  .setMetallicFactor(0.3)
  .setRoughnessFactor(0.12);
root
  .listExtensionsUsed()
  .find((e) => e.extensionName === "KHR_materials_pbrSpecularGlossiness")
  .dispose();

// Retain world-space wheel centres and bake the original FBX transforms.
// Replace the duplicate coat surface with a physical clearcoat, and the
// baked ground plane with GAPLINE's shared contact shadow.
const { min, max } = getBounds(body);
const ground = Math.min(
  ...nodes
    .filter((n) => n.getName().endsWith("_car_tire_0"))
    .map((n) => getBounds(n).min[1]),
);
const scale = 4.5 / (max[2] - min[2]);
const norm = new Matrix4()
  .makeScale(scale, scale, scale)
  .multiply(
    new Matrix4().makeTranslation(
      -(min[0] + max[0]) / 2,
      -ground,
      -(min[2] + max[2]) / 2,
    ),
  );
const scene = root.listScenes()[0],
  vehicle = doc.createNode("car14"),
  shell = doc.createNode("shell");
vehicle.addChild(shell);
function attach(parent, node, pivot = new Vector3()) {
  const matrix = new Matrix4()
    .makeTranslation(-pivot.x, -pivot.y, -pivot.z)
    .multiply(norm)
    .multiply(new Matrix4().fromArray(node.getWorldMatrix()));
  const part = node.getMesh();
  transformMesh(part, matrix.toArray());
  for (const p of part.listPrimitives())
    for (const key of ["TEXCOORD_1", "TEXCOORD_2"]) p.setAttribute(key, null);
  parent.addChild(doc.createNode(node.getName()).setMesh(part));
}
attach(shell, body);
// Use a clearer lens for the light clusters than the dark cabin glazing.
const glazing = byName("car_glass_car_glass_0");
attach(shell, glazing);
const glassMesh = glazing.getMesh(),
  pane = glassMesh.listPrimitives()[0];
const lens = pane
  .clone()
  .setMaterial(
    glass
      .clone()
      .setName("lens")
      .setBaseColorFactor([0.1, 0.07, 0.065, 0.18])
      .setRoughnessFactor(0.17),
  );
const lensIndices = [],
  windows = [],
  panePositions = pane.getAttribute("POSITION").getArray(),
  paneIndices = pane.getIndices().getArray();
for (let i = 0; i < paneIndices.length; i += 3) {
  const a = paneIndices[i],
    b = paneIndices[i + 1],
    c = paneIndices[i + 2];
  const z =
    (panePositions[3 * a + 2] +
      panePositions[3 * b + 2] +
      panePositions[3 * c + 2]) /
    3;
  const target = Math.abs(z) > 1.5 ? lensIndices : windows;
  target.push(a, b, c);
}
assert(lensIndices.length && windows.length);
glassMesh.addPrimitive(lens);
for (const [part, data] of [
  [lens, lensIndices],
  [pane, windows],
]) {
  part.setIndices(
    doc.createAccessor().setType("SCALAR").setArray(new Uint16Array(data)),
  );
  compactPrimitive(part);
}
for (const side of ["FL", "BL", "FR", "BR"]) {
  const pivot = new Vector3(
    ...byName("bone_rotation_" + side).getWorldTranslation(),
  ).applyMatrix4(norm);
  const wheel = doc
    .createNode("steer_" + side)
    .setTranslation(pivot.toArray())
    .setExtras({ radius: pivot.y });
  const spin = doc.createNode("spin_" + side);
  wheel.addChild(spin);
  vehicle.addChild(wheel);
  for (const n of nodes)
    if (n.getMesh()) {
      if (n.getName().startsWith("car_wheel_" + side + "_"))
        attach(spin, n, pivot);
      if (n.getName().startsWith("car_brake_" + side + "_"))
        attach(wheel, n, pivot);
    }
}
scene.listChildren().forEach((child) => scene.removeChild(child));
scene.addChild(vehicle);
root.setExtras({
  ...credit,
  changes:
    "GAPLINE scale, wheel pivots, PBR conversion, paint and lamp separation, WebP and Meshopt compression.",
});
await doc.transform(
  prune({ keepSolidTextures: true }),
  meshopt({
    encoder: MeshoptEncoder,
    level: "medium",
    quantizePosition: 15,
    quantizeNormal: 12,
    quantizeTexcoord: 14,
  }),
);
console.log(
  getBounds(vehicle),
  vehicle.listChildren().map((n) => [n.getName(), n.getTranslation()]),
);
await io.write("public/v12-goblin.glb", doc);
