/**
 * Profile charts, as hand-written SVG strings (no chart library). Drawn at the container's
 * real pixel width so text stays crisp, and redrawn on resize. The data shaping is in
 * src/lib/profile.ts; tapping is handled by the caller with `nearestDay` / `nearestRun`.
 */
import { DAY_MAX, niceRange, scoreBucket, shortDate, type ChartSlot, type LearnSlot, type RunPoint } from '../lib/profile';
import { fmt } from './ui';

export const CHART_H = 190;
const PAD = { top: 12, right: 10, bottom: 26, left: 38 };
const BUCKET_FILL = { g: '#46d39a', y: '#ffd66e', r: '#ff7b7b' };
const AVG_STROKE = '#7f93ff';

const k = (n: number) => (n >= 1000 ? `${+(n / 1000).toFixed(1)}k` : String(n));
const plotW = (w: number) => Math.max(10, w - PAD.left - PAD.right);
const plotH = CHART_H - PAD.top - PAD.bottom;

/** Gridlines with labelled values, on a y scale from `min` to `max`. */
function frame(w: number, min: number, max: number, ticks: number[], inner: string, label: string): string {
  const y = yScale(min, max);
  const grid = ticks
    .map(
      (t) => `<line x1="${PAD.left}" x2="${w - PAD.right}" y1="${y(t)}" y2="${y(t)}" class="grid${t === min ? ' base' : ''}"/>
        <text x="${PAD.left - 8}" y="${y(t) + 4}" text-anchor="end" class="tick">${k(t)}</text>`
    )
    .join('');
  return `<svg class="chart" viewBox="0 0 ${w} ${CHART_H}" width="${w}" height="${CHART_H}" role="img" aria-label="${label}">${grid}${inner}</svg>`;
}

const yScale = (min: number, max: number) => (v: number) => PAD.top + plotH - ((v - min) / (max - min)) * plotH;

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
  const y = yScale(0, DAY_MAX);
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
    0,
    DAY_MAX,
    [0, 2500, 5000, 7500],
    bars + avg + xLabels(w, shortDate(slots[0].date, thisYear), shortDate(slots[n - 1].date, thisYear)),
    `Daily scores, ${shortDate(slots[0].date, thisYear)} to ${shortDate(slots[n - 1].date, thisYear)}`
  );
}

/** The slot under a tap at `px`, snapped to the nearest one that `has` something. */
function nearestSlot(n: number, w: number, px: number, has: (i: number) => boolean): number | null {
  const i = Math.max(0, Math.min(n - 1, Math.floor((px - PAD.left) / (plotW(w) / n))));
  for (let d = 0; d < n; d++) {
    if (i - d >= 0 && has(i - d)) return i - d;
    if (i + d < n && has(i + d)) return i + d;
  }
  return null;
}

/** The daily slot under a tap at `px`, snapped to the nearest day with a game. */
export const nearestDay = (slots: ChartSlot[], w: number, px: number) => nearestSlot(slots.length, w, px, (i) => slots[i].total !== null);

const LEARN_BAR = '#7fd8cb';
const UNLOCK_STROKE = '#6276e6';

/**
 * Learn: a bar per day for minutes learned, and a line for the unlocked count climbing, on
 * its own scale (its latest value labelled at the end, since the axis is the minutes').
 */
export function learnChart(slots: LearnSlot[], w: number, selected: number | null, thisYear: number): string {
  const n = slots.length;
  const step = plotW(w) / n;
  const bw = Math.max(1.5, Math.min(16, step * 0.72));
  const mins = slots.map((s) => s.minutes ?? 0);
  const { min, max, ticks } = niceRange([0, ...mins, 5]);
  const y = yScale(min, max);
  let bars = '';
  slots.forEach((s, i) => {
    if (s.minutes === null) return;
    const x = dayX(w, n, i);
    const top = Math.min(y(s.minutes), PAD.top + plotH - 2);
    const on = i === selected;
    if (on) bars += `<rect x="${x - Math.max(step, 12) / 2}" y="${PAD.top - 4}" width="${Math.max(step, 12)}" height="${plotH + 4}" rx="6" class="sel-col"/>`;
    bars += `<rect x="${x - bw / 2}" y="${top}" width="${bw}" height="${PAD.top + plotH - top}" rx="${Math.min(4, bw / 2)}" fill="${LEARN_BAR}"
      class="bar${selected !== null && !on ? ' dim' : ''}"/>`;
  });
  const top = Math.max(1, ...slots.map((s) => s.unlocked));
  const uy = (v: number) => PAD.top + plotH - (v / top) * plotH * 0.92;
  const line = slots.map((s, i) => `${i ? 'L' : 'M'}${dayX(w, n, i).toFixed(1)},${uy(s.unlocked).toFixed(1)}`).join('');
  const last = slots[n - 1];
  const label = `<text x="${(dayX(w, n, n - 1) - 4).toFixed(1)}" y="${(uy(last.unlocked) - 7).toFixed(1)}" text-anchor="end" class="tick unl" fill="${UNLOCK_STROKE}">${last.unlocked}</text>`;
  return frame(
    w,
    min,
    max,
    ticks,
    bars + `<path d="${line}" class="avg" stroke="${UNLOCK_STROKE}"/>` + label + xLabels(w, shortDate(slots[0].date, thisYear), shortDate(last.date, thisYear)),
    `Minutes learning a day and countries unlocked, ${shortDate(slots[0].date, thisYear)} to ${shortDate(last.date, thisYear)}`
  );
}

