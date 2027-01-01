import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, ArrowRight, BookOpen, ChevronDown, HelpCircle, LifeBuoy, Lightbulb, MessageSquareWarning, Megaphone, Search, X } from 'lucide-react';
import {
  CHANGELOG, ChangelogTag, FAQ_CATEGORIES, FAQ_ITEMS, HELP_ARTICLES, HELP_SECTIONS, HelpArticle, HelpBlock,
} from './helpContent';
import { markChangelogSeen } from './helpSeen';
import { ReportProblemDialog } from '../usage/ReportProblemDialog';

type Tab = 'guia' | 'faq' | 'novedades';

interface HelpCenterProps {
  onNavigate?: (tab: string) => void;
  initialTab?: Tab;
  onClose?: () => void;
}

const TABS: { id: Tab; label: string; short: string; icon: typeof BookOpen }[] = [
  { id: 'guia', label: 'Guía para empezar', short: 'Guía', icon: BookOpen },
  { id: 'faq', label: 'Preguntas frecuentes', short: 'Preguntas', icon: HelpCircle },
  { id: 'novedades', label: 'Novedades', short: 'Novedades', icon: Megaphone },
];

const TAG_STYLE: Record<ChangelogTag, string> = {
  nuevo: 'bg-green-100 text-green-800',
  mejora: 'bg-blue-100 text-blue-800',
  corrección: 'bg-slate-200 text-slate-700',
};

const normalize = (s: string) => s.toLocaleLowerCase('es').normalize('NFD').replace(/[̀-ͯ]/g, '');

/** «**texto**» → <strong>, sin HTML crudo. */
const Rich: React.FC<{ text: string }> = ({ text }) => (
  <>
    {text.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
      part.startsWith('**') && part.endsWith('**') && part.length > 4
        ? <strong key={i} className="font-semibold text-slate-900">{part.slice(2, -2)}</strong>
        : <React.Fragment key={i}>{part}</React.Fragment>,
    )}
  </>
);

const blockText = (b: HelpBlock) => ('text' in b ? b.text : b.items.join(' '));
const articleText = (a: HelpArticle) => [a.title, a.summary, ...(a.keywords ?? []), ...a.blocks.map(blockText)].join(' ');

const formatDate = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('es-AR', { day: 'numeric', month: 'long', year: 'numeric' });
};

const Blocks: React.FC<{ blocks: HelpBlock[] }> = ({ blocks }) => (
  <div className="space-y-4 text-[15px] leading-relaxed text-slate-700">
    {blocks.map((b, i) => {
      switch (b.type) {
        case 'p': return <p key={i}><Rich text={b.text} /></p>;
        case 'ul': return <ul key={i} className="list-disc pl-5 space-y-1.5">{b.items.map((t, j) => <li key={j}><Rich text={t} /></li>)}</ul>;
        case 'ol': return <ol key={i} className="list-decimal pl-5 space-y-1.5">{b.items.map((t, j) => <li key={j}><Rich text={t} /></li>)}</ol>;
        case 'tip': return (
          <div key={i} className="flex gap-3 rounded-lg border border-blue-100 bg-blue-50 p-3 text-sm text-blue-900">
            <Lightbulb size={18} className="shrink-0 mt-0.5 text-blue-600" aria-hidden /><p><Rich text={b.text} /></p>
          </div>
        );
        case 'warn': return (
          <div key={i} className="flex gap-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
            <AlertTriangle size={18} className="shrink-0 mt-0.5 text-amber-600" aria-hidden /><p><Rich text={b.text} /></p>
          </div>
        );
      }
    })}
  </div>
);

