// The artwork for the poster: AI pictures in graphic styles (flat illustration, paper cut,
// screen print, painted), each a picture of the idea. No photos, no real people, no text. Or shapes drawn by the app.
import { useEffect, useRef } from 'react';
import { imageSrc } from '../../api.js';
import { Button } from '../../components/ui.jsx';
import { readableColors } from './color.js';
import { drawShapes } from './shapes.js';

// A small preview of the shapes the app draws when no AI picture is used.
function ShapesThumb({ colors, seed }) {
  const ref = useRef(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    canvas.width = 240;
    canvas.height = 240;
    drawShapes(canvas.getContext('2d'), { x: 0, y: 0, w: 240, h: 240 }, readableColors(colors), seed);
  }, [colors, seed]);
  return <canvas ref={ref} className="art-none-shapes" aria-hidden="true" />;
}

export default function ArtPicker({ images, maker, artId, colors, seed, busy, onMake, onKeep, onUse, onNone }) {
  const kept = images.filter((i) => i.kept);
  const latest = Math.max(0, ...images.map((i) => i.round));
  const fresh = images.filter((i) => !i.kept && i.round === latest);
  const label = !images.length ? 'Make artwork' : fresh.length ? `Redo the rest (${fresh.length})` : 'Make 4 more';
  const ordered = [...kept, ...images.filter((i) => !i.kept)];
  const using = images.some((i) => i.id === artId) ? artId : null;

  return (
    <fieldset className="studio-group">
      <legend>Artwork</legend>
      <p className="field-hint">
        The AI paints only the picture, in 4 graphic styles. No photos, no real people, no words: the app adds the words.
        Now and then a picture still shows marks that look like letters: keep the good ones and redo the rest, or use Shapes.
      </p>
      <div className="art-grid">
        <button type="button" className={`art-tile art-none ${using ? '' : 'art-on'}`} aria-pressed={!using} onClick={onNone} disabled={Boolean(busy)}>
          <ShapesThumb colors={colors} seed={seed} />
          <span className="art-name">Shapes (no AI)</span>
        </button>
        {ordered.map((image) => (
          <figure key={image.id} className={`art-tile ${using === image.id ? 'art-on' : ''}`}>
            <img src={imageSrc(image.url)} alt={`${image.label} artwork`} loading="lazy" />
            <figcaption>
              <span className="art-name">
                {image.label}
                {image.kept ? <span className="art-kept"> · kept</span> : null}
              </span>
              <span className="art-actions">
                <Button size="small" variant={using === image.id ? 'primary' : 'secondary'} onClick={() => onUse(image)} disabled={Boolean(busy)}>
                  {using === image.id ? 'In poster ✓' : 'Use'}
                </Button>
                <Button size="small" variant="ghost" onClick={() => onKeep(image)} loading={busy === image.id} disabled={Boolean(busy) || image.chosen}>
                  {image.kept ? 'Unkeep' : 'Keep'}
                </Button>
                <a className="btn btn-ghost btn-small" href={`${imageSrc(image.url)}?download=1`} download>
                  Save
                </a>
              </span>
            </figcaption>
          </figure>
        ))}
        {busy === 'make'
          ? [0, 1, 2, 3].map((n) => <div key={n} className="art-tile image-skeleton" aria-hidden="true" />)
          : null}
      </div>
      <div className="art-foot">
        <Button variant="secondary" size="small" onClick={onMake} loading={busy === 'make'} disabled={Boolean(busy) && busy !== 'make'}>
          {label}
        </Button>
        {busy === 'make' ? <span className="step-wait" role="status">About 15 to 30 seconds.</span> : null}
        {maker && !maker.real && images.length ? <span className="field-hint">Placeholder art: no picture key is set.</span> : null}
        {maker?.real ? <span className="field-hint">Made free with {maker.label}.</span> : null}
      </div>
    </fieldset>
  );
}
