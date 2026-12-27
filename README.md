# Margin · A reading assistant for React

[Open the reader](https://hanishtharwani123.github.io/margin-ai-connect/) · [Watch the walkthrough](https://hanishtharwani123.github.io/margin-ai-connect/walkthrough.webm) · [Browse the source](https://hanishtharwani123.github.io/margin-ai-connect/source.html) · [Test results](https://github.com/hanishtharwani123/margin-ai-connect/actions/workflows/ci.yml)

A student reading about job queues wants to know what happens when thousands of submissions arrive together. With Margin, they can highlight a sentence and ask their question without leaving the article. The reader can check exactly which application messages go to [TensorPass AI Connect](https://github.com/tensorpass/aiconnect).

[![Margin showing a selected sentence about job queues with an explanation in the reading panel](https://hanishtharwani123.github.io/margin-ai-connect/margin.png)](https://hanishtharwani123.github.io/margin-ai-connect/)

## Try it in a minute

1. Click **Explain passage** to see a local sample answer. Pick **Ask a follow-up** and **What if workers fall behind?**
2. Open **Inspect request**. The selected paragraph and one completed turn are present. Neighboring paragraphs stay out. Click **Ask question**.
3. Change articles. Notice the old answer disappears. Even a response arriving late from an earlier request cannot replace the new one.
4. To try your own text, choose **Live AI** and use an available AI Connect session. A wallet or supported account may be required. Provider usage limits and charges can apply.

The default **Sample mode** has 15 written answers across three articles, including Hindi translations. It uses a local ProviderSession with the SDK conversation runner. No login or network is needed for these answers after the page loads. Live requests never fall back to scripted answers. The walkthrough runs in Sample mode.

## Where to look in the code

| Question | Implementation |
| --- | --- |
| How does a site embed the assistant? | [React component and provider](src/index.tsx) |
| What data reaches AI Connect? | [Message construction, 3-turn limit and guard](src/engine.ts) |
| What if a request finishes after cancellation? | [Active request identity and abort handling](src/useReader.ts) |
| How is the wallet connection tested? | [Real SDK with a simulated wallet](tests/dom.test.mjs) |
| How does the reading experience work across browsers? | [Playwright scenarios](e2e/reader.spec.mjs) |

[Engineering decisions](docs/ENGINEERING.md) · [Manual verification guide](docs/REVIEW.md)

## Build from source

Use Node 24.15+ on the 24.x line, npm and the standard zip and unzip commands. CI also targets Node 22.22.2+. Run these commands from the folder containing package.json.

```sh
npm ci --ignore-scripts
npm test
npm run check:package
npm run dev
```

The last command builds once and serves the static app at http://127.0.0.1:5173/ on the loopback interface. Restart it after an edit. PORT changes the port. The build generates the typed ESM library in dist/, the deployable static site in build/ and a single-file sample in Margin.html. The developer server is for local review. Serve build/ over HTTPS for deployment.

## Use it in another React app

Run `npm pack` here. Place the resulting tarball in an existing React 19 application with react-dom installed. From the receiving application's folder run

```sh
npm install ./hanishtharwani123-margin-react-1.0.0.tgz @tensorpass/aiconnect@0.1.27 @tensorpass/aiconnect-react@0.1.27 lucide-react@0.510.0
```

```tsx
'use client'

import { AiConnect } from '@tensorpass/aiconnect'
import { AiConnectProvider } from '@tensorpass/aiconnect-react'
import '@tensorpass/aiconnect-react/styles.css'
import { Margin } from '@hanishtharwani123/margin-react'
import '@hanishtharwani123/margin-react/style.css'

const client = new AiConnect()

export function ReadingPage() {
  return (
    <AiConnectProvider client={client}>
      <Margin>
        <article>
          <h1>Delivery guarantees</h1>
          <p>A worker can receive a job twice even if the job was submitted once.</p>
          <footer data-margin-ignore>Related links</footer>
        </article>
      </Margin>
    </AiConnectProvider>
  )
}
```

Mount the provider once per client. The package is local and private to prevent accidental publication. It ships declarations and CSS. The sample content, storage, fonts, source viewer and build tools stay in the demo. Use the exported useReader hook to build a custom UI on an existing ProviderSession.

## Connection setup

With no site key the shipped demo supports an available wallet or SDK web account. Hosted guest answers and TensorPass plan sign-in require a matching public site key. No provider secret belongs in this repository. For a verified host, set the build environment variable TENSORPASS_SITE_KEY to its public tpk_ value and run `npm run build`. The demo reads that variable at build time. A host app using the library can instead pass the public value as the siteKey option to AiConnect. Consult the [official site key instructions](https://github.com/tensorpass/aiconnect#the-site-key).

GitHub Actions tests and deploys the static reader to Pages from main. It also supports manual dispatch. The optional repository variable TENSORPASS_SITE_KEY must match the Pages host. The workflow does not publish to npm.

## Verification

`npm test` type-checks, builds both targets, runs Node and DOM integration tests, and exercises the single-file bundle. `npm run check:package` extracts the npm tarball into a temporary React consumer and checks its TypeScript API, CSS, browser bundle and Node ESM import against the installed peer dependencies. For a dependency check, use `npm audit`.

Run the following after building to check the reader in Chromium, Firefox and WebKit, then capture the screenshot and captioned walkthrough from Chromium. The recording only uses the bundled articles and authored sample responses.

```sh
npx playwright install --with-deps chromium firefox webkit
npm run test:browser
npm run demo:record
```

See [engineering notes](docs/ENGINEERING.md) for limits, privacy and trade-offs. The [review guide](docs/REVIEW.md) distinguishes deterministic tests from the remaining real-account and device checks. The demo includes third-party license and notice text in build/licenses.txt and the standalone file.

## Development disclosure

An independent project by [Hanish Tharwani](https://github.com/hanishtharwani123). A coding agent implemented the React component, demo, tests, documentation and deployment workflow with Hanish directing the project and submission goals.
