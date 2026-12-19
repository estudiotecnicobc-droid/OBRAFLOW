// PDF de la bitácora: una página A4 imprimible (el navegador la guarda como PDF).
import { DELAY_LABEL, KIND_LABEL, PeriodSummary, TimelineDay } from './obraLog';
import { toLocalDate } from './calculationService';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const short = (iso: string) => toLocalDate(iso).toLocaleDateString('es-AR', { day: 'numeric', month: 'short' }).replace('.', '');
const long = (iso: string) => toLocalDate(iso).toLocaleDateString('es-AR', { day: 'numeric', month: 'long', year: 'numeric' });
const time = (ts: string) => new Date(ts).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' });

export interface ObraLogPdfInput {
  companyName: string;
  projectName: string;
  from: string | null;
  to: string | null;
  days: TimelineDay[];
  summary: PeriodSummary;
  photoUrls: Map<string, string>;
  generatedOn: string;
}

export function buildObraLogPdfHtml(d: ObraLogPdfInput): string {
  const photos: { n: number; url: string; caption: string }[] = [];
  const rows = [...d.days].reverse().flatMap(day => [...day.items].reverse().map(it => {
    if (it.type === 'auto') {
      return `<tr><td>${short(day.date)}</td><td>${esc(it.label)}</td><td>${esc(it.text)}.</td><td>Automático</td></tr>`;
    }
    const e = it.entry;
    const refs = e.photoPaths.map(p => {
      const url = d.photoUrls.get(p);
      if (!url) return null;
      photos.push({ n: photos.length + 1, url, caption: `${short(e.entryDate)} · ${KIND_LABEL[e.kind]}` });
      return photos.length;
    }).filter((x): x is number => x != null);
    const extra = [
      e.kind === 'delay' && e.delayReason ? `<b>${e.lostDays ? `${e.lostDays.toLocaleString('es-AR')} ${e.lostDays === 1 ? 'día perdido' : 'días perdidos'}` : 'Demora'} (${esc(DELAY_LABEL[e.delayReason].toLowerCase())}).</b>` : '',
      e.taskName ? `Tarea: ${esc(e.taskName)}.` : '',
      refs.length ? `<i>${refs.length === 1 ? 'Foto' : 'Fotos'} ${refs.join(', ')} (anexo).</i>` : '',
      e.history.length ? `<i>Corregida (${esc(e.correctionReason ?? '')}); la versión anterior decía: «${esc(e.history[e.history.length - 1].body)}».</i>` : '',
    ].filter(Boolean).join(' ');
    return `<tr><td>${short(e.entryDate)}<br><span class="muted">${time(e.createdAt)}</span></td><td>${esc(KIND_LABEL[e.kind])}</td><td class="j">${esc(e.body)} ${extra}</td><td>${esc(e.authorName ?? '—')}</td></tr>`;
  }));
  const period = d.from && d.to ? `${long(d.from)} al ${long(d.to)}` : d.from ? `desde el ${long(d.from)}` : d.to ? `hasta el ${long(d.to)}` : 'toda la obra';
  const lost = d.summary.lostByReason.map(r => `${r.days.toLocaleString('es-AR')} ${r.label.toLowerCase()}`).join(', ');
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Bitácora — ${esc(d.projectName)}</title><style>
@page { size: A4 portrait; margin: 16mm 15mm; }
body { font-family: 'Times New Roman', Times, serif; color: #1a1a1a; font-size: 11.5pt; margin: 0; }
h1 { font-size: 20pt; margin: 2pt 0 0; }
.head { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 1.5pt solid #333; padding-bottom: 6pt; }
.muted { color: #555; font-size: 9pt; }
.sum { display: flex; gap: 22pt; margin: 10pt 0; font-size: 10.5pt; }
.sum b { font-size: 15pt; display: block; }
table { width: 100%; border-collapse: collapse; font-size: 10.5pt; }
th { text-align: left; font-size: 8.5pt; text-transform: uppercase; letter-spacing: .04em; border-bottom: 1.2pt solid #333; padding: 4pt; }
td { border-bottom: .6pt solid #ccc; padding: 4pt; vertical-align: top; }
tr { page-break-inside: avoid; }
.j { text-align: justify; }
.photos { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8pt; margin-top: 6pt; }
.photos figure { margin: 0; page-break-inside: avoid; }
.photos img { width: 100%; aspect-ratio: 4 / 3; object-fit: cover; display: block; background: #ddd; }
.photos figcaption { font-size: 8.5pt; margin-top: 2pt; }
.foot { margin-top: 14pt; border-top: .6pt solid #999; padding-top: 4pt; font-size: 8.5pt; color: #444; display: flex; justify-content: space-between; gap: 12pt; }
</style></head><body>
<div class="head"><div><div class="muted">${esc(d.companyName)}</div><h1>Bitácora de obra</h1></div>
<div style="text-align:right;font-size:10.5pt">${esc(d.projectName)}<br>Período: ${esc(period)}</div></div>
<div class="sum"><div><b>${d.summary.entries}</b>entradas</div><div><b>${d.summary.photos}</b>fotos</div>
<div><b>${d.summary.lostDays.toLocaleString('es-AR')}</b>días perdidos${lost ? ` (${esc(lost)})` : ''}</div></div>
${rows.length ? `<table><thead><tr><th style="width:12%">Fecha</th><th style="width:15%">Tipo</th><th>Detalle</th><th style="width:18%">Cargó</th></tr></thead><tbody>${rows.join('')}</tbody></table>` : '<p>No hay registros en el período.</p>'}
${photos.length ? `<h2 style="font-size:12pt;margin:14pt 0 0">Anexo de fotos</h2><div class="photos">${photos.map(p => `<figure><img src="${esc(p.url)}" alt="Foto ${p.n}"><figcaption>${p.n} · ${esc(p.caption)}</figcaption></figure>`).join('')}</div>` : ''}
<div class="foot"><span>Registro de trabajo de la obra. No reemplaza el libro de órdenes de servicio del contrato.</span><span>Generado por ObraFlow el ${esc(long(d.generatedOn))}</span></div>
</body></html>`;
}

/** Abre el PDF en una ventana nueva y muestra el diálogo de impresión cuando cargaron las fotos. */
export function openObraLogPdf(html: string): boolean {
  const w = window.open('', '_blank', 'width=900,height=1000');
  if (!w) return false;
  w.document.open();
  w.document.write(html);
  w.document.close();
  const imgs = Array.from(w.document.images);
  let pending = imgs.filter(i => !i.complete).length;
  const go = () => { w.focus(); w.print(); };
  if (pending === 0) { setTimeout(go, 300); return true; }
  const done = () => { pending -= 1; if (pending <= 0) setTimeout(go, 200); };
  imgs.forEach(i => { if (!i.complete) { i.onload = done; i.onerror = done; } });
  setTimeout(() => { if (pending > 0) { pending = 0; go(); } }, 8000);
  return true;
}
