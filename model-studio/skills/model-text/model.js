const Studio = (() => {
  const [H, X, C] =
    typeof module === 'undefined'
      ? [Handoff, Extract, Compose]
      : [require('./handoff.js'), require('./extract.js'), require('./compose.js')];
  const clean = (s) => s.replace(/\*\*/g, '').replace(/^-\s+/, '');
  const text = { type: 'string' };
  const shape = (properties) => ({
    type: 'object',
    properties,
    additionalProperties: false,
    required: Object.keys(properties),
  });
  const enumeration = (values) => ({ type: 'string', enum: values });
  const states = ['suggestion', 'inference', 'missing', 'conflict'];
  function schema(bp) {
    return shape({
      name: text,
      goal: text,
      why: text,
      thesis: text,
      parts: {
        type: 'array',
        items: shape({
          key: enumeration(Object.keys(bp.parts)),
          insight: text,
          meaning: text,
          signal: text,
          refs: { type: 'array', items: text },
          state: enumeration(states),
        }),
      },
    });
  }
  function verify(ok, msg) {
    if (!ok) throw Error(msg);
  }
  function cite(m, field) {
    const [key, index] = field.split(':');
    const fragment = index != null ? m[key].split(/\n-\s/)[+index] : m[key];
    verify(fragment?.trim(), '方法依据失效，请更新组成映射。');
    return { field, fragment: clean(fragment) };
  }
  function pick(data, code) {
    const { method, task } = H.check(data.methods[code], code),
      bp = data.blueprints[code];
    verify(
      bp.source === method.source.id && method.structure_md.includes(bp.keyword),
      '经验来源或结构已变化，请复核组成映射。'
    );
    for (const def of [bp.root, ...Object.values(bp.parts)]) cite(method, def[2]);
    return { method, task, bp };
  }
  function prepare(data, code, input, skip = []) {
    const { method, task, bp } = pick(data, code);
    const records = X.run(code, input, skip);
    return {
      method,
      task,
      bp,
      code,
      records,
      sourceData: { version: data.version, hash: data.hash, reader: data.reader },
      draft: C.local(records, code),
    };
  }
  function numbers(s) {
    return (
      s
        .replace(/％/g, '%')
        .replace(/\s*%/g, '%')
        .match(/\d+(?:\.\d+)?%?/g) || []
    );
  }
  function finalize(p, draft = p.draft, source = '本地规则') {
    const { method, task, bp, code, records, sourceData } = p;
    verify(draft && Array.isArray(draft.parts), '缺少模型组成');
    const valid = (s, n) => typeof s === 'string' && !!s.trim() && s.length <= n;
    verify(
      valid(draft.name, 70) &&
        valid(draft.goal, 180) &&
        valid(draft.why, 320) &&
        valid(draft.thesis, 100),
      '模型名称、目标、理由或主张不完整'
    );
    const expected = Object.keys(bp.parts);
    verify(draft.parts.length === expected.length, '组成项数量与映射不符');
    const used = records.filter((r) => r.status !== 'excluded');
    const byId = new Map(used.map((r) => [r.id, r]));
    const allowedNums = new Set(
      numbers(
        used.map((r) => r.text).join('\n') +
          ' ' +
          JSON.stringify(p.draft, (k, v) => (k === 'refs' ? '' : v))
      )
    );
    const verifyNums = (s) =>
      verify(
        numbers(s).every((n) => allowedNums.has(n)),
        '检测到未提供或未经计算的数值'
      );
    const checkCopy = (s) =>
      verify(
        !records.some((r) => X.compact(r.text).length >= 14 && X.compact(s).includes(X.compact(r.text))),
        '判断中出现大段原文，请改写为判断'
      );
    if (draft !== p.draft) {
      for (const s of [draft.name, draft.goal, draft.why, draft.thesis]) verifyNums(s);
      checkCopy(draft.thesis);
      if (used.some((r) => r.status === 'conflict'))
        verify(
          /冲突|待核|分歧|不能|未定|暂不|不一致|矛盾|不足|无法|有待/.test(draft.thesis),
          '遗漏未解决的冲突'
        );
      if (code === 'S2' && !/优先试点 [AB]/.test(p.draft.thesis))
        verify(
          !/推荐\s*[AB]|试点\s*[AB]|[AB]\s*(?:优先|胜出|更好|更适合)/i.test(draft.thesis),
          '比较依据不足，不能确定赢家'
        );
    }
    const parts = expected.map((key) => {
      const part = draft.parts.find((i) => i.key === key),
        [label, role, field, relation] = bp.parts[key];
      verify(
        part &&
          valid(part.insight, 84) &&
          valid(part.meaning, 360) &&
          valid(part.signal, 80) &&
          states.includes(part.state),
        '组成项的判断或解释不完整'
      );
      verify(
        Array.isArray(part.refs) && part.refs.every((id) => byId.has(id)),
        '引用了无效、已更正或已排除的材料'
      );
      verify(part.state === 'missing' || part.refs.length > 0, '有判断但缺少依据');
      if (draft !== p.draft) {
        [part.insight, part.meaning, part.signal].forEach(verifyNums);
        [part.insight, part.signal].forEach(checkCopy);
        verify(
          part.state === 'conflict' ||
            part.state === 'missing' ||
            !part.refs.some((id) => byId.get(id).status === 'conflict'),
          '不应把冲突材料视作确认事实'
        );
      }
      const related =
        part.state === 'conflict' ? 'conflicts' : part.state === 'missing' ? 'unknown' : relation;
      const statusLabel = { missing: '待补', conflict: '有分歧', inference: '判断', suggestion: '建议' }[
        part.state
      ];
      const metrics =
        key === 'behavior' && part.state === 'inference'
          ? structuredClone(p.draft.comparison || [])
          : [];
      return {
        key,
        label,
        role,
        statusLabel,
        metrics,
        insight: part.insight,
        meaning: part.meaning,
        signal: part.signal,
        state: part.state,
        refs: part.refs,
        relation: related,
        relationLabel: { conflicts: '存疑', unknown: '待补', ...C.map }[related],
        basis: cite(method, field),
      };
    });
    const center = {
      key: 'core',
      label: bp.root[0],
      role: bp.root[1],
      insight: draft.thesis,
      meaning: draft.why,
      refs: [...new Set(parts.flatMap((it) => it.refs))],
      basis: cite(method, bp.root[2]),
    };
    const nodes = [center, ...parts].map((it) => ({ id: it.key, label: it.label, insight: it.insight }));
    const edges = parts.map((part) => ({
      from: part.key,
      to: 'core',
      type: part.relation,
      label: part.relationLabel,
    }));
    return {
      schemaVersion: '5.0',
      source,
      sourceData,
      method,
      taskId: task.id,
      question: bp.question,
      name: draft.name,
      goal: draft.goal,
      why: draft.why,
      thesis: draft.thesis,
      center,
      parts,
      nodes,
      edges,
      records,
    };
  }
  function request(data, p, model) {
    const { method, bp, records } = p;
    const guide = {
      id: method.id,
      name: method.name,
      structure: method.structure_md,
      actions: method.actions_md,
      first_output: method.first_output,
      use_when: method.use_when,
      limits: method.limits,
      source: method.source.id,
    };
    return {
      model,
      messages: [
        {
          role: 'system',
          content: data.instructions + '\n' + JSON.stringify({ method: guide, blueprint: bp }),
        },
        {
          role: 'user',
          content: JSON.stringify({
            records: records
              .filter((r) => r.status !== 'excluded')
              .map(({ id, speaker, text, status, key }) => ({
                id,
                speaker,
                text,
                status,
                category: X.keys[key],
              })),
            validatedCalculation: p.draft.parts
              .filter((r) => r.key === 'behavior' && r.state === 'inference')
              .map((r) => ({ insight: r.insight, evidence: r.signal })),
          }),
        },
      ],
      response_format: {
        type: 'json_schema',
        json_schema: { name: 'visiontree_composition', strict: true, schema: schema(bp) },
      },
      max_tokens: 2800,
    };
  }
  function build(data, code, input, skip = []) {
    return finalize(prepare(data, code, input, skip));
  }
  // Only this projection crosses the publishing boundary. No raw conversations or prompts.
  function publish(m) {
    const edited = new Set(m.manualEdits || []);
    const piece = ({
      key,
      label,
      role,
      insight,
      meaning,
      signal,
      state,
      statusLabel,
      relation,
      relationLabel,
      metrics,
    }) => ({
      key,
      label,
      role,
      insight,
      meaning,
      signal:
        m.method.id === 'W2' &&
        !edited.has(key) &&
        { audience: '沟通对象', value: '价值主张', action: '主要动作' }[key] === signal
          ? ''
          : signal,
      state,
      statusLabel,
      relation,
      relationLabel,
      metrics: metrics?.map((v) => ({ ...v })),
      editLabel: edited.has(key) ? '手动修订' : '',
    });
    const { id, name, source } = m.method;
    return {
      format: 'visiontree.text/1',
      method: id,
      name: m.name,
      question: m.question,
      goal: m.goal,
      why: m.why,
      center: piece(m.center),
      parts: m.parts.map(piece),
      citation: id + '  /  ' + name + '  ·  ' + source.credit,
      material: source.id,
    };
  }
  function revise(m, key, fields) {
    const part = key === 'core' ? m.center : m.parts.find((p) => p.key === key);
    verify(part, '未知的组成项');
    const allowed =
      key === 'core'
        ? { name: 70, goal: 180, insight: 100, meaning: 320 }
        : { insight: 84, meaning: 360, ...(!part.metrics.length ? { signal: 80 } : {}) };
    for (const [k, v] of Object.entries(fields)) {
      verify(
        Object.hasOwn(allowed, k) && typeof v === 'string' && v.trim() && v.length <= allowed[k],
        '请检查字段和长度'
      );
    }
    for (const [k, v] of Object.entries(fields)) {
      if (k === 'name' || k === 'goal') m[k] = v.trim();
      else part[k] = v.trim();
    }
    if (key === 'core') {
      m.thesis = part.insight;
      m.why = part.meaning;
    }
    m.nodes.find((n) => n.id === key).insight = part.insight;
    m.manualEdits = [...new Set([...(m.manualEdits || []), key])];
    return m;
  }
  return { pick, prepare, finalize, request, schema, build, publish, revise };
})();
if (typeof module !== 'undefined') module.exports = Studio;
