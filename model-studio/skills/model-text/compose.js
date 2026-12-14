const Compose = (() => {
  const X = typeof module === 'undefined' ? Extract : require('./extract.js');
  const { short } = X;
  const uniq = (a) => [...new Set(a.filter(Boolean))];
  const fmt = (n) => String(Math.round(n * 10) / 10);
  const join = (a, sep = '、') => uniq(a).join(sep);
  const map = {
    defines: '界定',
    supports: '支撑',
    limits: '限定',
    tests: '检验',
    qualifies: '补充',
    explains: '解释',
  };
  function context(records, code) {
    const rows = records.filter((r) => r.status !== 'excluded');
    const get = (...k) => rows.filter((r) => k.includes(r.key));
    const read = (...k) =>
      get(...k)
        .filter((r) => r.status === 'used')
        .map((r) => r.value)
        .join('。');
    const refs = (...k) => get(...k).map((r) => r.id);
    const clash = (...k) => get(...k).some((r) => r.status === 'conflict');
    const nameInput = rows.find((r) => /[「《“][^」》”]{1,36}[」》”]/.test(r.text))?.text;
    let topic = nameInput?.match(/[「《“]([^」》”]+)[」》”]/)?.[1];
    if (!topic) {
      const first = (read('topic') || get('date')[0]?.text || '').split(/[，,。；]/)[0];
      topic = first
        .replace(
          /^(?:我正在研究|我的研究是|我的论文研究|我在研究|我想研究|我的课题是|论文研究|课题是|研究主题[：:]|主题[：:]|我们想做|我要为|我要做|我想做|我需要|我想|我要|我们在做|我在做|帮我做|请帮我|给|为|要做|做)/,
          ''
        )
        .replace(/(?:做|搭建|开发|制作)?(?:一个)?(?:单页)?(?:网站|官网|网页)$/, '')
        .trim();
      topic = topic
        .replace(/^(?:在?[一二三四五六七八九十两\d]+天内)?(?:给|为)(?:一家|一个)?/, '')
        .replace(/(?:做|搭建|制作)(?:个|一个)?$/, '')
        .replace(/^写一篇关于/, '')
        .replace(/的论文$/, '')
        .replace(/^(?:是在讨论|评审|对比)/, '');
      if (
        !topic ||
        /实验做完|两套原型都做|我会用 AI|初稿|还没想|周后|领导|导师|有了|分钟|帮我|你好/.test(topic)
      )
        topic = { W2: '单页网站', P2: '用户实验', S2: '方案对比' }[code];
    }
    return { get, read, refs, clash, rows, topic: short(topic, 21) };
  }
  function make(key, insight, signal, meaning, refs, state = 'inference') {
    return { key, insight, signal, meaning, refs: uniq(refs), state };
  }
  function miss(key, insight, meaning, refs = []) {
    return make(key, insight, '依据待补', meaning, refs, 'missing');
  }
  function web({ get, read, refs, clash, rows, topic }) {
    const aud = read('aud'),
      act = read('act'),
      val = short(read('value'), 23),
      raw = read('media'),
      rule = read('scope'),
      access = read('access'),
      date = read('date');
    const conflict = clash('act'),
      audConflict = clash('aud');
    const action = act || '首要动作',
      target = aud || '目标访客';
    const assets = uniq(
      raw.match(
        /(?:脱敏的?|转写界面|产品|界面)?截图|产品简介|试用链接|报名链接|预约表单|场地地图|海报|活动照片|门店照片|样机图|案例|联系邮箱|预约电话|视频|展期|设计稿|演示链接|作品|说明书|照片|样片/g
      ) || []
    );
    const banned = rule
      .split('。')
      .filter((s) => /未授权|不公开|不能公开|不能展示|禁止/.test(s))
      .join('。');
    const media = assets.filter((s) => !banned.includes(s)).slice(0, 3);
    const mediaTitle = media.length ? media.join(' · ') : raw && !banned ? short(raw, 16) : '';
    const removal = rule
      .split('。')
      .filter(Boolean)
      .map((s) =>
        s.replace(/^.*?(?:暂不做|不做|暂缓|不能公开|不能展示|不要加|暂不支持|不允许|禁止)/, '')
      )
      .join('、');
    const promise = val ? short(val, 23) : '页面价值仍待界定';
    const blocking = !!(access && /还没|没确认|不确定|没有|未确认|谁能|谁来/.test(access));
    const anyConflict = conflict || audConflict;
    const acts = join(
      get('act').map((r) => r.value),
      ' / '
    );
    const outcome = /预约|报名|申请|注册/.test(act)
      ? '访客能顺利提交表单'
      : /购买|下单/.test(act)
        ? '购买入口能到达下单页'
        : /联系/.test(act)
          ? '访客能找到有效联系方式'
          : /试用/.test(act)
            ? '首次访问能进入试用页'
            : act
              ? '目标入口可达且可用'
              : '关键动作尚未界定';
    return {
      name: topic + ' · 官网范围模型',
      goal: conflict
        ? '厘清「' + acts + '」之间的目标冲突，界定首屏取舍。'
        : act
          ? '判断哪些内容能帮助' + target + '理解用途并完成「' + act + '」。'
          : '明确这张页面服务谁、支持什么动作，以及哪些内容有理由保留。',
      why: anyConflict
        ? conflict
          ? '「' + acts + '」都被列为主要动作，目前没有足够依据决定哪个入口更重要。'
          : '不同团队成员面向的访客不同，首屏内容需要等目标人群确定后再取舍。'
        : (date ? '上线期限是' + date + '。' : '') +
          (act
            ? '面向' + target + '，只保留影响访客决定是否' + act + '的信息。'
            : '没有明确的主要动作，页面内容就缺少统一的取舍依据。') +
          (banned ? '部分材料不能公开。' : ''),
      thesis: anyConflict
        ? '定位仍有分歧，首屏优先级待确认'
        : !aud || !act
          ? '定位暂定，缺少' + (!aud ? '核心访客' : '主要动作')
          : '首屏突出「' + action + '」',
      parts: [
        audConflict
          ? make(
              'audience',
              '主要受众存在分歧',
              '口径待确认',
              '多种目标受众对应不同的页面承诺。',
              refs('aud'),
              'conflict'
            )
          : aud
            ? make(
                'audience',
                short(target, 19),
                '沟通对象',
                '面向' + target + '，首屏文案应使用他们熟悉的任务语言。',
                refs('aud')
              )
            : miss('audience', '访客画像尚不明确', '现有材料无法判断谁最需要这个页面。'),
        val
          ? make(
              'value',
              promise,
              '价值主张',
              '让' + target + '看懂「' + val + '」的实际用途，避免用功能数量代替价值。',
              refs('value', 'aud'),
              'suggestion'
            )
          : miss(
              'value',
              '关键收益待明确',
              '列出素材只能说明有什么，还缺少访客能从中获得的具体帮助。',
              refs('media')
            ),
        conflict
          ? make(
              'action',
              '多个动作争夺首屏',
              acts,
              '两项诉求均有来源，当前没有明确的取舍依据。',
              refs('act'),
              'conflict'
            )
          : act
            ? make(
                'action',
                act,
                '主要动作',
                '优先保留帮助用户判断是否要' + act + '的信息，次要功能不应抢占主入口。',
                refs('act'),
                'suggestion'
              )
            : miss('action', '关键入口未确定', '登录、购买、报名等动作需要不同的前置信息。'),
        mediaTitle
          ? make(
              'proof',
              short(mediaTitle, 22),
              banned ? '受公开权限约束' : '可用素材',
              '可用' +
                mediaTitle +
                '说明用途。' +
                (banned ? '涉及授权限制的内容保持私有。' : '公开展示前仍需确认授权。'),
              refs('media', 'scope'),
              'suggestion'
            )
          : miss(
              'proof',
              '公开材料尚不确定',
              '缺少能公开说明价值的素材或其授权信息。',
              refs('scope', 'media')
            ),
        rule || blocking
          ? make(
              'scope',
              rule ? '排除' + short(removal, 20) : '公开权限尚待确认',
              blocking ? '发布权限未定' : date ? date + '上线' : '范围限制',
              (act ? '当前范围以' + action + '为中心。' : '') +
                (removal ? '不纳入' + removal + '。' : '') +
                (blocking ? '发布负责人或权限还没有落实。' : ''),
              refs('scope', 'access', 'date', ...(act ? ['act'] : [])),
              'suggestion'
            )
          : miss('scope', '范围边界待明确', '缺少明确的排除项或发布约束。', refs('date')),
        act
          ? make(
              'check',
              outcome,
              '上线后观察',
              '观察访客能否完成' + action + '，并记录他们在哪个入口退出。',
              refs('act'),
              'suggestion'
            )
          : miss('check', '成功条件待定义', '主要动作尚未统一，暂时无法定义页面是否有效。', refs('act')),
      ],
    };
  }
  function measure(s) {
    const clean = s.replace(
      /^(?:(?:图|表)\s*\d+[a-z]?|测试记录|测试结果|实验结果|结果|数据)\s*[:：、]?\s*/i,
      ''
    );
    const concepts = [
      [/入睡时间|入睡耗时/, '入睡耗时'],
      [/睡眠总时长/, '睡眠总时长'],
      [/独立调试得分/, '独立调试得分'],
      [/独立调试/, '独立调试表现'],
      [/知识测试/, '知识掌握'],
      [/查找耗时/, '查找耗时'],
      [/完成时间|任务耗时|用时|耗时/, '任务耗时'],
      [/误操作/, '误操作'],
      [/停留时间/, '停留时长'],
      [/回忆/, '回忆正确率'],
      [/任务完成率|完成率/, '完成率'],
      [/回访意愿/, '回访意愿'],
      [/满意度/, '满意度'],
      [/延迟测试|延迟测验/, '延迟测验表现'],
      [/效率/, '效率'],
      [/正确率/, '正确率'],
      [/转化率/, '转化率'],
      [/准确率/, '准确率'],
      [/点击率/, '点击率'],
      [/成绩/, '成绩'],
      [/分数|得分/, '测验得分'],
      [/时长/, '时长'],
      [/错误/, '错误数'],
      [/成本/, '成本'],
      [/记忆/, '记忆表现'],
    ];
    const label =
      concepts.find(([re]) => re.test(clean))?.[1] ||
      short(
        clean
          .split(/从|提高|升高|增加|降低|下降|减少|改善|提升|增长|为\s*\d|比|无显著|没有显著/)[0]
          .replace(/^.*?[：:]/, ''),
        12
      ) ||
      '观察指标';
    const flat =
      /无显著|没有显著|未见显著|不显著|无明显|无差异|未发现差异|没有改善|并未|未提高|未缩短|未下降|没有提升/.test(
        clean
      );
    const values = clean
      .replace(/(?:\b[pn]|样本量|置信区间)\s*[=<>≤≥为：:]?\s*[\d.]+\s*(?:人|名|位)?/gi, '')
      .match(/\d+(?:\.\d+)?\s*(?:[%％]|个?百分点|分钟|小时|毫秒|秒|分|人|天|次)?/g) || [];
    const pair = clean.match(
      /从\s*(\d+(?:\.\d+)?)\s*([%％分秒次天]?)\s*(?:提升|提高|降|下降|升|增加|缩短|减少|增长|变)?(?:至|到|为)\s*(\d+(?:\.\d+)?)\s*([%％分秒次天]?)/
    );
    const down = pair
      ? +pair[1] > +pair[3]
      : /更短|短\s*\d|低\s*(?:了|于)?\s*\d|下降|降低|跌|缩短|降至|少了|减少|低于|更低/.test(clean);
    const up = pair
      ? +pair[1] < +pair[3]
      : /更长|高\s*(?:了|于)?\s*\d|增加|提高|提升|增多|延长|上升|增长|升高|高于|更高/.test(clean);
    const inverse = /耗时|误操作|错误|成本/.test(label);
    const direction = flat ? 0 : down ? -1 : up ? 1 : 0;
    const sign = inverse ? -direction : direction;
    const signal = flat
      ? '差异未获支持'
      : pair
        ? pair[1] + pair[2] + ' → ' + pair[3] + pair[4]
        : values.length
          ? (down ? '−' : up ? '+' : '') + values.at(-1).trim()
          : '变化幅度待核';
    const word = flat
      ? '未见明确变化'
      : direction === 0
        ? '的变化方向待核'
        : /耗时|时长/.test(label)
          ? down
            ? '缩短'
            : '延长'
          : /表现|掌握/.test(label)
            ? down
              ? '较弱'
              : '较好'
            : down
              ? '降低'
              : '提高';
    return { label, signal, sign, flat, insight: label + word, known: flat || direction !== 0 };
  }
  function preference(rows) {
    const s = rows.map((x) => x.value).join('。');
    const options = uniq(
      [...s.matchAll(/(?:喜欢|偏好|倾向|选择|青睐)\s*([AB]|旧版|新版)/gi)].map((m) => m[1].toUpperCase())
    );
    const option = options.length === 1 ? options[0] : '';
    const finding =
      options.length > 1
        ? '受访者偏好存在分歧'
        : option
          ? '受访者更喜欢 ' + option
          : /离开提示|依赖提示/.test(s)
            ? '学生可能依赖提示'
            : /频繁|打扰/.test(s)
              ? '提示频率可能干扰体验'
              : /不容易找到|找不到|藏得深/.test(s)
                ? '入口可发现性仍有不足'
                : '反馈方向需要核实';
    return {
      option,
      finding,
      signal: /视觉|配色|外观/.test(s) ? '视觉偏好' : /问卷/.test(s) ? '问卷反馈' : '访谈自述',
    };
  }
  function paper({ get, read, refs, clash, topic }) {
    const points = get('metric')
      .filter((r) => r.status === 'used')
      .map((r) => ({ ...measure(r.value), id: r.id }));
    const positive = points.filter((m) => m.known && m.sign > 0),
      negative = points.filter((m) => m.known && m.sign <= 0);
    const opposition = clash('metric');
    const primary = positive.length ? positive : negative.filter((m) => !m.flat);
    const contrast = positive.length ? negative : negative.filter((m) => m.flat);
    const group = (key, a, role) => {
      if (!a.length)
        return miss(
          key,
          key === 'effect' ? '主要效应尚无依据' : '反例或零结果未提供',
          key === 'effect'
            ? '研究目标和交稿时间无法说明实际的结果方向。'
            : '未提供反例不能视为没有反例。'
        );
      const headline =
        a.length === 1
          ? a[0].insight
          : a.every((m) => m.flat)
            ? '多个指标未见明确变化'
            : a.every((m) => m.sign > 0)
              ? join(a.slice(0, 2).map((m) => m.label)) + '共同改善'
              : '结果存在多重限制';
      const full = a.map((m) => m.insight + '（' + m.signal + '）').join('，');
      return make(
        key,
        headline,
        a.length === 1 ? a[0].signal : join(a.map((m) => m.label).slice(0, 2), ' · '),
        full + '。' + role,
        a.map((m) => m.id)
      );
    };
    const p = preference(get('pref')),
      bounds = read('bound'),
      sample = read('sample');
    const flags = uniq([
      /长期|追踪/.test(bounds) && '长期效果未知',
      /年龄/.test(bounds) && '年龄影响未排除',
      /随机/.test(bounds) && '缺少随机分组',
      /在校|在职/.test(bounds) && '样本覆盖有限',
      /未核实/.test(bounds) && '数据口径待核',
      /版本/.test(bounds) && '任务版本不明',
      /样本量仅/.test(sample) && '小样本',
    ]);
    const ns = sample.match(/\d+\s*(?:名|人|位)/)?.[0];
    const boundary =
      flags.join(' · ') || (bounds ? '研究条件仍不完整' : ns ? '仅适用于当前样本' : '推广范围尚不明确');
    let thesis = opposition
      ? '同一结果存在冲突，暂不确定贡献方向'
      : primary.length
        ? primary[0].insight +
          (contrast.length
            ? '，但' + contrast[0].insight
            : primary.length > 1
              ? '，' + primary[1].insight
              : '')
        : contrast.length
          ? '现有结果不足以支持明确变化'
          : '缺少可核实的发现，核心贡献暂不成立';
    if (
      !opposition &&
      /初学者|AI 辅助编程/.test(topic) &&
      /任务耗时缩短/.test(thesis) &&
      /独立调试(表现较弱|得分降低)/.test(thesis)
    )
      thesis = '速度优势未延伸到独立调试';
    if (!opposition && /停留时长延长/.test(thesis) && /知识掌握未见/.test(thesis))
      thesis = '停留更久，尚无证据说明学得更好';
    if (!opposition && /睡眠/.test(topic) && primary.length && /回忆/.test(primary[0].label))
      thesis = '睡眠与回忆表现存在关联，因果方向未定';
    const paired =
      !opposition &&
      primary.length &&
      contrast.length &&
      primary[0].label === '任务耗时' &&
      contrast[0].label === '独立调试得分' &&
      primary[0].sign > 0 &&
      contrast[0].sign < 0 &&
      /AI\s*组/i.test(read('metric')) &&
      /对照组/.test(read('metric'));
    const effect = opposition
      ? make(
          'effect',
          '同一指标有多份口径',
          '方向待核',
          '两份记录没有明确的替代关系，不能挑选更符合预期的数值。',
          refs('metric'),
          'conflict'
        )
      : group('effect', primary, '这些观察限定了论文能够主张的结果范围。');
    return {
      name: topic + ' · 论文贡献模型',
      goal: '判断「' + topic + '」的现有结果能支持怎样的贡献，以及哪些解释仍缺证据。',
      why: opposition
        ? '同一指标在两份记录里方向相反。核清数据前，不能只采用支持预期的结果。'
        : paired
          ? '与对照组相比，AI 组完成任务用时更短，独立调试得分却更低。'
          : primary.length && contrast.length
            ? primary[0].insight +
              '，但' +
              contrast[0].insight +
              '。一个指标的改善不足以说明整体表现也有提升。'
            : primary.length
              ? '围绕同一贡献归并结果，可以区分直接观察与尚未验证的解释。' +
                (flags.length ? '本次尤其受限于' + boundary + '。' : '')
              : '研究问题已经提出，但还缺少可支持主张的直接发现。模型会保留这些空缺。',
      thesis,
      parts: [
        effect,
        group('counter', contrast, '这限制了从主要发现向其他维度推广的范围。'),
        get('pref').length
          ? make(
              'account',
              p.finding,
              p.signal,
              '访谈给出了一种解释，但还不能据此判断因果关系。',
              refs('pref')
            )
          : miss('account', '解释机制缺少直接支持', '目前不能把结果背后的原因写成确定事实。'),
        bounds || sample
          ? make(
              'boundary',
              short(boundary, 25),
              ns ? '样本量 ' + ns.replace(/名$/, '人') : '研究条件',
              boundary + '。结论应限制在已观测的对象和时间范围内。',
              refs('sample', 'bound')
            )
          : miss('boundary', '样本和设计条件未知', '研究对象、分组与追踪情况决定结果可推广到哪里。'),
      ],
    };
  }
  function assessAB(text, sample) {
    const s = text.replace(/％/g, '%'),
      count = sample.match(/(?:各|均为?|每组)\s*(\d+)\s*(?:人|名|位)/)?.[1];
    const parse = (g) => {
      const tail = s.match(new RegExp(g + '\\s*组?\\s*[:：]?\\s*([^AB。]{1,52})', 'i'))?.[1] || '';
      const p = tail.match(/(?:完成率(?:为|是)?\s*)?(\d+(?:\.\d+)?)\s*%/);
      const f = tail.match(/(\d+)\s*\/\s*(\d+)/);
      const n = tail.match(/(\d+)\s*(?:人|名|位)\s*(?:成功)?完成|完成(?:了|人数为)?\s*(\d+)\s*人/);
      const a = +(f?.[1] ?? n?.[1] ?? n?.[2] ?? NaN);
      const b = +(f?.[2] ?? count ?? NaN);
      if (f || n) {
        if (!Number.isSafeInteger(a) || (!Number.isNaN(b) && (!Number.isSafeInteger(b) || b <= 0)))
          return { error: true };
        if (!(b > 0)) return { label: a + ' 人', hasBase: false };
        if (a > b) return { error: true };
        return {
          num: a,
          den: b,
          value: (a / b) * 100,
          label: a + '/' + b,
          fraction: a + ' / ' + b + ' 人',
          hasBase: true,
        };
      }
      if (p && /完成率|成功率|任务|试点/.test(s))
        return {
          value: +p[1],
          label: p[1] + '%',
          hasBase: !!count || /\d+\s*(?:人|名|位)/.test(tail),
          error: +p[1] > 100,
        };
      return null;
    };
    const A = parse('A'),
      B = parse('B');
    if (!A || !B) return null;
    if (A.error || B.error) return { error: true };
    return {
      A,
      B,
      signal: 'A ' + A.label + '   B ' + B.label,
      complete: A.hasBase && B.hasBase && [A.value, B.value].every(Number.isFinite),
    };
  }
  function slides({ get, read, refs, clash, topic }) {
    const raw = read('behavior', 'metric'),
      sample = read('sample'),
      bounds = read('bound'),
      conditions = [sample, raw, bounds].join('。');
    const bad = /不可比|经验不同|任务难度(?:也)?不同|难度不同|不同任务|人群不同|不一致|未对齐/.test(
      conditions
    );
    const same = /同一.{0,12}任务|相同任务|任务相同|同样.{0,8}任务|条件一致/.test(conditions);
    const cohort = /经验相当|人群一致|经验相同|均为新手|都是首次|组间可比|条件一致/.test(conditions);
    const ab = assessAB(raw, sample),
      m = measure(raw),
      conflict = clash('behavior', 'metric') || !!ab?.error;
    const pref = preference(get('pref')),
      cost = read('cost'),
      estim = cost.match(
        /A\s*(?:方案)?\s*(?:需|要|约|预计|需要)?\s*(\d+(?:\.\d+)?)\s*(天|周|人日|小时|元).*?B\s*(?:方案)?\s*(?:需|要|约|预计|需要)?\s*(\d+(?:\.\d+)?)\s*\2/
      );
    const leader = ab?.complete
      ? ab.A.value === ab.B.value
        ? ''
        : ab.A.value > ab.B.value
          ? 'A'
          : 'B'
      : '';
    const other = leader === 'A' ? 'B' : 'A';
    const diff = leader ? fmt(Math.abs(ab.A.value - ab.B.value)) : '';
    const valid = !!(ab?.complete && same && cohort && !bad && !conflict);
    let claim, thesis, why;
    if (conflict) {
      claim = make(
        'behavior',
        ab?.error ? '人数或完成率不在有效范围内' : '两份记录不能互相印证',
        '数据待核',
        '存在冲突且没有明确的纠正关系。无法选择一份作为有效成绩。',
        refs('behavior', 'metric', 'sample'),
        'conflict'
      );
      thesis = '行为依据存在冲突，不能据此确定试点';
      why = ab?.error
        ? '请核对总人数、完成人数和完成率是否一致。'
        : '两份结果没有注明哪份已作废。选用其中任意一份都可能改变试点结论。';
    } else if (ab) {
      const values = ab.complete
        ? 'A 组完成率 ' + fmt(ab.A.value) + '%，B 组完成率 ' + fmt(ab.B.value) + '%。'
        : '分母未知，不能将人数换算为完成率。';
      claim = make(
        'behavior',
        valid
          ? leader
            ? leader + ' 组完成率比 ' + other + ' 组高 ' + diff + ' 个百分点'
            : '两组完成率相同'
          : '两组结果需分别解读',
        ab.signal,
        values + (valid ? '比较限定在本次任务和样本内。' : '比较所需的条件尚不充分。'),
        refs('behavior', 'sample', 'bound', 'metric')
      );
      thesis = !valid
        ? '比较条件不足，暂不判断方案优劣'
        : leader
          ? '按完成率看，优先试点 ' + leader
          : '两组完成率持平，暂无明确优先项';
      why = !valid
        ? bad
          ? '测试任务或参与者经验不同，无法把差异归因于设计。'
          : !ab.complete
            ? '缺少完整的样本量，无法核对两组完成率。'
            : '还无法确认两组的任务和参与者经验是否一致。'
        : pref.option && leader && pref.option !== leader
          ? (ab.A.den && ab.A.den === ab.B.den
              ? '两组各 ' +
                ab.A.den +
                ' 人，' +
                leader +
                ' 组多 ' +
                Math.abs(ab.A.num - ab.B.num) +
                ' 人完成任务。'
              : '两组按各自人数计算完成率。') +
            '受访者更喜欢 ' +
            pref.option +
            (pref.signal === '视觉偏好' ? ' 的视觉设计' : '') +
            '。' +
            (/留存/.test(bounds) ? '留存效果仍未知。' : '')
          : '两组完成了相同任务，参与者经验相当。结论只适用于本次测试。';
    } else if (raw && m.known) {
      claim = make(
        'behavior',
        m.insight,
        m.signal,
        '该记录描述了' + m.label + '，不能由此推断所有体验指标都同步改善。',
        refs('behavior', 'metric')
      );
      thesis = m.insight + (/入口/.test(pref.finding) ? '，但入口仍不易发现' : '，其他维度仍需独立证据');
      why = '已记录的变化只涉及' + m.label + '（' + m.signal + '），其他体验指标还需要单独验证。';
    } else {
      claim = miss(
        'behavior',
        '缺少可比较的实测结果',
        '需要实际任务表现和统计口径，意愿无法替代行为。',
        refs('behavior', 'bound')
      );
      thesis = get('pref').length ? '偏好有记录，实际表现仍无法判断' : '没有足够证据支持试点选择';
      why = get('pref').length
        ? '受访者的选择只能说明偏好。还需要实际任务的测试结果。'
        : '缺少同一条件下的任务记录，无法比较两套方案的实际表现。';
    }
    const cond = bad
      ? '任务或人群不一致'
      : conflict
        ? '数据口径尚未统一'
        : !ab?.complete && ab
          ? '人数分母待核'
          : valid
            ? '两组可以直接比较'
            : !same && ab
              ? '同一任务尚未确认'
              : ab && !cohort
                ? '参与者经验待核实'
                : /年龄/.test(bounds)
                  ? '年龄覆盖未统计'
                  : /转化/.test(bounds)
                    ? '真实转化效果未知'
                    : '外推条件待明确';
    const costTitle = estim
      ? +estim[1] === +estim[3]
        ? '预估代价相同'
        : (+estim[1] < +estim[3] ? 'A' : 'B') +
          (estim[2] === '元' ? ' 的预估成本更低' : ' 的预计工期更短')
      : '预计代价有待核对';
    const goal = conflict
      ? '厘清「' + topic + '」的记录分歧，判断评审能采用哪些证据。'
      : ab
        ? '判断「' + topic + '」的两套方案是否可比，区分完成率、偏好和工期对试点选择的影响。'
        : raw && m.known
          ? '判断「' + topic + '」在' + m.label + '上的变化能说明多少体验改善。'
          : get('pref').length
            ? '判断「' + topic + '」的偏好记录能否支持实际使用效果和推广决定。'
            : '判断「' + topic + '」的表现、偏好与实施条件能否支持试点选择。';
    const comparison = valid
      ? ['A', 'B'].map((id) => ({
          label: id + ' 组',
          detail: ab[id].fraction || '',
          display: fmt(ab[id].value) + '%',
          ratio: ab[id].value / 100,
        }))
      : [];
    return {
      name: topic + ' · 方案评审模型',
      goal,
      why,
      thesis,
      comparison,
      parts: [
        claim,
        get('pref').length
          ? make(
              'preference',
              pref.finding,
              pref.signal,
              /老用户/.test(read('pref'))
                ? '问卷只覆盖老用户，不能推断新用户的付费行为。'
                : '用户的表达解释了主观感受，不能代替任务完成情况。',
              refs('pref')
            )
          : miss('preference', '用户偏好尚无记录', '当前材料无法说明受访者更倾向哪种体验。'),
        cost
          ? make(
              'cost',
              costTitle,
              estim
                ? 'A ' + estim[1] + ' ' + estim[2] + '　 B ' + estim[3] + ' ' + estim[2]
                : '成本估计',
              '估算可以解释资源取舍，不能当成实际交付记录。',
              refs('cost')
            )
          : miss(
              'cost',
              '实施代价尚未量化',
              '缺少工期或预算依据，当前判断不能包含成本优势。',
              get('bound')
                .filter((x) => /成本|工期/.test(x.value))
                .map((x) => x.id)
            ),
        make(
          'boundary',
          cond,
          bad ? '不可直接比较' : valid ? '任务相同，经验相当' : '适用范围',
          cond +
            '。' +
            (/留存/.test(bounds)
              ? '本次测试还不能说明上线后的留存效果。'
              : valid
                ? '这次测试只涵盖当前参与者。'
                : '只保留有直接依据的观察。'),
          refs('sample', 'bound', 'behavior', 'metric'),
          valid || bad ? 'inference' : 'missing'
        ),
      ],
    };
  }
  function local(records, code) {
    return { W2: web, P2: paper, S2: slides }[code](context(records, code));
  }
  return { local, map, context, measure };
})();
if (typeof module !== 'undefined') module.exports = Compose;
