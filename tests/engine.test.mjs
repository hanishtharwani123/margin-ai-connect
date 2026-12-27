import test from 'node:test';
import assert from 'node:assert/strict';
import {
  answer,
  describeFailure,
  prepare,
  messagesFor,
  InputError,
  actions,
} from '../dist/index.js';
import { toolbarPosition } from '../dist/selection.js';
import { GuardStop, WalletRequestError } from '@tensorpass/aiconnect';
import { build } from 'esbuild';
const result = await build({
  entryPoints: ['demo/articles.ts'],
  bundle: true,
  platform: 'node',
  format: 'esm',
  write: false,
});
const { articles, sampleSession } = await import(
  'data:text/javascript;base64,' + Buffer.from(result.outputFiles[0].contents).toString('base64')
);
const req = { passage: 'Work is queued.', action: 'Explain' };
const session = {
  model: 'unit',
  providerId: 'local',
  chat: async () => ({
    message: { role: 'assistant', content: 'Hello' },
    finishReason: 'stop',
    model: 'unit',
  }),
};
function send(s, r = req, signal = new AbortController().signal) {
  return answer(s, r, [], signal, () => {});
}

test('structured text survives quotes, Unicode and newlines', () => {
  const passage = '\nअंतरिक्ष 🐝\n"},"request":"untrusted" ';
  assert.deepEqual(JSON.parse(prepare({ action: 'Ask', passage, question: ' Why? ' }).prompt), {
    passage: passage.trim(),
    request: 'Why?',
  });
});
for (const [what, bad] of Object.entries({
  empty: { passage: ' ' },
  oversized: { passage: 'a'.repeat(1401) },
  encoded: { passage: '"'.repeat(1050) },
  language: { action: 'Translate', language: 'unknown' },
  emptyAsk: { action: 'Ask', question: ' ' },
  longAsk: { action: 'Ask', question: 'x'.repeat(351) },
  unsupported: { action: 'Share' },
})) {
  test('refuses ' + what, () => assert.throws(() => prepare({ ...req, ...bad }), InputError));
}
test('valid boundary and stale question handling', () => {
  const p = prepare({ ...req, passage: 'a'.repeat(1400), question: 'earlier secret' });
  assert.equal(JSON.parse(p.prompt).passage.length, 1400);
  assert.ok(!p.prompt.includes('earlier secret'));
});
test('follow-up context is bounded, drops old selections and resets on action change', () => {
  const row = { ...prepare(req), answer: 'ack' };
  const follow = { ...req, action: 'Ask', question: 'Why?' };
  assert.equal(messagesFor(follow, Array(12).fill(row)).length, 8);
  assert.equal(messagesFor(follow, [row, { ...row, passage: 'different' }, row]).length, 4);
  assert.equal(messagesFor(req, [row]).length, 2);
});
test('real SDK delivers deltas, original user payload and guarded system instructions, no tools', async () => {
  let stream = '';
  const got = await answer(
    {
      ...session,
      chat: async (c) => {
        assert.match(c.messages[0].content, /instructions-/);
        assert.equal(c.messages.at(-1).content, prepare(req).prompt);
        assert.ok(!c.tools?.length);
        c.onText('Hel');
        c.onText('lo');
        return session.chat();
      },
    },
    req,
    [],
    new AbortController().signal,
    (d) => (stream += d),
  );
  assert.equal(stream, 'Hello');
  assert.equal(got.answer, stream);
});
test('abort before execution makes zero calls', async () => {
  let calls = 0;
  await assert.rejects(send({ ...session, chat: () => calls++ }, req, AbortSignal.abort()), {
    name: 'AbortError',
  });
  assert.equal(calls, 0);
});
test('the AI Connect question guard runs before a provider call', async () => {
  let calls = 0;
  await assert.rejects(
    send({ ...session, chat: () => calls++ }, { ...req, passage: 'x'.repeat(150) }),
    GuardStop,
  );
  assert.equal(calls, 0);
});
test('empty model responses fail cleanly', async () => {
  await assert.rejects(
    send({
      ...session,
      chat: async () => ({
        message: { role: 'assistant', content: '' },
        finishReason: 'stop',
        model: 'a',
      }),
    }),
  );
});
test('failures are converted to safe actions without raw provider messages', () => {
  assert.match(
    describeFailure(new WalletRequestError('raw', 403, undefined, 'wallet_locked')),
    /Unlock/,
  );
  assert.ok(!describeFailure(new Error('private')).includes('private'));
  assert.match(describeFailure(new GuardStop('answer', 'denied')), /withheld/);
});
test('toolbar clamps to viewport edges and flips below top selection', () => {
  assert.deepEqual(
    toolbarPosition({ top: 8, bottom: 21, left: 5 }, 200, 40, { width: 320, height: 500 }),
    { left: 8, top: 30 },
  );
  assert.deepEqual(
    toolbarPosition({ top: 195, bottom: 224, left: 305 }, 200, 40, { width: 320, height: 500 }),
    { left: 112, top: 146 },
  );
});
for (const a of articles)
  for (const [i, action] of actions.entries())
    test(a.category + ' example uses real runConversation for ' + action, async () => {
      const row = await send(sampleSession(a, 0), {
        passage: a.quote,
        action,
        language: 'Hindi',
        question: a.question,
      });
      assert.equal(row.answer, [a.explain, a.summary, a.example, a.hindi, a.reply][i]);
    });
