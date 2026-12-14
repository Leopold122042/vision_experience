const Handoff = (() => {
  function check(pair, code) {
    if (!['P2', 'W2', 'S2'].includes(code) || pair?.method?.id !== code)
      throw Error('此版本支持 W2、P2、S2 三张完整方法卡。');
    if (
      pair.method.scope !== 'full' ||
      pair.method.task_id !== pair.task?.id ||
      pair.task.id !== code[0]
    )
      throw Error('任务与方法不匹配，或该方法为局部补充。');
    if (
      !pair.task.situation?.trim() ||
      !pair.method.name ||
      !pair.method.source?.id ||
      !/^https?:\/\//i.test(pair.method.source?.url) ||
      !pair.method.actions_md ||
      !pair.method.structure_md
    )
      throw Error('缺少任务情景、方法正文或来源。');
    return pair;
  }
  function fromDataset(source, code) {
    if (source.schema_version !== '1.0') throw Error('不支持此方法库版本。');
    const method = source.methods[code],
      task = source.tasks[method?.task_id];
    return check({ task, method }, code);
  }
  function parse(text, data) {
    const raw = text.trim().replace(/\r/g, '');
    if (!raw || raw.length > 50000) throw Error('请粘贴一份任务和一张方法卡。');
    let code, input, sourceId;
    if (raw.startsWith('{')) {
      let obj;
      try {
        obj = JSON.parse(raw);
      } catch {
        throw Error('请检查 JSON 格式。');
      }
      code = obj.method?.id;
      check(obj, code);
      sourceId = obj.method.source.id;
      if (
        obj.method.name !== data.methods[code].method.name ||
        obj.method.structure_md !== data.methods[code].method.structure_md ||
        obj.method.actions_md !== data.methods[code].method.actions_md
      )
        throw Error('方法正文与内置版本不同，请同步方法库后再试。');
      input = obj.task.situation.trim();
    } else {
      const methods = [...raw.matchAll(/^#\s+([A-Z]\d+)\s*[·•]\s*(.+)$/gm)];
      if (methods.length !== 1 || !Object.hasOwn(data.methods, methods[0][1]))
        throw Error('请从第一步复制一份 W2、P2 或 S2 的任务与方法。');
      code = methods[0][1];
      const taskText = raw.slice(0, methods[0].index);
      if (taskText.match(/^#\s+([A-Z])\s*[·•]/m)?.[1] !== data.methods[code].task.id)
        throw Error('任务编号和方法编号不匹配。');
      input = taskText.match(/^>\s*(.+)$/m)?.[1]?.trim();
      sourceId = raw.match(/材料\s*\x60([A-Za-z0-9_-]+)\x60/)?.[1];
      if (methods[0][2].trim() !== data.methods[code].method.name)
        throw Error('方法标题和内置版本不同，请同步方法库。');
    }
    if (!input || input.length > 4000) throw Error('未读到有效情景，或情景超过 4000 字。');
    if (sourceId !== data.methods[code].method.source.id) throw Error('材料来源不同，请同步方法库。');
    return { code, input };
  }
  return { check, fromDataset, parse };
})();
if (typeof module !== 'undefined') module.exports = Handoff;
