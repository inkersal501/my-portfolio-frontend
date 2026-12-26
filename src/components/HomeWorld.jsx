/* eslint-disable react/prop-types */
import { useEffect, useRef } from 'react';
import { skills } from '../data/portfolio';
import { createHomeWorld } from '../world/createHomeWorld';

// Full-page 3D scene behind the home page. Sections marked data-stage become stops.
export default function HomeWorld({ onStatus }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    let world;
    let active = true;
    const start = () => {
      if (!active) return;
      const stages = [...document.querySelectorAll('[data-stage]')].map((element) => ({ id: element.dataset.stage, element, slot: element.querySelector('.world-slot') }));
      try {
        world = createHomeWorld({ canvas: canvasRef.current, stages, skills, onReady: () => onStatus('ready') });
      } catch {
        onStatus('unavailable');
      }
    };
    // Signs in the world use the site font, so wait briefly for it.
    const font = document.fonts?.load('700 40px Manrope').catch(() => undefined);
    Promise.race([font, new Promise((resolve) => { window.setTimeout(resolve, 1200); })]).then(start);
    return () => { active = false; world?.dispose(); };
  }, [onStatus]);

  return <canvas className="home-world" ref={canvasRef} aria-hidden="true" />;
}
