import React from 'react';

/**
 * Esquemas de cada opción del asistente (96 × 60). Dibujos propios, simples a propósito: muestran
 * de qué se habla, no son detalles constructivos.
 */
const BG = '#f3efe9', LINE = '#475569', BRICK = '#cf8f70', BRICK_D = '#a9694c', JOINT = '#f1e6dc', CONC = '#b9c0c7', CONC_D = '#8b96a1',
  STEEL = '#7d8fa3', WOOD = '#c79a63', WOOD_D = '#94693a', SOIL = '#c9b79c', WHITE = '#ffffff', GLASS = '#bfe0ee', RED = '#c2553a', GREEN = '#7fa36b', DARK = '#374151', HOT = '#ea580c';

const R = (x: number, y: number, w: number, h: number, fill: string, stroke = 'none', sw = 0.8, extra: React.SVGProps<SVGRectElement> = {}) =>
  <rect key={`${x}-${y}-${w}-${h}-${fill}`} x={x} y={y} width={w} height={h} fill={fill} stroke={stroke} strokeWidth={sw} {...extra} />;
const P = (d: string, stroke = LINE, sw = 1, fill = 'none', extra: React.SVGProps<SVGPathElement> = {}) =>
  <path key={d} d={d} stroke={stroke} strokeWidth={sw} fill={fill} strokeLinejoin="round" strokeLinecap="round" {...extra} />;
const C = (cx: number, cy: number, r: number, fill: string, stroke = 'none', sw = 0.8) =>
  <circle key={`${cx}-${cy}-${r}`} cx={cx} cy={cy} r={r} fill={fill} stroke={stroke} strokeWidth={sw} />;
const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const G = (...c: React.ReactNode[]) => <>{c.map((x, i) => <React.Fragment key={i}>{x}</React.Fragment>)}</>;

/** Muro de mampuestos trabados. */
function bricks(x: number, y: number, w: number, h: number, bw: number, bh: number, fill: string, joint = JOINT, holes?: 'h' | 'v') {
  const out: React.ReactNode[] = [R(x, y, w, h, joint)];
  for (let r = 0; r * bh < h - 0.1; r++) {
    for (let c = -1; c * bw < w; c++) {
      const bx = x + c * bw + (r % 2 ? bw / 2 : 0), x1 = Math.max(x, bx), x2 = Math.min(x + w, bx + bw), y1 = y + r * bh, hh = Math.min(bh, y + h - y1) - 0.9;
      if (x2 - x1 < 1.5 || hh <= 0) continue;
      out.push(R(x1, y1, x2 - x1 - 0.9, hh, fill));
      if (holes === 'h' && x2 - x1 > bw * 0.8) for (const i of range(2)) out.push(P(`M${x1 + 1} ${y1 + hh * (i + 1) / 3}H${x2 - 2}`, BRICK_D, 0.5));
      if (holes === 'v' && x2 - x1 > bw * 0.8) for (const i of range(3)) out.push(P(`M${x1 + (x2 - x1) * (i + 1) / 4} ${y1 + 1}V${y1 + hh - 1}`, BRICK_D, 0.6));
    }
  }
  return G(...out);
}
const ground = (y: number) => G(R(0, y, 96, 60 - y, SOIL), P(`M0 ${y}H96`, LINE, 1.2));
/** Piso en perspectiva con sus juntas. */
function floor(fill: string, rows: number, cols: number, joint: string, stagger = false, extra?: React.ReactNode) {
  const y = (t: number) => 18 + 38 * t * t * 0.55 + 38 * t * 0.45;
  const xAt = (u: number, yy: number) => { const k = (yy - 18) / 38; const l = 26 - 24 * k, r = 70 + 24 * k; return l + (r - l) * u; };
  const out: React.ReactNode[] = [R(0, 0, 96, 18, '#e8e2d8'), P('M26 18H70L94 56H2Z', LINE, 0.8, fill)];
  for (const r of range(rows)) {
    const a = y(r / rows), b = y((r + 1) / rows);
    if (r) out.push(P(`M${xAt(0, a)} ${a}H${xAt(1, a)}`, joint, 0.7));
    for (const c of range(cols + 1)) {
      const u = (c + (stagger && r % 2 ? 0.5 : 0)) / cols;
      if (u > 0 && u < 1) out.push(P(`M${xAt(u, a)} ${a}L${xAt(u, b)} ${b}`, joint, 0.7));
    }
  }
  return G(...out, extra);
}
function tiles(fill: string[], n: number, m: number, joint: string) {
  const w = 72 / n, h = 48 / m;
  return G(R(12, 6, 72, 48, joint), ...range(n * m).map(i => R(12 + (i % n) * w + 0.5, 6 + Math.floor(i / n) * h + 0.5, w - 1, h - 1, fill[(i * 7 + Math.floor(i / n) * 3) % fill.length])));
}
/** Casa con techo a dos aguas para mostrar la cubierta. */
const pitched = (fill: string, lines: React.ReactNode) =>
  G(R(20, 36, 56, 18, '#efe7db', LINE), R(42, 42, 11, 12, WOOD_D), P('M12 38L30 12H66L84 38Z', LINE, 1, fill), lines, P('M0 54H96', LINE, 1.2));
