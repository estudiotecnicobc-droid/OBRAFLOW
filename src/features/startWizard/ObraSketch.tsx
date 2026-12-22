import React, { useEffect, useId, useState } from 'react';
import type { V } from '../quickBudget/types';
import type { ObraTipo } from './obraModel';

const LINE = '#475569', HOT = '#ea580c', GHOST = '#b6bec8', GLASS = '#bfe0ee';
const m = (x: number) => `${(Math.round(x * 10) / 10).toLocaleString('es-AR')} m`;
const range = (n: number) => Array.from({ length: Math.max(0, Math.round(n)) }, (_, i) => i);
type Pt = [number, number];
const poly = (...p: Pt[]) => p.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');

/** Campos que se entienden mejor mirando la planta que la casa por fuera. */
const INSIDE = new Set(['dorm', 'ban', 'toi', 'priv', 'lint', 'pint', 'mint', 'mdem', 'mnue', 'tp', 'tr', 'coc', 'sup', 'per']);
const OUTSIDE = new Set(['pl', 'ubic', 'fr', 'fo', 'h', 'apoyo', 'sis', 'fun', 'mext', 'tcu', 'est', 'tex', 'tes', 'los', 'nven', 'sven', 'pext', 'rej', 'cor', 'ta', 'tl']);

const Label: React.FC<{ x: number; y: number; hot?: boolean; anchor?: 'start' | 'middle' | 'end'; children: React.ReactNode }> = ({ x, y, hot, anchor = 'middle', children }) => (
  <text x={x} y={y} textAnchor={anchor} fontSize="12" fontWeight={hot ? 700 : 600} fill={hot ? HOT : '#334155'} stroke="#faf8f5" strokeWidth="3" paintOrder="stroke">{children}</text>
);
const Dim: React.FC<{ a: Pt; b: Pt; hot?: boolean }> = ({ a, b, hot }) => (
  <g stroke={hot ? HOT : LINE} strokeWidth={hot ? 2.4 : 1}>
    <line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} />
    <circle cx={a[0]} cy={a[1]} r={hot ? 2.4 : 1.5} fill={hot ? HOT : LINE} stroke="none" />
    <circle cx={b[0]} cy={b[1]} r={hot ? 2.4 : 1.5} fill={hot ? HOT : LINE} stroke="none" />
  </g>
);

