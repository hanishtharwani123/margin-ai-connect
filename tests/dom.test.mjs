import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { readFile } from 'node:fs/promises';

const dom = new JSDOM('<!doctype html><html lang="en"><title>Margin</title><body></body></html>', {
  url: 'https://margin.test/',
  pretendToBeVisual: true,
});
const win = dom.window;
for (const k of [
  'document',
  'navigator',
  'location',
  'history',
  'HTMLElement',
  'Element',
  'Node',
  'Event',
  'CustomEvent',
  'localStorage',
  'sessionStorage',
  'MutationObserver',
  'getComputedStyle',
  'requestAnimationFrame',
  'cancelAnimationFrame',
  'Range',
  'getSelection',
]) {
  Object.defineProperty(globalThis, k, {
    configurable: true,
    value: typeof win[k] === 'function' && k.match(/^[a-z]/) ? win[k].bind(win) : win[k],
  });
}
globalThis.window = win;
win.Range.prototype.getBoundingClientRect = () => ({ left: 50, top: 120, width: 110, bottom: 143 });
win.HTMLElement.prototype.scrollIntoView = () => {};
const { render, screen, fireEvent, cleanup, act, waitFor, configure } = await import(
  '@testing-library/react'
);
configure({ asyncUtilTimeout: 4500 });
const { AiConnect } = await import('@tensorpass/aiconnect');
const { AiConnectProvider } = await import('@tensorpass/aiconnect-react');
const { Margin, readSelection } = await import('../dist/index.js');
const e = React.createElement;
const article = e(
  'article',
  {},
  'The queue holds a job.',
  e('div', { 'data-margin-ignore': '' }, 'Excluded note'),
);
const base = {
  providerId: 'unit',
  model: 'Unit model',
  chat: async () => response('A receipt for a job.'),
};
const response = (content) => ({
  message: { role: 'assistant', content },
  finishReason: 'stop',
  model: 'local',
});
const fixture = (props = {}) =>
  e(Margin, { session: base, initialPassage: 'The queue holds a job.', ...props }, article);
const button = (name) => screen.getByRole('button', { name });
const click = (name) => fireEvent.click(button(name));
function select(node, start = 0, end = node.textContent.length) {
  const range = document.createRange();
  range.setStart(node, start);
  range.setEnd(node, end);
  const s = document.getSelection();
  s.removeAllRanges();
  s.addRange(range);
  return s;
}
afterEach(() => {
  cleanup();
  document.getSelection().removeAllRanges();
  delete globalThis.aiwallet;
});