const flat = (cover: React.ReactNode) =>
  G(R(16, 26, 64, 28, '#efe7db', LINE), R(42, 38, 11, 16, WOOD_D), R(22, 34, 13, 9, GLASS, LINE), R(60, 34, 13, 9, GLASS, LINE), P('M16 26L28 12H92L80 26Z', LINE, 1, CONC), cover, P('M80 26L92 12V40L80 54Z', LINE, 0.8, '#d8cfc1'), P('M0 54H96', LINE, 1.2));
const layers = (ls: [string, number][]) => {
  let x = 14;
  return G(...ls.map(([f, w], i) => { const g = P(`M${x} ${8 + i * 7}H${x + w}V54H${x}Z`, LINE, 0.7, f); x += w; return g; }));
};
const windowArt = (frame: string, sw: number, glass: number) =>
  G(R(18, 8, 60, 44, frame, LINE), ...[0, 1].map(i => G(R(18 + sw + i * 30, 8 + sw, 30 - sw * 1.5, 44 - 2 * sw, GLASS, LINE, 0.7), ...range(glass - 1).map(k => R(20.5 + sw + i * 30 + k, 10.5 + sw, 25 - sw * 1.5, 39 - 2 * sw, '#d9eef6', LINE, 0.5)), P(`M${24 + sw + i * 30} ${24 + sw}l6 -8`, WHITE, 1.4))), P('M14 53H82', LINE, 1.6));
const none = G(C(48, 30, 17, 'none', '#94a3b8', 3), P('M36 42L60 18', '#94a3b8', 3));
const flame = (x: number, y: number, s = 1) => P(`M${x} ${y}c${-5 * s} ${-5 * s} ${-1 * s} ${-7 * s} 0 ${-12 * s}c${3 * s} ${4 * s} ${6 * s} ${8 * s} 0 ${12 * s}Z`, HOT, 0.6, '#f59e0b');
const split = G(R(22, 10, 52, 15, WHITE, LINE), P('M26 21H70', LINE, 0.8), ...[0, 1, 2].map(i => P(`M${34 + i * 13} 30c-4 5 4 8 0 14`, '#38a3c7', 1.6)));
const ceiling = (under: React.ReactNode) => G(R(0, 5, 96, 11, CONC, LINE), ...range(5).map(i => C(10 + i * 19, 11, 1.5, CONC_D)), under);

