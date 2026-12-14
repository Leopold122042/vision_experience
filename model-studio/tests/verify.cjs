const { load, build, file, save, codes } = require('../run.cjs');
const M = require('../skills/model-text/model.js'),
  A = require('../skills/model-text/remote.js'),
  S = require('./suite.js');
async function verify() {
  const { VT_TEST_ENDPOINT: url, VT_TEST_KEY: key, VT_TEST_MODEL: model } = process.env;
  if (!url || !key || !model) throw Error('缺少独立在线测试服务。未发出请求。');
  const address = new URL(url);
  if (
    address.protocol !== 'https:' ||
    address.search ||
    address.hash ||
    address.username ||
    address.password ||
    /openrouter/i.test(address.hostname) ||
    /^sk-or-/i.test(key.trim())
  )
    throw Error('仅接受独立 HTTPS 模型服务和专用凭据。');
  const loaded = load();
  if (process.argv.includes('--snapshot')) throw Error('在线测试需要对齐原始经验库。');
  const d = loaded.data,
    records = [];
  const report = (approved) =>
    save('verification.json', {
      fingerprint: loaded.signature,
      approved,
      count: records.length,
      records,
    });
  report(false);
  build(load());
  for (const c of codes) {
    for (const [i] of d.cases[c].entries()) {
      const p = M.prepare(d, c, S.textFor(d, c, i)),
        start = Date.now();
      const r = await A.remote(d, p, { url, key, model }, AbortSignal.timeout(45000));
      S.expected(c, i, r);
      records.push({ code: c, index: i, ms: Date.now() - start, usage: r.usage, thesis: r.thesis });
      report(false);
    }
  }
  if (load().signature !== loaded.signature) throw Error('测试中途数据或规则发生变化。');
  report(records.length === 18);
  build(load());
}
verify().catch((e) => {
  console.error(e instanceof SyntaxError ? '结构化结果未能解析' : e.message);
  process.exitCode = 1;
});
