// Render offline from the text document alone. No access to the dataset or prompts.
const fs = require('node:fs');
const path = require('node:path');
const Visual = require('./render.js');

function main([input, output, width]) {
  if (!input || !output || !/\.(html|svg)$/i.test(output)) {
    throw Error('node render.cjs <model.text.json|-> <page.html|figure.svg> [width]');
  }
  const raw = fs.readFileSync(input === '-' ? 0 : input, 'utf8').replace(/^\uFEFF/, '');
  if (raw.length > 160000) throw Error('文件过大，请使用展示文本 JSON。');
  const doc = Visual.check(JSON.parse(raw));
  const svg = /\.svg$/i.test(output);
  if (width && (!svg || !Number.isInteger(+width) || +width < 300 || +width > 1200)) {
    throw Error('仅 SVG 支持 300 到 1200 像素的宽度。');
  }
  const body = svg ? Visual.svg(doc, { width: width ? +width : 940 }) : Visual.page(doc);
  fs.writeFileSync(path.resolve(output), body, { flag: 'wx' });
}
try {
  main(process.argv.slice(2));
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
}
