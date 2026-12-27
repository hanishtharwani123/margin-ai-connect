# Margin

A reading assistant for React. Highlight a passage in an article, ask for an example and stay on the page. Margin gives the reader control over the exact passage and the account that answers. It uses [TensorPass AI Connect](https://github.com/tensorpass/aiconnect) in the browser.

[Try the demo](https://margin-reading-lab-hanish.dancingepoch64.chatgpt.site/) · [Read the code online](https://margin-reading-lab-hanish.dancingepoch64.chatgpt.site/source.html) · [One-minute walkthrough](docs/REVIEW.md) · [Engineering guide](docs/ENGINEERING.md)

## Try it

The opening article asks what happens when thousands of students submit code at the same time. Click **Inspect request**, then **Explain passage**. Choose **Ask a follow-up**, select **What if workers fall behind?** and press **Ask question**. Change articles to start over.

- **Sample mode** has 15 authored answers for three featured passages. It uses the SDK with a local session. It requires no login, sends no prompt over the network and clearly flags unsupported selections. The standalone HTML build opens in this mode.
- **Live AI** uses the visitor's available AI Connect connection on a hosted page. Select any short passage or paste text. Use Explain, Summarize, Example, Translate or Ask. A connected provider may charge for usage. There is no automatic fallback to a sample answer.
- **Developers** shows how to install the component, inspect the code and download this project. The demo is an independent integration by [Hanish Tharwani](https://github.com/hanishtharwani123), developed with AI assistance.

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

The optional GitHub Pages workflow runs only on manual dispatch after a repository owner enables Pages with GitHub Actions. Configure the optional public variable for the actual Pages domain. The workflow never publishes the package to npm.

## Verification

`npm test` type-checks, builds both targets, runs Node and DOM integration tests, and exercises the single-file bundle. `npm run check:package` extracts the npm tarball into a temporary React consumer and checks its TypeScript API, CSS, browser bundle and Node ESM import against the installed peer dependencies. For a dependency check, use `npm audit`.

See [engineering notes](docs/ENGINEERING.md) for limits, privacy and trade-offs. The [review guide](docs/REVIEW.md) distinguishes deterministic tests from the remaining real-account and device checks. The demo includes third-party license and notice text in build/licenses.txt and the standalone file.
