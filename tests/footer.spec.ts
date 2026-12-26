import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { chooseTheme } from './theme';

const profiles = [[390,844],[768,1024],[1440,900],[1920,1080],[3840,2160]] as const;
const destinations = ['https://www.linkedin.com/in/brd651/', 'https://github.com/brd651', 'https://x.com/BenDavis651'];
const labels = ['LinkedIn', 'GitHub', 'X'];
const routes = ['/', '/about/', '/leadership/', '/writing/', '/writing/sample/', '/writing/archive/', '/projects/', '/lab/', '/mentorship/', '/contact/', '/uses/', '/missing-page/'];

for (const theme of ['dark', 'light']) for (const [width, height] of profiles) {
  test(`shared footer ${theme} at ${width}px: social access and compact layout`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.addInitScript(t => localStorage.setItem('built-signal-theme', t), theme);
    await page.goto('/about/');
    const footer = page.getByRole('contentinfo');
    await footer.scrollIntoViewIfNeeded();
    await expect(footer).toHaveCount(1);
    await expect(footer.getByText('Ben Davis Builds', { exact: true })).toBeVisible();
    await expect(footer.locator('.footer-description, .fine-print')).toHaveCount(0);
    await expect(footer.locator('#privacy-notice summary')).toHaveText('Privacy');
    await expect(footer.locator('.footer-copyright')).toHaveText(`© ${new Date().getUTCFullYear()} Ben Davis Builds`);
    const social = footer.getByRole('navigation', { name: 'Social profiles' });
    expect(await social.locator('a').evaluateAll(elements => elements.map(el => el.getAttribute('href')))).toEqual(destinations);
    for (const label of labels) {
      const link = social.getByRole('link', { name: `Ben Davis on ${label} (opens in a new tab)`, exact: true });
      await expect(link).toHaveAttribute('target', '_blank');
      await expect(link).toHaveAttribute('rel', 'noopener noreferrer');
      await expect(link.locator('svg')).toHaveAttribute('aria-hidden', 'true');
      const box = await link.boundingBox();
      expect(box?.width).toBeGreaterThanOrEqual(44);
      expect(box?.height).toBeGreaterThanOrEqual(44);
    }
    await expect(footer.getByRole('navigation', { name: 'Footer navigation' })).toHaveCount(0);
    await expect(footer.getByRole('link', { name: 'Contact', exact: true })).toHaveAttribute('href', '/contact/');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    const bounds = await footer.boundingBox();
    expect(bounds?.width).toBeLessThanOrEqual(1200);
    const result = await new AxeBuilder({ page }).withTags(['wcag2a','wcag2aa','wcag21aa','wcag22aa']).analyze();
    expect(result.violations).toEqual([]);
  });
}

test('one shared footer appears across all static routes and the real 404', async ({ page }) => {
  for (const route of routes) {
    const response = await page.goto(route);
    expect(response?.status()).toBe(route === '/missing-page/' ? 404 : 200);
    const footer = page.getByRole('contentinfo');
    await expect(footer).toHaveCount(1);
    expect(await footer.getByRole('navigation', { name: 'Social profiles' }).locator('a').evaluateAll(elements => elements.map(el => el.getAttribute('href')))).toEqual(destinations);
    await expect(footer.getByRole('link', { name: 'Technology & tools' })).toHaveAttribute('href', '/uses/');
    await expect(footer.getByRole('link', { name: /Privacy/i })).toHaveCount(0);
    await expect(footer.locator('a[href="#"], iframe, script[src^="http"]')).toHaveCount(0);
  }
});

test('social keyboard order, focus, hover, and System changes remain usable', async ({ page }) => {
  await page.goto('/contact/');
  const social = page.getByRole('navigation', { name: 'Social profiles' });
  const links = social.getByRole('link');
  await links.first().focus();
  for (let i = 0; i < labels.length; i++) {
    await expect(links.nth(i)).toBeFocused();
    expect(await links.nth(i).evaluate(el => getComputedStyle(el).outlineStyle)).not.toBe('none');
    if (i < labels.length - 1) await page.keyboard.press('Tab');
  }
  await page.locator('main').focus();
  await page.mouse.move(0, 0);
  const normal = await links.first().evaluate(el => getComputedStyle(el).color);
  await links.first().hover();
  const hovered = await links.first().evaluate(el => getComputedStyle(el).color);
  expect(hovered).not.toBe(normal);
  await chooseTheme(page, 'system');
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme });
    await expect(page.locator('html')).toHaveAttribute('data-theme', colorScheme);
    await links.first().focus();
    const result = await new AxeBuilder({ page }).withTags(['wcag2a','wcag2aa','wcag21aa','wcag22aa']).analyze();
    expect(result.violations).toEqual([]);
  }
});

