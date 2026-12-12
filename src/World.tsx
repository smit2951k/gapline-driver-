import { sendRoom, stream, raceOnline } from "./network";
import type { Member } from "./protocol";
import { paint } from "./sim";
import { Cockpit } from "./Cockpit";
import { Mirror } from "./Mirror";
import { driveInput } from "./input";
import { audio } from "./audio";
import { trafficModels } from "./traffic";
import { Canvas, useFrame } from "@react-three/fiber";
import { useGLTF, useTexture } from "@react-three/drei";
import { useMemo, useRef } from "react";
import * as T from "three";
import { center, heading } from "./tracks";
import { road, glow, canvasMap } from "./road";
import { Race, step, clamp, models, ghostFrame, type Ghost } from "./sim";
import { useGame, result } from "./store";
type Props = { race: Race | null; garage?: boolean; id: number; color: string };
function playerModel(source: T.Group, index: number, color: string) {
  const vehicle = source.getObjectByName("car" + models[index])!.clone();
  const shell = vehicle.children[0];
  shell.traverse((o) => {
    if (o instanceof T.Mesh && o.material.name === "paint") {
      o.material = o.material.clone();
      o.material.color.set(color);
    }
  });
  const plate = canvasMap(256, 80, (c) => {
    c.fillStyle = "#13111d";
    c.fillRect(0, 0, 256, 80);
    c.font = "bold italic 46px Arial";
    c.textAlign = "center";
    c.fillStyle = "white";
    c.fillText("GAPLINE", 128, 56);
  });
  const badge = new T.Mesh(
    new T.PlaneGeometry(0.46, 0.15),
    new T.MeshBasicMaterial({ map: plate }),
  );
  badge.position.set(0, 0.59, 2.29);
  shell.add(badge);
  const led = new T.MeshBasicMaterial({
    map: glow(),
    transparent: true,
    blending: T.AdditiveBlending,
    color: 0xff1528,
    depthWrite: false,
  });
  for (const s of [-1, 1]) {
    const beam = new T.Mesh(new T.PlaneGeometry(1.46, 0.55), led);
    beam.position.set(0.64 * s, 0.81, 2.33);
    shell.add(beam);
    const pool = new T.Mesh(
      new T.PlaneGeometry(1.2, 3.7).rotateX(-Math.PI / 2),
      led,
    );
    pool.position.set(0.64 * s, 0.06, 2.68);
    vehicle.add(pool);
  }
  const skid = new T.MeshBasicMaterial({
    color: 0x090911,
    map: glow(),
    transparent: true,
    depthWrite: false,
    opacity: 0,
  });
  for (const s of [-1, 1]) {
    const mark = new T.Mesh(
      new T.PlaneGeometry(0.56, 8).rotateX(-Math.PI / 2),
      skid,
    );
    mark.position.set(0.89 * s, 0.047, 4.25);
    vehicle.add(mark);
  }
  const shadow = new T.Mesh(
    new T.PlaneGeometry(3.8, 7.2).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({
      color: 0,
      transparent: true,
      map: glow(),
      opacity: 1.8,
      depthWrite: false,
    }),
  );
  shadow.position.y = 0.045;
  vehicle.add(shadow);
  return { vehicle, shell, led, skid, wheels: vehicle.children.slice(1, 5) };
}
function PersonalBest({
  ghost,
  r,
  fleet,
}: {
  ghost: Ghost;
  r: Race;
  fleet: T.Group;
}) {
  const model = useMemo(() => {
    const car = fleet.getObjectByName("car" + models[ghost.car])!.clone();
    const mat = new T.MeshBasicMaterial({
      color: 0x76e5ff,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
    });
    car.traverse((o) => {
      if (o instanceof T.Mesh) o.material = mat;
    });
    return { car, mat };
  }, [fleet, ghost]);
  useFrame(() => {
    const pos = ghostFrame(ghost, r.time);
    const { car, mat } = model;
    if (!pos) {
      car.visible = false;
      return;
    }
    const gap = pos.d - r.d;
    const fade = clamp((Math.hypot(gap, (pos.x - r.x) * 1.7) - 1) / 3, 0, 1);
    car.visible = fade > 0 && gap > -45 && gap < 200;
    mat.opacity = fade * 0.36;
    car.position.set(center(pos.d, r.track) + pos.x, 0, -pos.d);
    car.rotation.y = heading(pos.d, r.track);
  });
  return <primitive object={model.car} />;
}
function Rival({ user, r, fleet }: { user: Member; r: Race; fleet: T.Group }) {
  const car = useMemo(() => {
    const vehicle = fleet.getObjectByName("car" + models[user.car])!.clone();
    vehicle.traverse((o) => {
      if (o instanceof T.Mesh && o.material.name === "paint") {
        o.material = o.material.clone();
        o.material.color.set(paint[user.color]);
      }
    });
    const shadow = new T.Mesh(
      new T.PlaneGeometry(3.8, 7.2).rotateX(-Math.PI / 2),
      new T.MeshBasicMaterial({
        color: 0,
        transparent: true,
        map: glow(),
        opacity: 1.8,
        depthWrite: false,
      }),
    );
    shadow.position.y = 0.045;
    vehicle.add(shadow);
    return vehicle;
  }, [fleet, user.car, user.color]);
  useFrame((_, dt) => {
    const f = stream.frame;
    const rival = f?.board.find((d) => d.id === user.id);
    if (
      !rival ||
      user.id === f?.watch ||
      (rival.status !== "running" && rival.status !== "count")
    ) {
      car.visible = false;
      return;
    }
    const rivalD = rival.d + rival.v * stream.elapsed;
    const rivalX = clamp(rival.x + rival.vx * stream.elapsed, -7.65, 7.65);
    const gap = rivalD - r.d;
    const overlap = Math.hypot(gap, (rivalX - r.x) * 2) < 1.8;
    const smooth = car.visible ? 1 - Math.exp(-dt * 32) : 1;
    car.visible = !overlap && gap > -55 && gap < 225;
    if (!car.visible) return;
    car.position.x +=
      (center(rivalD, r.track) + rivalX - car.position.x) * smooth;
    car.position.z += (-rivalD - car.position.z) * smooth;
    car.rotation.y = heading(rivalD, r.track) - rival.vx * 0.012;
    car.children[0].rotation.z = -rival.vx * 0.004;
    for (let i = 1; i <= 4; i++) {
      const wheel = car.children[i];
      if (!wheel) continue;
      wheel.rotation.order = "YXZ";
      wheel.rotation.x = -rivalD / 0.36;
      wheel.rotation.y = i % 2 === 1 ? -rival.vx * 0.027 : 0;
    }
  });
  return <primitive object={car} />;
}
function Course({ race: r, color }: { race: Race; color: string }) {
  const room = useGame((s) => s.room);
  const cockpit = useGame((s) => s.save.cockpit);
  const adapt = useRef({ elapsed: 0, frames: 0 });
  const { night, region } = r.track;
  const [atlas, fir] = useTexture(
    [3, 6, 8, 9].includes(region)
      ? [r.track.sky, "/roadside.png"]
      : night || region === 4
        ? [r.track.sky]
        : [r.track.sky, "/fir.png"],
  );
  const [pine, lamp, fleet] = useGLTF(["/pine.glb", "/lamp.glb", "/fleet.glb"]);
  const sky = useMemo(() => {
    if (region < 2) return atlas;
    const tile = (region - 2) % 4,
      image = atlas.image as HTMLImageElement;
    const w = Math.floor(image.width / 2),
      h = Math.floor(image.height / 2);
    return canvasMap(w, h, (c) =>
      c.drawImage(
        image,
        (tile % 2) * w + 3,
        Math.floor(tile / 2) * h + 3,
        w - 6,
        h - 6,
        0,
        0,
        w,
        h,
      ),
    );
  }, [region, atlas]);
  sky.colorSpace = T.SRGBColorSpace;
  const env = useMemo(() => {
    const t = sky.clone();
    t.mapping = T.EquirectangularReflectionMapping;
    t.needsUpdate = true;
    return t;
  }, [sky]);
  const traffic = useMemo(() => trafficModels(fleet.scene), [fleet]);
  const course = useMemo(
    () =>
      road(
        pine.scene,
        lamp.scene,
        fir ?? sky,
        r.mode === "Endless Highway",
        r.track,
      ),
    [pine, lamp, fir, sky, r.mode, r.track],
  );
  const player = useMemo(
    () => playerModel(fleet.scene, r.car, color),
    [fleet, r.car, color],
  );
  const sun = useRef<T.DirectionalLight>(null!);
  const skyMesh = useRef<T.Mesh>(null!);
  const chase = useRef(2),
    bank = useRef(0);
  useFrame(({ camera, size, setDpr, viewport }, dt) => {
    const {
      page,
      ready,
      save: { cockpit: cameraIn, motion, quality },
    } = useGame.getState();
    const paused = page !== "race" || !ready;
    if (!ready) {
      bank.current = 0;
      chase.current = 2;
      useGame.setState({ ready: true });
      if (room) sendRoom({ type: "ready" });
    }
    const a = adapt.current;
    a.elapsed += dt;
    a.frames++;
    if (a.elapsed > 2) {
      const fps = a.frames / a.elapsed;
      const target =
        quality === "Low"
          ? 0.75
          : quality === "High"
            ? Math.min(2, devicePixelRatio)
            : clamp(
                viewport.dpr + (fps < 42 ? -0.25 : fps > 57 ? 0.1 : 0),
                0.7,
                Math.min(1.5, devicePixelRatio),
              );
      if (viewport.dpr !== target) setDpr(target);
      a.elapsed = a.frames = 0;
    }
    const cam = camera as T.PerspectiveCamera;
    if (room) {
      raceOnline(r, driveInput(r), dt);
      if (!paused) audio(r);
    } else if (!paused) {
      bank.current += Math.min(0.15, dt);
      const input = driveInput(r);
      while (bank.current >= step) {
        r.tick(input);
        bank.current -= step;
      }
      audio(r);
    }
    if (!room && (r.status === "won" || r.status === "crash")) result();
    const { vehicle, shell, wheels, led, skid } = player;
    skid.opacity = r.braking && r.v > 12 ? 0.56 : 0;
    course.move(r.d);
    traffic.move(r);
    const bend = center(r.d, r.track),
      yaw = heading(r.d, r.track);
    vehicle.position.set(bend + r.x, 0, -r.d);
    const d = r.d % r.track.length;
    let cover = Infinity;
    for (const tunnel of r.track.tunnels)
      cover = Math.min(cover, Math.abs(d - tunnel));
    sun.current.intensity =
      0.18 + (night ? 0.54 : 2.02) * clamp((cover - 76) / 10, 0, 1);
    vehicle.visible =
      !cameraIn &&
      (r.grace <= 0 || r.recover > 0 || Math.floor(r.grace * 12) % 2 === 0);
    vehicle.rotation.y = yaw - r.vx * 0.012;
    shell.rotation.z = -r.vx * 0.004;
    shell.rotation.x = r.braking ? 0.022 : 0;
    led.opacity = r.braking ? 1.4 : 0.63;
    wheels.forEach((wheel, i) => {
      wheel.rotation.order = "YXZ";
      wheel.rotation.x = -r.d / 0.36;
      wheel.rotation.y = i % 2 === 0 ? -r.vx * 0.027 : 0;
    });
    const aspect = size.width / size.height;
    chase.current += (r.x - chase.current) * (1 - Math.exp(-12 * dt));
    const fov =
      (cameraIn ? 66 : 54) +
      (motion ? r.v * 0.151 : 4) +
      clamp((1.3 - aspect) * 18, 0, 18);
    if (cam.fov !== fov) {
      cam.fov = fov;
      cam.updateProjectionMatrix();
    }
    const back = cameraIn ? -0.21 : 6.1 + Math.max(0, 1 - aspect) * 2.5;
    cam.position.set(
      bend + (cameraIn ? r.x - 0.18 : chase.current) + back * Math.sin(yaw),
      cameraIn ? 1.34 : 2.47,
      -r.d + back * Math.cos(yaw),
    );
    cam.rotation.order = "YXZ";
    cam.rotation.set(
      cameraIn ? -0.048 : -0.18,
      yaw - r.vx * (cameraIn ? 0.005 : 0.0035),
      motion ? r.vx * 0.0018 : 0,
    );
    skyMesh.current.position.set(
      0,
      [143, 208, 65, 65, 201, 200, 99, 293, 150, 180][region],
      -r.d - 600,
    );
    skyMesh.current.scale.x = Math.max(1.1, aspect * 0.72);
    skyMesh.current.scale.y = Math.max(1, (fov - 72) * 0.028 + 1);
  });
  return (
    <>
      {room?.members
        .filter((m) => !m.passenger)
        .map((m) => (
          <Rival key={m.id} user={m} r={r} fleet={fleet.scene} />
        ))}
      {r.ghost && <PersonalBest ghost={r.ghost} r={r} fleet={fleet.scene} />}
      {night && <Headlights race={r} />}
      {cockpit && (
        <>
          <Mirror race={r} sky={sky} />
          <Cockpit race={r} color={color} />
        </>
      )}
      <primitive object={course.root} />
      <primitive object={traffic.group} />
      <primitive object={player.vehicle} />
      <mesh ref={skyMesh}>
        <planeGeometry args={[1900, 940]} />
        <meshBasicMaterial map={sky} fog={false} />
      </mesh>
      <primitive object={env} attach="environment" />
      <fogExp2
        attach="fog"
        args={[
          [
            "#e2adb2",
            "#13203e",
            "#b5d6ef",
            "#e1a477",
            "#a6dbee",
            "#16364b",
            "#f5b470",
            "#52607a",
            "#f4b8c4",
            "#6c222d",
          ][region],
          night ? 0.006 : 0.0065,
        ]}
      />
      <hemisphereLight
        args={
          night ? ["#b2cbff", "#6d5396", 1.1] : ["#fff1ff", "#766c97", 1.55]
        }
      />
      <directionalLight
        ref={sun}
        position={[50, 40, -80]}
        intensity={2.2}
        color={
          [
            "#ffd1ac",
            "#98baff",
            "#d3edff",
            "#ffdb95",
            "#fffdea",
            "#81f4ff",
            "#ffb768",
            "#a3c1f3",
            "#ffdadc",
            "#ff8163",
          ][region]
        }
      />
    </>
  );
}
function Headlights({ race: r }: { race: Race }) {
  const ref = useRef<T.SpotLight>(null!);
  const target = useMemo(() => new T.Object3D(), []);
  useFrame(() => {
    ref.current.position.set(center(r.d + 2.4, r.track) + r.x, 0.8, -r.d - 2.4);
    target.position.set(center(r.d + 14, r.track) + r.x, 0, -r.d - 14);
  });
  return (
    <>
      <primitive object={target} />
      <spotLight
        ref={ref}
        target={target}
        color="#d6e9ff"
        intensity={100}
        distance={43}
        decay={1.25}
        angle={0.51}
        penumbra={0.84}
      />
    </>
  );
}
function Showcase({ color, id }: Props) {
  const fleet = useGLTF("/fleet.glb"),
    sky = useTexture("/sky.png");
  const player = useMemo(
    () => playerModel(fleet.scene, id, color),
    [fleet, color, id],
  );
  const env = useMemo(() => {
    const t = sky.clone();
    t.colorSpace = T.SRGBColorSpace;
    t.mapping = T.EquirectangularReflectionMapping;
    t.needsUpdate = true;
    return t;
  }, [sky]);
  player.led.opacity = 0.1;
  useFrame(({ camera, size }) => {
    camera.position
      .set(4.8, 2.32, 5.9)
      .multiplyScalar(Math.max(1, (1.9 * size.height) / size.width));
    camera.lookAt(0, 0.73, 0);
  });
  return (
    <>
      <primitive object={env} attach="environment" />
      <primitive object={player.vehicle} />
      <hemisphereLight intensity={2.2} />
      <directionalLight position={[4, 5, 2]} intensity={3} />
    </>
  );
}
export default function World(props: Props) {
  const page = useGame((s) => s.page);
  return (
    <div style={{ position: "absolute", inset: 0 }}>
      <Canvas
        flat
        frameloop={page === "race" ? "always" : "demand"}
        dpr={[1, 1.5]}
        camera={{ fov: props.garage ? 26 : 62, far: 1200, near: 0.08 }}
      >
        {props.race ? (
          <Course race={props.race} color={props.color} />
        ) : (
          <Showcase key={props.id + props.color} {...props} />
        )}
      </Canvas>
    </div>
  );
}
