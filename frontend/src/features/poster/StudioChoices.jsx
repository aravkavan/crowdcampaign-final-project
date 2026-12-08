// The look controls in the poster studio: layout, size, font mood and colours.
import { Button } from '../../components/ui.jsx';
import { PALETTES, contrast } from './color.js';
import { MOODS, fontStyle } from './fonts.js';
import { SIZES, TEMPLATES } from './render.js';

// Tiny drawings of each layout, so the choice is visual.
function LayoutIcon({ kind }) {
  const box = { x: 4, y: 4, width: 32, height: 44, rx: 3 };
  return (
    <svg viewBox="0 0 40 52" className="layout-icon" aria-hidden="true">
      <rect {...box} className="li-paper" />
      {kind === 'headline' ? (
        <>
          <rect x="8" y="9" width="24" height="5" className="li-ink" />
          <rect x="8" y="16" width="17" height="5" className="li-ink" />
          <rect x="8" y="25" width="24" height="14" rx="2" className="li-art" />
          <rect x="22" y="42" width="10" height="3" rx="1.5" className="li-accent" />
        </>
      ) : null}
      {kind === 'split' ? (
        <>
          <rect x="4" y="4" width="32" height="22" className="li-art" />
          <rect x="4" y="26" width="32" height="22" className="li-primary" />
          <rect x="8" y="30" width="22" height="4" className="li-light" />
          <rect x="8" y="41" width="10" height="3" rx="1.5" className="li-accent" />
        </>
      ) : null}
      {kind === 'band' ? (
        <>
          <rect x="4" y="4" width="32" height="44" rx="3" className="li-art" />
          <rect x="8" y="29" width="24" height="15" rx="2" className="li-primary" />
          <rect x="11" y="32" width="16" height="3" className="li-light" />
          <rect x="11" y="39" width="8" height="2.5" rx="1.2" className="li-accent" />
        </>
      ) : null}
      {kind === 'type' ? (
        <>
          <circle cx="33" cy="9" r="9" className="li-primary" />
          <rect x="8" y="22" width="22" height="5" className="li-ink" />
          <rect x="8" y="29" width="16" height="5" className="li-ink" />
          <rect x="8" y="41" width="10" height="3" rx="1.5" className="li-accent" />
        </>
      ) : null}
    </svg>
  );
}

function SizeIcon({ size }) {
  const { w, h } = SIZES[size];
  const scale = 20 / Math.max(w, h);
  return (
    <svg viewBox="0 0 24 24" className="size-icon" aria-hidden="true">
      <rect x={12 - (w * scale) / 2} y={12 - (h * scale) / 2} width={w * scale} height={h * scale} rx="1.5" />
    </svg>
  );
}

function Choice({ on, onClick, disabled, children, className = '' }) {
  return (
    <button type="button" className={`choice ${on ? 'choice-on' : ''} ${className}`} aria-pressed={on} onClick={onClick} disabled={disabled}>
      {children}
    </button>
  );
}

export function LayoutChoices({ value, onChange, disabled }) {
  return (
    <fieldset className="studio-group">
      <legend>Layout</legend>
      <div className="choice-row">
        {Object.entries(TEMPLATES).map(([key, t]) => (
          <Choice key={key} on={value === key} onClick={() => onChange(key)} disabled={disabled} className="choice-layout">
            <LayoutIcon kind={key} />
            <span>{t.label}</span>
          </Choice>
        ))}
      </div>
    </fieldset>
  );
}

export function SizeChoices({ value, onChange, disabled }) {
  return (
    <fieldset className="studio-group">
      <legend>Size</legend>
      <div className="choice-row">
        {Object.entries(SIZES).map(([key, s]) => (
          <Choice key={key} on={value === key} onClick={() => onChange(key)} disabled={disabled} className="choice-size">
            <SizeIcon size={key} />
            <span>
              {s.label}
              <small>
                {s.w}×{s.h}
              </small>
            </span>
          </Choice>
        ))}
      </div>
    </fieldset>
  );
}

export function FontChoices({ value, onChange, disabled }) {
  return (
    <fieldset className="studio-group">
      <legend>Font</legend>
      <div className="choice-row">
        {Object.entries(MOODS).map(([key, mood]) => (
          <Choice key={key} on={value === key} onClick={() => onChange(key)} disabled={disabled} className="choice-font">
            <span className="font-sample" style={fontStyle(key)}>
              {mood.upper ? 'AA' : 'Aa'}
            </span>
            <span>{mood.label}</span>
          </Choice>
        ))}
      </div>
    </fieldset>
  );
}

const COLOR_FIELDS = [
  { key: 'paper', label: 'Background' },
  { key: 'ink', label: 'Text' },
  { key: 'primary', label: 'Main' },
  { key: 'accent', label: 'Button' },
  { key: 'soft', label: 'Soft' },
];

export function ColorChoices({ colors, onChange, disabled }) {
  const current = PALETTES.findIndex((p) => Object.keys(p).every((k) => p[k] === colors[k]));
  const nextPalette = () => onChange({ ...PALETTES[(current + 1) % PALETTES.length] });
  const hard = contrast(colors.ink, colors.paper) < 4.5;
  return (
    <fieldset className="studio-group">
      <legend>Colours</legend>
      <div className="swatches">
        {COLOR_FIELDS.map(({ key, label }) => (
          <label key={key} className="swatch">
            <input type="color" value={colors[key]} disabled={disabled} onChange={(e) => onChange({ ...colors, [key]: e.target.value.toLowerCase() })} />
            <span>{label}</span>
          </label>
        ))}
        <Button variant="ghost" size="small" onClick={nextPalette} disabled={disabled}>
          Try another palette
        </Button>
      </div>
      {hard ? <p className="field-hint">That text colour is hard to read on the background, so the poster uses a readable one instead.</p> : null}
    </fieldset>
  );
}
