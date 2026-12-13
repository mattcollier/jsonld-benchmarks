'use strict';

const fs = require('node:fs');
const os = require('node:os');
const {dependencies} = require('./package.json');

const fixed = value => value.toFixed(2);
const reduction = row =>
  (100 * (1 - row.candidate / row.reference)).toFixed(1) + '%';

function total(rows) {
  const sum = key => rows.reduce((n, row) => n + row[key], 0);
  return {reference: sum('reference'), candidate: sum('candidate')};
}

function table(rows) {
  return [
    '| Workload | Reference (µs) | Candidate (µs) | Less time | Speedup |',
    '| --- | ---: | ---: | ---: | ---: |',
    ...rows.map(row => [
      '', row.name, fixed(row.reference), fixed(row.candidate), reduction(row),
      fixed(row.reference / row.candidate) + '×', ''
    ].join(' | ').trim())
  ].join('\n');
}

function chart(title, rows, unit = 'credential') {
  const limit = Math.ceil(Math.max(...rows.flatMap(
    r => [r.reference, r.candidate])) / 100) * 100;
  const x = value => 205 + 570 * value / limit;
  const height = 118 + 58 * rows.length;
  const svg = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 880 ${height}" role="img">`,
    `<title>${title} in microseconds per ${unit}, lower is better</title>`,
    '<rect width="100%" height="100%" fill="#f6f8fc" rx="14"/>',
    '<g font-family="system-ui,sans-serif" font-size="15" fill="#152944">',
    `<text x="22" y="34" font-weight="bold" font-size="21">${title}</text>`,
    `<text x="22" y="59">µs per ${unit} · lower is better</text>`
  ];
  const series = [['reference', '#526993'], ['candidate', '#008373']];
  for(const [i, [key, color]] of series.entries()) {
    svg.push(`<rect x="${543+i*150}" y="28" width="18" height="12" fill="${color}"/>`,
      `<text x="${569+i*150}" y="40">${i ? 'Candidate' : 'Reference'}</text>`);
  }
  for(let tick = 0; tick <= limit; tick += limit / 5) {
    svg.push(`<path d="M${x(tick)} 93v${58*rows.length}" stroke="#d4dce7"/>`,
      `<text x="${x(tick)}" y="85" text-anchor="middle">${tick}</text>`);
  }
  rows.forEach((row, n) => {
    const y = 103 + 58*n;
    svg.push(`<text x="22" y="${y+23}">${row.name}</text>`);
    series.forEach(([key, color], i) => {
      const end = x(row[key]);
      svg.push(`<rect x="205" y="${y+i*20}" width="${end-205}" height="15" rx="3" fill="${color}"/>`,
        `<text x="${end+7}" y="${y+i*20+13}">${row[key].toFixed(1)}</text>`);
    });
  });
  return [...svg, '</g></svg>', ''].join('\n');
}

function localRevision(cwd) {
  const {execFileSync} = require('node:child_process');
  const git = (...args) => execFileSync('git', args, {cwd, encoding: 'utf8'}).trim();
  if(git('status', '--porcelain', '--', 'lib', 'package.json')) {
    throw new Error('Commit local jsonld.js source changes before reporting.');
  }
  return git('rev-parse', 'HEAD');
}

