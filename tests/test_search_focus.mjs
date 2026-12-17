// With Playwright and Chromium installed: node --test tests/test_search_focus.mjs
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {chromium} from 'playwright';
import {fileURLToPath} from 'node:url';

const root = 'https://example.test/tutorial/';
const chapters = ['简介', '交换链', '重建交换链', '交换链图像', '交换链同步'].map((titleZh, i) => ({
  id: ['intro', 'swap', 'recreate', 'images', 'sync'][i], title: titleZh, titleZh, group: '教程'
}));
const index = {swap: [{anchor: 'create', en: 'Creation', zh: '创建', body: '创建交换链 vkCreateSwapchainKHR'}]};

test('search focus through the reader entry point', async t => {
  const browser = await chromium.launch({executablePath: process.env.CHROMIUM_PATH});
  t.after(() => browser.close());

  async function openReader(t, failOnce = false) {
    const page = await browser.newPage();
    page.setDefaultTimeout(5000);
    let release;
    const gate = new Promise(resolve => { release = resolve; });
    t.after(async () => { release(); await page.close(); });
    await page.route('**/*', async route => {
      const path = route.request().url().slice(root.length).split('?')[0];
      if (path === 'data/catalog.json') return route.fulfill({json: {pages: chapters}});
      if (path === 'data/search.json') {
        await gate;
        if (failOnce) {
          failOnce = false;
          return route.fulfill({status: 503});
        }
        return route.fulfill({json: index});
      }
      const chapter = chapters.find(item => path === `data/pages/${item.id}.json`);
      if (chapter) return route.fulfill({json: {...chapter, html: `<p>正文 ${chapter.id}</p>`}});
      if (!/^[\w.-]+\.(js|css|html)$/.test(path)) return route.abort();
      return route.fulfill({path: fileURLToPath(new URL('../public/' + path, import.meta.url))});
    });
    await page.goto(root + 'index.html');
    await page.getByText('正文 intro', {exact: true}).waitFor();
    await page.locator('#header-search').click();
    const input = page.getByRole('searchbox');
    await input.fill('交换链');
    await page.getByText(/正在加载正文/).waitFor();
    return {page, input, release};
  }

  for (const expanded of [false, true]) {
    await t.test(expanded ? 'expanded chapter stays focused' : 'first chapter stays focused', async t => {
      const {page, release} = await openReader(t);
      if (expanded) await page.getByRole('button', {name: /展开其余/}).click();
      else await page.keyboard.press('ArrowDown');
      const id = expanded ? 'sync' : 'swap';
      const original = await page.locator(`#search-results a[data-page="${id}"]:focus`).elementHandle();
      release();
      await page.getByText(/1 个正文结果/).waitFor();
      assert.equal(await original.evaluate(a => a === document.activeElement && a.isConnected), true);
      await page.keyboard.press('Enter');
      await page.getByText('正文 ' + id, {exact: true}).waitFor();
      assert.equal(new URL(page.url()).searchParams.get('page'), id);
      assert.equal(await page.getByRole('dialog').isVisible(), false);
    });
  }

  await t.test('latest query wins without moving focus from the input', async t => {
    const {page, input, release} = await openReader(t);
    await input.fill('vkCreateSwapchainKHR');
    release();
    await page.getByText('0 个章节 · 1 个正文结果').waitFor();
    assert.ok(await input.evaluate(el => el === document.activeElement));
    assert.equal(await page.locator('#search-results a').count(), 1);
  });

  await t.test('failure and retry leave chapter links intact', async t => {
    const {page, release} = await openReader(t, true);
    await page.keyboard.press('ArrowDown');
    const original = await page.locator('#search-results a:focus').elementHandle();
    release();
    await page.getByText(/正文暂不可用/).waitFor();
    assert.ok(await original.evaluate(a => a === document.activeElement));
    await page.getByRole('button', {name: '重新加载正文索引'}).click();
    await page.getByText(/1 个正文结果/).waitFor();
    assert.ok(await original.evaluate(a => a.isConnected));
    assert.equal(await page.locator('#search-results a').count(), 4);
  });

  await t.test('clearing while loading keeps suggestions, then warm search works', async t => {
    const {page, input, release} = await openReader(t);
    await input.fill('');
    const loaded = page.waitForResponse(root + 'data/search.json');
    release();
    await (await loaded).finished();
    await page.getByRole('button', {name: '交换链', exact: true}).waitFor();
    await input.fill('交换链');
    await page.getByText(/1 个正文结果/).waitFor();
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await page.getByText('正文 swap', {exact: true}).waitFor();
  });
});
