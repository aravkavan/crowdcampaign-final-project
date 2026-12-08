// The campaign's ideas and stats as a CSV file (for the report, or a spreadsheet).
// Cells that start with = + - @ are prefixed with ' so a spreadsheet never runs them as formulas.
import { themeLabel } from '../themes/themes.js';
import { ageGroup, sourceOf } from './build.js';

function cell(value) {
  if (value === null || value === undefined) return '';
  let text = String(value);
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function ideasCsv(ideas, profiles) {
  const factorNames = [...new Set(ideas.flatMap((i) => (i.evaluation?.factors ?? []).map((f) => f.name)))];
  const header = [
    'rank', 'title', 'idea', 'theme', 'from', 'by', 'age_group', 'country', 'overall',
    ...factorNames, 'judge_runs', 'judge_spread', 'safety', 'trust', 'audience_like_rate', 'share', 'click', 'skip', 'top10', 'winner', 'added',
  ];
  const rows = ideas.map((i) => {
    const e = i.evaluation ?? {};
    const a = i.audience;
    const src = sourceOf(i);
    const profile = profiles.get(i.author.id);
    return [
      i.rank, i.title, i.content, themeLabel(i.theme), src,
      i.author.agent ? `${i.author.agent.name} (AI)` : i.author.merge ? 'Merged idea' : i.author.username,
      i.author.agent ? ageGroup(i.author.agent.age) : profile?.age_group ?? '',
      i.author.agent ? i.author.agent.country : profile?.country ?? '',
      e.overall,
      ...factorNames.map((name) => (e.factors ?? []).find((f) => f.name === name)?.score ?? ''),
      e.runs, e.spread, i.safety?.status ?? '', i.trust?.label ?? '', a?.like_rate ?? '', a?.share ?? '', a?.click ?? '', a?.skip ?? '',
      i.shortlisted ? 'yes' : 'no', i.is_winner ? 'yes' : 'no', new Date(i.created_at).toISOString(),
    ];
  });
  // A byte-order mark so Excel opens accented names (Laia, Barça...) correctly.
  return `﻿${[header, ...rows].map((r) => r.map(cell).join(',')).join('\r\n')}\r\n`;
}
