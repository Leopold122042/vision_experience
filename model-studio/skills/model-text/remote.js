const ModelAPI = (() => {
  const Model = typeof module === 'undefined' ? Studio : require('./model.js');
  async function remote(data, p, cfg, signal, transport = fetch) {
    const req = Model.request(data, p, cfg.model);
    const response = await transport(cfg.url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + cfg.key },
      body: JSON.stringify(req),
      credentials: 'omit',
      redirect: 'error',
      referrerPolicy: 'no-referrer',
      signal,
    });
    if (!response.ok)
      throw Error(
        { 401: '认证失败', 402: '余额不足', 429: '请求过于频繁', 400: '请检查结构化输出支持' }[
          response.status
        ] || '接口返回 ' + response.status
      );
    const result = await response.json();
    const item = result.choices?.[0];
    if (!item?.message?.content || item.finish_reason === 'length') throw Error('模型返回不完整');
    const out = Model.finalize(p, JSON.parse(item.message.content), 'API · ' + cfg.model);
    out.usage = {
      input: result.usage?.prompt_tokens,
      output: result.usage?.completion_tokens,
      cost: result.usage?.cost,
    };
    return out;
  }
  return { remote };
})();
if (typeof module !== 'undefined') module.exports = ModelAPI;
