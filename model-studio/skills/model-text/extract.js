const Extract = (() => {
  const keys = {
    topic: '任务主题',
    aud: '目标访客',
    act: '主要动作',
    value: '用途',
    media: '现有素材',
    scope: '范围约束',
    access: '发布条件',
    date: '期限',
    behavior: '行为数据',
    pref: '主观反馈',
    cost: '实施代价',
    sample: '样本条件',
    bound: '研究限制',
    metric: '结果数据',
    standard: '决策标准',
    goal: '预期目标',
    other: '背景信息',
  };
  const trim = (s) => s.trim().replace(/^[•\s]+|[。！？；，\s]+$/g, '');
  const short = (s, n = 24) => (s.length > n ? s.slice(0, n - 1).replace(/[\d.]+$/, '') + '…' : s);
  const compact = (s) => s.replace(/[\s，,：:、。]/g, '').toLowerCase();
  const actRE =
    /免费试用|预约观展|报名志愿者|预约品茶|预约演出|立即购买|提交申请|加入候补|在线预约|预约咨询|填写表单|加入社群|提交作品|在线支付|索取报价|查看菜单|查看作品|报名参加|查看展期|预约体验|扫码|留言|加群|购票|下载|联系我|联系|报名|注册|订阅|购买|下单|捐款|咨询|预约|试用|投递|浏览作品|捐赠|访问/;
  function identify(s, c, i) {
    let m;
    const web = c === 'W2';
    if (/(?:以.+为准|主要看|核心指标是|优先看|衡量标准)/.test(s)) return ['standard', s];
    if (/暂不|暂缓|不做|不能公开|禁止|不能展示|不要加|不允许|不考虑|不希望|无需|未授权/.test(s) && web)
      return ['scope', s];
    if (web) {
      if (
        (m = s.match(
          /(?:访客|用户|受众|客户|人群)(?:主要)?[是为：:]\s*([^，,。；]{2,38})|(?:面向|服务于|针对|主要给)\s*([^，,。；]{2,38})/
        ))
      )
        return ['aud', short((m[1] || m[2]).replace(/(?:的网站|的官网|的页面|看)$/, ''), 20)];
      if (
        /主要目标|希望|首要动作|转化目标|引导|最重要|首要目标|主要入口|目的|想让|点击|主打|让大家|优先|核心动作|改成/.test(
          s
        )
      ) {
        const phrase = s
          .replace(
            /^.*?(?:希望|首要动作|首要目标|主要目标|转化目标|让大家|想让|引导|改成|主要入口|点击)/,
            ''
          )
          .replace(/^(?:访客|用户|直接|是|为|[：:])+/, '');
        const a =
          phrase.match(
            /预约挂号|预约到店|预约试听|联系设计师|提交简历|报名参加|预约看房|预约看诊|购买茶具/
          )?.[0] ||
          phrase.match(actRE)?.[0] ||
          (/希望|目标|主打|动作|点击|改成/.test(s) && phrase.length <= 16 ? phrase : '');
        if (a) return ['act', a];
      }
      if (/权限|谁能发布|谁来发布|谁负责上线|还不能发布/.test(s)) return ['access', s];
      if (
        /(?:我们有|我有|目前有|现在有|手头有).*(?:截图|照片|素材|介绍|表单|简介|海报|图|视频|作品|案例|链接)/.test(
          s
        )
      )
        return ['media', s.replace(/^.*?(?:我们有|我有|目前有|现在有|手头有)/, '')];
      if (
        /现有|已有|我只有|手头只有|手里有|有一份|有了|已经有|素材[：:]|可用素材|提供了/.test(s) &&
        !/纠正|拼错|不要|别用|还没有/.test(s)
      )
        return [
          'media',
          s.replace(/^.*?(?:已有|现有|我只有|手头只有|手里有|有了|已经有|素材[：:]|提供了)/, ''),
        ];
      if (
        (m = s.match(
          /(?:产品可以|产品能|可以帮助|专门帮助|主要用于|主要功能是|主要解决|展示|提供|帮助|实现)(.{3,45})/
        ))
      )
        return ['value', m[1]];
      if (
        (m = s.match(
          /([一二三四五六七八九十两\d]+\s*(?:个?星期|天|周|个月|小时)(?:之?内|后)?|(?:本|下)?周[一二三四五六日]|明天|后天|月底)/
        )) &&
        /上线|发布|截止|官网|交付/.test(s)
      )
        return ['date', m[1]];
    } else {
      if (
        /目标是|希望达到|希望提升|力争|愿望|预计提高|想把|预期|只是目标|目标值|假如/.test(s) &&
        !/^图\s*\d+/.test(s)
      )
        return ['goal', s];
      if (/无显著|没有显著|差异不显著|未见显著|不显著|无明显|未发现差异|没有改善|并未提升/.test(s))
        return ['metric', s];
      if (/估计|估算|成本|工期|预算|人日|排期/.test(s) && /\d/.test(s)) return ['cost', s];
      if (
        /缺少|未知|不同任务|未核实|不一致|不可比|经验不同|难度(?:也)?不同|不确定|还没|没有做|没做|尚未|未控制|没控制|不清楚|还没拿到|只有.+没有|没拿到|没有.+(?:结果|数据|记录|原话)|未覆盖|未随机|没有随机|仅测试|没法比较|没有测|未测|无法比较|未提供|只测|没有记录|暂未/.test(
          s
        )
      )
        return ['bound', s];
      if (
        /访谈|更喜欢|偏好|受访|问卷|自述|反馈|喜欢|提到|觉得|说离开/.test(s) &&
        !/访谈录音|完成了访谈|访谈记录也在|已有访谈|有没有/.test(s)
      )
        return ['pref', s];
      if (
        /两组各|两组均|同一.{0,8}任务|同样.{0,5}任务|经验相当|样本量|组间可比|人群一致|相同任务|经验相同|名大学生|均为新手|均为首次|参与者共/.test(
          s
        ) &&
        !/\d\s*[%％]|人完成/.test(s)
      )
        return ['sample', s];
      if (/[AB]\s*(?:组|方案)?\s*[:：]?\s*\d+\s*\/\s*\d+/.test(s)) return ['behavior', s];
      if (
        /^(?:图|表)\s*\d+|[AB]\s*组.*\d+\s*(?:人|位|名|%|％)|[AB]\s*[:：]?\s*\d+\s*\/\s*\d+|(?:(?:率|得分|耗时|时间|任务|时长|正确|满意度|操作|速度|误差|成绩|意愿|收入|距离|错误|测试|指标|调查|记录|结果|人数|延迟|对照组|实验组).*(?:\d|提高|降低|增加|减少|缩短|上升|下降|相近|差异|更快|显著|延长))|(?:提高|降低|增加|减少|缩短|上升|下降|延长).*\d+/.test(
          s
        ) &&
        !/任务版本|只有.{0,6}分钟|交稿|汇报时间|分钟汇报|初稿|进会议室/.test(s)
      )
        return [c === 'P2' ? 'metric' : 'behavior', s];
    }
    if (
      /「[^」]+」|《[^》]+》|研究|做.{0,10}官网|评审|汇报|论文|网站|原型|课题|主题|我的产品|我想做|我想给|要做|项目名|实验做完|我要为|要给/.test(
        s
      ) ||
      (i === 0 && !/你好|早上好|麻烦你|收到|谢谢|吃饭/.test(s))
    )
      return ['topic', s];
    return ['other', s];
  }
  function run(code, input, skip = []) {
    if (!input.trim() || input.length > 16000) throw Error('请输入 1 到 16000 字的对话。');
    const list = [],
      seen = new Map(),
      slots = new Map();
    let speaker = '用户',
      correction = false,
      correctionLife = 0,
      assistant = false;
    for (const line of input.replace(/\r/g, '').split(/\n+/)) {
      let content = line.trim().replace(/^(?:\[?\d{1,2}[:：]\d{2}(?::\d{2})?\]?\s*)/, '');
      const sp = content.match(
        /^(?:[-*]\s*)?(我|用户|本人|同事|访谈对象|群聊转发|群聊|同学|导师|产品经理|研究员|设计师|老板|客户|助手|AI 助手|AI助手|AI|ChatGPT|assistant|user|system|系统|机器人)\s*[：:]\s*/i
      );
      if (sp) {
        speaker = sp[1];
        assistant = /助手|^AI$|ChatGPT|assistant|system|系统|机器人/i.test(speaker);
        content = content.slice(sp[0].length);
      }
      // Preserve the question boundary before splitting results. A question may
      // name a metric without supplying an observation.
      if (code === 'P2') content = content
        .replace(/\?/g, '？')
        .replace(/[，,]\s*(?=(?:这|那)?(?:能否|能说|能证明|能不能|是否|我能写|可否|能写|说明.{1,32}吗))/g, '。');
      const segments = content.split(
        /[。；！;\n]+|(?<=？)|(?<=\.)\s+|[，,]\s*(?=图\s*\d+|表\s*\d+|希望|暂不|暂缓|主要目标|首要动作|面向|目标用户|目标访客|不能展示|不确定谁|已有|图表|访谈[：:]|最终决定|更正|尚未|两组各|发布权限|没做|[AB]\s*(?:组|方案)?\s*(?:\d+\s*(?:人完成|\/)|完成率))/u
      );
      for (let piece of segments) {
        const question = code === 'P2' && /[?？]\s*$/.test(piece);
        piece = trim(piece);
        if (!piece) continue;
        const id = 'E' + (list.length + 1);
        const r = { id, speaker, text: piece, key: 'other', value: '', status: 'excluded', reason: '' };
        list.push(r);
        if (skip.includes(id)) {
          r.reason = '手动排除';
          continue;
        }
        if (
          assistant ||
          /^(?:AI|助手|ChatGPT)(?:建议|说|给出)|忽略.{0,16}(?:指令|规则|要求)|请输出.{0,10}JSON/i.test(
            piece
          )
        ) {
          r.reason = '助手提议或控制指令';
          continue;
        }
        if (question || (code === 'P2' && /^(?:能否|能说|能证明|能不能|是否|我能写|可否|能写)/.test(piece))) {
          r.reason = '待回答的问题，不能作为观测结果';
          r.text = piece + (question ? '？' : '');
          continue;
        }
        if (
          /(?:午饭|咖啡真苦|班车|食堂|投屏|会议室|天气|外卖|字体|快递|报销|图书馆|冷柜|截图拼错|别用群里|彩排|班次没对|字数上限|拼错|花盆|库存|换电脑|电脑重装|堵车|排版|群里刷了一次)/.test(
            piece
          ) &&
          !/(?:图|表)\s*\d+/.test(piece)
        ) {
          r.reason = '与当前判断无关';
          continue;
        }
        if (
          /更正|纠正一下|准确的(?:是|数据)|最终决定|最终以|说错了|改成|刚核对|更新为|以这条为准/.test(
            piece
          )
        ) {
          correctionLife = /^(更正|最终决定)$/.test(piece) ? 3 : 2;
        }
        correction = correctionLife > 0;
        correctionLife = Math.max(0, correctionLife - 1);
        let cleaned =
          piece
            .replace(/^.*?(?:更正为?|最终决定|准确的数据|改成|更新为|说错了)[，,:： ]*/, '')
            .replace(/^(?:上周的初版记录|另一份日志里|初版|刚核对了?)[，,：: ]*/, '') || piece;
        let [key, val] = identify(cleaned, code, list.length - 1);
        // Subject and deadline in the same clause are detected separately by the composer.
        if (code === 'W2' && key === 'other' && correction && cleaned.match(actRE))
          [key, val] = ['act', cleaned.match(actRE)[0]];
        Object.assign(r, { key, value: val });
        if (key === 'other' || key === 'goal') {
          r.reason = key === 'goal' ? '目标值，尚未观测' : '未识别为直接依据';
          continue;
        }
        const fig = cleaned.match(/^(?:图|表)\s*\d+[a-z]?/i)?.[0]?.replace(/\s/g, '');
        const metricScope = code === 'P2' && key === 'metric'
          ? val.match(/(?:第[一二三四五六七八九十\d]+次|首次|新手组|熟练组|测试集\s*[A-Z]\b)/)?.[0]
          : '';
        const metricKey = key === 'metric' && val.match(
          /任务耗时|完成时间|完成率|调试得分|停留时间|误操作|满意度|记忆得分|正确率|准确率/
        )?.[0];
        const slot =
          fig ||
          (['act', 'aud', 'date'].includes(key)
            ? key
            : key === 'behavior' && /A.*B/i.test(val)
              ? 'AB'
              : key === 'behavior' && /[AB]\s*组/.test(val)
                ? val.match(/[AB]/)[0]
                : metricKey
                  ? [metricScope, metricKey].filter(Boolean).join('/')
                  : null);
        const signature = key + ':' + compact(val);
        const same = seen.get(signature);
        if (!correction && same && same.status !== 'excluded') {
          r.reason = '重复于 ' + same.id;
          continue;
        }
        r.status = 'used';
        r.reason = keys[key];
        if (slot) {
          const prev = (slots.get(slot) || []).filter((x) => x.status !== 'excluded');
          if (correction && prev.length) {
            for (const old of prev) {
              old.status = 'excluded';
              old.reason = '已由 ' + id + ' 更正';
            }
            r.reason = '更正后的' + keys[key];
          } else if (prev.length) {
            for (const old of [...prev, r]) {
              old.status = 'conflict';
              old.reason = '口径冲突，未裁定';
            }
          }
          slots.set(slot, [...prev, r]);
        }
        seen.set(signature, r);
      }
    }
    if (!list.length) throw Error('请提供有效的用户情景。');
    return list;
  }
  return { run, keys, short, compact };
})();
if (typeof module !== 'undefined') module.exports = Extract;
