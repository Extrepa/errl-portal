import { Suspense, useMemo, useRef } from 'react';
import { Canvas, type ThreeEvent, useFrame, useThree } from '@react-three/fiber';
import { useTexture } from '@react-three/drei';
import * as THREE from 'three';
import { detectQualityTier } from '../landing/scene/quality';
import { poseOnPath, windowSlice } from './orbitPath';
import type { GalleryItem } from './useGalleryManifest';

const ORBIT_FOV = 50;

type FrameProps = {
  item: GalleryItem;
  size: number;
  onSelect?: (item: GalleryItem) => void;
  setGroup: (group: THREE.Group | null) => void;
};

function ArtFrame({ item, size, onSelect, setGroup }: FrameProps) {
  const texture = useTexture(item.src);
  texture.colorSpace = THREE.SRGBColorSpace;

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    onSelect?.(item);
  };

  return (
    <group ref={setGroup}>
      <mesh
        onClick={handleClick}
        onPointerOver={() => {
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          document.body.style.cursor = '';
        }}
      >
        <planeGeometry args={[size, size]} />
        <meshBasicMaterial map={texture} toneMapped={false} />
      </mesh>
    </group>
  );
}

type SceneProps = {
  items: GalleryItem[];
  progressRef: React.RefObject<number>;
  windowKey: number;
  onSelectItem?: (item: GalleryItem) => void;
};

function OrbitScene({ items, progressRef, windowKey, onSelectItem }: SceneProps) {
  const { camera, size } = useThree();
  const tier = detectQualityTier();
  const maxItems = tier === 'low' ? 10 : tier === 'high' ? 16 : 13;
  const slice = useMemo(
    () => windowSlice(items, progressRef.current ?? 0, maxItems),
    [items, maxItems, windowKey, progressRef],
  );
  const groupsRef = useRef<Array<THREE.Group | null>>([]);

  const sizes = useMemo(
    () => slice.map((_, i) => poseOnPath(0, i, slice.length).size),
    [slice.length],
  );

  useFrame(() => {
    const aspect = size.width / Math.max(1, size.height);
    const isPortrait = aspect < 0.85;
    const targetZ = isPortrait ? Math.min(8.6, Math.max(6.2, 4.4 / Math.max(0.45, aspect))) : 5.8;
    const targetFov = isPortrait ? 56 : ORBIT_FOV;
    if (camera instanceof THREE.PerspectiveCamera) {
      if (Math.abs(camera.fov - targetFov) > 0.25) {
        camera.fov = targetFov;
        camera.updateProjectionMatrix();
      }
    }
    camera.position.set(0, 0.3, targetZ);
    camera.lookAt(0, 0, 0);

    const progress = progressRef.current ?? 0;
    slice.forEach((_, i) => {
      const group = groupsRef.current[i];
      if (!group) return;
      const pose = poseOnPath(progress, i, slice.length);
      group.position.set(...pose.position);
      group.lookAt(camera.position);
    });
  });

  if (slice.length === 0) return null;

  return (
    <>
      {slice.map((item, i) => (
        <ArtFrame
          key={item.src}
          item={item}
          size={sizes[i]}
          onSelect={onSelectItem}
          setGroup={(g) => {
            groupsRef.current[i] = g;
          }}
        />
      ))}
    </>
  );
}

type Props = {
  items: GalleryItem[];
  progressRef: React.RefObject<number>;
  windowKey: number;
  onSelectItem?: (item: GalleryItem) => void;
};

export default function FloatingHall({ items, progressRef, windowKey, onSelectItem }: Props) {
  const tier = detectQualityTier();

  if (items.length === 0) {
    return <div className="gallery-loading">No photos in this collection.</div>;
  }

  const tierDpr: 1 | [number, number] = tier === 'low' ? 1 : [1, 1.75];

  return (
    <div className="gallery-hall__canvas" data-gallery-ready="true">
      <Canvas
        camera={{ position: [0, 0.3, 6.2], fov: ORBIT_FOV, near: 0.1, far: 60 }}
        dpr={tierDpr}
        gl={{ alpha: true, antialias: true }}
        style={{ background: 'transparent' }}
      >
        <ambientLight intensity={1} />
        <Suspense fallback={null}>
          <OrbitScene
            items={items}
            progressRef={progressRef}
            windowKey={windowKey}
            onSelectItem={onSelectItem}
          />
        </Suspense>
      </Canvas>
    </div>
  );
}