/** La casa por fuera, a escala con frente, fondo, altura y plantas. */
const Outside: React.FC<{ v: V; focus?: string }> = ({ v, focus }) => {
  const uid = useId().replace(/:/g, '');
  const pl = v.pl ?? 1, upper = v.ubic === 2, addition = v.ubic !== undefined;
  const fr = Math.min(60, Math.max(1.5, v.fr)), fo = Math.min(60, Math.max(1.5, v.fo)), h = Math.min(6, Math.max(2, v.h)) * pl;
  const heavy = v.tcu <= 2 && v.sis !== 3;
  const KX = 0.5, KY = 0.3;
  const rise = heavy ? 0 : Math.max(0.9, Math.min(2.4, fo * 0.16));
  const base = upper ? 3 : 0, back = addition && !upper ? 4 : 0;
  const s = Math.min(222 / (fr + (fo + back) * KX), 128 / (h + base + rise + (fo + back) * KY));
  const w = fr * s, dx = fo * KX * s, dy = fo * KY * s, H = h * s, B = base * s;
  const x0 = 48 + (222 - w - dx - back * KX * s) / 2, yg = 178, y1 = yg - B;
  const A: Pt = [x0, y1], Bp: Pt = [x0 + w, y1], Cp: Pt = [x0 + w + dx, y1 - dy];
  const top = (p: Pt): Pt => [p[0], p[1] - H];
  const D: Pt = [x0 + dx, y1 - dy];
  const walls = ['sis', 'mext', 'tex', 'tes', 'ter', 'per'].includes(focus ?? ''), roof = ['tcu', 'est', 'los'].includes(focus ?? '');
  const finished = ['tex', 'tes'].includes(focus ?? '');
  const wallFill = finished ? (v.sis === 3 ? ['#d9b48a', '#c3c8cc', '#c79a63'][v.tes - 1] : ['#f6f1e7', '#d9b48a', '#cbbfaa', '#d8d3c7'][v.tex - 1]) : `url(#${uid}w)`;
  const n = Math.max(0, Math.round(v.nven ?? 2)), nf = Math.min(Math.ceil(n * 0.6), 8 * pl), ns = Math.min(n - nf, 5 * pl);
  const perFloorF = Math.ceil(nf / pl), perFloorS = Math.ceil(ns / pl), fh = H / pl;
  const hotWin = ['nven', 'sven', 'cor', 'rej', 'tv'].includes(focus ?? '');
  const door = (v.pext ?? 1) > 0;
  const colN = Math.max(2, Math.ceil(fr / 4.2) + 1);
  const roofTex = { 3: '#8fa0b1', 4: '#c8674a', 5: '#8c9299', 6: '#dfe5eb' }[v.tcu] ?? '#c7ced6';
  const ridge = rise * s;
  // Recorte del cielo que sobra, de a saltos para que el dibujo no cambie de tamaño con cada tecla.
  const highest = y1 - H - dy - ridge - (back ? H * 0.12 + back * KY * s + 14 : 0);
  const crop = Math.max(0, Math.min(80, Math.floor((highest - 14) / 20) * 20));
  const ghostX = [x0 - 6, x0 + w + 6];
  return (
    <svg viewBox={`0 ${crop} 320 ${224 - crop}`} className="w-full block" role="img" aria-label={`Esquema de la construcción: frente ${m(v.fr)}, fondo ${m(v.fo)}, altura ${m(v.h)} por planta, ${pl} ${pl === 1 ? 'planta' : 'plantas'}.`}>
      <defs>
        {v.sis === 3 ? (
          <pattern id={`${uid}w`} width="9" height="60" patternUnits="userSpaceOnUse"><rect width="9" height="60" fill="#f1f5f9" /><rect x="1" width="3" height="60" fill="#a9b8c7" /></pattern>
        ) : (
          <pattern id={`${uid}w`} width="16" height="8" patternUnits="userSpaceOnUse">
            <rect width="16" height="8" fill={v.mext === 5 ? '#b9c0c7' : v.mext === 6 ? '#c2553a' : '#d8a58a'} />
            <path d="M0 0H16M0 4H16M8 0V4M0 4V8M16 4V8" stroke="#f1e6dc" strokeWidth="0.9" />
          </pattern>
        )}
      </defs>
      <rect width="320" height="224" fill="#faf8f5" />
      <polygon points={poly([4, yg + 4], [316, yg + 4], [316, 224], [4, 224])} fill="#dccdb4" />
      <polygon points={poly([14, yg + 4], [Math.min(316, 14 + 292), yg + 4], [300, yg - dy - 12], [44, yg - dy - 12])} fill="#dbe5cf" />
      {addition && !upper && (
        <g fill="#e8e6e2" stroke={GHOST}>
          <polygon points={poly([D[0], D[1]], [Cp[0], Cp[1]], [Cp[0], Cp[1] - H * 1.12], [D[0], D[1] - H * 1.12])} />
          <polygon points={poly([Cp[0], Cp[1]], [Cp[0] + 4 * KX * s, Cp[1] - 4 * KY * s], [Cp[0] + 4 * KX * s, Cp[1] - 4 * KY * s - H * 1.12], [Cp[0], Cp[1] - H * 1.12])} fill="#d9d7d2" />
          <polygon points={poly([D[0], D[1] - H * 1.12], [Cp[0], Cp[1] - H * 1.12], [Cp[0] + 4 * KX * s, Cp[1] - 4 * KY * s - H * 1.12], [D[0] + 4 * KX * s, D[1] - 4 * KY * s - H * 1.12])} fill="#f1efeb" />
        </g>
      )}
      {upper && (
        <g stroke={GHOST}>
          <polygon points={poly([ghostX[0], yg], [ghostX[1], yg], [ghostX[1], y1], [ghostX[0], y1])} fill="#e8e6e2" />
          <polygon points={poly([ghostX[1], yg], [ghostX[1] + dx, yg - dy], [ghostX[1] + dx, y1 - dy], [ghostX[1], y1])} fill="#d9d7d2" />
          <polygon points={poly([ghostX[0], y1], [ghostX[1], y1], [ghostX[1] + dx, y1 - dy], [ghostX[0] + dx, y1 - dy])} fill="#f1efeb" />
        </g>
      )}
      {/* Fundación, a la vista debajo del terreno */}
      {!upper && v.fun && (
        <g fill={focus === 'fun' ? '#f0a57a' : '#aab3bc'} stroke={focus === 'fun' ? HOT : '#7b8794'} strokeWidth="1">
          {v.fun === 3 && <rect x={x0 - 3} y={yg + 4} width={w + 6} height="7" />}
          {v.fun === 2 && <><rect x={x0} y={yg + 4} width={w} height="6" /><rect x={x0 - 3} y={yg + 10} width={w + 6} height="8" /></>}
          {(v.fun === 1 || v.fun === 4) && <><rect x={x0} y={yg + 4} width={w} height="5" />
            {range(colN).map(i => {
              const cx = x0 + (w * i) / (colN - 1);
              return v.fun === 1 ? <polygon key={i} points={poly([cx - 2.5, yg + 9], [cx + 2.5, yg + 9], [cx + 7, yg + 17], [cx + 7, yg + 21], [cx - 7, yg + 21], [cx - 7, yg + 17])} />
                : <rect key={i} x={cx - 2.5} y={yg + 9} width="5" height="17" />;
            })}</>}
        </g>
      )}
      <g stroke={walls ? HOT : LINE} strokeWidth={walls ? 2 : 1.1} strokeLinejoin="round">
        <polygon points={poly(Bp, Cp, top(Cp), top(Bp))} fill={wallFill} />
        <polygon points={poly(Bp, Cp, top(Cp), top(Bp))} fill="#1e293b" opacity="0.14" stroke="none" />
        <polygon points={poly(A, Bp, top(Bp), top(A))} fill={wallFill} />
      </g>
      {/* Columnas de hormigón cuando son las que sostienen */}
      {v.sis === 1 && !finished && (
        <g fill={focus === 'sis' ? '#f0a57a' : '#b9c0c7'} stroke={LINE} strokeWidth="0.6">
          {range(colN).map(i => <rect key={i} x={x0 + ((w - 4) * i) / (colN - 1)} y={y1 - H} width="4" height={H} />)}
          {range(pl).map(i => <rect key={`v${i}`} x={x0} y={y1 - fh * (i + 1)} width={w} height="4.5" />)}
        </g>
      )}
      {v.sis !== 1 && pl > 1 && <line x1={x0} x2={x0 + w} y1={y1 - fh} y2={y1 - fh} stroke={LINE} strokeWidth="3" />}
      <g fill={GLASS} stroke={hotWin ? HOT : LINE} strokeWidth={hotWin ? 1.8 : 1}>
        {range(pl).flatMap(f => range(Math.min(perFloorF, nf - f * perFloorF)).map(i => {
          const slots = perFloorF + (door && f === 0 ? 1 : 0), sw = w / slots, ww = Math.min(sw * 0.5, fh * 0.55), slot = door && f === 0 && i >= Math.floor(perFloorF / 2) ? i + 1 : i;
          return <rect key={`${f}-${i}`} x={x0 + sw * (slot + 0.5) - ww / 2} y={y1 - fh * f - fh * 0.76} width={ww} height={fh * 0.4} />;
        }))}
        {range(pl).flatMap(f => range(Math.min(perFloorS, ns - f * perFloorS)).map(i => {
          const t = (k: number): Pt => [Bp[0] + dx * k, Bp[1] - dy * k - fh * f];
          const a = t((i + 0.3) / perFloorS), b = t((i + 0.7) / perFloorS);
          return <polygon key={`s${f}-${i}`} points={poly([a[0], a[1] - fh * 0.36], [b[0], b[1] - fh * 0.36], [b[0], b[1] - fh * 0.76], [a[0], a[1] - fh * 0.76])} />;
        }))}
      </g>
      {door && (() => {
        const slots = perFloorF + 1, sw = w / slots, dw = Math.min(sw * 0.45, fh * 0.42);
        return <rect x={x0 + sw * (Math.floor(perFloorF / 2) + 0.5) - dw / 2} y={y1 - fh * 0.74} width={dw} height={fh * 0.74} fill="#8a5a33" stroke={focus === 'pext' ? HOT : LINE} strokeWidth={focus === 'pext' ? 2 : 1} />;
      })()}
      {/* Techo */}
      <g stroke={roof ? HOT : LINE} strokeWidth={roof ? 2 : 1.1} strokeLinejoin="round">
        {heavy ? (
          <>
            <polygon points={poly(top(A), top(Bp), top(Cp), top(D))} fill={v.tcu === 2 ? '#c66b50' : '#c7ced6'} />
            <polygon points={poly(top(A), top(Bp), [Bp[0], Bp[1] - H + 5], [A[0], A[1] - H + 5])} fill="#b9c0c7" />
          </>
        ) : (() => {
          const o = 4, el: Pt = [A[0] - o, A[1] - H + 2], er: Pt = [Bp[0] + o, Bp[1] - H + 2];
          const rl: Pt = [A[0] - o + dx / 2, A[1] - H - dy / 2 - ridge], rr: Pt = [Bp[0] + o + dx / 2, Bp[1] - H - dy / 2 - ridge];
          const lines = Math.max(6, Math.round(w / 12));
          return (
            <>
              <polygon points={poly(top(Bp), top(Cp), [Bp[0] + dx / 2, Bp[1] - H - dy / 2 - ridge])} fill={wallFill} />
              <polygon points={poly(el, er, rr, rl)} fill={roofTex} />
              <g stroke="#1e293b" strokeOpacity="0.35" strokeWidth="0.8">
                {v.tcu === 4 || v.tcu === 5
                  ? range(4).map(i => { const k = (i + 1) / 5; return <line key={i} x1={el[0] + (rl[0] - el[0]) * k} y1={el[1] + (rl[1] - el[1]) * k} x2={er[0] + (rr[0] - er[0]) * k} y2={er[1] + (rr[1] - er[1]) * k} />; })
                  : range(lines - 1).map(i => { const k = (i + 1) / lines; return <line key={i} x1={el[0] + (er[0] - el[0]) * k} y1={el[1]} x2={rl[0] + (rr[0] - rl[0]) * k} y2={rl[1]} />; })}
              </g>
            </>
          );
        })()}
      </g>
      {addition && <Label x={upper ? x0 + w / 2 : Math.min(D[0] + w / 2, 250)} y={upper ? yg - B / 2 + 4 : Math.max(12, D[1] - H * 1.12 - 6)}>Lo que ya existe</Label>}
      {focus === 'apoyo' && !upper && <line x1={D[0]} y1={D[1] - H} x2={Cp[0]} y2={Cp[1] - H} stroke={HOT} strokeWidth="4" />}
      {/* Medidas */}
      <Dim a={[A[0], yg + 44 - 14]} b={[Bp[0], yg + 44 - 14]} hot={focus === 'fr'} />
      <Label x={(A[0] + Bp[0]) / 2} y={yg + 42} hot={focus === 'fr'}>frente {m(v.fr)}</Label>
      <Dim a={[Bp[0] + 8, Bp[1] + 3 + B]} b={[Cp[0] + 8, Cp[1] + 3 + B]} hot={focus === 'fo'} />
      <Label x={316} y={(Bp[1] + Cp[1]) / 2 + 18 + B} hot={focus === 'fo'} anchor="end">fondo {m(v.fo)}</Label>
      <Dim a={[A[0] - 8, A[1]]} b={[A[0] - 8, A[1] - fh]} hot={focus === 'h'} />
      <Label x={A[0] - 13} y={A[1] - fh / 2 + 4} hot={focus === 'h'} anchor="end">{m(v.h)}</Label>
    </svg>
  );
};

