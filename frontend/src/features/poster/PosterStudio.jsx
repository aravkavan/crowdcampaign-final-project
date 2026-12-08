// Step 6: the poster studio. The AI suggests the words and colours and paints the artwork; the app
// typesets the words in real fonts, so they are always sharp and spelled right. Everything is
// editable. The words are safety-checked on save, and saving happens before any download.
import { useEffect, useMemo, useState } from 'react';
import { api } from '../../api.js';
import { Alert, Button, Field, PageLoader } from '../../components/ui.jsx';
import Step from '../flow/Step.jsx';
import ArtPicker from './ArtPicker.jsx';
import PosterCanvas from './PosterCanvas.jsx';
import { ColorChoices, FontChoices, LayoutChoices, SizeChoices } from './StudioChoices.jsx';
import { downloadBlob, loadArt, posterBlob, posterFileName, printBlob } from './export.js';
import { loadPosterFonts, posterFontsSettled } from './fonts.js';
import { TEMPLATES } from './render.js';
import { seedOf } from './shapes.js';

const keyOf = (d) => (d ? JSON.stringify([d.template, d.size, d.font, d.colors, d.copy, d.art_id ?? null]) : '');

const FONT_NOTES = {
  loading: 'Loading fonts…',
  slow: 'Fonts are slow to load, so similar system fonts are shown for now.',
  partial: 'Some fonts couldn’t load (no internet?), so similar system fonts stand in.',
  fallback: 'The fonts couldn’t load (no internet?), so similar system fonts stand in.',
};

export function methodLabel(method) {
  if (!method || method === 'starter') return 'Starter design';
  if (method === 'person') return 'Edited by you';
  return `Suggested by ${method}`;
}