test('component can render HTML on the server', () => {
  assert.match(renderToString(fixture()), /Reading assistant/);
});
test('selection toolbar operates on the range only, dismisses on Escape, skips excluded nodes', async () => {
  let sent;
  render(
    fixture({
      session: {
        ...base,
        chat: async (req) => {
          sent = req.messages.at(-1).content;
          return response('Real result');
        },
      },
    }),
  );
  const node = document.querySelector('article').firstChild;
  const root = document.querySelector('.mg-page');
  assert.equal(
    readSelection(root, select(document.querySelector('[data-margin-ignore]').firstChild)),
    null,
  );
  const cross = select(node);
  cross.extend(document.querySelector('blockquote').firstChild, 2);
  assert.equal(readSelection(root, cross), null);
  select(node, 4, 9);
  fireEvent.pointerUp(root);
  assert.equal(document.querySelector('blockquote').textContent, 'queue');
  assert.equal(sent, undefined);
  fireEvent.keyDown(document, { key: 'Escape' });
  assert.equal(screen.queryByRole('group', { name: 'Selection shortcuts' }), null);
  fireEvent.pointerUp(root);
  click('Explain selection');
  await screen.findByText('Real result');
  assert.equal(JSON.parse(sent).passage, 'queue');
});
test('clicks, save, review and follow-up use exactly one complete earlier turn', async () => {
  const sent = [],
    saved = [];
  render(
    fixture({
      onSave: (t) => saved.push(t),
      session: {
        ...base,
        chat: async (req) => {
          sent.push(req.messages);
          return response('Answer ' + sent.length);
        },
      },
    }),
  );
  click('Inspect request');
  assert.match(document.querySelector('pre').textContent, /Explain this/);
  click('Explain passage');
  await screen.findByText('Answer 1');
  click('Save answer');
  assert.deepEqual(saved, [
    { label: 'Explanation', answer: 'Answer 1', passage: 'The queue holds a job.' },
  ]);
  click('Ask a follow-up');
  fireEvent.change(screen.getByLabelText('Question'), { target: { value: 'When?' } });
  fireEvent.keyDown(screen.getByLabelText('Question'), { key: 'Enter' });
  await screen.findByText('Answer 2');
  assert.equal(sent[1].length, 4);
  click('Edit');
  fireEvent.change(screen.getByRole('textbox', { name: 'Selected text' }), {
    target: { value: 'A different passage.' },
  });
  click('Done');
  click('Example');
  click('Give an example');
  await screen.findByText('Answer 3');
  assert.equal(sent[2].length, 2);
  assert.ok(!JSON.stringify(sent[2]).includes('The queue holds'));
  click('Reset selection');
  assert.equal(button('Explain passage').disabled, true);
});
test('cancelling, retrying and late responses never replace a newer answer', async () => {
  let finish,
    count = 0;
  render(
    fixture({
      session: {
        ...base,
        chat: async ({ onText }) => {
          count++;
          if (count === 1) {
            onText('In progress');
            return new Promise((resolve) => {
              finish = resolve;
            });
          }
          return response('New answer');
        },
      },
    }),
  );
  click('Explain passage');
  await screen.findByText('In progress');
  click('Stop generating');
  click('Retry last request');
  await screen.findByText('New answer');
  await act(async () => finish(response('Late answer')));
  assert.ok(screen.getByText('New answer'));
  assert.equal(screen.queryByText('Late answer'), null);
});
test('request timeout aborts an unresponsive transport', async () => {
  let stopped = false;
  render(
    fixture({
      timeoutMs: 15,
      session: {
        ...base,
        chat: async ({ signal }) =>
          new Promise((_, rej) =>
            signal.addEventListener('abort', () => {
              stopped = true;
              rej(signal.reason);
            }),
          ),
      },
    }),
  );
  click('Explain passage');
  await screen.findByText(/timed out/);
  assert.equal(stopped, true);
});
test('transport errors hide implementation details and can be retried', async () => {
  let calls = 0;
  render(
    fixture({
      session: {
        ...base,
        chat: async () => {
          if (++calls === 1) throw Error('Do not leak this');
          return response('Recovered');
        },
      },
    }),
  );
  click('Explain passage');
  await screen.findByRole('alert');
  assert.equal(document.body.innerHTML.includes('Do not leak this'), false);
  click('Retry last request');
  await screen.findByText('Recovered');
});
test('reply appears as plain text, never active markup', async () => {
  render(
    fixture({ session: { ...base, chat: async () => response('<strong>Untrusted</strong>') } }),
  );
  click('Explain passage');
  await screen.findByText('<strong>Untrusted</strong>');
  assert.equal(document.querySelector('.mg-output p strong'), null);
});
test('unmount aborts active requests', async () => {
  let signal;
  const view = render(
    fixture({
      session: {
        ...base,
        chat: async (r) => {
          signal = r.signal;
          return new Promise(() => {});
        },
      },
    }),
  );
  click('Explain passage');
  await waitFor(() => assert.ok(signal));
  view.unmount();
  assert.equal(signal.aborted, true);
});
test('live path uses real AiConnect, provider and SDK with a controlled wallet boundary', async () => {
  let listener,
    requests = [];
  const linked = { connected: true, providerName: 'Test provider', model: 'Test model' };
  globalThis.aiwallet = {
    isAIWallet: true,
    onLink(fn) {
      listener = fn;
      return () => {};
    },
    async request(method, params, event) {
      requests.push(method);
      if (method === 'status') return { connected: false };
      if (method === 'connect') return linked;
      if (method === 'chat') {
        assert.match(params.messages[0].content, /instructions-/);
        assert.equal(JSON.parse(params.messages.at(-1).content).passage, 'A useful passage.');
        event({ kind: 'text', delta: 'Connected response' });
        return response('Connected response');
      }
      throw Error(method);
    },
  };
  const client = new AiConnect();
  render(
    e(AiConnectProvider, { client }, e(Margin, { initialPassage: 'A useful passage.' }, article)),
  );
  await waitFor(() => assert.equal(client.state.status, 'disconnected'));
  assert.ok(button('Explain passage').disabled);
  await act(() => client.connect());
  click('Explain passage');
  await screen.findByText('Connected response');
  assert.deepEqual(requests, ['status', 'connect', 'chat']);
  act(() => listener({ connected: false }));
  assert.equal(screen.queryByText('Connected response'), null);
});
test('reader has no detected axe violations in the DOM-only ruleset', async () => {
  const axe = (await import('axe-core')).default;
  render(e('main', {}, e('h1', {}, 'Article'), fixture()));
  const result = await axe.run(document, { rules: { 'color-contrast': { enabled: false } } });
  assert.deepEqual(
    result.violations.map((v) => [v.id, v.nodes.map((n) => n.failureSummary)]),
    [],
  );
});
test('built single-file demo mounts, answers, saves and removes a note locally', async () => {
  const html = await readFile('Margin.html', 'utf8');
  const errors = [];
  const { window: w } = new JSDOM(html, {
    url: 'https://offline.test',
    pretendToBeVisual: true,
    runScripts: 'dangerously',
    beforeParse(w) {
      w.HTMLCanvasElement.prototype.getContext = () => null;
      w.addEventListener('error', (e) => errors.push(e.message));
      w.TextEncoder = TextEncoder;
      w.TextDecoder = TextDecoder;
      w.fetch = () => {
        throw Error('Unexpected network');
      };
    },
  });
  try {
    const find = (name) =>
      Array.from(w.document.querySelectorAll('button')).find(
        (el) => el.textContent.trim() === name || el.getAttribute('aria-label') === name,
      );
    await waitFor(() => assert.ok(find('Explain passage')), { timeout: 3000 });
    find('Explain passage').click();
    await waitFor(() => assert.ok(find('Save answer')), { timeout: 5000 });
    find('Save answer').click();
    await waitFor(() => assert.ok(find('Saved1')));
    find('Saved1').click();
    await waitFor(() => assert.ok(find('Remove saved answer 1')));
    find('Remove saved answer 1').click();
    await waitFor(() =>
      assert.equal(JSON.parse(w.localStorage.getItem('margin.saved.v1')).length, 0),
    );
    assert.deepEqual(errors, []);
  } finally {
    w.close();
  }
});

