import type { SceneKind } from '../campaign/cutscene';
import { strings } from '../data/strings';
import { button, el } from './dom';

const NS = 'http://www.w3.org/2000/svg';
const W = 480;
const H = 200;

function svg(tag: string, attrs: Record<string, string | number>): SVGElement {
  const node = document.createElementNS(NS, tag);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, String(value));
  return node;
}

function banner(x: number, y: number, color: string): SVGElement[] {
  return [
    svg('rect', { x, y, width: 3, height: 46, fill: '#3b2614' }),
    svg('path', { d: `M${x + 3} ${y} l30 6 l-8 8 l8 8 l-30 0 z`, fill: color }),
    svg('circle', { cx: x + 15, cy: y + 10, r: 3.5, fill: '#f3e7c4' }),
  ];
}

function house(x: number, y: number, size: number): SVGElement[] {
  return [
    svg('rect', { x, y, width: size, height: size * 0.7, fill: '#b9a27a', stroke: '#4a2e19' }),
    svg('path', { d: `M${x - 3} ${y} L${x + size / 2} ${y - size * 0.55} L${x + size + 3} ${y} z`, fill: '#8e3b2c' }),
    svg('rect', { x: x + size * 0.4, y: y + size * 0.35, width: size * 0.2, height: size * 0.35, fill: '#4a2e19' }),
  ];
}

function wall(x: number, y: number, width: number, height: number): SVGElement[] {
  const parts: SVGElement[] = [svg('rect', { x, y, width, height, fill: '#9c8f74', stroke: '#4a3a26' })];
  for (let cx = x; cx < x + width - 4; cx += 12) parts.push(svg('rect', { x: cx, y: y - 6, width: 7, height: 6, fill: '#9c8f74' }));
  for (const tx of [x - 8, x + width / 2 - 10, x + width - 12]) {
    parts.push(svg('rect', { x: tx, y: y - 18, width: 20, height: height + 18, fill: '#8a7d63', stroke: '#4a3a26' }));
  }
  return parts;
}

function soldiers(x: number, y: number, count: number, color: string, dir: 1 | -1): SVGElement[] {
  const parts: SVGElement[] = [];
  for (let i = 0; i < count; i++) {
    const sx = x + i * 11 * dir;
    const sy = y + (i % 3) * 6;
    parts.push(svg('rect', { x: sx, y: sy, width: 6, height: 12, fill: color }),
      svg('circle', { cx: sx + 3, cy: sy - 3, r: 3, fill: '#d9b48a' }),
      svg('line', { x1: sx + 7, y1: sy - 12, x2: sx + 7, y2: sy + 12, stroke: '#3b2614', 'stroke-width': 1.5 }));
  }
  return parts;
}

function ship(x: number, y: number): SVGElement[] {
  return [
    svg('path', { d: `M${x} ${y} h46 l-8 10 h-30 z`, fill: '#5b3a22' }),
    svg('rect', { x: x + 21, y: y - 30, width: 2, height: 30, fill: '#3b2614' }),
    svg('path', { d: `M${x + 23} ${y - 28} l18 10 l-18 10 z`, fill: '#efe3c0' }),
  ];
}

/** Kodla çizilen ara sahne görseli (dış dosya yok). */
export function drawScene(kind: SceneKind, label: string): SVGElement {
  const root = svg('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': label, class: 'sahne' });
  const sky = svg('linearGradient', { id: 'gok', x1: 0, y1: 0, x2: 0, y2: 1 });
  sky.append(svg('stop', { offset: '0', 'stop-color': kind === 'battle' ? '#c9774a' : '#e7b873' }),
    svg('stop', { offset: '1', 'stop-color': '#f3e2b8' }));
  const defs = svg('defs', {});
  defs.append(sky);
  root.append(defs, svg('rect', { width: W, height: H, fill: 'url(#gok)' }),
    svg('circle', { cx: 380, cy: 52, r: 22, fill: '#fff1c9', opacity: 0.85 }),
    svg('path', { d: `M0 130 Q90 92 190 122 T380 112 T${W} 120 V${H} H0 z`, fill: '#8c9a5b' }));
  const parts: SVGElement[] = [];
  if (kind === 'sea' || kind === 'river') {
    parts.push(svg('path', { d: kind === 'sea' ? `M0 150 H${W} V${H} H0 z` : `M0 148 Q240 128 ${W} 150 V172 Q240 152 0 172 z`, fill: '#3f7a8c' }));
  }
  parts.push(svg('rect', { x: 0, y: 168, width: W, height: 32, fill: '#6f7f45' }));
  if (kind === 'village') {
    parts.push(...house(70, 122, 28), ...house(120, 128, 24), ...house(250, 124, 30), ...house(300, 132, 22),
      svg('path', { d: 'M100 96 q-8 -10 0 -20 q8 -10 0 -20', stroke: '#9a9081', fill: 'none', 'stroke-width': 3 }),
      ...banner(190, 104, '#a3262a'));
  } else if (kind === 'siege') {
    parts.push(...wall(240, 100, 200, 50), ...soldiers(40, 158, 12, '#a3262a', 1), ...banner(30, 112, '#a3262a'),
      ...banner(330, 54, '#4b5a8c'));
  } else if (kind === 'river') {
    parts.push(...ship(150, 146), ...ship(260, 152), ...soldiers(340, 126, 6, '#a3262a', 1), ...banner(410, 84, '#a3262a'),
      ...soldiers(40, 172, 5, '#a3262a', 1));
  } else if (kind === 'battle') {
    parts.push(...soldiers(30, 150, 14, '#a3262a', 1), ...soldiers(450, 150, 14, '#4b5a8c', -1),
      ...banner(20, 104, '#a3262a'), ...banner(440, 104, '#4b5a8c'));
  } else {
    parts.push(...wall(150, 96, 260, 54), svg('ellipse', { cx: 280, cy: 92, rx: 34, ry: 26, fill: '#a99c80' }),
      svg('rect', { x: 246, y: 92, width: 68, height: 10, fill: '#a99c80' }),
      ...ship(20, 168), ...ship(80, 176), ...banner(60, 120, '#a3262a'));
  }
  root.append(...parts);
  return root;
}

/** Tam ekran ara sahne: görsel, başlık, yıl, metin ve "Geç". */
export function showCutscene(root: HTMLElement, kind: SceneKind, title: string, year: string, body: string, onDone: () => void): void {
  const done = button(strings.cutscene.skip, onDone, { class: 'birincil' });
  root.replaceChildren(el('main', { class: 'perde' }, el('section', {
    class: 'parsomen ara-sahne', role: 'dialog', 'aria-label': title,
  }, drawScene(kind, `${title} · ${year}`), el('h1', {}, title), el('p', { class: 'yil' }, year), el('p', {}, body),
  el('div', { class: 'eylemler' }, done))));
  done.focus();
}
