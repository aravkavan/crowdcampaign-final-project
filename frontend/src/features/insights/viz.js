// Chart colours and the data hook for the Insights tab and the live idea map.
// Colours come from a colour-blind-checked palette: 3 identity colours (people, AI, merged),
// one blue ramp for amounts. Text never wears a data colour; a dot or swatch sits beside it.
import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../../api.js';

export const SOURCES = [
  { key: 'people', label: 'People' },
  { key: 'ai', label: 'AI people' },
  { key: 'merged', label: 'Merged' },
];
export const SOURCE_LABEL = Object.fromEntries(SOURCES.map((s) => [s.key, s.label]));

// Short names for the 8 kinds of idea, for narrow table headers.
export const SHORT_THEME = {
  event: 'Event',
  challenge: 'Challenge',
  giveaway: 'Giveaway',
  video: 'Video',
  partnership: 'Partner',
  cause: 'Cause',
  product: 'Product',
  outdoor: 'Outdoor',
};

// One blue, light to dark: amounts (like rate in the heat map).
const SEQ = ['#cde2fb', '#b7d3f6', '#9ec5f4', '#86b6ef', '#6da7ec', '#5598e7', '#3987e5', '#2a78d6', '#256abf', '#1c5cab', '#184f95', '#104281', '#0d366b'];
export function seqColor(t) {
  const i = Math.round(Math.min(1, Math.max(0, t)) * (SEQ.length - 1));
  return { bg: SEQ[i], fg: i >= 8 ? '#ffffff' : '#0b0b0b' };
}

// Ordered steps of the same blue (funnel stages, reactions), lightest still visible on white.
export const ORDINAL = ['#86b6ef', '#3987e5', '#1c5cab', '#0d366b'];

export const pct = (x) => (x == null ? '–' : `${Math.round(x * 100)}%`);

// Loads /insights; reloads when `refreshKey` changes and every `poll` ms while the page is visible.
// While reloading, the last result stays on screen (no flashing).
export function useInsights(campaignId, { poll = 0, refreshKey = 0 } = {}) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [updated, setUpdated] = useState(null);
  const [loading, setLoading] = useState(false);
  const busy = useRef(false);

  const load = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    setLoading(true);
    try {
      setData(await api(`/api/campaigns/${campaignId}/insights`));
      setUpdated(new Date());
      setError('');
    } catch (err) {
      setError(err.message);
    } finally {
      busy.current = false;
      setLoading(false);
    }
  }, [campaignId]);

  useEffect(() => {
    load();
  }, [load, refreshKey]);

  useEffect(() => {
    if (!poll) return undefined;
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') load();
    }, poll);
    return () => clearInterval(timer);
  }, [load, poll]);

  return { data, error, updated, loading, reload: load };
}
