// Standalone text engine. No view, CSS, browser, or remote service is needed.
const fs = require('node:fs');
const path = require('node:path');
const Model = require('./model.js');
const Handoff = require('./handoff.js');
const blueprints = require('./blueprints.json');
const codes = Object.keys(blueprints);

function loadTextData(repo, snapshot = false) {
  const filename = path.join(repo, 'handoff', 'dataset.json');
  if (snapshot) return { ...require('./cards.json'), blueprints };
  const buffer = fs.readFileSync(filename);
  const db = JSON.parse(buffer.toString('utf8').replace(/^\uFEFF/, ''));
  return {
    version: db.dataset_version,
    hash: require('node:crypto').createHash('sha256').update(buffer).digest('hex'),
    reader: 'handoff/dataset.json',
    methods: Object.fromEntries(codes.map((code) => [code, Handoff.fromDataset(db, code)])),
    blueprints,
  };
}

function main([code, input, ...args]) {
  const idx = args.indexOf('--repo');
  const repo = idx < 0 ? path.resolve(__dirname, '../../..') : args[idx + 1];
  if (!codes.includes(code) || !input || !repo || (idx >= 0 && args.includes('--snapshot'))) {
    throw Error('node generate.cjs W2|P2|S2 <input.txt|-> [--repo <path>|--snapshot] [--full]');
  }
  const text = fs.readFileSync(input === '-' ? 0 : input, 'utf8').replace(/^\uFEFF/, '');
  const data = loadTextData(repo, args.includes('--snapshot'));
  const model = Model.build(data, code, text);
  const doc = args.includes('--full') ? model : Model.publish(model);
  process.stdout.write(JSON.stringify(doc, null, 2) + '\n');
}
if (require.main === module) {
  try {
    main(process.argv.slice(2));
  } catch (e) {
    console.error(e.message);
    process.exitCode = 1;
  }
}
module.exports = { loadTextData };
