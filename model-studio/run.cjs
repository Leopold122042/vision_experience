const path = require('node:path'),
  fs = require('node:fs'),
  os = require('node:os'),
  cp = require('node:child_process'),
  { createHash } = require('node:crypto');
const { pathToFileURL } = require('node:url');
const Model = require('./skills/model-text/model.js'),
  Visual = require('./skills/model-visual/render.js'),
  Suite = require('./tests/suite.js'),
  Handoff = require('./skills/model-text/handoff.js');
const src = [
  'skills/model-text/handoff.js',
  'skills/model-text/extract.js',
  'skills/model-text/compose.js',
  'skills/model-text/model.js',
  'skills/model-text/remote.js',
  'skills/model-visual/render.js',
  'tests/suite.js',
  'client/studio.js',
];
const base = __dirname,
  file = (s) => path.join(base, s),
  read = (s) => fs.readFileSync(file(s), 'utf8'),
  json = (s) => JSON.parse(read(s));
const hash = (s) => createHash('sha256').update(s).digest('hex');
const arg = (k) => {
  const i = process.argv.indexOf(k);
  if (i < 0) return null;
  if (!process.argv[i + 1]) throw Error('Missing ' + k + ' path');
  return process.argv[i + 1];
};
const codes = ['W2', 'P2', 'S2'];
const save = (s, v) => {
  fs.mkdirSync(path.dirname(file(s)), { recursive: true });
  fs.writeFileSync(file(s), typeof v === 'string' ? v : JSON.stringify(v, null, 2) + '\n');
};
function getRepo() {
  const chosen = arg('--repo') || process.env.VT_REPO;
  if (chosen) return path.resolve(chosen);
  const parent = path.dirname(base);
  if (fs.existsSync(path.join(parent, 'handoff', 'dataset.json'))) return parent;
  return path.join(os.homedir(), 'Documents', 'GitHub', 'vision_experience');
}
function load() {
  const repo = getRepo(),
    snapshot = process.argv.includes('--snapshot');
  let skills;
  if (snapshot) {
    skills = json('skills/model-text/cards.json');
    skills.reader = '已存快照 · handoff/dataset.json';
  } else {
    const name = path.join(repo, 'handoff', 'dataset.json');
    if (!fs.existsSync(name))
      throw Error('无法定位 handoff/dataset.json，请传入 --repo 路径或使用 --snapshot。');
    const buf = fs.readFileSync(name),
      data = JSON.parse(buf.toString('utf8').replace(/^\uFEFF/, ''));
    skills = { version: data.dataset_version, hash: hash(buf), reader: 'handoff/read.py', methods: {} };
    for (const k of codes) {
      const want = Handoff.fromDataset(data, k);
      const run = cp.spawnSync('python', ['-B', path.join(repo, 'handoff', 'read.py'), k[0], k], {
        windowsHide: true,
        encoding: 'utf8',
      });
      if (run.error?.code === 'ENOENT') {
        skills.reader = 'handoff/dataset.json';
        skills.methods[k] = want;
      } else {
        if (run.status !== 0) throw Error('读取 ' + k + ' 失败。' + (run.error?.message || run.stderr));
        const got = JSON.parse(run.stdout);
        require('node:assert/strict').deepEqual(got, want, 'read.py 和 dataset.json 结果不同');
        skills.methods[k] = got;
      }
      const mdpath = path.join(repo, 'handoff', 'examples', k + '.md');
      if (
        fs.existsSync(mdpath) &&
        Handoff.parse(fs.readFileSync(mdpath, 'utf8'), skills).input !== want.task.situation
      )
        throw Error('示例与活动任务不一致。');
    }
  }
  const readerLinks = {};
  if (!snapshot)
    for (const [k, dir] of Object.entries({
      S2: 'presentation',
      P2: 'paper-writing',
      W2: 'website-development',
    })) {
      const reader = path.join(
        repo,
        dir,
        'dataset',
        skills.methods[k].task.name.replace(/ /g, '') + '方法集.html'
      );
      if (path.resolve(path.dirname(base)) === repo && fs.existsSync(reader))
        readerLinks[k] = path.relative(base, reader).split(path.sep).join('/') + '#' + k;
    }
  const d = {
    ...skills,
    readerLinks,
    cases: json('data/cases.json'),
    blueprints: json('skills/model-text/blueprints.json'),
    instructions: read('skills/model-text/instructions.md'),
  };
  for (const k of codes) Model.pick(d, k);
  const signature = hash(JSON.stringify(d) + [...src, 'tests/verify.cjs'].map(read).join('\n'));
  let verified = false;
  if (!snapshot && fs.existsSync(file('verification.json'))) {
    const r = json('verification.json');
    verified = r.fingerprint === signature && r.approved === true && r.count === 18;
  }
  return { data: { ...d, verified }, signature, skills };
}
function build(loaded = load()) {
  const { data, skills } = loaded;
  const report = Suite.run(data),
    failures = report.filter((r) => !r.pass);
  console.log(
    data.reader +
      '  v' +
      data.version +
      '  ' +
      data.hash.slice(0, 16) +
      '  ' +
      codes.map((k) => k + ' / ' + data.methods[k].method.source.id).join('   ')
  );
  console.log(
    'Studio checks: ' +
      (report.length - failures.length) +
      '/' +
      report.length +
      '   Online verification: ' +
      data.verified
  );
  if (failures.length) throw Error(JSON.stringify(failures));
  const app = 'const VT_THEME=' + JSON.stringify(Visual.theme) + ';\n' + src.map(read).join('\n');
  new (require('node:vm').Script)(app);
  const html = read('skills/model-visual/studio.html')
    .replace('/*CSS*/', () => Visual.theme + '\n' + read('skills/model-visual/studio.css'))
    .replace('/*DATA*/', () => JSON.stringify(data).replace(/</g, '\\u003c'))
    .replace('/*APP*/', () => app);
  if (!process.argv.includes('--snapshot')) save('skills/model-text/cards.json', skills);
  save('index.html', html);
  for (const k of codes) {
    const obj = Model.build(data, k, Suite.textFor(data, k, 0));
    const doc = Model.publish(obj);
    save('examples/' + k + '.text.json', doc);
    save('examples/' + k + '.svg', Visual.svg(doc));
    save('examples/' + k + '.html', Visual.page(doc));
    save('examples/' + k + '.json', obj);
    save('data/' + k + '.schema.json', Model.schema(data.blueprints[k]));
  }
  save('tests/results.json', {
    version: data.version,
    datasetSHA256: data.hash,
    reader: data.reader,
    report,
    liveCalls: 0,
  });
  return data;
}
async function main() {
  const data = build();
  await require('./tests/transport.cjs')(data);
  if (
    process.argv.includes('--test') &&
    !process.argv.includes('--snapshot') &&
    fs.existsSync(path.join(getRepo(), 'tests', 'test_handoff.py'))
  ) {
    const code =
      "import sys,unittest,pathlib; root=pathlib.Path(sys.argv[1]);sys.path.insert(0,str(root));s=unittest.defaultTestLoader.discover(str(root/'tests'),pattern='test_handoff.py');r=unittest.TextTestRunner().run(s);sys.exit(0 if r.wasSuccessful() else 1)";
    console.log('Upstream: tests/test_handoff.py');
    cp.execFileSync('python', ['-B', '-c', code, getRepo()], { stdio: 'inherit', windowsHide: true });
  }
  if (process.argv.includes('--test') || process.argv.includes('--open')) {
    const url = pathToFileURL(file('index.html')).href;
    console.log('Entry: ' + file('index.html'));
    if (process.argv.includes('--open'))
      cp.execFileSync(
        'python',
        ['-B', '-c', 'import webbrowser,sys;webbrowser.open(sys.argv[1])', url],
        { windowsHide: true }
      );
  }
}
if (require.main === module)
  main().catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
  });
module.exports = { load, build, file, read, save, codes };