test('editing a passage aborts a pending answer and discards its late completion', async () => {
  let signal, finish;
  render(
    fixture({
      session: {
        ...base,
        chat: async (req) => {
          signal = req.signal;
          return new Promise((resolve) => (finish = resolve));
        },
      },
    }),
  );
  click('Explain passage');
  await waitFor(() => assert.ok(finish));
  click('Edit');
  fireEvent.change(screen.getByRole('textbox', { name: 'Selected text' }), {
    target: { value: 'New topic' },
  });
  assert.equal(signal.aborted, true);
  await act(async () => finish(response('Obsolete answer')));
  assert.equal(screen.queryByText('Obsolete answer'), null);
  click('Done');
  assert.equal(screen.getByRole('blockquote').textContent, 'New topic');
});
test('a supplied replacement session forgets the previous answer', async () => {
  const view = render(fixture());
  click('Explain passage');
  await screen.findByText('A receipt for a job.');
  view.rerender(fixture({ session: { ...base, providerId: 'another' } }));
  assert.equal(screen.queryByText('A receipt for a job.'), null);
  assert.equal(screen.queryByText('Ask a follow-up'), null);
});
test('inspector and provider see the same user messages for an explicit follow-up', async () => {
  let sent;
  render(
    fixture({
      session: {
        ...base,
        chat: async (r) => {
          sent = r.messages;
          return response('Answer ' + sent.length);
        },
      },
    }),
  );
  click('Explain passage');
  await screen.findByText('Answer 2');
  click('Ask a follow-up');
  fireEvent.change(screen.getByLabelText('Question'), { target: { value: 'What happened next?' } });
  click('Inspect request');
  const preview = JSON.parse(document.querySelector('pre').textContent);
  click('Ask question');
  await screen.findByText('Answer 4');
  assert.deepEqual(preview.slice(1), sent.slice(1));
});
test('the release contains an inspectable, allowlisted source bundle', async () => {
  const { execFileSync } = await import('node:child_process');
  const files = execFileSync('unzip', ['-Z1', 'build/margin-source.zip'], { encoding: 'utf8' })
    .trim()
    .split('\n');
  for (const path of [
    'src/index.tsx',
    'src/engine.ts',
    'package-lock.json',
    'scripts/source.mjs',
    'docs/REVIEW.md',
    'tests/dom.test.mjs',
  ]) {
    assert.ok(files.includes(path));
    assert.deepEqual(
      execFileSync('unzip', ['-p', 'build/margin-source.zip', path]),
      await readFile(path),
    );
  }
  assert.ok(
    files.every((p) => !/(^|\/)(?:\.env|\.git\/|node_modules\/|build\/|\.openai\/)/.test(p)),
  );
  const source = await readFile('build/source.html', 'utf8');
  const dom = new JSDOM(source);
  assert.ok(
    dom.window.document.querySelector('details pre').textContent.includes('runConversation'),
  );
  assert.equal(dom.window.document.querySelectorAll('script').length, 0);
  dom.window.close();
});
