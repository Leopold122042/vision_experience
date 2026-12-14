const assert = require('node:assert/strict');
const M = require('../skills/model-text/model.js'),
  A = require('../skills/model-text/remote.js'),
  S = require('./suite.js');
module.exports = async (d) => {
  let times = 0;
  const cfg = { key: 'test-only', url: 'https://example.invalid', model: 'local-schema' };
  for (const [c, list] of Object.entries(d.cases))
    for (const i of list.keys()) {
      const p = M.prepare(d, c, S.textFor(d, c, i));
      const mock = async (url, o) => {
        const body = JSON.parse(o.body);
        assert(body.response_format.json_schema.strict);
        assert.equal(url, cfg.url);
        assert(!o.body.includes(cfg.key));
        return new Response(
          JSON.stringify({ choices: [{ message: { content: JSON.stringify(p.draft) } }] })
        );
      };
      const model = await A.remote(d, p, cfg, undefined, mock);
      S.expected(c, i, model);
      times++;
    }
  const p = M.prepare(d, 'S2', S.textFor(d, 'S2', 0));
  for (const [s, text] of [
    [401, '{}'],
    [429, '{}'],
    [200, 'not-json'],
    [200, '{}'],
  ]) {
    await assert.rejects(() =>
      A.remote(d, p, cfg, undefined, async () => new Response(text, { status: s }))
    );
  }
  console.log('Simulated API: ' + times + ' accepted, 4 errors caught. Live calls: 0.');
};
