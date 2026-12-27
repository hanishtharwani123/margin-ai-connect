import { test, expect } from '@playwright/test';
import { setTimeout as hold } from 'node:timers/promises';
import { resolve } from 'node:path';

// Capture the shipping UI with local sample data. No account, secrets or external AI calls.
// The pauses pace the subtitles. All application transitions have independent assertions.
test('record the sample walkthrough', async ({ browser, baseURL }, info) => {
  test.setTimeout(125000);
  const size = { width: 1360, height: 1030 };
  const context = await browser.newContext({
    baseURL,
    viewport: size,
    locale: 'en-US',
    recordVideo: { dir: info.outputPath('capture'), size },
  });
  const page = await context.newPage();
  const video = page.video();
  const button = (name) => page.getByRole('button', { name, exact: true });
  const caption = async (message, seconds = 3) => {
    await page.evaluate((text) => {
      let el = document.querySelector('#video-caption');
      if (!el) {
        el = document.createElement('div');
        el.id = 'video-caption';
        el.style.cssText =
          'pointer-events:none;position:fixed;inset:auto 0 0;z-index:5000;background:#15203a;color:white;font:600 22px/1.45 Manrope,system-ui,sans-serif;padding:21px 20px;text-align:center;box-shadow:0 -2px 16px #121d3314';
        document.body.append(el);
      }
      el.textContent = text;
    }, message);
    await hold(seconds * 1000);
  };
  const choose = async (name) => {
    const el = button(name);
    await el.hover();
    await el.evaluate((b) => (b.style.outline = '3px solid #e69325'));
    await hold(520);
    await el.evaluate((b) => b.style.removeProperty('outline'));
    await el.click();
  };
  try {
    await page.goto('/');
    await expect(button('Explain passage')).toBeVisible();
    await page.evaluate(() => document.fonts.ready.then(() => true));
    await caption('Margin   /   A React reading assistant built with TensorPass AI Connect', 4);
    await caption(
      'Start with the highlighted sentence. This recording uses local sample answers.',
      4,
    );
    await choose('Explain passage');
    await expect(button('Save answer')).toBeVisible();
    await caption('The explanation streams beside the article, so you keep your place.', 4);
    await page.evaluate(() => {
      document.querySelector('#video-caption').remove();
      window.scrollTo(0, 0);
    });
    await page.screenshot({
      path: 'build/margin.png',
      clip: { x: 0, y: 0, width: 1360, height: 930 },
    });
    await caption('A reader can ask a follow-up about the same passage.', 3);
    await choose('Ask a follow-up');
    await choose('What if workers fall behind?');
    await caption('Check the question and the conversation before sending.', 3);
    await choose('Inspect request');
    await page.locator('.mg-inspect').evaluate((el) => el.scrollIntoView({ block: 'center' }));
    await caption(
      'Only the selected passage and relevant turns enter the prompt. The article stays out.',
      5,
    );
    await choose('Hide request');
    await choose('Ask question');
    await expect(page.locator('.mg-output p')).toContainText('backlog');
    await page.locator('.mg-output').evaluate((el) => el.scrollIntoView({ block: 'center' }));
    await caption('Here, a queueing question turns into a practical monitoring recommendation.', 4);
    await choose('Save answer');
    await page.getByRole('navigation').getByRole('button', { name: /Saved/ }).click();
    await expect(page.locator('.note')).toContainText('backlog');
    await caption('Save the passage and answer together. Bookmarks stay in this browser.', 4);
    await choose('Reader');
    await page.getByLabel('Choose article').selectOption('2');
    await expect(page.locator('.mg-output')).toHaveCount(0);
    await caption('Switch articles and the earlier conversation clears.', 4);
    await choose('Example');
    await choose('Give an example');
    await expect(page.locator('.mg-output p')).toContainText('reference number');
    await caption('Try another way of explaining an idea, this time an everyday example.', 4);
    await choose('Use dark theme');
    await choose('Summarize');
    await choose('Summarize passage');
    await expect(page.locator('.mg-output p')).toContainText('shared identifier');
    await caption('A summary gives you the same idea in one sentence.', 4);
    await choose('Sample mode');
    await expect(page.getByRole('dialog')).toBeVisible();
    await hold(3500);
    await choose('Close');
    await choose('Developers');
    await page.locator('.codewrap').evaluate((el) => el.scrollIntoView({ block: 'center' }));
    await caption(
      'To embed Margin, wrap your article in the React component and supply AI Connect.',
      5,
    );
    await choose('Reader');
    await choose('Use light theme');
    await caption(
      'Choose Live AI for your own questions. Sample mode is available without an account.',
      5,
    );
  } finally {
    await context.close();
  }
  await video.saveAs(resolve('build/walkthrough.webm'));
});
