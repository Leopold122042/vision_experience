const Suite = (() => {
  const [M, V, H] =
    typeof module === 'undefined'
      ? [Studio, Visual, Handoff]
      : [
          require('../skills/model-text/model.js'),
          require('../skills/model-visual/render.js'),
          require('../skills/model-text/handoff.js'),
        ];
  const assert = (cond, message) => {
    if (!cond) throw Error(message);
  };
  const textFor = (d, c, i) => d.cases[c][i][1] || d.methods[c].task.situation;
  function expected(c, i, r) {
    const s = r.thesis + ' ' + r.parts.map((p) => p.insight + ' ' + p.signal).join(' ');
    const rules = {
      W2: [/试用/, /预约/, /志愿|报名/, /分歧|冲突|主次|争夺|未决|不一致/, /联系/, /待|明确|未知|缺/],
      S2: [
        /A.*试点|试点.*A|A.*优先/,
        /不宜|不足|不可|不判断|无法|不一致/,
        /冲突|存疑|矛盾|口径|不能互相/,
        /无法|不足|缺|未知/,
        /耗时|查找/,
        /缺|不足|没有|待|不能|无法/,
      ],
      P2: [
        /调试/,
        /知识|学习|学得/,
        /完成率|操作|可用性/,
        /因果|随机|年龄/,
        /冲突|矛盾|口径|待核/,
        /缺|不足|没有|待|不能|无法/,
      ],
    };
    assert(rules[c][i].test(s), '不满足该情景的语义检查');
    if (i === 0) {
      const reject = { W2: /采购|预约咨询|便宜|60%/, P2: /45%|80%/, S2: /12 人完成|16 人完成|40%|95%/ };
      assert(!reject[c].test(s), '使用了排除的旧值或助手猜测');
    }
    if (c === 'S2' && [1, 2, 3, 5].includes(i))
      assert(!/优先试点 [AB]|更适合优先试点|优先选择 [AB]/.test(r.thesis), '不应判断赢家');
  }
  function run(data) {
    const report = [];
    function test(name, fn) {
      try {
        fn();
        report.push({ name, pass: true });
      } catch (e) {
        report.push({ name, pass: false, error: e.message });
      }
    }
    const input = (c, i = 0) => textFor(data, c, i);
    const gen = (c, v) => M.build(data, c, v);
    const part = (m, k) => m.parts.find((a) => a.key === k);
    for (const c of ['S2', 'P2', 'W2']) {
      data.cases[c].forEach(([name], i) =>
        test(c + ' · ' + name, () => {
          const raw = input(c, i),
            m = gen(c, raw);
          assert(m.method.id === c && m.method.source.id === data.blueprints[c].source, '经验未匹配');
          assert(m.name.includes('模型') && m.goal && m.why && m.thesis, '缺少名称、目标或解释');
          assert(
            m.parts.every(
              (p) =>
                p.role &&
                p.meaning &&
                p.basis.fragment &&
                p.refs.every((id) => m.records.some((r) => r.id === id && r.status !== 'excluded'))
            ),
            '追溯链不完整'
          );
          assert(
            m.edges.every((e) => e.to === 'core' && !/precedes|next|step/.test(e.type)),
            '出现顺序关系'
          );
          assert(
            !m.records.some(
              (r) => r.text.length > 18 && m.parts.some((p) => p.insight.includes(r.text))
            ),
            '图中存在原文复刻'
          );
          for (const [small, exp] of [
            [false, false],
            [true, false],
            [false, true],
          ]) {
            const svg = V.svg(M.publish(m), { width: small ? 360 : 900, standalone: exp });
            assert(
              m.nodes.every((n) => svg.includes('data-id="' + n.id + '"')),
              '图形缺少组成项'
            );
            assert(!svg.includes('<script'), '图形未转义');
          }
          expected(c, i, m);
        })
      );
    }
    test('按分母换算，人数多的一方未必完成率更高', () => {
      const m = gen('S2', '我想对比两个注册页。A组 15/30，B组 10/15。两组经验相当，同一任务。');
      assert(
        m.thesis.includes('优先试点 B') && part(m, 'behavior').insight.includes('16.7'),
        '错误使用分子排序'
      );
    });
    test('单独更正 A 组，不覆盖另一组', () => {
      const m = gen(
        'S2',
        '我：两个推荐页做同一任务。两组各20人。两组经验相当。A组18人完成，B组13人完成。\n我：A组数据错了，更正为A组15人完成。'
      );
      assert(part(m, 'behavior').insight.includes('10 个百分点'), '更正未落到对应组');
    });
    test('睡眠实验保留分钟单位及零结果', () => {
      const m = gen(
        'P2',
        '我在研究运动干预对睡眠质量的影响。图1：运动组的入睡时间平均缩短了20分钟。图2：睡眠总时长无显著差异。样本量 30 人。'
      );
      assert(
        part(m, 'effect').signal.includes('20分钟') && part(m, 'counter').insight.includes('未见'),
        '指标单位或零结果丢失'
      );
    });
    test('新行业输入不会复用预设内容', () => {
      const m = gen(
        'W2',
        '我想在两天内给一家宠物医院做个官网，面向本地养宠家庭，希望访客预约挂号。我们有几张医院环境照片和医生介绍。不做网上支付。'
      );
      assert(
        m.name.startsWith('宠物医院') &&
          m.thesis.includes('预约挂号') &&
          part(m, 'proof').insight.includes('照片') &&
          !m.thesis.includes('试用'),
        '新行业的对象、入口或素材错误'
      );
    });
    test('同一分母下翻转实测人数', () => {
      const m = gen('S2', input('S2').replaceAll('18 人完成', '11 人完成'));
      assert(
        /优先试点 B/.test(m.thesis) && part(m, 'behavior').insight.includes('15 个百分点'),
        '人数未重算'
      );
    });
    test('删除分母后撤回推荐', () =>
      assert(
        !gen('S2', input('S2').replace('两组各 20 人', '未说明组数')).thesis.includes('优先试点'),
        '分母检查失效'
      ));
    test('助手猜测、闲聊和重复不改变主张', () => {
      const a = gen('P2', input('P2')),
        b = gen(
          'P2',
          input('P2') +
            '\n助手：图 1：AI 组时间增加 90%。\n用户：今晚要去聚餐。图 2：AI 组独立调试得分比对照组低 15%。'
        );
      assert(a.thesis === b.thesis, '噪声改变判断');
    });
    test('调试方向反转', () =>
      assert(
        !gen('P2', input('P2').replace('低 15%', '高 8%')).thesis.includes('未延伸'),
        '保留了旧结论'
      ));
    test('页面主动作连带改变验证信号', () => {
      const m = gen('W2', input('W2').replaceAll('免费试用', '预约观展'));
      assert(m.thesis.includes('预约') && part(m, 'check').insight.includes('提交'), '入口与成效脱节');
    });
    test('手动排除原句后重算', () => {
      const m = gen('P2', input('P2')),
        ids = part(m, 'counter').refs;
      assert(!M.build(data, 'P2', input('P2'), ids).thesis.includes('独立调试'), '未撤回原发现');
    });
    test('同一对话切换方法后组成关系改变', () =>
      assert(gen('P2', input('S2')).parts[0].key !== gen('S2', input('S2')).parts[0].key, '方法未切换'));
    test('拒绝错配或局部经验卡', () => {
      let caught = 0;
      for (const pair of [
        { task: data.methods.W2.task, method: data.methods.S2.method },
        { ...data.methods.W2, method: { ...data.methods.W2.method, scope: 'supplement' } },
      ]) {
        try {
          H.parse(JSON.stringify(pair), data);
        } catch {
          caught++;
        }
      }
      assert(caught === 2, '卡片校验失效');
    });
    test('请求只带入所选方法和有效材料', () => {
      const p = M.prepare(data, 'S2', input('S2')),
        q = M.request(data, p, 'test');
      assert(
        q.messages[0].content.includes(p.method.source.id) &&
          !q.messages[0].content.includes(data.methods.P2.method.name),
        '方法上下文错配'
      );
      const user = q.messages[1].content;
      assert(
        !/留存能提升|40%|会议室|午饭|12 人完成/.test(user) && user.includes('18 人完成'),
        '剔除信息进入接口'
      );
    });
    test('拒绝无效引用、虚构数字或重复组成', () => {
      const p = M.prepare(data, 'P2', input('P2'));
      for (const change of [
        (x) => (x.parts[0].refs = ['E888']),
        (x) => (x.thesis = '上升 999%'),
        (x) => (x.parts[1] = x.parts[0]),
      ]) {
        const x = structuredClone(p.draft);
        change(x);
        let blocked = false;
        try {
          M.finalize(p, x);
        } catch {
          blocked = true;
        }
        assert(blocked, '非法结果通过检查');
      }
    });
    return report;
  }
  return { run, expected, textFor };
})();
if (typeof module !== 'undefined') module.exports = Suite;
