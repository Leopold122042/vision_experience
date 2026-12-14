/* No model imports. The sole data input is a visiontree.text/1 document. */
const Visual = (() => {
  const theme =
    typeof module === 'undefined'
      ? VT_THEME
      : require('node:fs').readFileSync(require('node:path').join(__dirname, 'theme.css'), 'utf8');
  const esc = (s) =>
    String(s ?? '')
      .replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, '')
      .replace(
        /[<>&"']/g,
        (k) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[k]
      );
  const groups = {
    S2: ['behavior', 'preference', 'cost', 'boundary'],
    P2: ['effect', 'counter', 'account', 'boundary'],
    W2: ['audience', 'value', 'action', 'proof', 'scope', 'check'],
  };
  function check(doc) {
    const fail = () => {
      throw Error('模型文本不完整或格式有误，请从文本生成器重新导出。');
    };
    const str = (s, n = 500) => typeof s === 'string' && s.trim() && s.length <= n;
    if (
      doc?.format !== 'visiontree.text/1' ||
      typeof doc.method !== 'string' ||
      !Object.hasOwn(groups, doc.method) ||
      !Array.isArray(doc.parts)
    )
      fail();
    if (![doc.name, doc.why, doc.goal, doc.citation, doc.material, doc.question].every((v) => str(v)))
      fail();
    if (doc.parts.length !== groups[doc.method].length || doc.center?.key !== 'core') fail();
    for (const [i, p] of [doc.center, ...doc.parts].entries()) {
      if (
        ![p?.insight, p?.label, p?.role, p?.meaning].every((v) => str(v)) ||
        !str(p.label, 16) ||
        !str(p.insight, 100)
      )
        fail();
      if (p.editLabel !== '' && !str(p.editLabel, 12)) fail();
      if (!i) continue;
      if (
        p.key !== groups[doc.method][i - 1] ||
        !(p.signal === '' || str(p.signal, 80)) ||
        !str(p.relationLabel, 8) ||
        !str(p.statusLabel, 8)
      )
        fail();
      if (!['inference', 'suggestion', 'conflict', 'missing'].includes(p.state)) fail();
      if (
        !Array.isArray(p.metrics) ||
        (p.metrics.length &&
          !(p.key === 'behavior' && p.state === 'inference' && p.metrics.length === 2))
      )
        fail();
      for (const v of p.metrics) {
        if (
          !Number.isFinite(v.ratio) ||
          v.ratio < 0 ||
          v.ratio > 1 ||
          !str(v.label, 8) ||
          !str(v.display, 12) ||
          typeof v.detail !== 'string' ||
          v.detail.length > 48
        )
          fail();
      }
    }
    return doc;
  }
  // Keep the same lines in the browser, CLI, and downloaded image, including long identifiers.
  function wrap(value, width, em, balance = false) {
    const units = (s) =>
      Array.from(s).reduce(
        (total, c) =>
          total +
          (/[\u0300-\u036f\ufe0f]/u.test(c)
            ? 0
            : /[.,;: /!|ilI'’]/.test(c)
              ? 0.36
              : /[MW@%]/.test(c)
                ? 0.98
                : /[a-z0-9]/.test(c)
                  ? 0.62
                  : /[A-Z]/.test(c)
                    ? 0.76
                    : /[\x20-\x7f]/.test(c)
                      ? 0.67
                      : 1.01),
        0
      );
    const max = (width - 3) / em;
    const out = [];
    for (const para of value.trim().split(/[\r\n]+/)) {
      let line = '',
        count = 0;
      const flush = () => {
        if (line.trim()) out.push(line.trim());
        line = '';
        count = 0;
      };
      for (const token of para.match(/[a-zA-Z0-9]+(?:[/.][a-zA-Z0-9]+)*%?|./gu) || []) {
        const batch = units(token) > max ? Array.from(token) : [token];
        for (const chunk of batch) {
          const size = units(chunk);
          if (line && count + size > max) {
            let tail = '';
            if (/^[，。、：；？！）」】”]/.test(chunk) || /[「（“【]$/.test(line)) {
              tail = line.match(/(?:[A-Za-z0-9.]+%?|.)$/u)?.[0] || '';
              if (units(tail + chunk) > max) tail = '';
              line = line.slice(0, line.length - tail.length);
            }
            flush();
            line = tail;
            count = units(tail);
          }
          if (!line && !chunk.trim()) continue;
          line += chunk;
          count += size;
        }
      }
      flush();
    }
    if (balance && out.length === 2 && !/[\r\n]/.test(value)) {
      // Prefer balanced lines and avoid cutting quoted phrases or Latin words.
      const tokens = Array.from(value.trim());
      let best = Infinity;
      for (let i = 1; i < tokens.length; i++) {
        const a = tokens.slice(0, i).join('').trim(),
          b = tokens.slice(i).join('').trim();
        if (
          !a ||
          !b ||
          units(a) > max ||
          units(b) > max ||
          /[「（“【]$/.test(a) ||
          /^[，。！？、：；）」】”]/.test(b)
        )
          continue;
        if (/[a-z0-9]/i.test(tokens[i - 1]) && /[a-z0-9]/i.test(tokens[i])) continue;
        const score =
          Math.abs(units(a) - units(b)) +
          (/「[^」]*$/.test(a) ? 14 : 0) -
          (/[，。、：；]/.test(a.at(-1)) ? 6 : 0) -
          (/^[「（]/.test(b) ? 3 : 0);
        if (score < best) {
          best = score;
          out[0] = a;
          out[1] = b;
        }
      }
    }
    return out;
  }
  const box = (x, y, w, h, cls, r = 0) =>
    `<rect class="${cls}" x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}"/>`;
  const line = (d, cls = 'line') => `<path class="${cls}" d="${d}"/>`;
  const dot = (x, y) => `<circle class="joint" cx="${x}" cy="${y}" r="3.25"/>`;
  function svg(doc, { width = 940, standalone = true, selected = '' } = {}) {
    const d = check(doc),
      parts = d.parts,
      core = d.center;
    if (!Number.isFinite(width)) throw Error('画布宽度无效');
    const w = Math.min(1200, Math.max(300, Math.floor(width))),
      narrow = w < 630;
    const gutter = standalone ? (narrow ? 17 : 44) : narrow ? 8 : 12,
      left = gutter,
      right = w - gutter,
      span = right - left;
    const styles = {
      title: narrow ? [23, 34] : [28, 40],
      measure: narrow ? [22, 30] : [26, 35],
      lead: narrow ? [16, 24] : [17, 26],
      body: [14, 23],
      small: [13, 21],
      micro: [12, 20],
    };
    const text = (s, x, y, space, cls, anchor = 'start') => {
      const [em, lh] = styles[cls.split(' ')[0]];
      const rows = wrap(s, space, em, cls === 'title' || cls === 'lead');
      return {
        h: lh * rows.length,
        shape: rows
          .map(
            (row, i) =>
              `<text x="${x}" y="${y + i * lh + Math.round(lh * 0.5 + em * 0.35)}" text-anchor="${anchor}" class="${cls}">${esc(row)}</text>`
          )
          .join(''),
      };
    };
    const flag = (p) =>
      [p.label, p.state === 'missing' || p.state === 'conflict' ? p.statusLabel : '', p.editLabel]
        .filter(Boolean)
        .join('  ·  ');
    const shade = (p) => (p.state === 'conflict' ? 'warning' : 'muted');
    const target = (p, x, y, b, h, body) => {
      const action = standalone
        ? ''
        : ` role="button" tabindex="0" aria-pressed="${selected === p.key}"`;
      const label = esc(p.label + '，' + p.insight);
      return `<g data-id="${p.key}"${action} aria-label="${label}"><title>${label}</title>${standalone ? '' : box(x, y, b, h, 'target', 7)}${body}</g>`;
    };
    const paperFigure = (p) =>
      d.method === 'P2' &&
      ['effect', 'counter'].includes(p.key) &&
      p.state === 'inference' &&
      p.signal.length <= 12;
    const rule = (y) => line(`M${left} ${y + 0.5}H${right}`);
    let y = standalone ? (narrow ? 22 : 34) : 6,
      out = '';
    function add(s, cls, after = 0) {
      const t = text(s, left, y, span, cls);
      out += t.shape;
      y += t.h + after;
    }
    add(d.name + (core.editLabel ? '  ·  ' + core.editLabel : ''), 'small muted', 7);
    const headline = text(core.insight, left, y, span, 'title');
    out += target(core, left - 6, y - 3, span + 12, headline.h + 6, headline.shape);
    y += headline.h + 8;
    add(d.why, 'body muted', narrow ? 19 : 24);
    function comparison(p) {
      out += rule(y);
      const start = y;
      y += 17;
      const title = text(flag(p), left, y, span, 'small muted');
      let body = title.shape;
      y += title.h + 5;
      const diff = text(p.insight, left, y, span, 'lead');
      body += diff.shape;
      y += diff.h + 13;
      for (const metric of p.metrics) {
        const small = narrow || span < 600,
          amountWidth = small ? 78 : 112;
        const labelWidth = small ? 62 : 76;
        const label = text(metric.label, left, y, labelWidth - 5, 'body medium');
        const value = text(metric.display, right, y - 4, amountWidth, 'lead', 'end');
        const detail = text(
          metric.detail,
          small ? left : right - amountWidth,
          y + (small ? label.h : 0),
          small ? span : 142,
          'small muted',
          small ? 'start' : 'end'
        );
        const trackWidth = span - labelWidth - amountWidth - (small ? 0 : 160);
        const barY = y + 7;
        body +=
          label.shape +
          value.shape +
          detail.shape +
          box(left + labelWidth, barY, trackWidth, 9, 'track', 4.5) +
          box(left + labelWidth, barY, Math.round(trackWidth * metric.ratio * 10) / 10, 9, 'bar', 4.5);
        y += Math.max(label.h + (small ? detail.h : 0), value.h, detail.h) + 10;
      }
      y += 6;
      out += target(p, left - 6, start + 2, span + 12, y - start - 4, body);
    }
    // A shared fork groups the findings under their claim. It never encodes a sequence.
    function fork(items) {
      const count = items.length,
        gap = 18;
      const cell = Math.floor((span - gap * (count - 1)) / count);
      const centers = items.map((_, i) => left + i * (cell + gap) + cell / 2);
      const mid = w / 2;
      out += line(
        `M${mid} ${y}v14M${centers[0]} ${y + 29}v-8q0-7 7-7H${centers.at(-1) - 7}q7 0 7 7v8` +
          (count === 3 ? `M${centers[1]} ${y + 14}v15` : ''),
        'branch'
      );
      out += dot(mid, y) + centers.map((cx) => dot(cx, y + 29)).join('');
      y += 38;
      const cells = items.map((p, i) => {
        const cx = centers[i],
          width = cell - 10;
        const a = text(flag(p), cx, y + 6, width, 'small ' + shade(p), 'middle');
        const b = text(p.insight, cx, y + 11 + a.h, width, 'lead', 'middle');
        const c = text(
          p.signal,
          cx,
          y + 16 + a.h + b.h,
          width,
          paperFigure(p) ? 'measure' : 'small muted',
          'middle'
        );
        return { p, cx, h: 24 + a.h + b.h + c.h, shapes: a.shape + b.shape + c.shape };
      });
      const max = Math.max(...cells.map((c) => c.h));
      for (const c of cells) out += target(c.p, c.cx - cell / 2, y, cell, max, c.shapes);
      y += max + 18;
    }
    function rows(items, joined = false) {
      const x = left + (joined ? 23 : 0),
        available = right - x;
      const column = Math.min(178, Math.floor(available * 0.23)),
        signalWidth = Math.min(260, Math.floor(available * 0.29));
      let prev = null;
      for (const p of items) {
        const top = y,
          center = narrow ? y + 24 : y + 31;
        if (joined) {
          out += line(`M${left + 4} ${prev ?? top}V${center}h11`, 'branch') + dot(left + 4, center);
          prev = center;
        }
        out += line(`M${x} ${top + 0.5}H${right}`);
        let content = '';
        if (narrow) {
          y += 13;
          if (paperFigure(p)) {
            const sw = Math.min(available * 0.39, 120);
            const a = text(flag(p), x, y, available - sw - 8, 'small ' + shade(p));
            const b = text(p.insight, x, y + a.h + 3, available - sw - 8, 'lead');
            const c = text(p.signal, right, y + 8, sw, 'measure', 'end');
            content = a.shape + b.shape + c.shape;
            y += Math.max(a.h + b.h + 6, c.h + 10);
          } else
            for (const [s, style] of [
              [flag(p), 'small ' + shade(p)],
              [p.insight, 'lead'],
              [p.signal, 'small muted'],
            ]) {
              if (!s) continue;
              const val = text(s, x, y, available, style);
              content += val.shape;
              y += val.h + 3;
            }
          y += 11;
        } else {
          const a = text(flag(p), x, y + 20, column - 10, 'small ' + shade(p));
          const b = text(p.insight, x + column, y + 18, available - column - signalWidth - 16, 'lead');
          const c = text(p.signal, right, y + 19, signalWidth, 'body muted', 'end');
          content = a.shape + b.shape + c.shape;
          y += Math.max(a.h, b.h, c.h) + 36;
        }
        out += target(p, x - 5, top + 2, available + 10, y - top - 4, content);
      }
    }
    if (d.method === 'S2' && parts[0].metrics.length) {
      comparison(parts[0]);
      rows(parts.slice(1));
    } else if (d.method === 'S2') {
      rows(parts, true);
    } else {
      const n = d.method === 'W2' ? 3 : 2;
      if (narrow) {
        rows(parts.slice(0, n), true);
        y += 10;
      } else fork(parts.slice(0, n));
      rows(parts.slice(n));
    }
    out += rule(y);
    y += standalone ? 22 : 3;
    if (standalone) {
      add(d.citation + '  /  ' + d.material, 'micro muted', narrow ? 20 : 30);
    }
    const cls = 'vt' + (narrow ? ' compact' : '');
    return `<svg xmlns="http://www.w3.org/2000/svg" class="${cls}" role="${standalone ? 'img' : 'group'}" aria-label="${esc(d.name + '，' + core.insight)}" width="${w}" height="${y}" viewBox="0 0 ${w} ${y}"><style>${theme}</style>${box(0, 0, w, y, 'paper')}${out}</svg>`;
  }
  function page(doc) {
    check(doc);
    const goal = `<details><summary>${esc(doc.question)}</summary><p>${esc(doc.goal)}</p></details>`;
    const details = doc.parts
      .map(
        (p) =>
          `<details><summary>${esc(p.label)}　${esc(p.insight)}</summary><p>${esc(p.meaning)}</p></details>`
      )
      .join('');
    return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'"><title>${esc(doc.name)}</title><style>${theme}
   body{margin:auto;max-width:940px;color:var(--ink);font:var(--body)/1.75 var(--sans)}
   svg.vt{width:100%;height:auto}.phone,.tablet{display:none}section{padding:0 44px 40px}details{border-top:1px solid var(--rule);padding:14px 0}summary{cursor:pointer;font-weight:550}p{color:var(--muted);overflow-wrap:anywhere}summary{overflow-wrap:anywhere}
   @media(max-width:800px){.wide{display:none}.tablet{display:block}section{padding:0 6% 30px}}
   @media(max-width:590px){.tablet{display:none}.phone{display:block}section{padding:0 4.5% 30px}}
   @media print{.phone,.tablet,section{display:none}.wide{display:block}}
   </style></head><body><main><div class="wide">${svg(doc)}</div><div class="tablet">${svg(doc, { width: 680 })}</div><div class="phone">${svg(doc, { width: 390 })}</div><section>${goal}${details}</section></main></body></html>`;
  }
  return { theme, esc, check, wrap, svg, page };
})();
if (typeof module !== 'undefined') module.exports = Visual;
