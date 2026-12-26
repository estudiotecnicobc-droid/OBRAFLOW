import {
  AREAS, AREA_LABEL, RESULTS, ROLES, START_TIP,
  answerOf, clientActions, isClient, profileOf, questionsFor, scoreOf, type Answers,
} from './quiz';
import { contactEnabled, isValidContact, saveClick, saveContact, saveResponse, utmFrom } from './api';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const utm = utmFrom(location.search);
const TEST_URL = 'https://obraflow.net/test';

let answers: Answers = {};
let step = 0;
let responseId = '';
let saved: Promise<boolean> = Promise.resolve(false);
let shareText = '';

const list = (items: string[]) => `<ol>${items.map(x => `<li>${x}</li>`).join('')}</ol>`;
const again = '<button class="plain" id="again" type="button">Hacer el test de nuevo</button>';

const contactForm = () => contactEnabled(location.hostname) ? `
  <form class="how contact" id="contact" novalidate>
    <h3>¿Querés que te ayudemos con tu primer presupuesto?</h3>
    <p>Es opcional. Te escribimos nosotros, una sola vez.</p>
    <label for="contact-value">Mail o WhatsApp</label>
    <input type="text" id="contact-value" maxlength="254" autocapitalize="none" spellcheck="false">
    <label class="ok"><input type="checkbox" id="contact-ok"><span>Acepto que ObraFlow guarde este dato junto con mis respuestas para contactarme. <a href="/privacidad" target="_blank" rel="noopener">Política de privacidad</a></span></label>
    <p class="err" id="contact-err" role="alert" hidden></p>
    <button type="submit">Quiero que me escriban</button>
  </form>` : '';

function header(done: boolean) {
  const total = questionsFor(answers).length;
  const built = done ? 6 : Math.round((step / total) * 6);
  document.querySelectorAll('.sky g').forEach((g, i) => g.classList.toggle('on', i < built));
  $('hook').hidden = $('sub').hidden = done || step > 0;
  $('count').textContent = done ? 'Tu resultado' : step ? `${step + 1} de ${total}` : '6 preguntas · 1 minuto';
}

function renderClient() {
  shareText = 'Hola. Para el presupuesto de la obra, ¿me lo podés pasar por tareas, con cantidades, unidades y precios, qué no incluye y qué índice usás para actualizar? Si te sirve para armarlo: https://obraflow.net';
  $('res').innerHTML = `<h2 id="rt" tabindex="-1">Te falta información para decidir</h2>
    <p class="lead">Encargás la obra, así que tu mejor defensa es un presupuesto que se pueda leer, comparar y controlar.</p>
    <div><h3>Qué pedir ahora</h3>${list(clientActions(answers))}</div>
    <div class="how"><h3>Mandáselo a quien te hace la obra</h3><p>ObraFlow es para quien presupuesta y dirige. Te dejamos un mensaje listo para pedirle lo que necesitás.</p>
      <p class="note" style="margin-top:12px">${shareText}</p>
      <button class="go" id="copy" type="button">Copiar mensaje</button><a class="alt" data-site href="/">Ver qué es ObraFlow</a></div>${again}`;
}

