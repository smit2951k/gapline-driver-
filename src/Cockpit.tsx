import { Hud, OrthographicCamera, useTexture } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as T from "three";
import type { Race } from "./sim";
import { canvasMap } from "./road";

useTexture.preload("/dash.png");

// The cabin is in its own camera space so speed-dependent FOV never stretches
// the wheel. Dashboard coordinates are in the original 2172 x 724 design.
export function Cockpit({ race, color }: { race: Race; color: string }) {
  const dash = useTexture("/dash.png");
  const wheel = useRef<T.Group>(null!);
  const { width: w, height: h } = useThree((s) => s.size);
  const width = w <= h ? 1.2 * h : Math.max(w, 1.14 * h);
  const height = w <= h ? 0.4 * h : Math.min(w / 3, 0.56 * h);
  const dashboard = useMemo(
    () => ({
      tex: { value: dash },
      paint: { value: new T.Color(color).convertLinearToSRGB() },
    }),
    [dash, color],
  );
  const leather = useMemo(
    () =>
      canvasMap(2048, 128, (c) => {
        const img = c.createImageData(2048, 128);
        for (let i = 0; i < img.data.length; i += 4) {
          const shade = 23 + Math.random() * 28;
          img.data.set([shade, shade - 2, shade + 4, 255], i);
        }
        c.putImageData(img, 0, 0);
        c.fillStyle = color;
        c.fillRect(503, 0, 18, 128);
        c.fillStyle = "#fff6";
        c.fillRect(503, 0, 1, 128);
        for (let j = 0; j < 2048; j += 8) {
          c.fillStyle = "#05040b";
          c.fillRect(j, 47, 7, 3);
          c.fillStyle = color;
          c.fillRect(j, 48, 6, 1);
        }
      }),
    [color],
  );
  const light = useRef<T.DirectionalLight>(null!);
  useFrame((_, dt) => {
    const angle = -race.vx * 0.046 - race.steer * 0.11;
    wheel.current.rotation.z +=
      (angle - wheel.current.rotation.z) * (1 - Math.exp(-dt * 14));
    const position = race.d % race.track.length;
    const tunnel = race.track.tunnels.some((t) => Math.abs(position - t) < 80);
    light.current.intensity = tunnel ? 1.3 : race.track.night ? 2.2 : 3.8;
  });
  return (
    <Hud renderPriority={1}>
      <OrthographicCamera
        makeDefault
        position={[0, 0, 500]}
        near={1}
        far={1200}
      />
      <ambientLight intensity={0.58} />
      <directionalLight
        ref={light}
        position={[-2, 5, 1]}
        color={race.track.night ? "#9aceff" : "#ffdfce"}
      />
      <group
        position={[0, -h * 0.51 + height / 2, 0]}
        scale={[width / 2172, height / 724, 0.4]}
      >
        <mesh renderOrder={1}>
          <planeGeometry args={[2172, 724]} />
          <shaderMaterial
            uniforms={dashboard}
            depthWrite={false}
            transparent
            vertexShader={`
     varying vec2 texUv;
     void main(){texUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
    `}
            fragmentShader={`
     varying vec2 texUv;
     uniform vec3 paint;
     uniform sampler2D tex;
     void main(){
       vec4 pixel=texture2D(tex,texUv);
       float pigment=max(0.,min(pixel.b-pixel.r*.75,pixel.b-pixel.g));
       pixel.rgb+=pigment*(paint-vec3(.54,.15,1.));
       gl_FragColor=pixel;
     }
    `}
          />
        </mesh>
        <group ref={wheel} position={[0, -676, 115]}>
          <mesh renderOrder={2}>
            <torusGeometry args={[744, 68, 32, 196]} />
            <meshStandardMaterial
              map={leather}
              bumpMap={leather}
              bumpScale={1.5}
              roughness={0.78}
              transparent
            />
          </mesh>
        </group>
      </group>
    </Hud>
  );
}