interface Room { label: string; short: string; w: number; key: string; fill: string }

/** Planta esquemática: reparte los ambientes para que se vean, no es un proyecto. */
const Plan: React.FC<{ type: ObraTipo; v: V; focus?: string }> = ({ type, v, focus }) => {
  const pl = v.pl ?? 1, area = v.sup / pl;
  // El lado largo va siempre horizontal, para que entren los nombres de los ambientes.
  const side = v.fr ?? Math.sqrt(area * 10 / 7), other = v.fo ?? area / Math.max(0.1, side);
  const fr = Math.max(side, other), fo = Math.min(side, other);
  const s = Math.min(296 / Math.max(1, fr), 176 / Math.max(1, fo));
  const W = Math.max(60, fr * s), H = Math.max(60, fo * s), x0 = (320 - W) / 2, y0 = (200 - H) / 2;
  const perFloor = (n = 0) => Math.ceil(n / pl);
  const rooms: Room[] = [
    ...range(Math.min(6, perFloor(v.dorm))).map(() => ({ label: 'Dormitorio', short: 'Dorm.', w: 3.2, key: 'dorm', fill: '#e4ecf6' })),
    ...range(Math.min(6, perFloor(v.priv))).map(() => ({ label: 'Privado', short: 'Priv.', w: 3, key: 'priv', fill: '#e4ecf6' })),
    ...range(Math.min(4, perFloor(v.ban))).map(() => ({ label: 'Baño', short: 'Baño', w: 1.9, key: 'ban', fill: '#d5ecf0' })),
    ...range(Math.min(4, perFloor(v.toi))).map(() => ({ label: type === 'local' ? 'Baño' : 'Toilette', short: type === 'local' ? 'Baño' : 'Toil.', w: 1.5, key: 'toi', fill: '#d5ecf0' })),
  ];
  const day: Room[] = type === 'ampliacion' && rooms.length ? []
    : type === 'local' ? [{ label: 'Salón', short: 'Salón', w: 6, key: '', fill: '#f6eee0' }, ...(v.coc ? [{ label: 'Office', short: 'Office', w: 2, key: 'coc', fill: '#fbe6d3' }] : [])]
      : type === 'ampliacion' ? [{ label: 'Ambiente nuevo', short: 'Nuevo', w: 1, key: '', fill: '#f6eee0' }]
        : [{ label: 'Estar y comedor', short: 'Estar', w: 6, key: '', fill: '#f6eee0' }, { label: 'Cocina', short: 'Cocina', w: 2.8, key: 'coc', fill: '#fbe6d3' }];
  const split = rooms.length && day.length ? 0.48 : rooms.length ? 1 : 0;
  const place = (list: Room[], y: number, h: number) => {
    const total = list.reduce((a, r) => a + r.w, 0);
    let x = x0;
    return list.map(r => { const w = (W * r.w) / total; const o = { ...r, x, y, pw: w, h }; x += w; return o; });
  };
  const placed = [...place(rooms, y0, H * split), ...place(day, y0 + H * split, H * (1 - split))];
  const wallsHot = ['lint', 'mint', 'mdem', 'mnue'].includes(focus ?? ''), perHot = focus === 'per', doorHot = focus === 'pint';
  const inner = { stroke: wallsHot ? HOT : LINE, strokeWidth: wallsHot ? 4 : 2.4, strokeDasharray: focus === 'mdem' ? '6 5' : undefined };
  return (
    <svg viewBox="0 0 320 224" className="w-full block" role="img" aria-label={`Planta esquemática de ${Math.round(area)} m² con ${placed.map(r => r.label.toLowerCase()).join(', ')}.`}>
      <rect width="320" height="224" fill="#faf8f5" />
      {placed.map((r, i) => {
        const hot = (!!r.key && focus === r.key) || focus === 'sup' || focus === 'tp' || (focus === 'tr' && (r.key === 'ban' || r.key === 'toi'));
        const text = r.pw > r.label.length * 7 ? r.label : r.pw > r.short.length * 6.9 ? r.short : '';
        return (
          <g key={i}>
            <rect x={r.x} y={r.y} width={r.pw} height={r.h} fill={hot ? '#fdd9bd' : r.fill} />
            {(r.key === 'ban' || r.key === 'toi') && r.pw > 16 && r.h > 34 && (
              <g fill="#fff" stroke={LINE} strokeWidth="0.9"><ellipse cx={r.x + 9} cy={r.y + 13} rx="4" ry="5.5" /><rect x={r.x + 5} y={r.y + 4} width="8" height="4" /></g>
            )}
            {r.key === 'dorm' && r.pw > 34 && r.h > 46 && (
              <g fill="#fff" stroke={LINE} strokeWidth="0.9"><rect x={r.x + r.pw / 2 - 11} y={r.y + 5} width="22" height="22" rx="1.5" /><rect x={r.x + r.pw / 2 - 9} y={r.y + 7} width="8" height="5" /><rect x={r.x + r.pw / 2 + 1} y={r.y + 7} width="8" height="5" /></g>
            )}
            {text && <text x={r.x + r.pw / 2} y={r.y + r.h * (r.key === 'dorm' ? 0.66 : 0.58) + 4} textAnchor="middle" fontSize="12" fontWeight="600" fill={hot ? '#9a3412' : '#334155'}>{text}</text>}
          </g>
        );
      })}
      <g {...inner} fill="none">
        {split > 0 && split < 1 && <line x1={x0} x2={x0 + W} y1={y0 + H * split} y2={y0 + H * split} />}
        {placed.map((r, i) => (r.x > x0 + 1 ? <line key={i} x1={r.x} x2={r.x} y1={r.y} y2={r.y + r.h} /> : null))}
      </g>
      {/* Puertas de los ambientes */}
      {split < 1 && placed.slice(0, rooms.length).map((r, i) => {
        const d = Math.min(12, r.pw * 0.5), px = r.x + r.pw - d - 3, py = r.y + r.h;
        return <g key={i} stroke={doorHot ? HOT : LINE} strokeWidth={doorHot ? 2 : 1} fill="none"><line x1={px} x2={px + d} y1={py} y2={py} stroke="#faf8f5" strokeWidth="5" /><path d={`M${px} ${py}V${py - d}A${d} ${d} 0 0 1 ${px + d} ${py}`} /></g>;
      })}
      <rect x={x0} y={y0} width={W} height={H} fill="none" stroke={perHot ? HOT : '#334155'} strokeWidth={perHot ? 7 : 5} />
      <text x="160" y="216" textAnchor="middle" fontSize="12" fontWeight="600" fill="#334155">
        {Math.round(area).toLocaleString('es-AR')} m²{pl > 1 ? ' por planta' : ''}
      </text>
    </svg>
  );
};

