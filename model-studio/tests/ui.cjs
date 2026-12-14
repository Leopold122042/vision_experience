const { chromium } = require('playwright-core');
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const path = require('node:path');
const fs = require('node:fs');
const entry = pathToFileURL(path.resolve(__dirname, '../index.html')).href;
const custom = {
  S2: '我：测试「自定义版本」。同一任务，两组各 20 人。两组经验相当。A 组 11 人完成，B 组 16 人完成。',
  W2: '我：给「夜游」做官网。面向本地学生。希望访客预约观展。已有海报。',
  P2: '我：我在研究「记忆测试」。图 1：次日正确率提升 11%。',
};
async function main() {
  const browser = await chromium.launch({
    headless: true,
    ...(process.env.VT_CHROME ? { executablePath: process.env.VT_CHROME } : { channel: 'chrome' }),
  });
  const page = await browser.newPage({ viewport: { width: 1366, height: 860 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('request', (r) => {
    if (/^https?:/.test(r.url())) errors.push(r.url());
  });
  page.setDefaultTimeout(4000);
  const read = (s) => page.locator(s).textContent();
  const click = (s) => page.locator(s).click();
  const tab = (k) => click('[data-tab="' + k + '"]');
  const download = async (id) => {
    await click('#export');
    const [item] = await Promise.all([page.waitForEvent('download'), click('#' + id)]);
    return fs.readFileSync(await item.path());
  };
  try {
    await page.goto(entry);
    const bundle = JSON.parse(await read('#bundle'));
    await click('#test');
    await click('#again');
    assert.match(await read('#content'), /32 \/ 32/);
    await click('#close');
    let total = 0;
    for (const code of ['S2', 'P2', 'W2']) {
      await click('[data-code=' + code + ']');
      for (const i of bundle.cases[code].keys()) {
        await page.selectOption('#preset', String(i));
        assert.match(await read('#name'), /模型/);
        const node = page.locator('#map g[data-id]').nth(1);
        await node.focus();
        await node.press('Enter');
        assert.equal(await node.getAttribute('aria-pressed'), 'true');
        assert.match(await read('#explain'), /原句/);
        await tab('notes');
        assert((await page.locator('#notes article').count()) >= 5);
        await tab('basis');
        assert((await read('#basis')).includes(bundle.methods[code].method.source.id));
        await click('#payload');
        assert.match(await read('#content'), /json_schema/);
        await click('#close');
        await tab('json');
        const doc = JSON.parse(await read('#json'));
        assert.equal(doc.method.id, code);
        await tab('extract');
        assert.equal(await page.locator('#extract article').count(), doc.records.length);
        await tab('graph');
        total++;
      }
      await click('#custom');
      await page.fill('#input', custom[code]);
      await click('#go');
      assert((await read('#map')).includes(custom[code].match(/「(.+)」/)[1]));
      await click('#explain [data-edit=core]');
      await page.fill('#edited', '手动修订的标题');
      await page.fill('#goalField', '新的目标');
      await click('#apply');
      assert((await read('#map')).includes('手动修订的标题'));
      await tab('json');
      const revision = JSON.parse(await read('#json'));
      assert.equal(revision.thesis, '手动修订的标题');
      assert.equal(revision.goal, '新的目标');
      assert.equal(revision.nodes[0].insight, revision.thesis);
      await tab('graph');
      await click('#plus');
      assert.equal(await read('#zoom'), '120%');
      await click('#zoom');
      await click('#import');
      await page.fill('#pair', JSON.stringify(bundle.methods[code]));
      await click('#load');
      assert.equal(await page.inputValue('#input'), bundle.methods[code].task.situation);
      await click('#card');
      assert((await read('#content')).includes(bundle.methods[code].method.name));
      await click('#close');
    }
    console.log(total + ' presets, 3 custom inputs, origins, edits, imports, keyboard and zoom passed.');
    await click('[data-code=S2]');
    await page.selectOption('#preset', '0');
    assert((await read('#map')).includes('90%'));
    const data = JSON.parse((await download('textJson')).toString());
    assert(!data.records && data.center.insight);
    const full = JSON.parse((await download('saveJson')).toString());
    assert(full.records.length > 0);
    assert((await download('svg')).toString().includes('90%'));
    assert((await download('web')).toString().includes('90%'));
    const png = await download('png');
    assert.equal(png.readUInt32BE(16), 1880);
    await tab('notes');
    await click('#loadText');
    await page.fill('#textInput', '{}');
    await click('#previewText');
    assert((await read('#textError')).length > 1);
    data.center.insight = '独立的预览内容';
    await page.fill('#textInput', JSON.stringify(data));
    await click('#previewText');
    assert((await read('#preview')).includes(data.center.insight));
    await click('#close');
    await tab('graph');
    assert(!(await read('#map')).includes(data.center.insight));
    await page.fill('#input', '有改动');
    assert(await page.locator('#export').isDisabled());
    await click('#reset');
    await tab('extract');
    await page.locator('[data-skip]').first().check();
    await click('#recompute');
    await tab('json');
    assert.equal(JSON.parse(await read('#json')).excludedByUser.length, 1);
    await tab('graph');
    console.log(
      'Five exports, standalone JSON preview, stale-state guard and evidence filtering passed.'
    );
    const layouts = await page.evaluate(() => {
      const d = JSON.parse(document.getElementById('bundle').textContent);
      const container = document.createElement('div');
      document.body.append(container);
      const problems = [];
      let count = 0;
      for (const method of ['S2', 'W2', 'P2'])
        for (let i = 0; i < d.cases[method].length; i++) {
          const doc = Studio.publish(Studio.build(d, method, Suite.textFor(d, method, i)));
          for (const width of [300, 360, 390, 630, 680, 940, 1200]) {
            for (const long of [false, true]) {
              if (long && i !== 0) continue;
              const m = structuredClone(doc);
              if (long) {
                m.center.insight = '多次核对的研究结果与预期并不一致'.repeat(5);
                m.parts.forEach((p) => {
                  p.insight = '自定义条目的文字很长，需要完整保留'.repeat(4);
                  p.signal = 'WWW.journal.org/2026-12-Test，研究与结果'.repeat(2);
                });
              }
              container.innerHTML = Visual.svg(m, { width });
              count++;
              const svg = container.querySelector('svg'),
                h = svg.viewBox.baseVal.height;
              const boxes = [...svg.querySelectorAll('text')].map((t) => ({
                box: t.getBBox(),
                s: t.textContent,
              }));
              for (const [j, { box: a, s }] of boxes.entries()) {
                if (a.x < -1 || a.y < -1 || a.x + a.width > width + 1 || a.y + a.height > h + 1)
                  problems.push([method, i, width, 'clip', s]);
                for (const { box: b, s: other } of boxes.slice(j + 1)) {
                  const overlap = (x, l, y, k) => Math.min(x + l, y + k) - Math.max(x, y);
                  if (
                    overlap(a.x, a.width, b.x, b.width) > 1 &&
                    overlap(a.y, a.height, b.y, b.height) > 2
                  )
                    problems.push([method, i, width, s, other]);
                }
              }
            }
          }
        }
      container.remove();
      return { count, problems: problems.slice(0, 12) };
    });
    assert.deepEqual(layouts.problems, []);
    console.log(
      layouts.count + ' browser layouts, including long edits, without clipped or overlapping text.'
    );
    for (const width of [320, 390, 768, 851, 1024, 1440]) {
      await page.setViewportSize({ width, height: 844 });
      if (width <= 850) {
        await click('#editScene');
        await click('[data-code=W2]');
        await page.selectOption('#preset', '0');
        await click('#go');
      }
      await page.waitForFunction(
        () =>
          document.querySelector('#map svg') &&
          document.querySelector('#map svg').getBoundingClientRect().width > 100
      );
      assert(
        await page.evaluate(
          () =>
            document.documentElement.scrollWidth <= innerWidth &&
            document.querySelector('#work').scrollWidth <= innerWidth
        )
      );
    }
    assert.deepEqual(errors, []);
    console.log('Six responsive sizes passed. No page errors or external requests.');
  } finally {
    await browser.close();
  }
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
