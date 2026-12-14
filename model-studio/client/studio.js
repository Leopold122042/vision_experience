(() => {
  const $ = (id) => document.getElementById(id),
    html = Visual.esc,
    d = JSON.parse($('bundle').textContent);
  const $$ = (s) => [...document.querySelectorAll(s)];
  const bind = (id, fn) => ($(id).onclick = fn);
  const div = (label, s) => '<p><strong>' + label + '</strong>' + html(s) + '</p>';
  const tag = (s, c = '') => '<span class="tag ' + c + '">' + html(s) + '</span>';
  const desc = {
    missing: '待补',
    conflict: '冲突',
    inference: '判断',
    suggestion: '设计建议',
    used: '采用',
    excluded: '排除',
  };
  const media = window.matchMedia('(max-width:850px)');
  function editor(on) {
    document.body.classList.toggle('editing', on);
    $('editScene').setAttribute('aria-expanded', String(on));
    if (!on) draw();
  }
  bind('editScene', () => editor(!document.body.classList.contains('editing')));
  bind('closeScene', () => editor(false));
  const store = {},
    cache = new Map();
  let code = '',
    tab = 'graph',
    result = null,
    sel = 'core',
    zoom = 1,
    skip = [],
    source = '',
    cfg = null,
    pending = null,
    base = 0,
    lastMs = 0,
    manual = [];
  const current = () => d.methods[code],
    raw = () => $('input').value.trim();
  function modal(title, s) {
    $('title').textContent = title;
    $('content').innerHTML = s;
    $('dialog').showModal();
  }
  const close = () => {
    $('dialog').close();
    $('content').replaceChildren();
  };
  bind('close', close);
  $('dialog').oncancel = () => $('content').replaceChildren();
  function notice(s = '') {
    $('status').hidden = !s;
    $('status').textContent = s;
  }
  function active(k, v) {
    $$('[data-' + k + ']').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset[k] === v)));
  }
  function abort() {
    if (pending) pending.abort();
    pending = null;
    $('stop').hidden = true;
    $('go').disabled = false;
    $('go').textContent = '生成模型';
  }
  function pack() {
    return { ...result, manualEdits: manual, excludedByUser: skip };
  }
  function draw() {
    if (!result || tab !== 'graph') return;
    const width = $('frame').clientWidth;
    if (!width) return;
    $('map').style.width = zoom * 100 + '%';
    $('map').innerHTML = Visual.svg(Studio.publish(result), {
      width,
      selected: sel === 'core' ? '' : sel,
      standalone: false,
    });
    $('zoom').textContent = Math.round(zoom * 100) + '%';
    const p = sel === 'core' ? result.center : result.parts.find((p) => p.key === sel);
    $('explain').innerHTML = partCard(p, false);
  }
  function inspect(key) {
    sel = key;
    const p = key === 'core' ? result.center : result.parts.find((x) => x.key === key);
    $$('[data-id]').forEach((node) =>
      node.setAttribute('aria-pressed', String(node.dataset.id === key))
    );
    $('explain').innerHTML = partCard(p, false);
    const box = $('explain').getBoundingClientRect();
    if (box.top > window.innerHeight - 155) $('explain').scrollIntoView({ block: 'nearest' });
  }
  function quote(p) {
    return (
      p.refs
        .map((id) => result.records.find((r) => r.id === id))
        .filter(Boolean)
        .map((r) => '<blockquote>' + html(r.id + ' · ' + r.speaker + '　' + r.text) + '</blockquote>')
        .join('') || '<p>目前没有可直接引用的内容。</p>'
    );
  }
  function partCard(p, full) {
    return (
      '<article><div class="row spread"><h3>' +
      html(p.label) +
      '　' +
      (p.state ? tag(desc[p.state], p.state) : '') +
      '</h3><div class="row"><button class="link" data-edit="' +
      p.key +
      '">编辑文本</button>' +
      (full ? '<button class="link" data-select="' + p.key + '">在图中查看 ↗</button>' : '') +
      '</div></div>' +
      (full
        ? div('判断', p.insight) +
          (p.signal ? div('依据', p.signal) : '') +
          div('说明', p.meaning) +
          div('作用', p.role)
        : div(p.key === 'core' ? '模型目标' : '判断依据', p.key === 'core' ? result.goal : p.meaning)) +
      (manual.includes(p.key) ? '<small>手动修订</small>' : '') +
      '<details ' +
      (full ? 'open' : '') +
      '><summary>原句与方法依据 · ' +
      p.refs.length +
      ' 条材料</summary>' +
      quote(p) +
      div(code + ' / ' + p.basis.field, p.basis.fragment) +
      '</details></article>'
    );
  }
  function refresh() {
    $('size').textContent = $('input').value.length + ' / 16000';
    const stale = result && source !== raw();
    $('export').disabled = !result || !!pending || stale;
    if (stale) notice('输入已变更，当前画布仍是上一版。请点击「生成模型」。');
  }
  function render() {
    refresh();
    active('tab', tab);
    for (const k of ['graph', 'notes', 'extract', 'basis', 'json']) $(k).hidden = !result || tab !== k;
    $('intro').hidden = !result || tab === 'graph';
    $('empty').hidden = !!result;
    if (!result) {
      $('stats').textContent = '粘贴对话后生成，最多 16000 字';
      return;
    }
    const m = result;
    const used = m.records.filter((r) => r.status === 'used').length,
      excluded = m.records.filter((r) => r.status === 'excluded').length;
    $('stats').textContent =
      m.source +
      ' · ' +
      lastMs +
      ' ms' +
      (m.usage?.cost != null ? ' · $' + Number(m.usage.cost).toFixed(5) : '');
    $('label').textContent = code + '   /   ' + m.question + '  ·  ' + m.parts.length + ' 个组成部分';
    $('jump').textContent = '采用 ' + used + ' 条 · 排除 ' + excluded + ' 条 ↗';
    $('trace').textContent = '查看材料 · 采用 ' + used + ' 条，排除 ' + excluded + ' 条';
    $('name').textContent = m.name;
    $('goal').textContent = m.goal;
    $('why').textContent = m.why;
    if (tab === 'notes') {
      $('notes').innerHTML =
        '<div class="row spread"><button id="loadText" class="link">从展示文本出图</button><button id="saveText" class="link">导出展示文本 JSON ↓</button></div>' +
        [m.center, ...m.parts].map((p) => partCard(p, true)).join('');
      bind('loadText', loadText);
      bind('saveText', () => {
        if (!result || source !== raw() || pending) return notice('请先更新模型。');
        saveText();
      });
    }
    if (tab === 'extract') {
      $('extract').innerHTML =
        '<div class="panel"><h3>哪些话参与了判断</h3><p>共 ' +
        m.records.length +
        ' 条。采用 ' +
        used +
        ' 条，保留冲突 ' +
        (m.records.length - used - excluded) +
        ' 条，排除 ' +
        excluded +
        ' 条。</p><p>手动排除后重新建模，更正与重复关系也会重新识别。这里的调整只在本地重算。</p><button class="primary" id="recompute">按勾选重新分析</button></div>' +
        m.records
          .map(
            (r) =>
              '<article><div class="row spread"><div>' +
              tag(desc[r.status], r.status) +
              '　' +
              html(r.id + ' · ' + r.speaker + '　' + r.reason) +
              '</div><label><input type="checkbox" data-skip="' +
              r.id +
              '" ' +
              (skip.includes(r.id) ? 'checked' : '') +
              '> 手动排除</label></div><p>' +
              html(r.text) +
              '</p></article>'
          )
          .join('');
      bind('recompute', () => {
        if (source !== raw()) return notice('请先更新输入。');
        skip = $$('[data-skip]')
          .filter((b) => b.checked)
          .map((b) => b.dataset.skip);
        local();
        notice('已按勾选重算，结果来自本地规则。');
      });
    }
    if (tab === 'basis') {
      $('basis').innerHTML =
        methodDetails() +
        '<article><h3>从方法原文到模型组成</h3><p>以下组成名称和关系是本项目对经验的建模解释。原文内容和本次对话分别列出。</p></article>' +
        [m.center, ...m.parts]
          .map(
            (p) =>
              '<article><h3>' +
              html(p.label) +
              '　' +
              tag(p.relationLabel || '中心判断') +
              '</h3>' +
              div('经验依据', p.basis.fragment) +
              div('承担的作用', p.role) +
              div('应用到这里', p.insight) +
              '<div class="foot">' +
              html(p.basis.field + '　/　关联材料 ' + (p.refs.join('、') || '尚缺')) +
              '</div></article>'
          )
          .join('') +
        '<div class="panel"><h3>建模规则与请求检查</h3><p>本地使用角色、纠正语句、数值和证据类型进行筛选。独立在线验证通过后，接口才会把筛选结果、当前方法卡和组成定义交给模型。</p><details><summary>查看建模指令</summary><pre>' +
        html(d.instructions) +
        '</pre></details><button id="payload" class="link">预览本次请求内容（不发送）</button></div>';
      bind('payload', () => {
        if (source !== raw()) return notice('请先更新模型。');
        const p = Studio.prepare(d, code, raw(), skip);
        modal(
          '请求预览 · 未发送',
          '<p>不包含密钥。未采用的对话已排除。</p><pre>' +
            html(JSON.stringify(Studio.request(d, p, 'preview'), null, 2)) +
            '</pre>'
        );
      });
    }
    if (tab === 'json') $('json').textContent = JSON.stringify(pack(), null, 2);
    draw();
  }
  function methodDetails() {
    const original = d.readerLinks?.[code]
      ? '<p><a href="' +
        html(d.readerLinks[code]) +
        '" target="_blank" rel="noopener noreferrer">打开第一步阅读页 · ' +
        code +
        ' ↗</a></p>'
      : '';
    const m = current().method;
    return (
      '<div class="panel"><h3>' +
      html(m.id + ' · ' + m.name) +
      '</h3>' +
      original +
      div('何时适用', m.use_when) +
      div('原始结构', m.structure_md.replace(/\*\*/g, '')) +
      '<details><summary>方法的原始做法与限制</summary><p>' +
      html(m.actions_md).replace(/\n/g, '<br>') +
      '</p>' +
      div('限制', m.limits) +
      '</details><p><a href="' +
      html(m.source.url) +
      '" target="_blank" rel="noopener noreferrer">' +
      html(m.source.title) +
      ' ↗</a></p><p class="foot">' +
      html(m.source.credit + ' · 材料 ' + m.source.id + ' · 核对于 ' + m.source.checked_on) +
      '</p><p class="foot">' +
      html(d.reader + '　' + m.task_id + ' ' + m.id + ' · v' + d.version + ' · ' + d.hash.slice(0, 12)) +
      '</p><details><summary>第一步原始任务与实际数据</summary>' +
      div('示例任务', current().task.situation) +
      div('验收', current().task.acceptance) +
      '<p>这些是第一步的任务示例，自填时不会自动带入。</p><pre>' +
      html(JSON.stringify(current(), null, 2)) +
      '</pre></details></div>'
    );
  }
  function local() {
    abort();
    notice();
    try {
      const t = performance.now();
      const next = Studio.build(d, code, raw(), skip);
      lastMs = Math.max(1, Math.round(performance.now() - t));
      source = raw();
      result = next;
      manual = [];
      sel = 'core';
      render();
    } catch (e) {
      notice(e.message);
      refresh();
    }
  }
  async function generate() {
    if (!cfg) {
      tab = 'graph';
      local();
      if (result && source === raw()) {
        editor(false);
        $('body').scrollTop = 0;
      } else if (media.matches && $('status').textContent)
        modal('请检查输入', '<p>' + html($('status').textContent) + '</p>');
      return;
    }
    if (pending) return;
    let p;
    try {
      p = Studio.prepare(d, code, raw(), skip);
    } catch (e) {
      notice(e.message);
      return;
    }
    const key = JSON.stringify([code, raw(), skip, cfg.model]),
      job = new AbortController(),
      t = performance.now();
    pending = job;
    $('stop').hidden = false;
    $('go').disabled = true;
    $('go').textContent = '分析中…';
    refresh();
    notice('正在发送已筛选的情景和当前方法。');
    const timer = setTimeout(() => job.abort(), 45000);
    try {
      const fromCache = cache.has(key);
      const next = fromCache
        ? structuredClone(cache.get(key))
        : await ModelAPI.remote(d, p, cfg, job.signal);
      if (pending !== job || job.signal.aborted) return;
      if (!fromCache) {
        if (cache.size >= 12) cache.delete(cache.keys().next().value);
        cache.set(key, structuredClone(next));
      }
      result = next;
      source = raw();
      sel = 'core';
      manual = [];
      tab = 'graph';
      lastMs = Math.max(1, Math.round(performance.now() - t));
      notice(fromCache ? '命中缓存，未发送新请求。' : '');
    } catch (e) {
      if (pending === job)
        notice(
          job.signal.aborted
            ? '请求超时，保留原结果。'
            : '生成未通过检查，保留原结果。' + (e instanceof SyntaxError ? '返回格式错误' : e.message)
        );
    } finally {
      clearTimeout(timer);
      if (pending === job) {
        abort();
        render();
        editor(false);
      }
    }
  }
  function scene(i) {
    abort();
    notice();
    skip = [];
    zoom = 1;
    sel = 'core';
    manual = [];
    source = '';
    result = null;
    tab = 'graph';
    $('preset').value = String(i);
    if (i !== 'custom') {
      base = +i;
      $('input').value = Suite.textFor(d, code, base);
      local();
      if (cfg) notice('预设仅生成本地预览。点击生成才调用在线服务。');
    } else {
      $('input').value = store[code]?.draft || '';
      render();
      $('input').focus();
    }
    $('body').scrollTop = 0;
  }
  function select(codeNext, index) {
    abort();
    notice();
    if (code)
      store[code] = {
        ...store[code],
        value: $('input').value,
        index: $('preset').value,
        result,
        source,
        sel,
        base,
        skip,
        manual,
        lastMs,
      };
    code = codeNext;
    tab = 'graph';
    zoom = 1;
    active('code', code);
    const m = current().method;
    $('method').textContent = m.name;
    $('source').textContent = code + '   /   ' + d.blueprints[code].short;
    $('meta').textContent = '材料 ' + m.source.id + '  ·  ' + m.source.credit.split(' · ')[0];
    $('preset').innerHTML =
      d.cases[code].map(([s], i) => '<option value="' + i + '">' + html(s) + '</option>').join('') +
      '<option value="custom">自填对话</option>';
    const saved = store[code];
    if (saved && index == null) {
      ({ result, source, sel, base, skip, manual, lastMs } = saved);
      $('input').value = saved.value;
      $('preset').value = saved.index;
      render();
    } else scene(index ?? 0);
  }
  function edit(key) {
    if (!result || pending || source !== raw()) return notice('请先更新当前情景。');
    const it = key === 'core' ? result.center : result.parts.find((p) => p.key === key);
    const fields =
      key === 'core'
        ? [
            ['name', '模型名称', 70, result.name],
            ['goal', '目标', 180, result.goal],
            ['insight', '核心判断', 100, it.insight],
            ['meaning', '理由', 320, it.meaning],
          ]
        : [
            ['insight', '判断', 84, it.insight],
            ['meaning', '说明', 360, it.meaning],
            ...(!it.metrics.length ? [['signal', '依据摘要', 80, it.signal]] : []),
          ];
    modal(
      '编辑' + it.label,
      fields
        .map(
          ([k, label, max]) =>
            '<label>' +
            label +
            '<textarea id="' +
            (k === 'insight' ? 'edited' : k + 'Field') +
            '" maxlength="' +
            max +
            '"></textarea></label>'
        )
        .join('') +
        '<p>只改当前文字。修改数据请回到原始材料重新生成。</p><small id="editError" role="status"></small><button class="primary" id="apply">保存并更新模型图</button>'
    );
    const input = (k) => $(k === 'insight' ? 'edited' : k + 'Field');
    for (const [k, , , value] of fields) input(k).value = value;
    bind('apply', () => {
      try {
        Studio.revise(result, key, Object.fromEntries(fields.map(([k]) => [k, input(k).value])));
        manual = result.manualEdits;
        sel = key;
        close();
        move('graph');
        notice('已更新文字。手动修订已标记，重新生成会清除这些修订。');
      } catch (e) {
        $('editError').textContent = e.message;
      }
    });
  }
  function move(v) {
    tab = v;
    render();
    $('body').scrollTop = 0;
  }
  $$('[data-code]').forEach((b) => (b.onclick = () => select(b.dataset.code)));
  $$('[data-tab]').forEach((b) => (b.onclick = () => move(b.dataset.tab)));
  bind('go', generate);
  bind('stop', () => {
    abort();
    refresh();
    notice('已取消。');
  });
  bind('custom', () => scene('custom'));
  bind('reset', () => scene(base));
  $('preset').onchange = () => scene($('preset').value);
  bind('card', () => modal('使用的经验卡', methodDetails()));
  bind('jump', () => move('extract'));
  bind('trace', () => move('extract'));
  $('input').oninput = () => {
    abort();
    skip = [];
    (store[code] ??= {}).draft = $('input').value;
    $('preset').value = 'custom';
    notice();
    refresh();
  };
  $('body').addEventListener('click', (e) => {
    const g = e.target.closest('[data-id]'),
      editBtn = e.target.closest('[data-edit]'),
      jump = e.target.closest('[data-select]');
    if (g) inspect(g.dataset.id);
    if (editBtn) edit(editBtn.dataset.edit);
    if (jump) {
      sel = jump.dataset.select;
      move('graph');
    }
  });
  $('map').onkeydown = (e) => {
    if (['Enter', ' '].includes(e.key) && e.target.dataset.id) {
      e.preventDefault();
      inspect(e.target.dataset.id);
    }
  };
  bind('plus', () => {
    zoom = Math.min(2.6, zoom + 0.2);
    draw();
  });
  bind('minus', () => {
    zoom = Math.max(0.6, zoom - 0.2);
    draw();
  });
  bind('zoom', () => {
    zoom = 1;
    draw();
  });
  bind('focus', () => {
    $('focus').setAttribute('aria-pressed', String(document.body.classList.toggle('focus')));
    draw();
  });
  let lastWidth = 0;
  new ResizeObserver(([entry]) => {
    const w = entry.contentRect.width;
    if (w && w !== lastWidth) {
      lastWidth = w;
      draw();
    }
  }).observe($('frame'));
  bind('import', () => {
    modal(
      '从经验库导入',
      '<p>粘贴「复制任务与方法」的 Markdown 或 handoff/read.py 返回的 JSON。按编号与来源匹配 W2、P2、S2，载入对应任务。</p><input id="file" type="file" accept=".md,.json,.txt"><textarea id="pair" maxlength="50000" placeholder="一份任务和方法卡"></textarea><small id="msg">如要保留之前的修改，请先导出。</small><button class="primary" id="load">载入原始任务</button>'
    );
    $('file').onchange = async (e) => {
      const f = e.target.files[0];
      if (f && f.size < 180000) $('pair').value = await f.text();
    };
    bind('load', () => {
      try {
        const x = Handoff.parse($('pair').value, d);
        close();
        select(x.code, d.cases[x.code].length - 1);
        if (x.input !== raw()) {
          $('input').value = x.input;
          $('input').oninput();
          local();
        }
        notice('已匹配原始经验卡。可以继续补充实际对话。');
      } catch (e) {
        if ($('msg')) $('msg').textContent = e.message;
      }
    });
  });
  bind('test', () => {
    const t = performance.now(),
      all = Suite.run(d),
      passed = all.filter((x) => x.pass).length;
    modal(
      '检查结果',
      '<h3>' +
        passed +
        ' / ' +
        all.length +
        ' 项通过 · ' +
        Math.round(performance.now() - t) +
        ' ms</h3><p>本地规则、结构、噪声与反例测试。未发出在线请求。</p><small>' +
        html(d.reader + '　 ·　数据版本 ' + d.version + '　 ·　' + d.hash.slice(0, 12)) +
        '</small><p>独立在线测试' +
        (d.verified ? '已通过' : '尚未完成') +
        '。本地通过不表示在线模型已达标。</p><button id="again" class="primary">重新运行全部检查</button>' +
        all
          .map(
            (x) =>
              '<div>' +
              tag(x.pass ? '通过' : '失败', x.pass ? '' : 'conflict') +
              '　' +
              html(x.name + ' ' + (x.error || '')) +
              '</div>'
          )
          .join('')
    );
    bind('again', () => {
      close();
      $('test').click();
    });
  });
  bind('mode', () => {
    modal(
      '生成方式',
      '<p>本地规则使用中文线索筛选对话，按方法卡组成生成判断。陌生表达可能遗漏，请核对「对话提取」。</p><h3>OpenRouter</h3>' +
        (d.verified
          ? '<p>点击生成才会发送保留的对话、方法和指令。可能产生费用。密钥仅存当前页面内存。</p><label>模型 ID<input id="modelId" autocomplete="off"></label><label>Key<input type="password" id="key" autocomplete="off"></label><button class="primary" id="connect">启用在线模型</button><button id="clear">清除密钥并切回本地</button>'
          : '<p class="warn">独立在线验证尚未完成，接口保持关闭。可在「方法依据」里预览请求内容。</p>')
    );
    if (!d.verified) return;
    $('modelId').value = cfg?.model || 'moonshotai/kimi-k2.6';
    bind('connect', () => {
      const model = $('modelId').value.trim(),
        key = $('key').value.trim();
      if (!model.includes('/') || !key) return;
      abort();
      cache.clear();
      cfg = { url: 'https://openrouter.ai/api/v1/chat/completions', model, key };
      $('mode').textContent = 'OpenRouter';
      close();
      refresh();
    });
    bind('clear', () => {
      abort();
      cfg = null;
      cache.clear();
      $('mode').textContent = '本地规则';
      close();
      refresh();
    });
  });
  function download(blob, suffix, method = code) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'VisionTree-' + method + '.' + suffix;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  }
  bind('export', () => {
    if (!result || source !== raw() || pending) return;
    const doc = Studio.publish(result);
    modal(
      '导出模型',
      '<p>展示页、图片和展示文本不包含对话记录。完整模型会保留所有原句，包括已排除的材料。</p><button id="web" class="primary">独立展示页 HTML</button><button id="svg">矢量图 SVG</button><button id="png">高清图 PNG</button><button id="textJson">展示文本 JSON</button><button id="saveJson">完整模型 JSON（含对话）</button>'
    );
    const svg = () => new Blob([Visual.svg(doc)], { type: 'image/svg+xml;charset=utf-8' });
    bind('web', () => {
      download(new Blob([Visual.page(doc)], { type: 'text/html;charset=utf-8' }), 'html');
      close();
    });
    bind('textJson', () => {
      saveText();
      close();
    });
    bind('svg', () => {
      download(svg(), 'svg');
      close();
    });
    bind('saveJson', () => {
      download(new Blob([JSON.stringify(pack(), null, 2)], { type: 'application/json' }), 'json');
      close();
    });
    bind('png', async () => {
      const url = URL.createObjectURL(svg());
      try {
        const img = new Image();
        img.src = url;
        await img.decode();
        const c = document.createElement('canvas');
        c.width = img.width * 2;
        c.height = img.height * 2;
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        const blob = await new Promise((res) => c.toBlob(res));
        if (!blob) throw Error();
        download(blob, 'png');
        close();
      } catch {
        notice('图片导出失败，请选 SVG。');
        close();
      } finally {
        URL.revokeObjectURL(url);
      }
    });
  });
  function loadText() {
    modal(
      '从展示文本出图',
      '<p>选择已导出的展示文本 JSON。只读取这份文字和数据，当前模型保持不变。</p><input type="file" id="textFile" accept=".json"><textarea id="textInput" placeholder="也可以在这里粘贴展示文本 JSON" maxlength="160000"></textarea><small id="textError" role="status"></small><button id="previewText" class="primary">预览展示页</button>'
    );
    $('textFile').onchange = async (e) => {
      const f = e.target.files[0];
      if (!f) return;
      if (f.size > 500000) {
        $('textError').textContent = '文件过大，请选择展示文本。';
        return;
      }
      const value = await f.text();
      if ($('textInput')) $('textInput').value = value;
    };
    bind('previewText', () => {
      try {
        const doc = Visual.check(JSON.parse($('textInput').value));
        const page = Visual.page(doc),
          svg = Visual.svg(doc);
        $('content').innerHTML =
          '<div id="preview">' +
          Visual.svg(doc, { width: window.innerWidth < 680 ? 360 : 940 }) +
          '</div><button id="outputPage" class="primary">下载独立展示页</button><button id="outputSvg">下载 SVG</button>';
        bind('outputPage', () =>
          download(new Blob([page], { type: 'text/html;charset=utf-8' }), 'html', doc.method)
        );
        bind('outputSvg', () =>
          download(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }), 'svg', doc.method)
        );
      } catch (e) {
        $('textError').textContent = e instanceof SyntaxError ? 'JSON 格式有误。' : e.message;
      }
    });
  }
  function saveText() {
    download(
      new Blob([JSON.stringify(Studio.publish(result), null, 2)], { type: 'application/json' }),
      'text.json'
    );
  }
  const hash = location.hash.slice(1);
  select(['W2', 'P2', 'S2'].includes(hash) ? hash : 'S2');
  if (hash === 'test') $('test').click();
})();