export const HelpCenter: React.FC<HelpCenterProps> = ({ onNavigate, initialTab = 'guia', onClose }) => {
  const [tab, setTab] = useState<Tab>(initialTab);
  const [articleId, setArticleId] = useState(HELP_ARTICLES[0].id);
  const [openFaq, setOpenFaq] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [reporting, setReporting] = useState(false);

  useEffect(() => { if (tab === 'novedades') markChangelogSeen(); }, [tab]);

  const article = HELP_ARTICLES.find(a => a.id === articleId) ?? HELP_ARTICLES[0];
  const openArticle = (id: string) => { setArticleId(id); setTab('guia'); setQuery(''); };

  const q = normalize(query.trim());
  const results = useMemo(() => {
    if (!q) return null;
    return {
      articles: HELP_ARTICLES.filter(a => normalize(articleText(a)).includes(q)),
      faqs: FAQ_ITEMS.filter(f => normalize(`${f.question} ${f.answer}`).includes(q)),
      news: CHANGELOG.filter(c => normalize(`${c.title} ${c.body}`).includes(q)),
    };
  }, [q]);

  const FaqRow: React.FC<{ id: string; question: string; answer: string; linked?: string }> = ({ id, question, answer, linked }) => {
    const open = openFaq === id;
    return (
      <div className="border-b border-slate-100 last:border-0">
        <button
          onClick={() => setOpenFaq(open ? null : id)}
          aria-expanded={open}
          aria-controls={`faq-${id}`}
          className="w-full flex items-start justify-between gap-3 py-3 text-left font-medium text-slate-800 hover:text-blue-700 focus-visible:outline-2 focus-visible:outline-blue-600 rounded"
        >
          <span>{question}</span>
          <ChevronDown size={18} className={`shrink-0 mt-0.5 text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden />
        </button>
        {open && (
          <div id={`faq-${id}`} className="pb-4 text-[15px] leading-relaxed text-slate-700 space-y-2">
            <p><Rich text={answer} /></p>
            {linked && (
              <button onClick={() => openArticle(linked)} className="text-sm font-semibold text-blue-700 hover:underline inline-flex items-center gap-1">
                Leer más en la guía <ArrowRight size={14} />
              </button>
            )}
          </div>
        )}
      </div>
    );
  };

  const NewsCard: React.FC<{ entry: typeof CHANGELOG[number] }> = ({ entry }) => (
    <li className="bg-white rounded-xl border border-slate-200 p-4 space-y-2">
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className={`font-bold uppercase tracking-wide px-2 py-0.5 rounded-full ${TAG_STYLE[entry.tag]}`}>{entry.tag}</span>
        <time dateTime={entry.date} className="text-slate-500">{formatDate(entry.date)}</time>
      </div>
      <h3 className="font-bold text-slate-800">{entry.title}</h3>
      <p className="text-[15px] leading-relaxed text-slate-700"><Rich text={entry.body} /></p>
      {entry.articleId && (
        <button onClick={() => openArticle(entry.articleId!)} className="text-sm font-semibold text-blue-700 hover:underline inline-flex items-center gap-1">
          Cómo se usa <ArrowRight size={14} />
        </button>
      )}
    </li>
  );

  return (
    <div className="max-w-6xl mx-auto w-full space-y-5">
      <header className="flex flex-wrap items-center gap-3">
        <div className="bg-blue-600 text-white p-2 rounded-lg"><LifeBuoy size={22} aria-hidden /></div>
        <h1 className="text-2xl font-black text-slate-800 flex-1">Ayuda</h1>
        <button onClick={() => setReporting(true)} className="inline-flex items-center gap-2 text-sm font-semibold text-slate-700 bg-white border border-slate-300 hover:border-slate-400 rounded-lg px-3 py-2">
          <MessageSquareWarning size={16} aria-hidden /> Informar un problema
        </button>
        {onClose && (
          <button onClick={onClose} aria-label="Cerrar ayuda" className="p-2 rounded-lg text-slate-500 hover:bg-slate-200 hover:text-slate-800">
            <X size={20} />
          </button>
        )}
      </header>

      <div className="relative">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden />
        <input
          type="search"
          value={query}
          onChange={e => setQuery(e.target.value)}
          placeholder="Buscar en la ayuda"
          aria-label="Buscar en la ayuda"
          className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
      </div>

      {results ? (
        <div className="space-y-6">
          {results.articles.length + results.faqs.length + results.news.length === 0 && (
            <p className="text-slate-500">No encontramos nada con «{query}». Probá con otra palabra.</p>
          )}
          {results.articles.length > 0 && (
            <section>
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">Guía</h2>
              <ul className="bg-white rounded-xl border border-slate-200 divide-y divide-slate-100">
                {results.articles.map(a => (
                  <li key={a.id}>
                    <button onClick={() => openArticle(a.id)} className="w-full text-left px-4 py-3 hover:bg-slate-50">
                      <div className="font-semibold text-slate-800">{a.title}</div>
                      <div className="text-sm text-slate-500">{a.summary}</div>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {results.faqs.length > 0 && (
            <section>
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">Preguntas frecuentes</h2>
              <div className="bg-white rounded-xl border border-slate-200 px-4">
                {results.faqs.map(f => <FaqRow key={f.id} id={f.id} question={f.question} answer={f.answer} linked={f.articleId} />)}
              </div>
            </section>
          )}
          {results.news.length > 0 && (
            <section>
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">Novedades</h2>
              <ul className="space-y-3">{results.news.map(c => <NewsCard key={c.id} entry={c} />)}</ul>
            </section>
          )}
        </div>
      ) : (
        <>
          <div role="tablist" aria-label="Secciones de la ayuda" className="flex gap-1 overflow-x-auto border-b border-slate-200">
            {TABS.map(t => (
              <button
                key={t.id}
                role="tab"
                id={`help-tab-${t.id}`}
                aria-selected={tab === t.id}
                aria-controls={`help-panel-${t.id}`}
                onClick={() => setTab(t.id)}
                className={`flex items-center gap-2 whitespace-nowrap px-2.5 sm:px-4 py-2.5 text-sm font-semibold border-b-2 -mb-px focus-visible:outline-2 focus-visible:outline-blue-600 ${
                  tab === t.id ? 'border-blue-600 text-blue-700' : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                <t.icon size={16} aria-hidden /> <span className="sm:hidden">{t.short}</span><span className="hidden sm:inline">{t.label}</span>
              </button>
            ))}
          </div>

          {tab === 'guia' && (
            <div role="tabpanel" id="help-panel-guia" aria-labelledby="help-tab-guia" className="grid gap-5 md:grid-cols-[260px_1fr]">
              <select
                value={article.id}
                onChange={e => setArticleId(e.target.value)}
                aria-label="Elegí un artículo de la guía"
                className="md:hidden w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm font-medium text-slate-800"
              >
                {HELP_SECTIONS.map(s => (
                  <optgroup key={s.id} label={s.title}>
                    {HELP_ARTICLES.filter(a => a.section === s.id).map(a => <option key={a.id} value={a.id}>{a.title}</option>)}
                  </optgroup>
                ))}
              </select>
              <nav aria-label="Artículos de la guía" className="hidden md:block space-y-4 md:sticky md:top-4 md:self-start md:max-h-[calc(100dvh-12rem)] md:overflow-y-auto">
                {HELP_SECTIONS.map(s => (
                  <div key={s.id}>
                    <div className="text-xs font-bold uppercase tracking-wider text-slate-500 px-2 mb-1">{s.title}</div>
                    <ul className="space-y-0.5">
                      {HELP_ARTICLES.filter(a => a.section === s.id).map(a => (
                        <li key={a.id}>
                          <button
                            onClick={() => setArticleId(a.id)}
                            aria-current={a.id === article.id ? 'page' : undefined}
                            className={`w-full text-left text-sm px-2 py-1.5 rounded-md ${
                              a.id === article.id ? 'bg-blue-100 text-blue-800 font-semibold' : 'text-slate-600 hover:bg-slate-200'
                            }`}
                          >
                            {a.title}
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </nav>
              <article className="bg-white rounded-xl border border-slate-200 p-5 sm:p-7 space-y-5 min-w-0">
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-blue-700">
                    {HELP_SECTIONS.find(s => s.id === article.section)?.title}
                  </div>
                  <h2 className="text-xl font-black text-slate-800 mt-1">{article.title}</h2>
                  <p className="text-slate-500 mt-1">{article.summary}</p>
                </div>
                <Blocks blocks={article.blocks} />
                {article.tab && onNavigate && (
                  <button
                    onClick={() => onNavigate(article.tab!)}
                    className="inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold px-4 py-2.5 rounded-lg"
                  >
                    Ir a esta pantalla <ArrowRight size={16} />
                  </button>
                )}
              </article>
            </div>
          )}

          {tab === 'faq' && (
            <div role="tabpanel" id="help-panel-faq" aria-labelledby="help-tab-faq" className="space-y-5">
              {FAQ_CATEGORIES.map(c => {
                const items = FAQ_ITEMS.filter(f => f.category === c.id);
                if (items.length === 0) return null;
                return (
                  <section key={c.id}>
                    <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">{c.title}</h2>
                    <div className="bg-white rounded-xl border border-slate-200 px-4">
                      {items.map(f => <FaqRow key={f.id} id={f.id} question={f.question} answer={f.answer} linked={f.articleId} />)}
                    </div>
                  </section>
                );
              })}
            </div>
          )}

          {tab === 'novedades' && (
            <div role="tabpanel" id="help-panel-novedades" aria-labelledby="help-tab-novedades">
              <ul className="space-y-3 max-w-3xl">{CHANGELOG.map(c => <NewsCard key={c.id} entry={c} />)}</ul>
            </div>
          )}
        </>
      )}
      {reporting && <ReportProblemDialog onClose={() => setReporting(false)} />}
    </div>
  );
};