export default function PosterStudio({ campaign, onChanged }) {
  const hasWinner = Boolean(campaign.winner);
  const winnerId = campaign.winner?.id;
  const [design, setDesign] = useState(null);
  const [savedKey, setSavedKey] = useState('');
  const [images, setImages] = useState([]);
  const [maker, setMaker] = useState(null);
  const [art, setArt] = useState(null);
  const [fonts, setFonts] = useState('loading');
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [note, setNote] = useState('');
  const seed = useMemo(() => seedOf(campaign.id), [campaign.id]);

  useEffect(() => {
    let live = true;
    loadPosterFonts().then((s) => live && setFonts(s));
    posterFontsSettled().then((s) => live && setFonts(s));
    return () => {
      live = false;
    };
  }, []);

  useEffect(() => {
    setDesign(null);
    setImages([]);
    if (!hasWinner) return undefined;
    let live = true;
    Promise.all([api(`/api/campaigns/${campaign.id}/poster`), api(`/api/campaigns/${campaign.id}/images`)])
      .then(([poster, pictures]) => {
        if (!live) return;
        setDesign(poster.design);
        setSavedKey(poster.saved ? keyOf(poster.design) : '');
        setImages(pictures.images);
        setMaker({ real: pictures.real, label: pictures.maker });
      })
      .catch((err) => live && setError(err.message));
    return () => {
      live = false;
    };
  }, [campaign.id, hasWinner, winnerId]);

  // The picture used in the poster (if it still exists), loaded so the canvas can draw it.
  const artImage = images.find((i) => i.id === design?.art_id) ?? null;
  useEffect(() => {
    if (!artImage) {
      setArt(null);
      return undefined;
    }
    let live = true;
    loadArt(artImage.url)
      .then((img) => live && setArt(img))
      .catch(() => live && setArt(null));
    return () => {
      live = false;
    };
  }, [artImage?.url]);

  const dirty = Boolean(design) && keyOf(design) !== savedKey;
  const edit = (change) => setDesign((d) => ({ ...d, ...change }));
  const editCopy = (key, value) => setDesign((d) => ({ ...d, copy: { ...d.copy, [key]: value } }));

  async function run(key, job) {
    setBusy(key);
    setError('');
    setNote('');
    try {
      await job();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy('');
    }
  }

  // Saves (the server safety-checks the words) and returns the saved design.
  async function save() {
    const { template, size, font, colors, copy } = design;
    const body = { template, size, font, colors, copy, art_id: artImage ? design.art_id : null };
    const result = await api(`/api/campaigns/${campaign.id}/poster`, { method: 'PUT', body });
    setDesign(result.design);
    setSavedKey(keyOf(result.design));
    await onChanged();
    return { saved: result.design, fixed: result.design.colors.ink !== colors.ink };
  }

  const onSave = () =>
    run('save', async () => {
      const { fixed } = await save();
      setNote(fixed ? 'Saved. The text colour was changed so the words stay readable.' : 'Saved.');
    });

  const suggest = () =>
    run('suggest', async () => {
      const { template, size } = design;
      const result = await api(`/api/campaigns/${campaign.id}/poster/suggest`, {
        method: 'POST',
        body: { template, size, art_id: artImage ? design.art_id : null },
      });
      setDesign(result.design);
      setSavedKey(keyOf(result.design));
      setNote(result.message);
      await onChanged();
    });

  // Downloads use the saved design, so what leaves the app has always passed the safety check.
  const ready = async () => (dirty ? (await save()).saved : design);
  const download = () =>
    run('png', async () => {
      const d = await ready();
      downloadBlob(await posterBlob(d, art, seed), posterFileName(campaign, d));
      setNote('Downloaded the PNG.');
    });
  const print = () =>
    run('print', async () => {
      const d = await ready();
      printBlob(await posterBlob(d, art, seed), d);
    });

  const makeArt = () =>
    run('make', async () => {
      const result = await api(`/api/campaigns/${campaign.id}/images`, { method: 'POST', body: {} });
      setImages(result.images);
      setMaker({ real: result.real, label: result.maker });
      setNote(result.message);
      await onChanged();
    });
  const keepArt = (image) =>
    run(image.id, async () => {
      const result = await api(`/api/campaigns/${campaign.id}/images/${image.id}/keep`, { method: 'POST', body: { keep: !image.kept } });
      setImages(result.images);
    });
  // Using a picture also keeps it (so a redo never removes it) and shows it with the winner.
  const useArt = (image) =>
    run(image.id, async () => {
      const result = await api(`/api/campaigns/${campaign.id}/images/${image.id}/choose`, { method: 'POST', body: {} });
      setImages(result.images);
      edit({ art_id: image.id });
      await onChanged();
    });

  const locked = Boolean(busy);
  const usesArt = design ? TEMPLATES[design.template]?.art !== false : true;
  const warnings = design?.warnings ?? [];

  return (
    <Step
      id="step-poster"
      number={6}
      title="Poster"
      hint="The app types your words in real fonts. The AI only paints the artwork."
      done={Boolean(campaign.poster)}
      locked={!hasWinner}
      action={
        hasWinner && design ? (
          <Button onClick={suggest} loading={busy === 'suggest'} disabled={locked && busy !== 'suggest'}>
            Suggest with AI
          </Button>
        ) : null
      }
    >
      {!hasWinner ? <p className="muted">Unlocks after you pick a winner.</p> : null}
      <Alert tone="error">{error}</Alert>
      <Alert tone="success">{note}</Alert>
      {hasWinner && !design && !error ? <PageLoader label="Loading the poster" /> : null}

      {design ? (
        <div className="studio">
          <div className="studio-controls">
            <fieldset className="studio-group">
              <legend>Words</legend>
              <Field label="Headline" value={design.copy.headline} maxLength={60} disabled={locked} onChange={(e) => editCopy('headline', e.target.value)} hint="Up to 6 words reads best." />
              <Field as="textarea" rows={2} label="Line" value={design.copy.line} maxLength={120} disabled={locked} onChange={(e) => editCopy('line', e.target.value)} />
              <div className="studio-two">
                <Field label="Button" value={design.copy.cta} maxLength={28} disabled={locked} onChange={(e) => editCopy('cta', e.target.value)} />
                <Field label="Brand name" value={design.copy.brand} maxLength={40} disabled={locked} onChange={(e) => editCopy('brand', e.target.value)} />
              </div>
            </fieldset>
            <LayoutChoices value={design.template} onChange={(template) => edit({ template })} disabled={locked} />
            <SizeChoices value={design.size} onChange={(size) => edit({ size })} disabled={locked} />
            <FontChoices value={design.font} onChange={(font) => edit({ font })} disabled={locked} />
            <ColorChoices colors={design.colors} onChange={(colors) => edit({ colors })} disabled={locked} />
            {usesArt ? (
              <ArtPicker
                images={images}
                maker={maker}
                artId={design.art_id}
                colors={design.colors}
                seed={seed}
                busy={busy}
                onMake={makeArt}
                onKeep={keepArt}
                onUse={useArt}
                onNone={() => edit({ art_id: null })}
              />
            ) : (
              <p className="muted small">“Words only” needs no artwork and no AI.</p>
            )}
          </div>

          <div className="studio-preview">
            <PosterCanvas design={design} art={usesArt ? art : null} seed={seed} fonts={fonts} />
            <p className="studio-status">
              <span className={dirty ? 'studio-dirty' : 'studio-saved'}>{dirty ? 'Unsaved changes' : 'Saved ✓'}</span>
              <span> · {methodLabel(design.method)}</span>
            </p>
            <div className="studio-actions">
              <Button onClick={onSave} loading={busy === 'save'} disabled={!dirty || (locked && busy !== 'save')}>
                Save design
              </Button>
              <Button variant="secondary" onClick={download} loading={busy === 'png'} disabled={locked && busy !== 'png'}>
                Download PNG
              </Button>
              <Button variant="ghost" onClick={print} loading={busy === 'print'} disabled={locked && busy !== 'print'}>
                Print / Save as PDF
              </Button>
            </div>
            {warnings.length ? (
              <Alert tone="warning">
                Safety notes on the words: {warnings.join(' · ')}
              </Alert>
            ) : null}
            {FONT_NOTES[fonts] ? <p className="field-hint">{FONT_NOTES[fonts]}</p> : null}
          </div>
        </div>
      ) : null}
    </Step>
  );
}
