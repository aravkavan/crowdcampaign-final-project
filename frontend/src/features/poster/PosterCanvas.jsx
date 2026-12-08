// The live poster preview: a full-size canvas, shrunk to fit by CSS. Redraws on every change.
import { useEffect, useRef } from 'react';
import { drawPoster } from './render.js';

export default function PosterCanvas({ design, art, seed, fonts, className = '' }) {
  const ref = useRef(null);
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      if (ref.current) drawPoster(ref.current, design, { art, seed });
    });
    return () => cancelAnimationFrame(frame);
  }, [design, art, seed, fonts]);

  const { headline = '', line = '', cta = '' } = design.copy ?? {};
  return (
    <canvas
      ref={ref}
      className={`poster-canvas poster-${design.size} ${className}`}
      role="img"
      aria-label={`Poster: ${[headline, line, cta].filter(Boolean).join('. ')}`}
    />
  );
}
