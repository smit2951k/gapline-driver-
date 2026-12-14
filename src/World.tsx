import { sendRoom, stream, raceOnline } from "./network";
import type { Member } from "./protocol";
import { paint, goblinId } from "./sim";
import { Cockpit } from "./Cockpit";
import { Mirror } from "./Mirror";
import { driveInput } from "./input";
import { audio } from "./audio";
import { trafficModels } from "./traffic";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useGLTF, useTexture } from "@react-three/drei";
import { useMemo, useRef, useEffect, useLayoutEffect } from "react";
import * as T from "three";
import { center, heading } from "./tracks";
import { road, glow, canvasMap } from "./road";
import { Race, step, clamp, models, ghostFrame, type Ghost } from "./sim";
import { useGame, result } from "./store";
type Props = { race: Race | null; garage?: boolean; id: number; color: string };
// One model lookup for the garage, race, personal ghosts and network rivals.
// Save indices differ from GLB node numbers because traffic uses car6–car11.
function useSource(index: number) {
  return useGLTF(index === goblinId ? "/v12-goblin.glb" : "/fleet.glb").scene;
}
function animateWheel(pivot: T.Object3D, i: number, d: number, vx: number) {
  const radius = pivot.userData.radius;
  const spinner = radius ? pivot.children[0] : pivot;
  pivot.rotation.order = "YXZ";
  pivot.rotation.y = i % 2 === 0 ? -vx * 0.027 : 0;
  spinner.rotation.x = -d / (radius || 0.36);
}
function fleetCar(source: T.Group, index: number) {
  return source.getObjectByName("car" + models[index])!.clone();
}
function playerModel(source: T.Group, index: number) {
  const vehicle = fleetCar(source, index);
  const shell = vehicle.children[0];
  const goblin = index === goblinId;
  let lamps: T.MeshStandardMaterial | undefined;
  const finish = new T.MeshPhysicalMaterial({
    name: "paint",
    metalness: 0.63,
    roughness: 0.26,
    clearcoat: 0.82,
    clearcoatRoughness: 0.16,
  });
  shell.traverse((o) => {
    if (!(o instanceof T.Mesh)) return;
    if (o.material.name === "paint") {
      if (goblin) finish.copy(o.material);
      o.material = finish;
    }
    if (goblin && o.material.name === "car_body" && o.material.emissiveMap) {
      lamps = o.material.clone() as T.MeshStandardMaterial;
      o.material = lamps;
    }
  });
  const additions: T.Mesh[] = [];
  let badgeMaterial: T.MeshBasicMaterial | undefined;
  if (!goblin) {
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
    additions.push(badge);
    badgeMaterial = badge.material;
    shell.add(badge);
  }
  const led = new T.MeshBasicMaterial({
    map: glow(),
    transparent: true,
    blending: T.AdditiveBlending,
    color: 0xff1528,
    depthWrite: false,
  });
  for (const s of [-1, 1]) {
    const beam = new T.Mesh(
      new T.PlaneGeometry(goblin ? 0.72 : 1.46, goblin ? 0.28 : 0.55),
      led,
    );
    if (goblin) beam.position.set(0.67 * s, 0.75, 2.14);
    else beam.position.set(0.64 * s, 0.81, 2.33);
    shell.add(beam);
    additions.push(beam);
    const pool = new T.Mesh(
      new T.PlaneGeometry(1.2, 3.7).rotateX(-Math.PI / 2),
      led,
    );
    pool.position.set(0.64 * s, 0.06, 2.68);
    vehicle.add(pool);
    additions.push(pool);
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
    additions.push(mark);
  }
  const shadow = new T.Mesh(
    new T.PlaneGeometry(3.8, 7.2).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({
      color: 0,
      transparent: true,
      // A soft chassis shadow and tighter tyre contacts share one quad.
      map: canvasMap(256, 512, (c) => {
        c.fillStyle = "#000";
        c.filter = "blur(18px)";
        c.fillRect(54, 98, 148, 316);
        c.filter = "blur(5px)";
        for (const x of [66, 190])
          for (const y of [153, 359]) {
            c.beginPath();
            c.ellipse(x, y, 13, 23, 0, 0, 2 * Math.PI);
            c.fill();
          }
      }),
      opacity: 0.83,
      depthWrite: false,
    }),
  );
  shadow.position.y = 0.045;
  vehicle.add(shadow);
  additions.push(shadow);
  // GLTF geometry and materials are shared. Release only per-instance additions.
  const dispose = () => {
    finish.dispose();
    lamps?.dispose();
    for (const part of additions) part.geometry.dispose();
    for (const material of [badgeMaterial, led, skid, shadow.material]) {
      if (!material) continue;
      material.map?.dispose();
      material.dispose();
    }
  };
  return {
    vehicle,
    shell,
    led,
    lamps,
    skid,
    finish,
    dispose,
    wheels: vehicle.children.slice(1, 5),
  };
}
function usePlayer(index: number, color: string) {
  const source = useSource(index);
  const model = useMemo(() => playerModel(source, index), [source, index]);
  useEffect(() => model.dispose, [model]);
  const invalidate = useThree((s) => s.invalidate);
  useLayoutEffect(() => {
    model.finish.color.set(color);
    invalidate();
  }, [color, model, invalidate]);
  return model;
}
function PersonalBest({ ghost, r }: { ghost: Ghost; r: Race }) {
  const fleet = useSource(ghost.car);
  const model = useMemo(() => {
    const car = fleetCar(fleet, ghost.car);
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
    for (let i = 0; i < 4; i++) animateWheel(car.children[i + 1], i, pos.d, 0);
  });
  return <primitive object={model.car} />;
}
function Rival({ user, r }: { user: Member; r: Race }) {
  const fleet = useSource(user.car);
  const car = useMemo(() => {
    const vehicle = fleetCar(fleet, user.car);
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
    for (let i = 0; i < 4; i++)
      animateWheel(car.children[i + 1], i, rivalD, rival.vx);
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
  const [pine, lamp] = useGLTF(["/pine.glb", "/lamp.glb"]);
  const fleet = useGLTF("/fleet.glb");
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
  const player = usePlayer(r.car, color);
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
    if (player.lamps) player.lamps.emissiveIntensity = r.braking ? 5.5 : 1.4;
    wheels.forEach((wheel, i) => animateWheel(wheel, i, r.d, r.vx));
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
          <Rival key={m.id} user={m} r={r} />
        ))}
      {r.ghost && <PersonalBest ghost={r.ghost} r={r} />}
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
  const { gl, invalidate } = useThree();
  const rotation = useRef(0);
  const player = usePlayer(id, color);
  // Studio softboxes are baked into a small reflection map. Render only on demand.
  const env = useMemo(() => {
    const tex = canvasMap(1024, 512, (c) => {
      const wall = c.createLinearGradient(0, 0, 0, 512);
      wall.addColorStop(0, "#9aa0ad");
      wall.addColorStop(0.43, "#383d44");
      wall.addColorStop(0.52, "#17191c");
      wall.addColorStop(1, "#08090b");
      c.fillStyle = wall;
      c.fillRect(0, 0, 1024, 512);
      c.fillStyle = "#fff";
      for (let i = 0; i < 4; i++) {
        c.fillRect(20 + i * 256, 84, 198, 32);
        c.fillRect(32 + i * 256, 177, 170, 11);
        c.fillRect(32 + i * 256, 193, 170, 6);
      }
      c.fillStyle = "#ffa981";
      c.fillRect(168, 230, 220, 9);
    });
    tex.mapping = T.EquirectangularReflectionMapping;
    return tex;
  }, []);
  const floor = useMemo(
    () =>
      canvasMap(1024, 1024, (c) => {
        c.fillStyle = "#34373c";
        c.fillRect(0, 0, 1024, 1024);
        for (let i = 0; i < 50000; i++) {
          c.fillStyle = i % 2 ? "#fff1" : "#0002";
          c.fillRect(Math.random() * 1024, Math.random() * 1024, 2, 1);
        }
        c.strokeStyle = "#15171b";
        for (let i = 0; i < 1024; i += 128) {
          c.strokeRect(i, 0, 1, 1024);
          c.strokeRect(0, i, 1024, 1);
        }
        c.lineWidth = 3;
        c.strokeStyle = "#8e8d89";
        c.beginPath();
        c.arc(512, 512, 260, 0, Math.PI * 2);
        c.stroke();
        c.lineWidth = 7;
        c.strokeStyle = "#fc6420";
        for (let i = 0; i < 4; i++) {
          c.beginPath();
          c.arc(512, 512, 249, (i * Math.PI) / 2, (i * Math.PI) / 2 + 0.43);
          c.stroke();
        }
      }),
    [],
  );
  useEffect(() => {
    const canvas = gl.domElement;
    function begin(e: PointerEvent) {
      canvas.setPointerCapture(e.pointerId);
    }
    function drag(e: PointerEvent) {
      if (!canvas.hasPointerCapture(e.pointerId)) return;
      rotation.current += e.movementX * 0.012;
      invalidate();
    }
    canvas.addEventListener("pointerdown", begin);
    canvas.addEventListener("pointermove", drag);
    return () => {
      canvas.removeEventListener("pointerdown", begin);
      canvas.removeEventListener("pointermove", drag);
      floor.dispose();
      env.dispose();
    };
  }, [gl, invalidate, env, floor]);
  player.led.opacity = 0.23;
  if (player.lamps) player.lamps.emissiveIntensity = 1.2;
  useFrame(({ camera, size }) => {
    const factor = Math.max(1, (1.85 * size.height) / size.width);
    camera.position.set(5.5, 2.15, 4.55).multiplyScalar(factor);
    camera.lookAt(0, id === goblinId ? 0.81 : 0.99, 0);
    player.vehicle.rotation.y = rotation.current;
  });
  return (
    <>
      <color attach="background" args={["#25272d"]} />
      <fog attach="fog" args={["#212329", 9, 15]} />
      <primitive object={env} attach="environment" />
      <primitive object={player.vehicle} />
      <mesh rotation-x={-Math.PI / 2} position-y={-0.006}>
        <planeGeometry args={[12, 12]} />
        <meshStandardMaterial map={floor} metalness={0.38} roughness={0.58} />
      </mesh>
      <hemisphereLight intensity={0.85} groundColor="#292325" />
      <directionalLight position={[3, 6, 4]} intensity={2.2} />
      <directionalLight
        position={[-4, 2, -4]}
        color="#eff6ff"
        intensity={2.6}
      />
      <pointLight
        position={[-2, 2, 3]}
        intensity={13}
        color="#ff9a61"
        distance={6}
      />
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
          <Showcase {...props} />
        )}
      </Canvas>
    </div>
  );
}