/**
 * Dibujo de la obra que acompaña al formulario: cambia con las medidas y resalta en naranja la
 * parte del campo que se está cargando.
 */
export const ObraSketch: React.FC<{ type: ObraTipo; v: V; focus?: string }> = ({ type, v, focus }) => {
  const both = type === 'casa' || type === 'ampliacion';
  const [view, setView] = useState<'out' | 'in'>('out');
  useEffect(() => {
    if (focus && INSIDE.has(focus)) setView('in');
    else if (focus && OUTSIDE.has(focus)) setView('out');
  }, [focus]);
  const showOut = both && view === 'out';
  return (
    <figure className="border border-slate-200 rounded-xl overflow-hidden bg-white">
      {both && (
        <div className="flex border-b border-slate-200" role="group" aria-label="Vista del dibujo">
          {([['out', 'Por fuera'], ['in', 'Por dentro']] as const).map(([k, l]) => (
            <button key={k} type="button" aria-pressed={view === k} onClick={() => setView(k)}
              className={`flex-1 py-2 text-xs font-semibold ${view === k ? 'text-orange-800 bg-orange-50' : 'text-slate-600 hover:bg-slate-50'}`}>{l}</button>
          ))}
        </div>
      )}
      {showOut ? <Outside v={v} focus={focus} /> : <Plan type={type} v={v} focus={focus} />}
      <figcaption className="hidden sm:block px-3 py-2 text-xs text-slate-500 border-t border-slate-100">Dibujo orientativo: no es un plano. En naranja, lo que estás cargando.</figcaption>
    </figure>
  );
};