test('static footer works without JavaScript and at 200% text in 320px', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 320, height: 900 }, reducedMotion: 'reduce' });
  const page = await context.newPage();
  await page.goto(`${baseURL}/writing/sample/`);
  await page.locator('html').evaluate(el => { el.style.fontSize = '200%'; });
  const footer = page.getByRole('contentinfo');
  await footer.scrollIntoViewIfNeeded();
  await expect(footer.getByRole('navigation', { name: 'Social profiles' })).toBeVisible();
  expect(await footer.getByRole('navigation', { name: 'Social profiles' }).locator('a').count()).toBe(3);
  expect(await page.locator('html').evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  await page.emulateMedia({ forcedColors: 'active' });
  await footer.getByRole('link', { name: 'Ben Davis on LinkedIn (opens in a new tab)' }).focus();
  expect(await footer.getByRole('link', { name: 'Ben Davis on LinkedIn (opens in a new tab)' }).evaluate(el => getComputedStyle(el).outlineStyle)).not.toBe('none');
  await footer.getByRole('link', { name: 'Technology & tools' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('What I use');
  await expect(page.locator('main .filters')).toBeHidden();
  await expect(page.locator('main dl')).toHaveCount(10);
  await expect(page.getByText('Qwen4-35B-A3B', { exact: true })).toBeVisible();
  await page.locator('html').evaluate(el => { el.style.fontSize = '200%'; });
  expect(await page.locator('html').evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  await context.close();
});

for (const [theme, width] of [['dark', 390], ['light', 1440]] as const) {
  test(`tools reference opens from the footer by keyboard in ${theme} mode`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.addInitScript(t => localStorage.setItem('built-signal-theme', t), theme);
    await page.goto('/about/');
    await expect(page.locator('header a[href="/uses/"]')).toHaveCount(0);
    const reference = page.getByRole('contentinfo').getByRole('link', { name: 'Technology & tools' });
    await reference.focus();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/uses\/$/);
    await expect(reference).toHaveAttribute('aria-current', 'page');
    await expect(page.locator('main .filters option').filter({ hasNotText: 'All categories' })).toHaveText(
      ['Programming languages', 'Open source web tools', 'Tooling & testing', 'AI models',
      'AI harnesses & agents', 'Inference & retrieval', 'Programs & services', 'Networking tools',
      'Simulation & security', 'Hardware']);
    await expect(page.locator('main dl')).toHaveCount(10);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    const result = await new AxeBuilder({ page }).withTags(['wcag2a','wcag2aa','wcag21aa','wcag22aa']).analyze();
    expect(result.violations).toEqual([]);
  });
}

test('the catalog filters by project and category, handles no results and resets', async ({ page }) => {
  await page.goto('/uses/');
  const search = page.getByRole('searchbox', { name: 'Find a tool or project' });
  const category = page.getByRole('combobox', { name: 'Category' });
  const reference = page.locator('main article');
  const all = await reference.locator('dt').count();
  expect(all).toBeGreaterThan(70);
  await search.fill('  aSK lAB  ');
  await expect(reference.locator('dt:visible')).toContainText(['Qwen4-35B-A3B', 'Ask Lab evaluation harness', 'GMKtec NucBox EVO-X2']);
  await category.selectOption({ label: 'AI harnesses & agents' });
  await expect(reference.locator('dt:visible')).toHaveText(['Ask Lab evaluation harness']);
  await expect(reference.locator('output')).toHaveText('1 entry');
  await search.fill('no-such-result');
  await expect(reference.locator('section:visible')).toHaveCount(0);
  await expect(reference.locator('output')).toContainText('No matches');
  await reference.getByRole('button', { name: 'Reset', exact: true }).click();
  await expect(search).toBeFocused();
  await expect(reference.locator('dt:visible')).toHaveCount(all);
  await category.selectOption({ label: 'Networking tools' });
  await expect(reference.locator('dt:visible')).toContainText(['VyOS and NetBox', 'Containerlab and FRRouting (FRR)']);
});

test('each public tool has its own protected new-tab link and private tools stay plain', async ({ page }) => {
  await page.goto('/uses/');
  const reference = page.locator('main article');
  await expect(reference.locator('dt')).toHaveCount(92);
  const links = reference.locator('dt a');
  await expect(links).toHaveCount(202);
  const invalid = await reference.locator('a').evaluateAll(anchors => anchors
    .filter(a => !(a instanceof HTMLAnchorElement) || a.target !== '_blank' || !a.relList.contains('noopener') || !a.relList.contains('noreferrer')
      || !a.getAttribute('aria-label')?.includes('opens in a new tab'))
    .map(a => a.textContent));
  expect(invalid).toEqual([]);
  expect(await links.evaluateAll(nodes => nodes.every(a => a instanceof HTMLAnchorElement && a.protocol === 'https:'))).toBe(true);
  await expect(reference.locator('dt').filter({ hasText: 'C, C++ and C#' }).locator('a')).toHaveText(['C', 'C++', 'C#']);
  await expect(reference.locator('dt').filter({ hasText: 'AI Security Dojo and Arena' }).locator('a')).toHaveCount(0);
  await expect(reference.locator('dt').filter({ hasText: 'Nullforge Network Manager' }).locator('a')).toHaveCount(0);
  await expect(reference.locator('dt').filter({ hasText: 'BloodyRewind and Blood' }).locator('a')).toHaveText(['Blood']);
  const search = page.getByRole('searchbox', { name: 'Find a tool or project' });
  await search.fill('TypeScript and JavaScript');
  await expect(reference.locator('dt:visible')).toHaveText(['TypeScript and JavaScript']);
  const tool = reference.getByRole('link', { name: 'TypeScript (opens in a new tab)', exact: true });
  const destination = 'https://www.typescriptlang.org/';
  await page.context().route(destination, route => route.fulfill({ contentType: 'text/html', body: '<title>TypeScript</title>' }));
  const opening = page.waitForEvent('popup');
  await tool.press('Enter');
  const tab = await opening;
  await expect(tab).toHaveURL(destination);
  expect(await tab.evaluate(() => window.opener === null)).toBe(true);
  await tab.close();
  await expect(search).toHaveValue('TypeScript and JavaScript');
});
