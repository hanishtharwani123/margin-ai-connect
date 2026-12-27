# Review Margin in one minute

1. **See the boundary.** Open Reader. The article is about queuing code submissions. Expand Inspect request and compare the application messages with the yellow text. The rest of the article is absent.
2. **Run the local session.** Press Explain passage. The answer streams from a written example. Try Ask a follow-up, then What if workers fall behind? Inspect the request before pressing Ask question. It now includes one prior turn.
3. **Change the context.** Select another sentence with the mouse or use Edit. The old answer disappears. Sample mode explains its limits and offers Restore passage. For keyboard use, edit the passage, choose Done and tab through the actions. Escape closes the selection toolbar.
4. **Keep one result.** Restore the featured passage, request an example and use the bookmark. Open Saved to review or remove it. Saving is optional. Notes stay in the current browser.
5. **Inspect the implementation.** Open Developers → Browse source & tests. Start with the SDK call in src/engine.ts, then read the stale-response test in tests/dom.test.mjs. Compare the same integration against the local and live sessions in demo/app.tsx.

## Live acceptance check

Use a real authorized account and a non-sensitive passage. This step can consume provider credits. Do not send credentials to the project author.

- On HTTPS, switch to Live AI. Confirm the selected text survives. Connect through the SDK. Without a usable session the request button should stay disabled.
- Try a fresh question on a different paragraph. Review the current selection and prior messages. Verify a live answer, then ask a follow-up in another language.
- Start a longer answer and press Stop. Retry once. Change the passage mid-request and check that the first reply never reappears.
- Disconnect through the provider or the wallet. Check that previous answers clear, the session becomes unavailable and the connect control returns. Clear any saved notes on shared devices.
- For a deployment with a site key, verify the registered origin, guest usage, exhaustion and web sign-in redirect separately. No site key or provider credentials ship with the default build.

## What the automated suite proves

The tests use the installed SDK. They exercise the request guard, the real conversation runner, a local session and a simulated wallet transport through the React provider. They cover validation, stream cancellation, timeout, retry, stale results, selection boundaries, saving and an accessibility scan. The scan excludes color contrast and cannot certify accessibility. The Pages workflow also runs the reader in Chromium, Firefox and WebKit at desktop and mobile viewport sizes. A signed-in model response, answer quality, mobile selection handles, screen reader behavior and browser-specific account redirects need manual verification. Check device-specific behavior on real hardware before a broad rollout.
