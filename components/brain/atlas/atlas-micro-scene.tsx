"use client";
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { labSnapshot, type LabParameters } from "@/lib/brain-atlas/laboratory";
import type { BrainAnimationRef } from "../brain-hologram-material";
export const MICRO_LINKS = [
  [0, 2],
  [1, 2],
  [2, 3],
  [2, 4],
  [4, 5],
  [3, 5],
] as const;
const POSITIONS = [
  [-0.9, 0.5],
  [-0.9, -0.5],
  [-0.2, 0],
  [0.4, 0.5],
  [0.4, -0.5],
  [1, 0],
] as const;
/** Modelos geométricos educativos propios: no reconstrucciones de células observadas. */
export function AtlasMicroScene({
  scale,
  clock,
  parameters,
  color,
  active,
  transmitterId,
  onInspect,
}: {
  scale: "network" | "neuron" | "synapse";
  clock: number;
  parameters: LabParameters;
  color: string;
  active: boolean;
  reducedMotion: boolean;
  animation?: BrainAnimationRef;
  playing?: boolean;
  step?: number;
  transmitterId?: string;
  onInspect?: () => void;
}) {
  const dots = useRef<THREE.InstancedMesh>(null),
    calcium = useRef<THREE.InstancedMesh>(null),
    visualClock = useRef(clock);
  const resources = useMemo(() => {
    const dendrites: number[] = [];
    for (let i = 0; i < 7; i++) {
      const angle = (i / 7) * Math.PI * 2,
        a = new THREE.Vector3(
          Math.cos(angle) * 0.17,
          Math.sin(angle) * 0.17,
          0,
        ),
        b = new THREE.Vector3(
          Math.cos(angle) * 0.55,
          Math.sin(angle) * 0.55,
          Math.sin(i) * 0.08,
        );
      dendrites.push(...a.toArray(), ...b.toArray());
      for (const sign of [-1, 1])
        dendrites.push(
          ...b.toArray(),
          b.x + Math.cos(angle + sign * 0.65) * 0.2,
          b.y + Math.sin(angle + sign * 0.65) * 0.2,
          b.z + 0.05 * sign,
        );
    }
    return {
      dendrites: new THREE.BufferGeometry().setAttribute(
        "position",
        new THREE.Float32BufferAttribute(dendrites, 3),
      ),
      line: new THREE.LineBasicMaterial({ color: "#25749C" }),
      matrix: new THREE.Matrix4(),
    };
  }, []);
  const network = useMemo(() => {
    const points: number[] = [];
    for (const [a, b] of MICRO_LINKS)
      points.push(
        POSITIONS[a][0],
        POSITIONS[a][1],
        0,
        POSITIONS[b][0],
        POSITIONS[b][1],
        0,
      );
    return new THREE.BufferGeometry().setAttribute(
      "position",
      new THREE.Float32BufferAttribute(points, 3),
    );
  }, []);
  useEffect(
    () => () => {
      resources.dendrites.dispose();
      resources.line.dispose();
      network.dispose();
    },
    [resources, network],
  );
  useFrame(() => {
    if (!active || !dots.current) return;
    visualClock.current = clock;
    const state = labSnapshot(visualClock.current, parameters),
      fraction = state.time % 1;
    const count =
      scale === "synapse"
        ? parameters.kind === "electrical"
          ? state.phase > 0 && state.phase < 5
            ? 12
            : 0
          : state.released - state.removed
        : state.phase > 0 && state.phase < 6
          ? 12
          : 0;
    dots.current.count = Math.min(48, count);
    for (let i = 0; i < dots.current.count; i++) {
      let particleScale = 1;
      let x = 0,
        y = 0;
      const z = Math.sin(i * 2.4) * 0.08;
      if (scale === "network") {
        const [a, b] = MICRO_LINKS[i % MICRO_LINKS.length],
          t = (fraction + i / 12) % 1;
        x = THREE.MathUtils.lerp(POSITIONS[a][0], POSITIONS[b][0], t);
        y = THREE.MathUtils.lerp(POSITIONS[a][1], POSITIONS[b][1], t);
      } else if (scale === "neuron") {
        x = -0.1 + ((fraction + i / 24) % 1) * 1.15;
        y = 0;
      } else if (parameters.kind === "electrical") {
        x = ((i % 6) - 2.5) * 0.07;
        y = -0.12 + ((fraction + i / 12) % 1) * 0.3;
      } else {
        x = ((i % 8) - 3.5) * 0.12;
        y =
          state.phase < 4
            ? 0.36 - ((fraction + i / 48) % 1) * 0.55
            : state.phase === 4
              ? -0.22
              : parameters.clearance > 0
                ? -0.2 + Math.min(1, (state.time - 5) / 2) * 0.75
                : -0.2;
        if (state.phase >= 5)
          x += (i % 2 ? 1 : -1) * Math.min(1, (state.time - 5) / 2) * 0.45;
        if (state.phase === 4 && i >= state.bound)
          y = 0.03 + Math.sin(i) * 0.13;
        if (
          state.phase >= 5 &&
          (transmitterId === "acetylcholine" ||
            transmitterId === "endorphins" ||
            transmitterId === "oxytocin")
        ) {
          y = 0.04 + Math.sin(i) * 0.1;
          particleScale = Math.max(0.15, 1 - (state.time - 5) / 3);
        }
        if (state.phase >= 5 && transmitterId === "glutamate") {
          x += (i % 2 ? 1 : -1) * Math.min(1, (state.time - 5) / 2) * 0.6;
          y = 0.02;
        }
        if (i < state.bound) y = -0.25;
      }
      resources.matrix.makeScale(particleScale, particleScale, particleScale);
      resources.matrix.setPosition(x, y, z);
      dots.current.setMatrixAt(i, resources.matrix);
    }
    dots.current.instanceMatrix.needsUpdate = true;
    if (calcium.current) {
      calcium.current.count =
        scale === "synapse" &&
        parameters.kind === "chemical" &&
        state.phase === 2
          ? 8
          : 0;
      for (let i = 0; i < calcium.current.count; i++) {
        resources.matrix.makeTranslation(
          ((i % 4) - 1.5) * 0.18,
          0.22 + fraction * 0.25,
          Math.sin(i) * 0.08,
        );
        calcium.current.setMatrixAt(i, resources.matrix);
      }
      calcium.current.instanceMatrix.needsUpdate = true;
    }
  });
  const neuron = (
    key: string,
    position: [number, number, number],
    size = 1,
  ) => (
    <group key={key} position={position} scale={size}>
      <mesh
        onClick={
          active && scale === "network"
            ? (event) => {
                event.stopPropagation();
                onInspect?.();
              }
            : undefined
        }
      >
        <sphereGeometry args={[0.16, 18, 12]} />
        <meshStandardMaterial color="#25749C" roughness={0.6} />
      </mesh>
      <lineSegments
        geometry={resources.dendrites}
        material={resources.line}
        dispose={null}
      />
      <mesh position={[0.58, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.018, 0.018, 0.85, 8]} />
        <meshStandardMaterial color="#F4B827" />
      </mesh>
      <mesh
        position={[1.02, 0, 0]}
        onClick={
          active && scale === "neuron"
            ? (event) => {
                event.stopPropagation();
                onInspect?.();
              }
            : undefined
        }
      >
        <sphereGeometry args={[0.055, 10, 8]} />
        <meshStandardMaterial color="#DD316D" />
      </mesh>
    </group>
  );
  return (
    <group>
      {scale === "network" ? (
        <>
          <lineSegments
            geometry={network}
            material={resources.line}
            dispose={null}
          />
          {POSITIONS.map(([x, y], i) => neuron(String(i), [x, y, 0], 0.25))}
        </>
      ) : scale === "neuron" ? (
        neuron("single", [-0.45, 0, 0])
      ) : (
        <>
          <mesh position={[0, 0.65, 0]} scale={[1, 0.6, 0.65]}>
            <sphereGeometry args={[0.68, 24, 16]} />
            <meshStandardMaterial
              color="#25749C"
              transparent
              opacity={0.6}
              side={THREE.DoubleSide}
            />
          </mesh>
          <mesh position={[0, -0.58, 0]} scale={[1, 0.28, 0.65]}>
            <sphereGeometry args={[0.78, 24, 16]} />
            <meshStandardMaterial color="#F1EFE8" transparent opacity={0.4} />
          </mesh>
          {parameters.kind === "chemical" ? (
            <>
              {Array.from({ length: 6 }, (_, i) => (
                <mesh
                  key={"vesicle" + i}
                  position={[
                    ((i % 3) - 1) * 0.25,
                    0.5 + Math.floor(i / 3) * 0.13,
                    0,
                  ]}
                >
                  <sphereGeometry args={[0.075, 12, 8]} />
                  <meshStandardMaterial color="#F4B827" wireframe />
                </mesh>
              ))}
              {Array.from({ length: 8 }, (_, i) => (
                <mesh key={i} position={[(i - 3.5) * 0.13, -0.29, 0]}>
                  <torusGeometry args={[0.045, 0.013, 6, 12]} />
                  <meshBasicMaterial
                    color={
                      i < Math.round((parameters.receptors / 100) * 8)
                        ? "#F4B827"
                        : "#777777"
                    }
                  />
                </mesh>
              ))}
              <instancedMesh ref={calcium} args={[undefined, undefined, 8]}>
                <sphereGeometry args={[0.018, 6, 4]} />
                <meshBasicMaterial color="#F1EFE8" />
              </instancedMesh>
            </>
          ) : (
            Array.from({ length: 7 }, (_, i) => (
              <mesh key={i} position={[(i - 3) * 0.1, 0, 0]}>
                <cylinderGeometry args={[0.025, 0.025, 0.48, 8]} />
                <meshStandardMaterial color="#F4B827" />
              </mesh>
            ))
          )}
        </>
      )}
      <instancedMesh
        ref={dots}
        args={[undefined, undefined, 48]}
        frustumCulled={false}
      >
        <sphereGeometry args={[0.023, 8, 6]} />
        <meshBasicMaterial color={color} />
      </instancedMesh>
    </group>
  );
}
