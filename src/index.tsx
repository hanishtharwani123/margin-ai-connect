'use client';
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { answeringState } from '@tensorpass/aiconnect';
import type { ProviderSession } from '@tensorpass/aiconnect';
import { useAiConnect, ConnectButton } from '@tensorpass/aiconnect-react';
import {
  BookOpen,
  ChevronDown,
  Check,
  Copy,
  Bookmark,
  AlignLeft,
  Languages,
  TextSelect,
  Lightbulb,
  MessageCircle,
  Send,
  Square,
  Sparkles,
  X,
  PenLine,
  RefreshCw,
} from 'lucide-react';
import { useReader } from './useReader.js';
import { actions, languages, prepare, questionLimit, passageLimit, messagesFor } from './engine.js';
import type { Action, Language, Note, Request } from './engine.js';
import { readSelection, toolbarPosition } from './selection.js';
import type { SelectionInfo } from './selection.js';
export { useReader, actions, languages, prepare, readSelection };
export type { Action, Language, Note, Request };
export { answer, messagesFor, describeFailure, InputError, passageLimit } from './engine.js';
export type { Turn } from './engine.js';

const icons = {
  Explain: BookOpen,
  Summarize: AlignLeft,
  Example: Lightbulb,
  Translate: Languages,
  Ask: MessageCircle,
};
export interface MarginProps {
  children: ReactNode;
  /** Supply a session for controlled demos and tests. Omit to use AiConnectProvider. */
  session?: ProviderSession;
  initialPassage?: string;
  onPassageChange?: (passage: string) => void;
  onSave?: (note: Note) => void;
  isSaved?: (note: Note) => boolean;
  /** Text for the answer source, e.g. the name of a sample session. */
  sourceLabel?: string;
  suggestions?: readonly string[];
  /** Allow a limited demo session to disclose unsupported prompts before sending. */
  availability?: (request: Request) => string | undefined;
  /** Optional controls beneath a restricted request. */
  unavailableActions?: ReactNode;
  translationLanguages?: readonly Language[];
  timeoutMs?: number;
}
type InternalProps = MarginProps & { source: ProviderSession | null; connection?: ReactNode };
function Connected(props: MarginProps) {
  const { state, openPicker } = useAiConnect();
  const passage = useRef(props.initialPassage);
  function preserve(value: string) {
    passage.current = value;
    props.onPassageChange?.(value);
  }
  const answering = answeringState(state);
  const isFree = state.status === 'noWallet' && !!state.free;
  const name =
    state.status === 'connected'
      ? state.providerName
      : isFree
        ? 'TensorPass free answers'
        : 'AI Connect';
  const key =
    state.status === 'connected'
      ? [name, state.model, state.signInId, state.account].join('|')
      : isFree
        ? 'free'
        : 'waiting';
  // A change of account destroys the old reader and aborts outstanding requests.
  return (
    <Reader
      key={key}
      {...props}
      initialPassage={passage.current}
      onPassageChange={preserve}
      source={answering?.session ?? null}
      sourceLabel={props.sourceLabel ?? name}
      connection={
        state.status === 'checking' ? (
          <span role="status">Checking connection…</span>
        ) : state.status !== 'connected' ? (
          <div className="mg-connection">
            {state.status === 'error' && <span role="alert">Connection failed. Try again.</span>}
            {state.status === 'noWallet' && state.free?.ended && (
              <span>Connect an account for more answers.</span>
            )}
            <ConnectButton />
          </div>
        ) : state.account ? (
          <button className="mg-link" type="button" onClick={openPicker}>
            Manage connection
          </button>
        ) : null
      }
    />
  );
}
export function Margin(props: MarginProps) {
  return props.session ? <Reader {...props} source={props.session} /> : <Connected {...props} />;
}

