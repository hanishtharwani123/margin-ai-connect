import type { ProviderSession } from '@tensorpass/aiconnect';
import type { Request } from '../src/index.js';
export const articles = [
  {
    title: 'The quiet power of queues',
    category: 'System design',
    quote:
      'A queue separates the moment a system accepts work from the moment it has the capacity to finish it.',
    introduction:
      'Imagine ten thousand students spending an hour on a coding exam. Then, in the last minute, almost all of them press Submit.',
    after:
      'Running every program inside the original web request would force students to wait for a worker. The people who click last might see an error, even if their submission made it to the server.',
    sections: [
      [
        'A receipt before a result',
        'The server can store the submission, hand back a tracking number and let a worker run the code when a slot opens. A student knows their work arrived, even if grading takes a while.',
      ],
      [
        'The wait is still there',
        'A fast acknowledgement can hide a growing backlog. An empty queue is reassuring, but a count alone can be misleading. A better question is how long the oldest unprocessed submission has waited.',
      ],
      [
        'One submission, one grade',
        'A worker can write the grade and crash before confirming completion. When another worker retries the job, the submission ID lets it recognize the existing grade and avoid counting the same answer twice.',
      ],
    ],
    explain:
      'The system can say “I’ve got it” right away, then do the expensive work when a worker is free. The queue holds each job in the meantime.',
    summary: 'A queue lets a system take in work now and process it later.',
    example:
      'A café gives you a receipt as soon as you order. Baristas make drinks as they become available, and you use the receipt number to pick yours up.',
    hindi:
      'कतार की मदद से कोई सिस्टम काम को अभी स्वीकार कर सकता है और उसे बाद में पूरा कर सकता है, जब उसके पास पर्याप्त क्षमता हो।',
    question: 'What if workers fall behind?',
    reply:
      'Jobs start to wait longer. Track the oldest waiting job, add workers if possible and limit incoming work before the backlog becomes unmanageable.',
  },
  {
    title: 'How a cache earns its keep',
    category: 'Performance',
    quote:
      'A cache trades a little freshness for a faster answer by keeping a copy of something expensive to fetch.',
    introduction:
      'When a course catalogue opens for registration, thousands of people may ask the same question at once. Which classes are still available?',
    after:
      'The course description changes rarely. Seats can disappear in seconds. Treating both pieces of information the same way is a good way to disappoint somebody.',
    sections: [
      [
        'Choose what can wait',
        'A saved copy of the instructor biography can last for a day. A seat count deserves a much shorter life, and the registration itself must check the source of truth.',
      ],
      [
        'Keep the key honest',
        'Two students may see different prices or prerequisites. A shared cache entry should only contain information everyone allowed to read it can see.',
      ],
      [
        'When the clock runs out',
        'If every reader discovers an expired entry at once, the original service suddenly faces the whole crowd again. One refresh shared among the waiting readers can smooth that spike.',
      ],
    ],
    explain:
      'Instead of asking the original source every time, the app reuses a recent answer. This saves time, but any changes made after the copy was taken may not show up yet.',
    summary: 'Reusing a stored result improves speed at the cost of possible staleness.',
    example:
      'A library publishes a list of books on the shelf each morning. Checking the list is fast, but someone may already have borrowed a book by lunchtime.',
    hindi:
      'कैश ऐसी जानकारी की एक प्रति रखता है जिसे दोबारा लाने में मेहनत लगती है। इससे जवाब जल्दी मिलता है, लेकिन जानकारी थोड़ी पुरानी हो सकती है।',
    question: 'When should I skip the cache?',
    reply:
      'When an action depends on current availability, confirm it against the authoritative record. For example, verify a seat is still open before accepting a booking.',
  },
  {
    title: 'The art of a safe retry',
    category: 'Reliability',
    quote: 'An idempotency key gives repeated attempts at the same operation a single identity.',
    introduction:
      'The payment spinner disappears. The connection has dropped, and you cannot tell whether your order went through. Should you press the button again?',
    after:
      'The browser can lose a response even after the server has accepted the order. Another click looks exactly like a second purchase unless the two requests share an identifier.',
    sections: [
      [
        'An identity for the intent',
        'Make one identifier per intended order and send it with every retry. The server checks the identifier alongside the customer and the operation.',
      ],
      [
        'Two clicks, one outcome',
        'The check and the write need to happen together. Otherwise two requests arriving in parallel may both decide they are the first.',
      ],
      [
        'A different order',
        'If the basket changes, the request represents a new intention. Reusing the old identifier with new contents should produce a clear conflict.',
      ],
    ],
    explain:
      'The key tells the server that several requests represent the same intention. A server that records the key can return the original result when it sees a retry.',
    summary: 'A shared identifier lets a service recognize a repeated request.',
    example:
      'Imagine handing in a form twice with the same reference number. A clerk can look up the first form and give you its receipt instead of filing a second application.',
    hindi:
      'एक इडेम्पोटेंसी कुंजी एक ही काम के लिए बार-बार किए गए प्रयासों को एक साझा पहचान देती है।',
    question: 'What if two requests arrive together?',
    reply:
      'Use an atomic write or a unique constraint scoped to that user and operation. The second request should see either an in-progress operation or its completed result.',
  },
];
export type Article = (typeof articles)[number];
export const sampleHint =
  'Sample mode covers the highlighted passage. Switch to Live AI for any selection.';
export function restriction(article: Article, r: Request) {
  if (r.passage.trim() !== article.quote) return sampleHint;
  if (r.action === 'Ask' && r.question?.trim() !== article.question)
    return 'Choose the suggested question above or use Live AI for your own question.';
  if (r.action === 'Translate' && r.language !== 'Hindi')
    return 'Sample translations are in Hindi. Live AI offers six languages.';
}
export function sampleSession(article: Article, delay = 28): ProviderSession {
  return {
    providerId: 'margin-local',
    model: 'Sample · written examples',
    async chat({ messages, onText, signal }) {
      const content = messages.at(-1)?.content;
      if (typeof content !== 'string') throw new Error('Expected a reading request');
      const { passage, request } = JSON.parse(content);
      if (passage !== article.quote) throw new Error('No matching example');
      const answer = request.startsWith('Explain ')
        ? article.explain
        : request.startsWith('Summarize ')
          ? article.summary
          : request.startsWith('Give ')
            ? article.example
            : request.startsWith('Translate ')
              ? article.hindi
              : request === article.question
                ? article.reply
                : null;
      if (!answer) throw new Error('Unknown example');
      for (const token of answer.match(/\S+\s*/gu) ?? []) {
        if (delay) await new Promise((resolve) => setTimeout(resolve, delay));
        signal?.throwIfAborted();
        onText?.(token);
      }
      return {
        message: { role: 'assistant', content: answer },
        finishReason: 'stop',
        model: 'margin-local',
      };
    },
  };
}