const ART: Record<string, Record<number, React.ReactNode>> = {
  tipo: {
    1: G(pitched('#b7785c', P('M21 25H75', '#8f5940', 0.8)), R(26, 42, 9, 7, GLASS, LINE), R(60, 42, 9, 7, GLASS, LINE)),
    2: G(R(6, 28, 42, 26, '#ddd6ca', '#94a3b8'), P('M2 30L27 12L52 30Z', '#94a3b8', 1, '#cbd0d6'), R(48, 28, 38, 26, '#fbd9bf', HOT, 1.4), R(60, 36, 13, 9, GLASS, LINE), P('M46 28H88', HOT, 2), P('M0 54H96', LINE, 1.2)),
    3: G(R(12, 8, 72, 46, WHITE, LINE, 2), P('M44 8V28H12M44 36V54', LINE, 1.6), P('M62 8V26', HOT, 1.8, 'none', { strokeDasharray: '3 3' }), P('M58 47l12 -12l4 4l-12 12z', LINE, 0.8, WOOD), R(68, 28, 13, 8, STEEL, LINE)),
    4: G(R(14, 14, 68, 40, '#efe7db', LINE), R(14, 14, 68, 8, '#c2553a'), R(20, 28, 36, 26, GLASS, LINE), R(62, 28, 14, 26, WOOD_D, LINE), P('M26 50l10 -14', WHITE, 1.6), P('M6 54H90', LINE, 1.2)),
  },
  pl: {
    1: G(R(24, 32, 48, 22, '#efe7db', LINE), P('M20 32H76', LINE, 2.4), R(43, 40, 9, 14, WOOD_D), R(29, 38, 9, 7, GLASS, LINE), R(58, 38, 9, 7, GLASS, LINE), P('M6 54H90', LINE, 1.2)),
    2: G(R(24, 12, 48, 42, '#efe7db', LINE), P('M20 12H76M24 33H72', LINE, 2.2), R(43, 40, 9, 14, WOOD_D), ...[[29, 18], [44, 18], [58, 18], [29, 39], [58, 39]].map(([x, y]) => R(x, y, 9, 7, GLASS, LINE)), P('M6 54H90', LINE, 1.2)),
  },
  ubic: {
    1: G(R(8, 24, 40, 30, '#ddd6ca', '#94a3b8'), R(48, 30, 38, 24, '#fbd9bf', HOT, 1.4), R(60, 37, 13, 8, GLASS, LINE), P('M0 54H96', LINE, 1.4)),
    2: G(R(20, 32, 56, 22, '#ddd6ca', '#94a3b8'), R(20, 9, 40, 23, '#fbd9bf', HOT, 1.4), R(32, 15, 14, 9, GLASS, LINE), P('M16 32H80', CONC_D, 2.6), P('M0 54H96', LINE, 1.4)),
  },
  sis: {
    1: G(bricks(19, 19, 25, 33, 9, 5, BRICK), bricks(52, 19, 25, 33, 9, 5, BRICK), ...[12, 44, 77].map(x => R(x, 12, 7, 42, CONC, LINE)), R(8, 9, 80, 9, CONC, LINE), P('M0 54H96', LINE, 1.4)),
    2: G(bricks(12, 16, 72, 38, 13, 6.4, BRICK, JOINT, 'v'), R(38, 27, 16, 12, GLASS, LINE), R(8, 8, 80, 8, CONC, LINE), P('M0 54H96', LINE, 1.4)),
    3: G(R(12, 10, 72, 44, '#f8fafc'), ...range(9).map(i => R(12 + i * 8.6, 10, 3.2, 44, '#b7c4d1', STEEL, 0.7)), R(12, 8, 72, 4, STEEL), R(12, 51, 72, 4, STEEL), P('M58 11H84V52L58 52Z', WOOD_D, 0.8, '#dcbc8c'), ...range(5).map(i => P(`M${62 + i * 4} ${18 + (i % 3) * 9}l5 2`, WOOD_D, 0.7)), P('M0 56H96', LINE, 1.4)),
  },
  fun: {
    1: G(ground(20), ...[14, 44, 74].map(x => G(R(x, 8, 7, 36, CONC, LINE), P(`M${x - 6} 52H${x + 13}V46L${x + 7} 42H${x}L${x - 6} 46Z`, LINE, 0.8, CONC_D))), R(14, 21, 67, 6, CONC, LINE)),
    2: G(ground(20), bricks(12, 6, 72, 15, 10, 5, BRICK), R(16, 21, 64, 9, CONC, LINE), R(8, 30, 80, 14, CONC_D, LINE)),
    3: G(ground(24), bricks(14, 6, 7, 18, 7, 5, BRICK), bricks(75, 6, 7, 18, 7, 5, BRICK), R(6, 22, 84, 13, CONC, LINE), P('M10 26H86M10 31H86', DARK, 0.9), P('M4 37H92', '#64748b', 1.4)),
    4: G(ground(18), ...[14, 44, 74].map(x => G(R(x, 27, 7, 29, CONC_D, LINE), R(x - 4, 20, 15, 9, CONC, LINE), R(x, 6, 7, 14, CONC, LINE))), R(14, 20, 64, 5, CONC, LINE)),
  },
  mext: {
    1: bricks(14, 8, 68, 45, 22, 11, BRICK, JOINT, 'h'), 2: bricks(14, 8, 68, 45, 22, 11, '#c67d5b', JOINT, 'v'),
    3: G(bricks(10, 8, 50, 45, 12, 5, '#b9694b'), P('M60 8L84 3V48L60 53Z', LINE, 0.8, '#9c5239'), P('M60 17L84 12M60 26L84 21M60 35L84 30M60 44L84 39M72 5.5V14.5M72 24V33M72 41V50', JOINT, 0.9)),
    4: G(bricks(14, 8, 56, 45, 12, 5, '#b9694b'), P('M70 8L79 6V51L70 53Z', LINE, 0.8, '#9c5239')),
    5: bricks(14, 8, 68, 45, 22, 11, CONC, '#e5e8eb'), 6: G(bricks(14, 8, 68, 45, 14, 5.6, RED, '#d8cfc1')),
  },
  mint: {
    1: G(R(14, 8, 62, 46, '#f8fafc', LINE), ...range(6).map(i => R(17 + i * 11, 10, 3, 42, '#b7c4d1', STEEL, 0.6)), P('M44 8H76V54H44Z', LINE, 0.8, '#e6e2dc'), P('M60 8V54', '#c2bcb2', 0.8), ...range(4).map(i => C(47, 14 + i * 11, 0.8, LINE))),
    2: G(bricks(14, 8, 56, 45, 20, 10, BRICK, JOINT, 'h'), P('M70 8L80 5V50L70 53Z', LINE, 0.8, BRICK_D)), 3: G(bricks(14, 8, 60, 45, 20, 10, BRICK, JOINT, 'h'), P('M74 8L79 6.5V51.5L74 53Z', LINE, 0.8, BRICK_D)),
    4: G(bricks(14, 8, 56, 45, 12, 5, '#b9694b'), P('M70 8L81 5V50L70 53Z', LINE, 0.8, '#9c5239')),
  },
  tcu: {
    1: flat(G(P('M18 25L29 13H90L79 25Z', LINE, 0.6, '#c7ced6'), ...range(4).map(i => P(`M${31 + i * 13} 25L${42 + i * 13} 13`, '#64748b', 1)))),
    2: flat(G(P('M18 25L29 13H90L79 25Z', LINE, 0.6, '#c66b50'), P('M44 19H60', WHITE, 4), P('M60 19l9 -9', LINE, 1.4))),
    3: pitched('#8fa0b1', G(...range(9).map(i => P(`M${18 + i * 7.6} 37L${33 + i * 3.8} 13`, '#5f7387', 1)))),
    4: pitched('#c8674a', G(...range(4).map(r => P(range(Math.round(8 + r * 1.6)).map((i, _k, a) => { const y = 17 + r * 6.2, l = 30 - (y - 12) * 0.69, w = (96 - 2 * l) / a.length; return `M${l + i * w} ${y}q${w / 2} 4 ${w} 0`; }).join(''), '#8d3f28', 0.9)))),
    5: pitched('#8c9299', G(...range(4).map(r => { const y = 17 + r * 5.6, l = 30 - (y - 12) * 0.69; return G(P(`M${l} ${y}H${96 - l}`, '#5b636b', 0.9), ...range(7).map(i => P(`M${l + 4 + i * ((96 - 2 * l) / 7) + (r % 2 ? 4 : 0)} ${y}v5`, '#5b636b', 0.8))); }))),
    6: G(P('M10 20L74 12L88 24L24 33Z', LINE, 0.9, '#e2e8ee'), P('M24 33L88 24V40L24 49Z', LINE, 0.9, '#f0cf7a'), P('M10 20L24 33V49L10 36Z', LINE, 0.9, '#dcb95e'), P('M24 49L88 40', STEEL, 2.4), P('M26 18L40 31M42 16L56 28.5M58 14L72 26', STEEL, 1.6)),
  },
  est: {
    1: G(P('M8 46H88L48 12Z', STEEL, 3), P('M28 46V29L48 46V12M48 46L68 29V46', STEEL, 2), P('M8 50H88', LINE, 1)),
    2: G(...range(5).map(i => P(`M${8 + i * 16} 48L${24 + i * 13} 12l7 0L${17 + i * 16} 48Z`, WOOD_D, 0.8, WOOD)), P('M20 20H88M14 32H86', WOOD_D, 2.2)),
  },
  los: {
    1: G(R(6, 12, 84, 8, CONC, LINE), ...range(3).map(i => G(P(`M${8 + i * 28} 40h10v-5h-3v-15h-4v15h-3z`, LINE, 0.8, CONC_D), i < 3 ? G(R(18.5 + i * 28, 20, i === 2 ? 14 : 16.5, 17, BRICK, LINE), ...[0, 1].map(k => R(20.5 + i * 28 + k * 7, 23, 5, 10, JOINT))) : null)), P('M8 16H88', DARK, 0.9)),
    2: G(R(6, 18, 84, 20, CONC, LINE), P('M10 34H86', DARK, 1.5), ...range(8).map(i => C(13 + i * 10, 31, 1.6, DARK)), ...range(12).map(i => C(11 + i * 7, 23 + (i % 3) * 1.8, 0.9, CONC_D)), P('M2 41H94', WOOD_D, 3)),
  },
  tex: {
    1: G(R(14, 6, 68, 48, '#eadfcf', LINE), P('M14 6H56L40 54H14Z', 'none', 0, '#f6f1e7'), P('M66 16h13v7H66zM72.5 23v6h-6v9', LINE, 1.2, '#94a3b8')),
    2: G(R(14, 6, 68, 48, '#d9b48a', LINE), ...range(90).map(i => P(`M${17 + (i * 17) % 62} ${9 + (i * 29) % 42}l1.6 1.4`, i % 2 ? '#b98f62' : '#efd2b0', 1))),
    3: G(R(14, 6, 68, 48, '#cbbfaa', LINE), P('M14 18H82M14 30H82M14 42H82M37 6V18M60 6V18M26 18V30M48 18V30M71 18V30M37 30V42M60 30V42M26 42V54M48 42V54M71 42V54', '#8f836d', 1.2), ...range(30).map(i => C(17 + (i * 23) % 62, 9 + (i * 13) % 42, 0.7, '#a4977f'))),
    4: G(R(14, 6, 68, 48, '#d8d3c7', LINE), P('M14 22H82M14 38H82', '#a8a294', 2), P('M58 6V54', '#a8a294', 2), ...range(24).map(i => C(18 + (i * 19) % 60, 10 + (i * 31) % 40, 0.8, '#bdb7a9'))),
  },
  tes: {
    1: layers([['#b7c4d1', 12], ['#dcbc8c', 8], ['#f4f7fa', 18], ['#cbd0d6', 6], ['#d9b48a', 10]]),
    2: G(R(14, 6, 68, 48, '#c3c8cc', LINE), P('M37 6V54M60 6V54', LINE, 1.4), ...[17, 34, 40, 57, 63, 79].flatMap(x => [10, 30, 50].map(y => C(x, y, 1, LINE)))),
    3: G(R(14, 6, 68, 48, WOOD, LINE), ...range(6).map(i => G(P(`M14 ${14 + i * 8}H82`, WOOD_D, 1.4), P(`M${20 + i * 5} ${10 + i * 8}h14`, WOOD_D, 0.5)))),
  },
  tin: {
    1: G(bricks(10, 6, 30, 48, 12, 6, BRICK), P('M32 6H60L54 54H26Z', LINE, 0.6, '#b8b2a6'), P('M56 6H86V54H48Z', LINE, 0.6, '#ece7dc')),
    2: G(bricks(10, 6, 30, 48, 12, 6, BRICK), P('M32 6H60L54 54H26Z', LINE, 0.6, '#b8b2a6'), P('M56 6H86V54H48Z', LINE, 0.6, WHITE)),
    3: G(bricks(10, 6, 36, 48, 12, 6, BRICK), P('M40 6H86V54H32Z', LINE, 0.6, WHITE), P('M58 30h16M66 24l-8 12', '#94a3b8', 1.2)),
  },
  tp: {
    1: floor('#dcc6a6', 5, 5, '#a98e6b'), 2: floor('#d9dde0', 3, 3, '#a4adb5', false, P('M36 30l10 -8M58 44l12 -10', WHITE, 1.6)),
    3: floor('#c9ced3', 2, 2, '#8d97a1', false, P('M30 40l16 -12', WHITE, 1.8)), 4: floor('#c99e6d', 6, 3, '#8f6638', true),
    6: floor('#a9927a', 6, 3, '#6f5b46', true), 7: floor('#b06f3c', 8, 4, '#6e3f1d', true), 8: floor('#d3cec4', 4, 4, '#8d887d', false, G(...range(40).map(i => C(28 + (i * 17.3) % 40, 21 + (i * i * 5.7) % 33, 0.8, i % 2 ? '#6b665c' : '#a35d44')))),
  },
  tr: { 1: tiles(['#f1f5f8', '#e6edf2'], 6, 5, '#a9b8c4'), 2: tiles(['#dcd8d0', '#e5e2db'], 3, 3, '#a39d92'), 3: tiles(['#4aa3c0', '#78bfd4', '#2f86a6', '#b7dce8'], 14, 10, '#f1f5f8') },
  tci: {
    1: ceiling(G(R(0, 16, 96, 5, WHITE, LINE, 0.7), P('M58 34h16v4H58zM66 38v10', LINE, 1.1, WOOD), P('M66 34L66 23', '#94a3b8', 1, 'none', { strokeDasharray: '2 2' }))),
    3: ceiling(G(...range(5).map(i => P(`M${10 + i * 19} 16V32`, STEEL, 1)), R(0, 32, 96, 4, '#b7c4d1', STEEL, 0.7), R(0, 36, 96, 5, WHITE, LINE, 0.7))),
    4: G(P('M22 50L2 14H94L74 50Z', LINE, 0.9, '#f3f5f7'), P('M36 50L27 14M48 50V14M60 50L69 14M8 24H88M13 34H83M18 43H78', STEEL, 1.5), P('M49 24H66.5L64 34H49Z', 'none', 0, '#fef3c7')),
    5: G(P('M22 50L2 14H94L74 50Z', LINE, 0.9, WOOD), ...range(9).map(i => P(`M${27 + i * 5.2} 50L${12 + i * 9.2} 14`, WOOD_D, 0.9))),
  },
  tv: { 1: windowArt('#c3cad1', 3, 1), 2: windowArt('#6b7683', 4, 2), 3: windowArt(WHITE, 4.6, 2) },
  cor: {
    0: windowArt('#c3cad1', 3, 1),
    1: G(windowArt('#c3cad1', 3, 1), R(18, 4, 60, 28, '#ece7dc', LINE), ...range(6).map(i => P(`M18 ${8 + i * 4}H78`, '#b3ab9b', 0.8))),
    2: G(windowArt('#6b7683', 3, 1), R(18, 4, 60, 28, '#9aa6b2', LINE), ...range(6).map(i => P(`M18 ${8 + i * 4}H78`, '#5f6c79', 1))),
  },
  gas: {
    1: G(ground(34), P('M0 46H52V22H64', '#e0a526', 4), R(62, 12, 22, 20, '#cbd5e1', LINE), C(73, 20, 5, WHITE, LINE), P('M73 20l3 -3', RED, 1.2)),
    2: G(...[26, 50].map(x => G(R(x, 16, 20, 36, '#d8dde3', LINE, 0.9, { rx: 6 }), R(x + 6, 10, 8, 7, '#94a3b8', LINE))), P('M36 10V6H74V20', '#e0a526', 2), P('M10 53H86', LINE, 1.2)),
    3: G(flame(48, 46, 2.4), P('M30 48L66 12', '#b91c1c', 3)),
  },
  tac: {
    0: G(R(32, 6, 32, 46, '#eef2f5', '#94a3b8', 1, { rx: 6 }), P('M41 29l5 6l10 -12', GREEN, 3)),
    1: G(R(32, 5, 32, 46, WHITE, LINE, 1, { rx: 6 }), P('M50 17l-7 12h6l-3 11l9 -14h-6z', HOT, 0.6, '#fbbf24')),
    2: G(R(32, 9, 32, 44, WHITE, LINE, 1, { rx: 5 }), P('M48 9V2', LINE, 3), flame(48, 48, 1), P('M36 34H60', '#cbd5e1', 1)),
    3: G(R(32, 12, 32, 38, WHITE, LINE, 1, { rx: 2 }), P('M48 12V3', LINE, 4), flame(44, 36, 0.8), flame(52, 36, 0.8), C(48, 44, 2.6, '#cbd5e1', LINE)),
    4: G(P('M20 50L34 22H78L64 50Z', LINE, 1, '#33548c'), ...range(4).map(i => P(`M${29 + i * 9} 50L${43 + i * 9} 22`, '#8fb0dd', 1.4)), R(32, 13, 48, 10, '#dfe5ea', LINE, 0.9, { rx: 5 }), C(14, 12, 6, '#fbbf24'), P('M14 2v2M4 12h2M7 5l1.4 1.4M21 5l-1.4 1.4', '#f59e0b', 1.4)),
  },
  cal: {
    0: none,
    1: G(R(24, 16, 48, 32, '#e7e2d8', LINE, 1, { rx: 2 }), ...range(6).map(i => P(`M${31 + i * 7} 22V34`, LINE, 1)), flame(48, 46, 0.7), P('M72 24H88', LINE, 3)),
    2: G(...range(6).map(i => R(22 + i * 9, 18, 7.4, 30, WHITE, LINE, 0.9, { rx: 2 })), P('M14 44H22M76 22H86', HOT, 2.4), ...[34, 48, 62].map(x => P(`M${x} 14c-3 -4 3 -5 0 -9`, HOT, 1.2))),
    3: G(P('M22 14H74L92 54H4Z', LINE, 0.9, '#e4ddd0'), P('M28 20H68Q72 20 72 24T68 28H26Q20 28 20 33T26 38H72Q78 38 78 43T72 48H14', HOT, 2.2)),
  },
  aa: { 0: none, 1: G(P('M10 14H86', LINE, 1), P('M22 14V40H58V52', '#b66a3c', 2.4), P('M27 14V35H63V52', '#cbd5e1', 2.4), R(64, 8, 14, 14, WHITE, LINE, 0.9, { strokeDasharray: '2 2' }), P('M34 14V46', '#38a3c7', 1.6, 'none', { strokeDasharray: '3 2' })), 2: split },
};

export const hasOptionArt = (key: string, value: number) => ART[key]?.[value] !== undefined;

export const OptionArt: React.FC<{ art: string; value: number; className?: string }> = ({ art, value, className }) => {
  const drawing = ART[art]?.[value];
  if (!drawing) return null;
  return (
    <svg viewBox="0 0 96 60" className={className} aria-hidden="true" focusable="false" preserveAspectRatio="xMidYMid slice">
      <rect width="96" height="60" fill={BG} />
      {drawing}
    </svg>
  );
};