function renderPro() {
  const { scores, top, profile } = scoreOf(answers);
  const r = RESULTS[profile];
  const chosen = answerOf(answers, top);
  shareText = `Hice el test de obra de ObraFlow y me dio: «${r.name}». ¿A vos qué te da? ${TEST_URL}`;
  const bars = AREAS.map(k => {
    const label = k === top && profile !== 'ok' ? `<b>${AREA_LABEL[k]}</b>` : `<span>${AREA_LABEL[k]}</span>`;
    return `${label}<div role="img" aria-label="${scores[k]} de 5"><i style="width:${Math.max(4, scores[k] * 20)}%"></i></div>`;
  }).join('');
  const why = profile === 'ok' ? '' : `<p class="note" style="margin-top:10px">${chosen[1] ? `Contestaste: «${chosen[0]}».` : 'Lo elegiste como el problema que más te pesa.'}</p>`;
  $('res').innerHTML = `<h2 id="rt" tabindex="-1">${r.name}</h2><p class="lead">${r.lead}</p>
    <div><h3>Dónde se te escapa más</h3><div class="leak">${bars}</div>${why}</div>
    <div><h3>Qué podés hacer esta semana</h3>${list(r.actions)}</div>
    <div class="how"><h3>Cómo te ayuda ObraFlow</h3><p>${r.solution}</p><p style="margin-top:10px">${START_TIP[answers.rol]}</p>
      <a class="go" data-site href="/?registro=1">Probarlo con mi obra</a><a class="alt" data-site href="/#demo">Ver la demo sin registrarme</a>
      <p class="note" style="margin-top:10px;text-align:center">Gratis mientras dure la beta. Sin tarjeta.</p></div>
    ${contactForm()}
    <div class="row"><button class="plain" id="copy" type="button">Copiar mi resultado</button>${again}</div>
    <p class="note">Resultado orientativo, según tus respuestas.</p>`;
}

function render(focus = true) {
  const questions = questionsFor(answers);
  const done = step >= questions.length;
  header(done);
  $('quiz').hidden = done;
  $('res').hidden = !done;
  if (done) {
    if (isClient(answers)) renderClient(); else renderPro();
  } else {
    const q = questions[step];
    $('fill').style.width = `${(step / questions.length) * 100}%`;
    $('ctx').textContent = q.context ?? '';
    $('ctx').hidden = !q.context;
    $('q').textContent = q.text;
    $('opts').innerHTML = q.options.map((o, i) => `<button type="button" id="o${i}" data-n="${i}" aria-pressed="${answers[q.id] === i}">${o[0]}</button>`).join('');
    $('back').hidden = step === 0;
  }
  if (focus) {
    scrollTo(0, 0);
    $(done ? 'rt' : 'q').focus({ preventScroll: true });
  }
}

function finish() {
  responseId = crypto.randomUUID();
  const ids = questionsFor(answers).map(q => q.id);
  const given = Object.fromEntries(ids.map(id => [id, answers[id]]));
  saved = saveResponse(responseId, ROLES[answers.rol], profileOf(answers), given, utm);
}

$('opts').addEventListener('click', e => {
  const button = (e.target as HTMLElement).closest('button');
  if (!button) return;
  answers[questionsFor(answers)[step].id] = Number(button.dataset.n);
  step++;
  if (step >= questionsFor(answers).length) finish();
  render();
});

$('back').addEventListener('click', () => { step--; render(); });

$('res').addEventListener('click', async e => {
  const target = e.target as HTMLElement;
  if (target.closest('[data-site]')) saveClick(responseId);
  if (target.id === 'again') { answers = {}; step = 0; render(); }
  if (target.id === 'copy') {
    try { await navigator.clipboard.writeText(shareText); target.textContent = 'Copiado'; }
    catch { target.textContent = 'No se pudo copiar'; }
  }
});

$('res').addEventListener('submit', async e => {
  e.preventDefault();
  const form = e.target as HTMLFormElement;
  const value = $<HTMLInputElement>('contact-value').value;
  const error = $('contact-err');
  const button = form.querySelector('button')!;
  const fail = (text: string) => { error.textContent = text; error.hidden = false; };
  error.hidden = true;
  if (!isValidContact(value)) return fail('Revisá el dato: tiene que ser un mail o un número con código de área.');
  if (!$<HTMLInputElement>('contact-ok').checked) return fail('Marcá la casilla para que podamos guardarlo.');
  button.disabled = true;
  await saved;
  if (await saveContact(responseId, value.trim())) {
    form.innerHTML = '<h3>Listo, lo recibimos</h3><p role="status">Te vamos a escribir para ayudarte con tu primer presupuesto.</p>';
  } else {
    button.disabled = false;
    fail('No se pudo guardar. Probá de nuevo en un rato.');
  }
});

render(false);