export const nearestLearnDay = (slots: LearnSlot[], w: number, px: number) => nearestSlot(slots.length, w, px, (i) => slots[i].minutes !== null);

const INSET = 12;

/** Runs are spread by order (run 1…N), not time, so a burst of runs in one evening doesn't bunch up. */
function runGeometry(points: RunPoint[], w: number) {
  const n = points.length;
  const range = niceRange(points.flatMap((p) => [p.score, p.pb]));
  const x = (i: number) => (n === 1 ? PAD.left + plotW(w) / 2 : PAD.left + INSET + (i / (n - 1)) * (plotW(w) - INSET * 2));
  return { ...range, x, y: yScale(range.min, range.max) };
}

/**
 * Each run's score as a line with a soft fill under it, the best so far as a dashed line
 * behind, and dots: filled for a new personal best, small rings for the rest (left out
 * when runs are packed too tight to tap one apart; taps snap to the nearest run anyway).
 * `first` is the number of the first run shown (older runs may be cut off).
 */
export function runChart(points: RunPoint[], w: number, selected: number | null, color: string, first = 1): string {
  const { min, max, ticks, x, y } = runGeometry(points, w);
  const n = points.length;
  const xy = (p: RunPoint, i: number) => `${x(i).toFixed(1)},${y(p.score).toFixed(1)}`;
  const line = points.map((p, i) => `${i ? 'L' : 'M'}${xy(p, i)}`).join('');
  const base = y(min).toFixed(1);
  const area = n > 1 ? `<path d="${line}L${x(n - 1).toFixed(1)},${base}L${x(0).toFixed(1)},${base}Z" fill="${color}" class="area"/>` : '';
  const pb = n > 1 ? points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.pb).toFixed(1)}`).join('') : '';
  const roomy = n < 2 || plotW(w) / (n - 1) >= 9;
  const guide =
    selected === null ? '' : `<line x1="${x(selected)}" x2="${x(selected)}" y1="${PAD.top}" y2="${base}" class="guide" stroke="${color}"/>`;
  const dots = points
    .map((p, i) => {
      const on = i === selected;
      if (!on && !p.isPb && !roomy) return '';
      const r = on ? 7 : p.isPb ? 5 : 3.5;
      return `<circle cx="${x(i).toFixed(1)}" cy="${y(p.score).toFixed(1)}" r="${r}"
        class="dot${p.isPb ? ' pb' : ''}${on ? ' on' : ''}" fill="${p.isPb || on ? color : '#fff'}" stroke="${color}"/>`;
    })
    .join('');
  const last = first + n - 1;
  return frame(
    w,
    min,
    max,
    ticks,
    `${area}${pb ? `<path d="${pb}" class="pb-line" stroke="${color}"/>` : ''}<path d="${line}" class="score-line" stroke="${color}"/>${guide}${dots}${xLabels(w, `Run ${first}`, `Run ${last}`)}`,
    `${n} runs, scores from ${fmt(Math.min(...points.map((p) => p.score)))} to ${fmt(Math.max(...points.map((p) => p.score)))}`
  );
}

/** The run nearest a tap at `px`. */
export function nearestRun(points: RunPoint[], w: number, px: number): number {
  const { x } = runGeometry(points, w);
  let best = 0;
  points.forEach((_, i) => {
    if (Math.abs(x(i) - px) < Math.abs(x(best) - px)) best = i;
  });
  return best;
}
