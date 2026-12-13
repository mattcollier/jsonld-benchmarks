'use strict';

const assert = require('node:assert/strict');
const {execFileSync} = require('node:child_process');
const {Session} = require('node:inspector/promises');
const os = require('node:os');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {getHeapStatistics} = require('node:v8');
const {summarize} = require('./profile');

function revision(entry) {
  const git = (...args) => execFileSync('git', args, {
    cwd: path.dirname(entry), encoding: 'utf8'
  }).trim();
  assert.equal(git('status', '--porcelain', '--', '.', '../package.json'), '');
  return git('rev-parse', 'HEAD');
}

const root = entry => pathToFileURL(path.dirname(entry) + path.sep).href;
const bytes = () => getHeapStatistics().total_allocated_bytes;
const warmup = 100;
const iterations = 1200;
const batchSize = 200;

async function repeat(run, count) {
  for(let i = 0; i < count; ++i) {
    const result = await run();
    if(!result.verified) {
      throw result.error;
    }
  }
}

// Aggregate sampled allocation sites, including objects collected during
// the run. Only attribute selfSize, so parents never count their children.
async function heap({processor, signatures, rows}) {
  const session = new Session();
  session.connect();
  const samplingInterval = 16384;
  const allocations = {};
  const sources = [[root(processor), 'JSON-LD/'], [root(signatures), 'Signatures/']];
  function visit({callFrame, selfSize, children}) {
    if(selfSize) {
      let {url, functionName} = callFrame;
      if(path.isAbsolute(url)) {
        url = pathToFileURL(url).href;
      }
      for(const [prefix, label] of sources) {
        if(url.startsWith(prefix)) {
          url = label + url.slice(prefix.length);
        }
      }
      const source = url.split('/node_modules/').at(-1);
      const key = (source.startsWith('file:') ? 'Harness' : source) +
        '#' + functionName + ':' + (callFrame.lineNumber + 1);
      allocations[key] = (allocations[key] || 0) + selfSize;
    }
    children.forEach(visit);
  }
  try {
    for(const {run} of rows) {
      await repeat(run, warmup);
    }
    await session.post('HeapProfiler.startSampling', {
      samplingInterval, includeObjectsCollectedByMajorGC: true,
      includeObjectsCollectedByMinorGC: true
    });
    for(const {run} of rows) {
      await repeat(run, batchSize);
    }
    const {profile} = await session.post('HeapProfiler.stopSampling');
    visit(profile.head);
  } finally {
    session.disconnect();
  }
  return {samplingInterval, allocations};
}

module.exports = async ({processor, signatures, rows, modeName}) => {
  assert.ok(global.gc && Number.isFinite(bytes()), 'Use Node 26 with --expose-gc');
  const report = {processor: revision(processor), signatures: revision(signatures),
    node: process.version, cpu: os.cpus()[0].model, warmup, iterations,
    batchSize, allocatedBytes: {}, runs: []};
  if(modeName === '--heap') {
    const {iterations, runs, allocatedBytes, ...metadata} = report;
    return {...metadata, ...await heap({processor, signatures, rows})};
  }
  // Keep allocation counters and forced collections outside CPU profiling.
  for(const {name, run} of rows) {
    await repeat(run, warmup);
    const samples = [];
    for(let i = 0; i < 5; ++i) {
      global.gc();
      const start = bytes();
      await repeat(run, batchSize);
      samples.push((bytes() - start) / batchSize);
    }
    report.allocatedBytes[name] = samples;
  }
  const session = new Session();
  session.connect();
  try {
    for(const interval of [83, 101, 127]) {
      const credentials = {};
      for(const {name, run} of rows) {
        await repeat(run, warmup);
        await session.post('Profiler.enable');
        await session.post('Profiler.setSamplingInterval', {interval});
        await session.post('Profiler.start');
        await repeat(run, iterations);
        const {profile} = await session.post('Profiler.stop');
        await session.post('Profiler.disable');
        credentials[name] = summarize(profile, root(processor), root(signatures));
      }
      report.runs.push({interval, credentials});
    }
  } finally {
    session.disconnect();
  }
  return report;
};
