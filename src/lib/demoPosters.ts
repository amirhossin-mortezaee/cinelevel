import { paletteFor } from './constants';
import type { TitleType } from './types';

/**
 * Generates lightweight, offline poster art (SVG data URL) for the demo library,
 * so the poster feature is visible in the sample data without bundling bitmaps.
 */
function escapeXml(s: string): string {
  return s.replace(/[<>&"']/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' })[c]!);
}

function wrapTitle(name: string, maxChars = 13): string[] {
  const words = name.trim().split(/\s+/);
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (next.length > maxChars && cur) {
      lines.push(cur);
      cur = w;
    } else {
      cur = next;
    }
  }
  if (cur) lines.push(cur);
  if (lines.length > 3) return [lines[0], lines[1], `${lines[2]}…`];
  return lines;
}

const CREAM = '#fbf5e9';
const INK = '#1a1512';
const GOLD = '#f2a516';

function motif(kind: number): string {
  switch (kind) {
    case 0:
      // sun over a horizon
      return `
        <circle cx="300" cy="300" r="150" fill="${GOLD}"/>
        <circle cx="300" cy="300" r="196" fill="none" stroke="${CREAM}" stroke-opacity=".35" stroke-width="3" stroke-dasharray="4 14"/>
        <rect x="70" y="452" width="460" height="7" fill="${INK}" opacity=".55"/>
        <rect x="120" y="472" width="360" height="4" fill="${INK}" opacity=".4"/>
        <rect x="160" y="488" width="280" height="3" fill="${INK}" opacity=".3"/>
        <path d="M120 452 L200 392 L262 452 Z" fill="${INK}" opacity=".6"/>
        <path d="M340 452 L420 372 L496 452 Z" fill="${INK}" opacity=".72"/>`;
    case 1:
      // eclipse rings
      return `
        <circle cx="300" cy="310" r="208" fill="none" stroke="${CREAM}" stroke-opacity=".28" stroke-width="16"/>
        <circle cx="300" cy="310" r="152" fill="none" stroke="${CREAM}" stroke-opacity=".55" stroke-width="22"/>
        <circle cx="300" cy="310" r="92" fill="${GOLD}"/>
        <circle cx="332" cy="282" r="92" fill="${INK}" opacity=".82"/>
        <circle cx="300" cy="310" r="252" fill="none" stroke="${CREAM}" stroke-opacity=".2" stroke-width="2" stroke-dasharray="3 10"/>`;
    case 2:
      // mountains + moon
      return `
        <circle cx="422" cy="186" r="58" fill="${CREAM}" opacity=".92"/>
        <circle cx="422" cy="186" r="86" fill="none" stroke="${CREAM}" stroke-opacity=".35" stroke-width="2"/>
        <path d="M0 540 L180 268 L332 540 Z" fill="${INK}" opacity=".5"/>
        <path d="M236 540 L396 300 L600 540 Z" fill="${INK}" opacity=".68"/>
        <path d="M180 268 L214 322 L188 334 L166 312 Z" fill="${CREAM}" opacity=".75"/>
        <path d="M396 300 L428 352 L402 362 L380 340 Z" fill="${CREAM}" opacity=".7"/>
        <circle cx="128" cy="140" r="3" fill="${CREAM}" opacity=".8"/>
        <circle cx="214" cy="96" r="2.5" fill="${CREAM}" opacity=".7"/>
        <circle cx="318" cy="150" r="2.5" fill="${CREAM}" opacity=".6"/>`;
    default:
      // arched gate + stripes
      return `
        <rect x="150" y="110" width="300" height="430" rx="150" fill="${GOLD}"/>
        <rect x="184" y="146" width="232" height="394" rx="116" fill="${INK}" opacity=".86"/>
        <rect x="272" y="250" width="56" height="430" fill="${CREAM}" opacity=".25"/>
        <rect x="236" y="330" width="128" height="5" fill="${CREAM}" opacity=".5"/>
        <rect x="214" y="352" width="172" height="4" fill="${CREAM}" opacity=".35"/>
        <circle cx="300" cy="150" r="11" fill="${CREAM}" opacity=".7"/>`;
  }
}

export interface DemoPosterInput {
  name: string;
  type: TitleType;
  genre: string;
  year: number | null;
  color: number;
}

export function makeDemoPoster(input: DemoPosterInput): string {
  const [c1, c2] = paletteFor(input.color);
  const lines = wrapTitle(input.name);
  const fontSize = lines.length >= 3 ? 50 : 58;
  const lineHeight = fontSize + 12;
  const firstY = 764 - (lines.length - 1) * lineHeight;
  const seed = input.name.length + input.color + (input.type === 'series' ? 2 : 0);
  const kind = seed % 4;
  const safeName = escapeXml(input.name);
  const badge = input.type === 'series' ? 'سریال' : 'فیلم';
  const meta = escapeXml(`${input.genre}${input.year ? ` • ${input.year}` : ''}`);

  const titleTspans = lines
    .map(
      (line, i) =>
        `<text x="300" y="${firstY + i * lineHeight}" font-size="${fontSize}" font-weight="bold" fill="${CREAM}" stroke="${INK}" stroke-width="10" stroke-opacity=".45" paint-order="stroke" letter-spacing="-1">${escapeXml(line)}</text>`,
    )
    .join('');

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="900" viewBox="0 0 600 900">
<defs>
<linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient>
<linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset=".3" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".82"/></linearGradient>
</defs>
<rect width="600" height="900" fill="url(#g)"/>
<g opacity=".9">${motif(kind)}</g>
<rect width="600" height="900" fill="url(#s)"/>
<g fill="${CREAM}" opacity=".5">
<rect x="0" y="0" width="14" height="900"/><rect x="586" y="0" width="14" height="900"/>
</g>
<g fill="${INK}" opacity=".5">
${[40, 140, 240, 340, 440, 540].map((y) => `<rect x="2" y="${y}" width="8" height="14" rx="2"/><rect x="590" y="${y}" width="8" height="14" rx="2"/>`).join('')}
</g>
<g font-family="Tahoma, 'Segoe UI', 'Noto Naskh Arabic', sans-serif" direction="rtl" text-anchor="middle">
${titleTspans}
<text x="300" y="836" font-size="27" fill="${CREAM}" opacity=".88">${meta}</text>
</g>
<g font-family="Tahoma, 'Segoe UI', 'Noto Naskh Arabic', sans-serif" direction="rtl">
<rect x="424" y="34" width="140" height="44" rx="6" fill="${CREAM}"/>
<text x="494" y="65" font-size="26" font-weight="bold" text-anchor="middle" fill="${INK}">${badge}</text>
</g>
<g aria-hidden="true"><title>${safeName}</title></g>
</svg>`;

  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
