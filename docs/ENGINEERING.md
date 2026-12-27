# Engineering notes

## Why this interaction

Reading a difficult paragraph often means switching tabs, copying text, and having to re-establish context. The interesting engineering problem is the lifetime of the selection. The reader can select text, change an article, or disconnect while a reply is in flight. The UI has to know which answer still belongs on screen.

The React wrapper owns one reading region and one active passage. The host owns the article and storage policy. Raw SDK calls and request validation live outside React so a host can build its own UI. The example about bursty exam submissions reflects the kind of systems question this interaction is designed to explain.

## Dependencies and data flow

1. **src/selection.ts** accepts one non-collapsed DOM range contained in the reading area. It rejects ranges that cross controls, editable elements or excluded nodes. Set data-margin-ignore on navigation and other non-reading content. An explicit textarea also supports paste and keyboard input.
2. **src/index.tsx** shows the selection and validates it locally. Highlighting alone makes no model call. Explain, Summarize and Example in the floating toolbar send immediately when available. Translate and Ask require further input. The panel always offers a separate send control and a preview of application messages. The SDK and providers can add instructions and metadata downstream.
3. **src/engine.ts** constructs a JSON string containing the passage and instruction. It limits passages to 1,400 and questions to 350 UTF-16 code units after trimming. JSON escaping can still exceed the SDK's formatted input limit. That case is rejected without truncation. A system message labels the quote as data. The SDK runs one conversation step with createChatGuard. No app tools are registered. The final nonempty assistant answer is authoritative.
4. **src/useReader.ts** runs a single request at a time. Stop, clear, timeout and unmount release the active controller. Every delta, final result and exception must still belong to the active request. This identity check handles transports that resolve after cancellation. Retrying is explicit because another attempt may consume credits. Cancellation cannot guarantee a remote provider stops billing.
5. **demo/app.tsx** creates the SDK client only for live mode. AiConnectProvider observes connections. The wrapper uses answeringState to obtain a usable session. An identity change remounts the answer panel while preserving the current passage. Switching article resets the conversation. Sample mode uses a stable local ProviderSession and the same SDK runner. The runner never silently substitutes a sample for a failed request.

## Public interface

| Export | Contract |
| --- | --- |
| Margin | Wrap one article in an AiConnectProvider, or pass a stable session for a controlled integration. |
| initialPassage, onPassageChange | Seed the editor at mount and receive updates. Use a new React key when the article changes. |
| onSave, isSaved | Opt into bookmarking and optionally control the bookmarked state from the host. The component never persists notes itself. |
| suggestions, translationLanguages | Supply question suggestions or a subset of the six supported target languages. |
| availability, unavailableActions | Return a message to disable a restricted action and optionally show a recovery control. |
| timeoutMs, sourceLabel | Default timeout is 45 seconds. Callers can identify a supplied session in the UI. |
| useReader(session, timeoutMs) | Returns send, stop, clear, turns and progress. Remount a custom consumer when its user or session changes. |
| prepare, messagesFor, answer | Validate one request, inspect the application messages, or call the SDK directly with an AbortSignal and delta callback. |
| readSelection | Return the selected text and viewport anchor or null. |
| actions, languages, passageLimit | Read supported values without maintaining parallel lists. |

The demo passes a custom session only in sample mode. Local replies are explicitly authored, including a Hindi translation and a suggested follow-up per article. The library never depends on the demo data. Use CSS variables such as --margin-accent, --margin-ink, --margin-surface and --margin-font to match a host. Set theme variables high enough to cover the floating toolbar portal on document.body.

## Privacy and failure boundaries

- Only Ask carries prior turns. It includes at most three contiguous completed pairs on the same trimmed passage. Other actions start fresh. A new passage releases pending work and forgets in-memory answers. The reader does not transmit the rest of the page, saved notes, article URL or title as prompt fields.
- Model output is untrusted plain text. The app never renders model-provided markup, executes commands or follows generated links. Structured prompts and guards can reduce unwanted behavior. They cannot guarantee accuracy or prevent a model from following malicious text. Check important answers against the passage.
- Live AI involves the user's SDK connection and provider. The SDK can store account state on the origin. Operate on a trusted HTTPS origin, review the SDK sign-in model before enabling an account and keep this app isolated from untrusted scripts. Returning to sample mode does not sign out. Provider policy and charges apply.
- The demo uses localStorage only for explicit bookmarks under margin.saved.v1. It keeps up to 40 unique records, newest first, in plaintext on the same origin. Tabs can overwrite one another's saves. Remove a record in Saved, or clear site data to clear all local state. Browser storage restrictions can limit saves to memory. The demo has no application database, analytics or server-side prompt logs.
- This is a text-only reader for normal DOM content. It has no PDF ingestion, frame traversal, document-wide indexing or background agent permissions. A host must decide whether its content can be shared with an external model.

## Operating the build

The deployable directory contains the browser bundle, local fonts, notices and a static source viewer. scripts/source.mjs uses an explicit allowlist for the downloadable source. Changes to that list are part of release review. Omit the source viewer and download links before adapting this demo to a private application. The npm package itself has no source publishing behavior.

The deployment uses relative asset links. Upload the complete build directory together, serve index.html at its root, and ensure index.html and the fixed-name JS and CSS are revalidated on changes. Roll back by redeploying the previous verified build. Keep any future site key tied to the correct domain. Account-specific functionality should be validated with the acceptance steps in REVIEW.md before relying on it.
