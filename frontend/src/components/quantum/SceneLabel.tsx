import React, { useEffect, useLayoutEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { createRoot, type Root } from 'react-dom/client';
import { Vector3, type Group } from 'three';

interface SceneLabelProps {
  position?: [number, number, number];
  className?: string;
  children: React.ReactNode;
}

const point = new Vector3();

/**
 * HTML text pinned to a point in the 3D scene.
 * Used instead of drei's <Html>, which unmounts its React root while React is
 * still rendering and throws when the view is switched (React 19).
 */
export const SceneLabel: React.FC<SceneLabelProps> = ({ position, className = '', children }) => {
  const group = useRef<Group>(null);
  const root = useRef<Root | null>(null);
  const { gl, invalidate } = useThree();
  const element = useRef<HTMLDivElement | null>(null);

  useLayoutEffect(() => {
    const host = gl.domElement.parentElement;
    if (!host) return;
    const el = document.createElement('div');
    element.current = el;
    el.style.cssText = 'position:absolute;top:0;left:0;pointer-events:none;will-change:transform;visibility:hidden';
    host.appendChild(el);
    const own = createRoot(el);
    root.current = own;
    invalidate();
    return () => {
      root.current = null;
      element.current = null;
      el.remove();
      // Wait until React has finished its current render.
      setTimeout(() => own.unmount(), 0);
    };
  }, [gl, invalidate]);

  useEffect(() => {
    if (element.current) element.current.className = className;
    root.current?.render(children);
  });

  useFrame(({ camera, size }) => {
    const el = element.current;
    if (!group.current || !el) return;
    group.current.getWorldPosition(point).project(camera);
    el.style.visibility = point.z > 1 ? 'hidden' : 'visible';
    const x = ((point.x + 1) / 2) * size.width;
    const y = ((1 - point.y) / 2) * size.height;
    el.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%)`;
  });

  return <group ref={group} position={position} />;
};