function SelectionBar({
  rect,
  choose,
  close,
}: {
  rect: SelectionInfo;
  choose: (a: Action) => void;
  close: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState<{ left: number; top: number } | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () =>
      setPosition(
        toolbarPosition(rect, el.offsetWidth, el.offsetHeight, {
          width: window.innerWidth,
          height: window.innerHeight,
        }),
      );
    measure();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    const outside = (e: Event) => {
      if (!el.contains(e.target as Node)) close();
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', onKey);
    window.addEventListener('resize', close);
    document.addEventListener('scroll', close, true);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', close);
      document.removeEventListener('scroll', close, true);
    };
  }, [rect, close]);
  return createPortal(
    <div
      ref={ref}
      role="group"
      aria-label="Selection shortcuts"
      className="mg-float"
      style={position ?? { visibility: 'hidden' }}
      onMouseDown={(e) => e.preventDefault()}
    >
      {actions.map((a) => {
        const Icon = icons[a];
        return (
          <button
            type="button"
            key={a}
            title={a}
            aria-label={a + ' selection'}
            onClick={() => choose(a)}
          >
            <Icon size={15} />
            <span>{a}</span>
          </button>
        );
      })}
    </div>,
    document.body,
  );
}

function Reader({
  children,
  session,
  source,
  sourceLabel,
  connection,
  initialPassage = '',
  onPassageChange,
  onSave,
  isSaved,
  suggestions = [],
  availability,
  unavailableActions,
  translationLanguages = languages,
  timeoutMs,
}: InternalProps) {
  const area = useRef<HTMLDivElement>(null),
    panel = useRef<HTMLElement>(null);
  const input = useRef<HTMLInputElement>(null),
    editor = useRef<HTMLTextAreaElement>(null);
  const id = useId();
  const [quote, setQuote] = useState(initialPassage);
  const [edit, setEdit] = useState(false);
  const [rect, setRect] = useState<SelectionInfo | null>(null);
  const [action, setAction] = useState<Action>('Explain');
  const [language, setLanguage] = useState<Language>(translationLanguages[0] ?? 'English');
  const [question, setQuestion] = useState('');
  const [copied, setCopied] = useState('');
  const [bookmarked, setSaved] = useState(false);
  const [review, setReview] = useState(false);
  const { progress, turns, stop, send, clear } = useReader(source, timeoutMs);
  useEffect(() => {
    if (session) {
      clear();
      setSaved(false);
      setCopied('');
    }
  }, [session, clear]);
  const busy = progress.type === 'busy';
  const last = turns.at(-1);
  const saved = last && isSaved ? isSaved(last) : bookmarked;
  const close = useCallback(() => setRect(null), []);
  const change = useCallback(
    (s: string) => {
      setQuote(s);
      setQuestion('');
      setEdit(false);
      setSaved(false);
      setReview(false);
      setCopied('');
      clear();
      onPassageChange?.(s);
    },
    [clear, onPassageChange],
  );
  const capture = useCallback(() => {
    const node = area.current;
    if (!node) return;
    const info = readSelection(node, node.ownerDocument.getSelection());
    if (!info) {
      close();
      return;
    }
    if (quote !== info.text) change(info.text);
    setRect(info);
  }, [change, quote, close]);
  useEffect(() => {
    const node = area.current;
    if (!node) return;
    let timer: ReturnType<typeof setTimeout>;
    const changed = () => {
      clearTimeout(timer);
      // Native touch selection handles can change a range after pointerup.
      const selection = document.getSelection();
      if (selection && !selection.isCollapsed && node.contains(selection.anchorNode))
        timer = setTimeout(capture, 240);
      else close();
    };
    document.addEventListener('selectionchange', changed);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('selectionchange', changed);
    };
  }, [capture, close]);
  useEffect(() => {
    if (edit) editor.current?.focus();
  }, [edit]);
  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(''), 2200);
    return () => clearTimeout(t);
  }, [copied]);
  const request: Request = { passage: quote, action, question, language };
  let invalid = '';
  try {
    prepare(request);
  } catch (e) {
    invalid = (e as Error).message;
  }
  const why = invalid || availability?.(request);
  useEffect(() => {
    const el = panel.current;
    if (el && (busy || progress.type === 'failed')) el.scrollTop = el.scrollHeight;
  }, [busy, progress.type]);
  function dispatch(r: Request) {
    if (busy || !source || availability?.(r)) return;
    setCopied('');
    setSaved(false);
    setReview(false);
    void send(r);
  }
  function pick(a: Action, fromSelection = false) {
    close();
    setAction(a);
    setReview(false);
    if (fromSelection) {
      window.getSelection()?.removeAllRanges();
      panel.current?.scrollIntoView({ block: 'nearest' });
    }
    if (a === 'Ask') requestAnimationFrame(() => input.current?.focus());
    if (
      fromSelection &&
      a !== 'Ask' &&
      a !== 'Translate' &&
      quote.trim() &&
      quote.length <= passageLimit
    )
      dispatch({ ...request, action: a });
  }
  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied('Copied');
    } catch {
      setCopied('Select the answer to copy it manually.');
    }
  }
  function reset() {
    setAction('Explain');
    change('');
    close();
    window.getSelection()?.removeAllRanges();
  }
  return (
    <div className="mg-shell">
      <div
        ref={area}
        className="mg-page"
        onPointerUp={capture}
        onKeyUp={capture}
        tabIndex={0}
        aria-label="Reading area"
        role="region"
      >
        {children}
      </div>
      {rect && <SelectionBar rect={rect} choose={(a) => pick(a, true)} close={close} />}
      <aside className="mg-assistant" aria-label="Reading assistant" ref={panel}>
        <header className="mg-row">
          <span className="mg-icon">
            <Sparkles size={19} />
          </span>
          <h2>Reading assistant</h2>
          <button
            type="button"
            title="Reset selection"
            aria-label="Reset selection"
            className="mg-iconbtn"
            onClick={reset}
          >
            <RefreshCw size={16} />
          </button>
        </header>
        <div className="mg-content">
          <div className="mg-row mg-label">
            <label htmlFor={edit ? id : undefined}>Selected text</label>
            <button
              type="button"
              className="mg-link"
              onClick={() => {
                close();
                setEdit(!edit);
              }}
            >
              {edit ? <Check size={14} /> : <PenLine size={14} />}
              {edit ? 'Done' : quote ? 'Edit' : 'Paste text'}
            </button>
          </div>
          {edit ? (
            <textarea
              ref={editor}
              id={id}
              rows={4}
              value={quote}
              placeholder="Paste a passage"
              aria-label="Selected text"
              onChange={(e) => {
                change(e.target.value);
                setEdit(true);
              }}
            />
          ) : quote ? (
            <blockquote dir="auto">{quote}</blockquote>
          ) : (
            <div className="mg-empty">
              <TextSelect size={22} />
              Select some text in the article or paste a passage here.
            </div>
          )}
          <div className="mg-tasks" role="group" aria-label="Reading actions">
            {actions.map((a) => {
              const Icon = icons[a];
              return (
                <button
                  type="button"
                  key={a}
                  disabled={busy}
                  aria-pressed={action === a}
                  onClick={() => pick(a)}
                >
                  <Icon size={16} />
                  {a}
                </button>
              );
            })}
          </div>
          {action === 'Translate' && (
            <label className="mg-lang">
              Translate into
              <span>
                <select
                  disabled={busy}
                  value={language}
                  onChange={(e) => setLanguage(e.target.value as Language)}
                >
                  {translationLanguages.map((l) => (
                    <option key={l}>{l}</option>
                  ))}
                </select>
                <ChevronDown size={15} />
              </span>
            </label>
          )}
          {action === 'Ask' && (
            <>
              <input
                ref={input}
                aria-label="Question"
                disabled={busy}
                value={question}
                maxLength={questionLimit}
                onChange={(e) => setQuestion(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    if (!why) dispatch(request);
                  }
                }}
                placeholder="Ask about this passage…"
              />
              {suggestions.map((s) => (
                <button
                  key={s}
                  type="button"
                  disabled={busy}
                  className="mg-suggest"
                  onClick={() => setQuestion(s)}
                >
                  {s}
                </button>
              ))}
            </>
          )}
          {why && quote && <small role="status">{why}</small>}
          {why && unavailableActions}
          {connection}
          {busy ? (
            <button type="button" className="mg-run" onClick={stop}>
              <Square size={14} />
              Stop generating
            </button>
          ) : (
            <button
              type="button"
              className="mg-run"
              disabled={!!why || !source}
              onClick={() => dispatch(request)}
            >
              {action === 'Ask' ? <Send size={16} /> : <Sparkles size={16} />}
              {
                {
                  Explain: 'Explain passage',
                  Summarize: 'Summarize passage',
                  Example: 'Give an example',
                  Translate: 'Translate passage',
                  Ask: 'Ask question',
                }[action]
              }
            </button>
          )}
          <div className="mg-row mg-meta">
            <span>{sourceLabel ?? source?.model ?? 'AI Connect'}</span>
            {!invalid && (
              <button
                type="button"
                className="mg-link"
                aria-expanded={review}
                onClick={() => setReview(!review)}
              >
                {review ? 'Hide request' : 'Inspect request'}
              </button>
            )}
          </div>
          {review && !invalid && (
            <div className="mg-inspect">
              <small>
                Application messages · {action === 'Ask' ? turns.length : 0} prior turns included.
                AI Connect adds guard instructions before sending.
              </small>
              <pre>{JSON.stringify(messagesFor(request, turns), null, 2)}</pre>
            </div>
          )}
          {progress.type === 'failed' || progress.type === 'stopped' ? (
            <div className="mg-error">
              <p role="alert">{progress.message}</p>
              <button
                disabled={!source}
                type="button"
                onClick={() => {
                  setAction(progress.request.action);
                  setQuestion(progress.request.question ?? '');
                  setLanguage(progress.request.language ?? language);
                  dispatch(progress.request);
                }}
              >
                Retry last request
              </button>
            </div>
          ) : null}
          {busy ? (
            <div className="mg-output" aria-busy="true">
              <strong role="status">Reading…</strong>
              <p dir="auto">{progress.text}</p>
            </div>
          ) : (
            last && (
              <>
                <div className="mg-output">
                  <div className="mg-row">
                    <strong>{last.label}</strong>
                    <button
                      type="button"
                      title="Copy answer"
                      className="mg-iconbtn"
                      aria-label="Copy answer"
                      onClick={() => copy(last.answer)}
                    >
                      {copied === 'Copied' ? <Check size={16} /> : <Copy size={16} />}
                    </button>
                    {onSave && (
                      <button
                        type="button"
                        className="mg-iconbtn"
                        title="Save answer"
                        aria-label="Save answer"
                        aria-pressed={saved}
                        onClick={() => {
                          if (!saved) {
                            onSave({
                              passage: last.passage,
                              label: last.label,
                              answer: last.answer,
                            });
                            setSaved(true);
                          }
                        }}
                      >
                        <Bookmark size={17} fill={saved ? 'currentColor' : 'none'} />
                      </button>
                    )}
                  </div>
                  <p role="status" dir="auto">
                    {last.answer}
                  </p>
                  {(copied || saved) && (
                    <small role="status">{copied || (saved ? 'Saved' : '')}</small>
                  )}
                  <div className="mg-row">
                    <button
                      type="button"
                      className="mg-link"
                      onClick={() => {
                        setQuestion('');
                        pick('Ask');
                      }}
                    >
                      Ask a follow-up
                    </button>
                    <button
                      type="button"
                      className="mg-iconbtn"
                      title="Clear answers"
                      aria-label="Clear answers"
                      onClick={clear}
                    >
                      <X size={16} />
                    </button>
                  </div>
                </div>
                {turns.length > 1 && (
                  <details>
                    <summary>Earlier in this conversation</summary>
                    {turns.slice(0, -1).map((t, i) => (
                      <div key={i}>
                        <strong>{t.label}</strong>
                        <p>{t.answer}</p>
                      </div>
                    ))}
                  </details>
                )}
              </>
            )
          )}
        </div>
      </aside>
    </div>
  );
}
