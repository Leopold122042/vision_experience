const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const Text = require('../skills/model-text/model.js');
const Visual = require('../skills/model-visual/render.js');
const { loadTextData } = require('../skills/model-text/generate.cjs');
const cases = require('../data/cases.json');
const data = loadTextData('', true);
const studio = path.resolve(__dirname, '..');
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'visiontree-contract-'));
const run = (args, input) =>
  execFileSync(process.execPath, args, { input, cwd: root, encoding: 'utf8', windowsHide: true });
let count = 0;
function test(name, fn) {
  fn();
  console.log('PASS ' + name);
  count++;
}
function docFor(code, i = 0) {
  return Text.publish(Text.build(data, code, cases[code][i][1] || data.methods[code].task.situation));
}
try {
  test('Isolated text CLI uses only its local snapshot', () => {
    fs.cpSync(path.join(studio, 'skills/model-text'), path.join(root, 'text'), { recursive: true });
    const json = run(['text/generate.cjs', 'S2', '-', '--snapshot'], cases.S2[0][1]);
    assert.deepEqual(JSON.parse(json), JSON.parse(JSON.stringify(docFor('S2'))));
    fs.writeFileSync(path.join(root, 'content.json'), json);
  });
  test('Isolated visual CLI needs only the published JSON and its own files', () => {
    fs.cpSync(path.join(studio, 'skills/model-visual'), path.join(root, 'visual'), { recursive: true });
    for (const ext of ['svg', 'html']) {
      run(['visual/render.cjs', 'content.json', 'result.' + ext]);
      const actual = fs.readFileSync(path.join(root, 'result.' + ext), 'utf8');
      assert.equal(actual, ext === 'svg' ? Visual.svg(docFor('S2')) : Visual.page(docFor('S2')));
    }
  });
  test('All source cards work without presentation hints or raw records in the published document', () => {
    for (const code of Object.keys(cases))
      for (const i of cases[code].keys()) {
        const doc = docFor(code, i);
        assert.doesNotMatch(
          JSON.stringify(doc),
          /"(records|speaker|instructions|layout|color|x|y|css|refs|basis)"|午饭订了|投屏密码/
        );
        assert(!JSON.stringify(data.blueprints).includes('"layout"'));
        Visual.check(JSON.parse(JSON.stringify(doc)));
        const page = Visual.page(doc);
        assert(!page.includes('<script'));
        assert(page.includes(Visual.esc(doc.goal)));
      }
  });
  test('Rewording a heading does not alter verified metrics', () => {
    const d = docFor('S2'),
      p = d.parts[0];
    p.insight = '人工改写的结论';
    p.signal = '新措辞';
    d.center.insight = '复核后的标题';
    assert.deepEqual(
      p.metrics.map((x) => x.ratio),
      [0.9, 0.7]
    );
    const svg = Visual.svg(d);
    assert(svg.includes('90%') && svg.includes('70%') && svg.includes('18 / 20 人'));
  });
  test('No comparison chart for incompatible groups, missing denominators or conflicting evidence', () => {
    for (const i of [1, 2, 3, 4, 5]) assert.equal(docFor('S2', i).parts[0].metrics.length, 0);
    const input = '用户：两组经验相当，同一任务。A 组 3/0，B 组 3/4。';
    const m = Text.build(data, 'S2', input);
    assert.equal(m.parts[0].metrics.length, 0);
  });
  test('Edits persist in the text and full model. Derived data is read-only', () => {
    const m = Text.build(data, 'W2', cases.W2[0][1]);
    Text.revise(m, 'core', { name: '手动修改', insight: '修订后的标题', meaning: '修订后的理由' });
    Text.revise(m, 'action', { signal: '主要动作' });
    assert.equal(m.why, m.center.meaning);
    assert.equal(m.nodes[0].insight, m.thesis);
    assert.equal(Text.publish(m).parts[2].signal, '主要动作');
    assert.throws(() => Text.revise(m, 'core', { insight: '', name: '不应保存' }));
    assert.equal(m.name, '手动修改');
    assert.throws(() => Text.revise(m, 'action', { metrics: [] }));
  });
  test('Transcription alone does not imply search capability', () => {
    const m = Text.build(
      data,
      'W2',
      '给「松果」做官网。面向记者。主要目标是免费试用。产品可以把录音转成文字。'
    );
    assert(!m.parts[1].insight.includes('检索'));
  });
  test('Reject unsupported versions, injected keys, out-of-range ratios and missing parts', () => {
    for (const change of [
      (d) => (d.format = 'other'),
      (d) => d.parts.pop(),
      (d) => (d.method = '__proto__'),
      (d) => (d.parts[0].key = '"><script>'),
      (d) => (d.parts[0].metrics[0].ratio = 1.4),
    ]) {
      const doc = docFor('S2');
      change(doc);
      assert.throws(() => Visual.svg(doc));
    }
  });
  test('Escape arbitrary user text, preserve long labels and never insert an ellipsis', () => {
    for (const width of [300, 360, 390, 630, 900, 1200]) {
      const d = docFor('W2');
      d.center.insight = '自定义模型标题'.repeat(12) + '最后一行';
      d.parts[2].insight = '不应被截断'.repeat(14) + '完整保留';
      d.parts[0].meaning = '</summary><script>alert("unsafe")</script>';
      d.name = '<img src=x onerror=alert(1)>';
      const out = Visual.svg(d, { width });
      assert(!out.includes('…') && !out.includes('<img'));
      assert(out.replace(/<[^>]*>/g, '').includes('最后一行'));
      assert(out.replace(/<[^>]*>/g, '').includes('完整保留'));
      assert(!Visual.page(d).includes('<script>'));
    }
  });
  console.log(count + ' contract tests passed.');
} finally {
  fs.rmSync(root, { recursive: true, force: true });
}
