import { MAX_ROUND_POINTS, roundEmoji, type RoundResult } from './scoring';

export function shareText(opts: { number: number; total: number; rounds: RoundResult[]; streak: number; url: string }): string {
  const max = MAX_ROUND_POINTS * opts.rounds.length;
  const tiles = opts.rounds.map(roundEmoji).join('');
  const find = opts.rounds
    .filter((r) => r.mode === 'find')
    .map((r) => (r.distanceKm === 0 ? '📍 bullseye' : `📍 ${formatKm(r.distanceKm ?? 0)}`))
    .join(' · ');
  const lines = [
    `globechan #${opts.number} 🌍 ${opts.total.toLocaleString('en-US')}/${max.toLocaleString('en-US')}`,
    tiles,
  ];
  if (find) lines.push(find);
  if (opts.streak > 1) lines.push(`🔥 ${opts.streak}-day streak`);
  lines.push(opts.url);
  return lines.join('\n');
}

export function formatKm(km: number): string {
  if (km <= 0) return '0 km';
  if (km < 10) return `${km.toFixed(1)} km`;
  return `${Math.round(km).toLocaleString('en-US')} km`;
}
