'use strict';

const assert = require('node:assert/strict');
const {execFileSync} = require('node:child_process');
const fs = require('node:fs');
const {Session} = require('node:inspector/promises');
const os = require('node:os');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {dependencies} = require('./package.json');

const iterations = 1200;
const warmup = 100;
const intervals = [83, 101, 127];

function summarize({nodes, samples}, root, signatures) {
  const parent = new Map();
  for(const node of nodes) {
    for(const child of node.children || []) {
      parent.set(child, node);
    }
  }
  // Use the recorded sample IDs directly. V8's hitCount can omit ticks.
  const hits = new Map();
  for(const id of samples) {
    hits.set(id, (hits.get(id) || 0) + 1);
  }
  const counts = {};
  for(const node of nodes) {
    if(!hits.has(node.id)) {
      continue;
    }
    // V8 native leaves such as "run" have no script URL. Walk only to
    // the closest script, counting each sample once at its original leaf.
    let frame = node;
    while(!frame.callFrame.url && parent.has(frame.id)) {
      frame = parent.get(frame.id);
    }
    const {url, functionName} = frame.callFrame;
    const leaf = node.callFrame.functionName;
    let group = 'Runtime and GC';
    if(leaf === '(idle)') {
      group = 'Idle';
    } else if(signatures && url.startsWith(signatures)) {
      group = 'Signatures/' + url.slice(signatures.length);
    } else if(url.startsWith(root)) {
      const file = url.slice(root.length);
      group = 'JSON-LD/' + file;
    } else if(url === 'node:internal/crypto/sig' &&
      functionName === 'verifyOneShot') {
      group = 'Ed25519 verification';
    } else if(url === 'node:internal/crypto/keys') {
      group = 'Key handling';
    } else if(url === 'node:internal/crypto/hash') {
      group = 'Hashing';
    } else if(url.includes('/node_modules/rdf-canonize/')) {
      group = 'RDF canonicalization';
    } else if(url.includes('/node_modules/base58-universal/')) {
      group = 'Base58 conversion';
    } else if(url.includes('/node_modules/')) {
      group = 'Other libraries';
    }
    counts[group] = (counts[group] || 0) + hits.get(node.id);
  }
  assert.equal(Object.values(counts).reduce((a, b) => a + b, 0), samples.length);
  return counts;
}

module.exports = async ({verify, candidate, checkout}) => {
  const root = pathToFileURL(path.dirname(require.resolve(candidate)) +
    path.sep).href;
  let revision = dependencies['jsonld-candidate'].split('/').at(-1);
  if(checkout) {
    const git = (...args) => execFileSync('git', args,
      {cwd: checkout, encoding: 'utf8'}).trim();
    assert(!git('status', '--porcelain', '--', 'lib', 'package.json'),
      'Profile a clean processor checkout for reproducible results.');
    revision = git('rev-parse', 'HEAD');
  }
  const runs = [];
  const session = new Session();
  session.connect();
  try {
    for(const interval of intervals) {
      const credentials = {};
      await verify(async ({name, jobs}) => {
        const run = jobs[0];
        for(let i = 0; i < warmup; ++i) {
          await run();
        }
        await session.post('Profiler.enable');
        await session.post('Profiler.setSamplingInterval', {interval});
        await session.post('Profiler.start');
        for(let i = 0; i < iterations; ++i) {
          await run();
        }
        const {profile} = await session.post('Profiler.stop');
        await session.post('Profiler.disable');
        const counts = summarize(profile, root);
        credentials[name] = counts;
        console.log(interval, name, profile.samples.length);
      });
      runs.push({interval, credentials});
    }
  } finally {
    session.disconnect();
  }
  const data = {revision, node: process.version, cpu: os.cpus()[0].model,
    platform: process.platform, arch: process.arch, iterations, warmup, runs};
  fs.mkdirSync('results', {recursive: true});
  fs.writeFileSync('results/profile.json', JSON.stringify(data, null, 2) + '\n');
  require('./profile-chart')(data);
};

module.exports.summarize = summarize;
