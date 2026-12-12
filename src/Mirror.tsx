import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useFBO } from "@react-three/drei";
import * as T from "three";
import type { Race } from "./sim";
import { center, heading } from "./tracks";

// Render the view behind the car into a small texture. Only cockpit mode mounts this pass.
export function Mirror({ race: r, sky }: { race: Race; sky: T.Texture }) {
  const target = useFBO(480, 120, {
    type: T.UnsignedByteType,
    depthBuffer: true,
  });
  const camera = useMemo(() => new T.PerspectiveCamera(20, 4, 0.2, 500), []);
  const quad = useRef<T.Mesh>(null!);
  const backdrop = useRef<T.Mesh>(null!);
  const uniforms = useMemo(
    () => ({
      rear: { value: target.texture },
      rect: { value: new T.Vector4() },
    }),
    [target],
  );
  const elapsed = useRef(1);
  useFrame(({ gl, scene, size }, dt) => {
    const { width: w, height: h } = size;
    const portrait = w < h,
      small = w < 950;
    const width = Math.min(
      420,
      w * (portrait ? 0.43 : small ? 0.22 : 0.25),
      h * 0.52,
    );
    const x = portrait ? 0.5 : small ? 0.646 : 0.608;
    const y = portrait ? 0.16 : 0.04 + width / 8 / h;
    uniforms.rect.value.set(x * 2 - 1, 1 - y * 2, width / w, width / (4 * h));
    elapsed.current += dt;
    if (elapsed.current < 1 / 30) return;
    elapsed.current = 0;
    quad.current.visible = false;
    camera.position.set(center(r.d - 2.5, r.track) + r.x, 1.39, 2.5 - r.d);
    camera.rotation.order = "YXZ";
    camera.rotation.set(-0.073, Math.PI + heading(r.d, r.track), 0);
    backdrop.current.position.set(0, 56, 250 - r.d);
    const prior = gl.getRenderTarget();
    gl.setRenderTarget(target);
    gl.render(scene, camera);
    gl.setRenderTarget(prior);
    quad.current.visible = true;
  });
  return (
    <>
      <mesh ref={backdrop} rotation-y={Math.PI}>
        <planeGeometry args={[800, 400]} />
        <meshBasicMaterial map={sky} fog={false} />
      </mesh>
      <mesh ref={quad} frustumCulled={false} renderOrder={100}>
        <planeGeometry args={[2, 2]} />
        <shaderMaterial
          transparent
          depthTest={false}
          depthWrite={false}
          uniforms={uniforms}
          vertexShader={`
    varying vec2 viewUv;
    uniform vec4 rect;
    void main(){
      viewUv=uv;
      gl_Position=vec4(position.xy*rect.zw+rect.xy,0.,1.);
    }`}
          fragmentShader={`
    varying vec2 viewUv;
    uniform sampler2D rear;
    void main(){
      vec2 corner=abs(viewUv-.5)*vec2(4.,1.)-vec2(1.87,.37);
      float edge=length(max(corner,0.)) + min(max(corner.x,corner.y),0.);
      if(edge>.13)discard;
      vec3 glass=texture2D(rear,vec2(1.-viewUv.x,viewUv.y)).rgb*vec3(.72,.8,.94);
      vec3 rim=vec3(.01,.009,.018)+.1*smoothstep(.11,.125,edge);
      gl_FragColor=vec4(mix(glass,rim,smoothstep(.064,.08,edge)),1.);
      #include <colorspace_fragment>
    }`}
        />
      </mesh>
    </>
  );
}
