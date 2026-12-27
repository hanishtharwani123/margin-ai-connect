import { useState, useMemo, useRef, useEffect } from 'react';
import {
  Bookmark,
  BookOpen,
  Braces,
  Moon,
  Sun,
  ChevronDown,
  Check,
  Layers,
  Info,
  Trash2,
  X,
  Zap,
  Highlighter,
  Copy,
} from 'lucide-react';
import { AiConnect } from '@tensorpass/aiconnect';
import { AiConnectProvider } from '@tensorpass/aiconnect-react';
import { Margin } from '../src/index.js';
import type { Note } from '../src/index.js';
import { articles, sampleSession, restriction } from './articles.js';
import { Illustration } from './illustration.js';

declare const SITE_KEY: string;
const key = typeof SITE_KEY === 'string' ? SITE_KEY : '';
const storageKey = 'margin.saved.v1';
type Saved = Note & { title: string; mode: string };
export function loadNotes(): Saved[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(storageKey) ?? '[]');
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (n) =>
          n &&
          ['label', 'title', 'answer', 'passage', 'mode'].every((k) => typeof n[k] === 'string'),
      )
      .slice(0, 40);
  } catch {
    return [];
  }
}
let client: AiConnect | undefined;
function getClient() {
  if (!client) client = new AiConnect(key ? { siteKey: key } : {});
  return client;
}
const pages = ['Reader', 'Saved', 'Developers'] as const;
const pageIcons = [BookOpen, Bookmark, Braces];
type Page = (typeof pages)[number];
const example = `import { Margin } from '@hanishtharwani123/margin-react'
import '@hanishtharwani123/margin-react/style.css'
import '@tensorpass/aiconnect-react/styles.css'
import { AiConnect } from '@tensorpass/aiconnect'
import { AiConnectProvider } from '@tensorpass/aiconnect-react'

const client = new AiConnect({
  siteKey: import.meta.env.VITE_TENSORPASS_SITE_KEY
})

export function Reader() {
  return (
    <AiConnectProvider client={client}>
      <Margin>
        <article>Select part of this sentence.</article>
      </Margin>
    </AiConnectProvider>
  )
}`;
function Developers() {
  const [copied, setCopied] = useState('');
  return (
    <div className="guide">
      <span className="eyebrow">React · TypeScript</span>
      <h1>Build with Margin</h1>
      <p>
        Wrap a single reading region in your React app. Margin watches selections inside that region
        and sends the chosen passage through AI Connect when a reader requests an answer.
      </p>
      {location.protocol !== 'file:' && (
        <p className="source-links">
          <a href="./source.html">Browse source & tests</a>
          <a href="./margin-source.zip" download>
            Download source
          </a>
        </p>
      )}
      <h2>Use the packaged library</h2>
      <p>
        From the project folder, run <code>npm pack</code>. Install that local tarball in your React
        19 app alongside both TensorPass packages and lucide-react. This is an independent
        integration.
      </p>
      <div className="codewrap">
        <div>
          <span>Reader.tsx</span>
          <button
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(example);
                setCopied('Copied');
              } catch {
                setCopied('Select text to copy');
              }
            }}
          >
            <Copy size={15} />
            {copied || 'Copy'}
          </button>
        </div>
        <pre>{example}</pre>
      </div>
      <h2>See what crosses the boundary</h2>
      <p>
        Use Inspect request to review the passage and instruction. Follow-up questions can include
        the last three completed turns on the same passage. Changing text clears that history. The
        SDK applies its own guard instructions.
      </p>
      <h2>Test without a login</h2>
      <p>
        Sample mode runs the SDK with a local session that streams authored answers for the
        highlighted passage. Select Live AI to use the TensorPass connection flow. Only save
        passages you want stored on this device.
      </p>
      <a href="https://github.com/tensorpass/aiconnect" target="_blank" rel="noreferrer">
        Read the AI Connect documentation
      </a>
    </div>
  );
}
export function App() {
  const [page, setPage] = useState<Page>('Reader');
  const [topic, setTopic] = useState(0);
  const [version, setVersion] = useState(0);
  const [dark, setDark] = useState(false);
  const [live, setLive] = useState(
    () =>
      typeof location !== 'undefined' &&
      location.protocol !== 'file:' &&
      (new URLSearchParams(location.search).has('code') ||
        new URLSearchParams(location.search).has('error') ||
        location.hash === '#live'),
  );
  const [notes, setNotes] = useState<Saved[]>(loadNotes);
  const [warning, setWarning] = useState('');
  const dialog = useRef<HTMLDialogElement>(null);
  const article = articles[topic]!;
  const [selection, setSelection] = useState(article.quote);
  const showQuote = selection === article.quote;
  const session = useMemo(() => sampleSession(article), [article]);
  useEffect(() => {
    document.documentElement.dataset.mode = dark ? 'night' : 'day';
  }, [dark]);
  function store(items: Saved[]) {
    const list = items.slice(0, 40);
    setNotes(list);
    try {
      localStorage.setItem(storageKey, JSON.stringify(list));
      setWarning('');
    } catch {
      setWarning('Storage unavailable. Your changes will last only until this page closes.');
    }
  }
  function save(n: Note) {
    const row = { ...n, title: article.title, mode: live ? 'Live AI' : 'Sample' };
    store([row, ...notes.filter((r) => JSON.stringify(row) !== JSON.stringify(r))]);
  }
  function changeTopic(i: number) {
    setTopic(i);
    setSelection(articles[i]!.quote);
    setVersion((v) => v + 1);
  }
  function changeMode(next: boolean) {
    dialog.current?.close();
    if (live === next) return;
    if (next) getClient();
    setLive(next);
    try {
      history.replaceState(history.state, '', location.href.split('#')[0] + (next ? '#live' : ''));
    } catch {
      /* Some browsers restrict file URL changes. */
    }
  }
  const reader = (
    <Margin
      key={topic + '-' + version}
      initialPassage={selection}
      onSave={save}
      isSaved={(n) =>
        notes.some(
          (s) =>
            s.passage === n.passage &&
            s.answer === n.answer &&
            s.label === n.label &&
            s.title === article.title &&
            s.mode === (live ? 'Live AI' : 'Sample'),
        )
      }
      onPassageChange={setSelection}
      {...(!live
        ? {
            session,
            unavailableActions: (
              <div className="mg-row">
                {!showQuote && (
                  <button className="mg-link" onClick={() => changeTopic(topic)}>
                    Restore passage
                  </button>
                )}
                <button className="mg-link" onClick={() => dialog.current?.showModal()}>
                  Switch to live AI
                </button>
              </div>
            ),
            sourceLabel: 'Sample · local only',
            availability: (r) => restriction(article, r),
            translationLanguages: ['Hindi'] as const,
            suggestions: [article.question],
          }
        : {})}
    >
      <article>
        <div className="sectionline" data-margin-ignore>
          <label>
            <Layers size={16} />
            {article.category}
            <ChevronDown size={15} />
            <select
              aria-label="Choose article"
              value={topic}
              onChange={(e) => changeTopic(Number(e.target.value))}
            >
              {articles.map((a, i) => (
                <option key={i} value={i}>
                  {a.title}
                </option>
              ))}
            </select>
          </label>
          <span>2 min read</span>
        </div>
        <h1>{article.title}</h1>
        <div data-margin-ignore>
          <Illustration topic={topic} />
        </div>
        <p>{article.introduction}</p>
        <p>
          <mark className={showQuote ? 'current' : ''}>{article.quote}</mark> {article.after}
        </p>
        {article.sections.map(([title, para]) => (
          <section key={title}>
            <h2>{title}</h2>
            <p>{para}</p>
          </section>
        ))}
        <div className="switches" data-margin-ignore>
          {articles.map(
            (a, i) =>
              i !== topic && (
                <button
                  key={i}
                  onClick={() => {
                    changeTopic(i);
                    window.scrollTo(0, 0);
                  }}
                >
                  {a.title}
                </button>
              ),
          )}
        </div>
      </article>
    </Margin>
  );
  return (
    <>
      <header className="top">
        <div className="bar">
          <button className="brand" onClick={() => setPage('Reader')}>
            <span className="logo">
              <BookOpen size={23} strokeWidth={2.1} />
            </span>
            Margin
          </button>
          <nav aria-label="Workspace">
            {pages.map((p, i) => {
              const Icon = pageIcons[i]!;
              return (
                <button
                  key={p}
                  aria-current={page === p ? 'page' : undefined}
                  onClick={() => setPage(p)}
                >
                  <Icon size={17} />
                  {p}
                  {p === 'Saved' && notes.length > 0 ? (
                    <span className="count">{notes.length}</span>
                  ) : null}
                </button>
              );
            })}
          </nav>
          <div className="tools">
            <button
              className="theme"
              aria-label={dark ? 'Use light theme' : 'Use dark theme'}
              onClick={() => setDark(!dark)}
            >
              {dark ? <Sun size={19} /> : <Moon size={19} />}
            </button>
            <button className="mode" onClick={() => dialog.current?.showModal()}>
              <Zap size={15} />
              {live ? 'Live AI' : 'Sample mode'}
              <ChevronDown size={15} />
            </button>
          </div>
        </div>
      </header>
      <main>
        {warning && <p role="alert">{warning}</p>}
        <div hidden={page !== 'Reader'}>
          <div className="intro">
            <Highlighter size={17} />
            <span>
              {live
                ? 'Choose a passage and an action. Live requests go to your AI provider. Use public text only.'
                : 'Try the highlighted passage with sample answers, or switch to live AI for any text.'}
            </span>
            {!live &&
              (!showQuote ? (
                <button onClick={() => changeTopic(topic)}>Restore sample</button>
              ) : (
                <button onClick={() => dialog.current?.showModal()}>Use live AI</button>
              ))}
          </div>
          {live ? <AiConnectProvider client={getClient()}>{reader}</AiConnectProvider> : reader}
        </div>
        {page === 'Developers' && <Developers />}
        {page === 'Saved' && (
          <section className="guide">
            <span className="eyebrow">Your library</span>
            <h1>Saved answers</h1>
            <p>
              {notes.length
                ? 'Your 40 most recent saves are kept in this browser.'
                : 'Bookmark an answer in the reader to keep the passage and response together on this device.'}
            </p>
            {!notes.length && (
              <button className="primary" onClick={() => setPage('Reader')}>
                Open reader
              </button>
            )}
            {notes.map((n, i) => (
              <div className="note" key={i}>
                <div className="note-head">
                  <strong>
                    {n.title} · {n.mode}
                  </strong>
                  <button
                    title="Remove"
                    aria-label={'Remove saved answer ' + (i + 1)}
                    onClick={() => store(notes.filter((_, j) => i !== j))}
                  >
                    <Trash2 size={17} />
                  </button>
                </div>
                <blockquote>{n.passage}</blockquote>
                <b>{n.label}</b>
                <p dir="auto">{n.answer}</p>
              </div>
            ))}
          </section>
        )}
        <footer>
          Margin <span>·</span> Independent project built with{' '}
          <a href="https://github.com/tensorpass/aiconnect" target="_blank" rel="noreferrer">
            TensorPass AI Connect
          </a>
          {location.protocol !== 'file:' && (
            <>
              <span>·</span>
              <a href="./source.html">Source & tests</a>
            </>
          )}
        </footer>
      </main>
      <dialog ref={dialog} aria-labelledby="chooseMode">
        <div className="dialog-title">
          <h2 id="chooseMode">Answer source</h2>
          <button aria-label="Close" onClick={() => dialog.current?.close()}>
            <X size={20} />
          </button>
        </div>
        <button className="option" onClick={() => changeMode(false)}>
          <span>
            <b>Sample mode</b>Try written examples on each featured passage. Runs locally without an
            account.
          </span>
          {!live && <Check size={18} />}
        </button>
        <button
          className="option"
          disabled={location.protocol === 'file:'}
          onClick={() => changeMode(true)}
        >
          <span>
            <b>Live AI</b>
            {location.protocol === 'file:'
              ? 'Open the hosted demo for live AI. This offline file runs the sample session.'
              : 'Use AI Connect with your own AI account. Your provider’s usage limits and charges may apply.'}
          </span>
          {live && <Check size={18} />}
        </button>
        <p>
          <Info size={16} />
          {key
            ? 'TensorPass offers limited free answers when available. Use public text only. Your AI provider processes live requests.'
            : 'Live AI needs your AI Wallet or an available sign-in option. Sample mode is free and works without an account.'}
        </p>
      </dialog>
    </>
  );
}
