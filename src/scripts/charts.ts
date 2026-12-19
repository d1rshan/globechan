/**
 * Profile charts, as hand-written SVG strings (no chart library). Drawn at the container's
 * real pixel width so text stays crisp, and redrawn on resize. The data shaping is in
 * src/lib/profile.ts; tapping is handled by the caller with `nearestIndex`.
 */
import { DAY_MAX, scoreBucket, shortDate, type ChartSlot, type RunPoint } from '../lib/profile';
import { fmt } from './ui';

export const CHART_H = 190;
const PAD = { top: 12, right: 10, bottom: 26, left: 38 };
const BUCKET_FILL = { g: '#46d39a', y: '#ffd66e', r: '#ff7b7b' };
const AVG_STROKE = '#7f93ff';

const k = (n: number) => (n >= 1000 ? `${+(n / 1000).toFixed(1)}k` : String(n));
const plotW = (w: number) => Math.max(10, w - PAD.left - PAD.right);
const plotH = CHART_H - PAD.top - PAD.bottom;

function frame(w: number, max: number, ticks: number[], inner: string, label: string): string {
  const y = (v: number) => PAD.top + plotH - (v / max) * plotH;
  const grid = ticks
    .map(
      (t) => `<line x1="${PAD.left}" x2="${w - PAD.right}" y1="${y(t)}" y2="${y(t)}" class="grid${t === 0 ? ' base' : ''}"/>
        <text x="${PAD.left - 8}" y="${y(t) + 4}" text-anchor="end" class="tick">${k(t)}</text>`
    )
    .join('');
  return `<svg class="chart" viewBox="0 0 ${w} ${CHART_H}" width="${w}" height="${CHART_H}" role="img" aria-label="${label}">${grid}${inner}</svg>`;
}

function xLabels(w: number, first: string, last: string): string {
  const yPos = CHART_H - 6;
  return `<text x="${PAD.left}" y="${yPos}" class="tick">${first}</text>
    <text x="${w - PAD.right}" y="${yPos}" text-anchor="end" class="tick">${last}</text>`;
}

/** Slot centres for the daily chart. */
const dayX = (w: number, n: number, i: number) => PAD.left + (plotW(w) / n) * (i + 0.5);

/** One bar per puzzle coloured by score, gaps for missed days, and the 7-day average line. */
export function dailyChart(slots: ChartSlot[], w: number, selected: number | null, thisYear: number): string {
  const n = slots.length;
  const step = plotW(w) / n;
  const bw = Math.max(1.5, Math.min(16, step * 0.72));
  const y = (v: number) => PAD.top + plotH - (v / DAY_MAX) * plotH;
  let bars = '';
  slots.forEach((s, i) => {
    if (s.total === null) return;
    const x = dayX(w, n, i);
    const top = Math.min(y(s.total), PAD.top + plotH - 2); // a 0 still shows as a sliver
    const h = PAD.top + plotH - top;
    const on = i === selected;
    if (on) bars += `<rect x="${x - Math.max(step, 12) / 2}" y="${PAD.top - 4}" width="${Math.max(step, 12)}" height="${plotH + 4}" rx="6" class="sel-col"/>`;
    bars += `<rect x="${x - bw / 2}" y="${top}" width="${bw}" height="${h}" rx="${Math.min(4, bw / 2)}" fill="${BUCKET_FILL[scoreBucket(s.total)]}"
      class="bar${selected !== null && !on ? ' dim' : ''}"/>`;
  });
  // The average line, broken where a week had no games.
  let path = '';
  let pen = false;
  slots.forEach((s, i) => {
    if (s.avg === null) return void (pen = false);
    path += `${pen ? 'L' : 'M'}${dayX(w, n, i).toFixed(1)},${y(s.avg).toFixed(1)}`;
    pen = true;
  });
  const avg = path ? `<path d="${path}" class="avg" stroke="${AVG_STROKE}"/>` : '';
  return frame(
    w,
    DAY_MAX,
    [0, 2500, 5000, 7500],
    bars + avg + xLabels(w, shortDate(slots[0].date, thisYear), shortDate(slots[n - 1].date, thisYear)),
    `Daily scores, ${shortDate(slots[0].date, thisYear)} to ${shortDate(slots[n - 1].date, thisYear)}`
  );
}

/** The daily slot under a tap at `px`, snapped to the nearest day with a game. */
export function nearestDay(slots: ChartSlot[], w: number, px: number): number | null {
  const n = slots.length;
  const i = Math.max(0, Math.min(n - 1, Math.floor((px - PAD.left) / (plotW(w) / n))));
  for (let d = 0; d < n; d++) {
    if (slots[i - d]?.total != null) return i - d;
    if (slots[i + d]?.total != null) return i + d;
  }
  return null;
}

function niceMax(v: number): number {
  if (v <= 0) return 100;
  const mag = 10 ** Math.floor(Math.log10(v));
  return [1, 2, 2.5, 5, 10].map((m) => m * mag).find((m) => m >= v)!;
}

function runGeometry(points: RunPoint[], w: number) {
  const max = niceMax(Math.max(...points.map((p) => p.score)) * 1.08);
  const t0 = points[0].at;
  const t1 = points[points.length - 1].at;
  const inset = 10;
  const x = (t: number) => (t1 === t0 ? PAD.left + plotW(w) / 2 : PAD.left + inset + ((t - t0) / (t1 - t0)) * (plotW(w) - inset * 2));
  const y = (v: number) => PAD.top + plotH - (v / max) * plotH;
  return { max, x, y };
}

const dayOf = (t: number) => new Date(t).toISOString().slice(0, 10);

/** A dot per run over time, and the personal best as a step line. */
export function runChart(points: RunPoint[], w: number, selected: number | null, color: string, thisYear: number): string {
  const { max, x, y } = runGeometry(points, w);
  let step = '';
  points.forEach((p, i) => {
    step += i === 0 ? `M${x(p.at).toFixed(1)},${y(p.pb).toFixed(1)}` : `H${x(p.at).toFixed(1)}V${y(p.pb).toFixed(1)}`;
  });
  step += `H${w - PAD.right}`;
  const dots = points
    .map((p, i) => {
      const on = i === selected;
      return `<circle cx="${x(p.at).toFixed(1)}" cy="${y(p.score).toFixed(1)}" r="${on ? 7 : p.isPb ? 5.5 : 4.5}"
        class="dot${p.isPb ? ' pb' : ''}${on ? ' on' : ''}" fill="${p.isPb || on ? color : '#fff'}" stroke="${color}"/>`;
    })
    .join('');
  const first = shortDate(dayOf(points[0].at), thisYear);
  const last = shortDate(dayOf(points[points.length - 1].at), thisYear);
  return frame(
    w,
    max,
    [0, max / 2, max],
    `<path d="${step}" class="pb-line" stroke="${color}"/>${dots}${xLabels(w, first, last)}`,
    `${points.length} runs from ${first} to ${last}; best ${fmt(points[points.length - 1].pb)}`
  );
}

/** The run nearest a tap at `px` (by time, which is what the x axis shows). */
export function nearestRun(points: RunPoint[], w: number, px: number): number {
  const { x } = runGeometry(points, w);
  let best = 0;
  points.forEach((p, i) => {
    if (Math.abs(x(p.at) - px) < Math.abs(x(points[best].at) - px)) best = i;
  });
  return best;
}