module.exports = (results, checkout, reference) => {
  const {rdf, verify, scoped, expand, multivalue, contexts} = results;
  const arrays = expand.filter(row => row.name.startsWith('Array / '));
  const documents = expand.filter(row => !row.name.startsWith('Array / '));
  const names = new Set(verify.map(row => row.name));
  const conversions = rdf.filter(row => names.has(row.name));
  const revision = key => dependencies['jsonld-' + key].split('/').at(-1);
  const meta = {
    date: new Date().toISOString(), node: process.version, cpu: os.cpus()[0].model,
    platform: process.platform, arch: process.arch,
    reference: reference ? localRevision(reference) : revision('reference'),
    candidate: checkout ? localRevision(checkout) : revision('candidate'),
    candidateSource: checkout ? 'local checkout' : 'npm snapshot'
  };
  const summary = [
    {name: 'JSON-LD to RDF', ...total(conversions)},
    {name: 'Signature verification', ...total(verify)}
  ];
  const report = [
    '## Run report',
    `${meta.date.slice(0, 10)} UTC · Node.js ${meta.node} · ${meta.cpu} · ${meta.platform} ${meta.arch}`,
    `Reference \`${meta.reference.slice(0, 7)}\` → candidate \`${meta.candidate.slice(0, 7)}\` (${meta.candidateSource}).`,
    `Across seven credentials, conversion took **${reduction(summary[0])} less time** and verification took **${reduction(summary[1])} less time**.`,
    table(summary),
    'Each total sums the seven per-credential medians, counting each credential once. Verification includes RDF conversion. The two totals overlap and should not be added.',
    '### JSON-LD to RDF',
    '![Conversion time by credential](results/rdf.svg)',
    table(rdf),
    'The standalone proof and DID document are controls excluded from both totals.',
    '### RDF conversion of multi-valued properties',
    'The chart shows 500 inputs on one property. The first five cases start with expanded JSON-LD. “With expansion” includes expansion of 500 unique strings. The table also includes three controls.',
    '![RDF conversion with 500 values](results/multivalue.svg)',
    table(multivalue),
    '### Ed25519Signature2020 verification',
    '![Signature verification time by credential](results/verify.svg)',
    table(verify),
    '### Scoped contexts',
    '![Scoped context conversion times](results/scoped.svg)',
    table(scoped),
    '### Cold context processing',
    'These cases vary the number and form of term definitions while expanding one property. The chart shows 500 definitions. Each call starts with a fresh resolver and cache.',
    '![Time to process 500 term definitions](results/contexts.svg)',
    table(contexts),
    '### JSON-LD expansion',
    'The first six cases use warm contexts. Each cold case creates a new resolver and cache for every call.',
    '![Expansion time by document and context shape](results/expand.svg)',
    table(documents),
    '### Array expansion',
    'Each call expands one document. Nested pairs produce 2,000 values in order. The object case uses 250 items and the other cases use 1,000.',
    '![Array expansion by element type](results/arrays.svg)',
    table(arrays),
    'Negative reductions mean the candidate took longer. Small differences can vary across runs. [Raw batch timings and environment](results/run.json)'
  ].join('\n\n');
  const readme = fs.readFileSync('README.md', 'utf8');
  const section = /<!-- report -->[\s\S]*?<!-- end report -->/;
  if(!section.test(readme)) {
    throw new Error('Missing README report markers');
  }
  fs.mkdirSync('results', {recursive: true});
  fs.writeFileSync('results/rdf.svg', chart('JSON-LD to RDF', conversions));
  fs.writeFileSync('results/verify.svg', chart('Signature verification', verify));
  fs.writeFileSync('results/scoped.svg',
    chart('Scoped contexts · JSON-LD to RDF', scoped, 'graph'));
  fs.writeFileSync('results/contexts.svg', chart('Cold contexts · 500 terms',
    contexts.filter(row => row.name.endsWith(' / 500')), 'document'));
  fs.writeFileSync('results/expand.svg',
    chart('JSON-LD expansion', documents, 'document'));
  fs.writeFileSync('results/arrays.svg',
    chart('Array expansion', arrays, 'document'));
  const large = multivalue.filter(row =>
    !['Many subjects', 'Ten values', 'One value'].includes(row.name));
  fs.writeFileSync('results/multivalue.svg',
    chart('RDF conversion · 500 values', large, 'document'));
  fs.writeFileSync('results/run.json',
    JSON.stringify({meta, results}, null, 2) + '\n');
  fs.writeFileSync('README.md', readme.replace(section,
    '<!-- report -->\n' + report + '\n<!-- end report -->'));
};
