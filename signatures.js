'use strict';

const assert = require('node:assert/strict');
const {execFileSync} = require('node:child_process');
const {createRequire, registerHooks} = require('node:module');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {measure} = require('./measure');

const modes = ['verifyData', 'sign', 'verify', 'verifyTwo'];
const release = require.resolve('jsonld-signatures');

async function run(processor, signatures, modeName, baseline) {
  // Bind the ESM suite and CommonJS library before either is imported.
  // Resolve remaining library dependencies from the same installed release.
  const libs = [signatures, baseline || release].map(file =>
    pathToFileURL(path.dirname(file) + path.sep).href);
  const installed = createRequire(release);
  const dependencies = new Map(Object.keys(
    require('jsonld-signatures/package.json').dependencies
  ).map(id => [id, id === 'jsonld' ? processor : installed.resolve(id)]));
  const hooks = registerHooks({
    resolve(id, context, next) {
      if(id === 'jsonld-signatures') {
        return next(pathToFileURL(signatures).href, context);
      }
      if(dependencies.has(id) &&
        libs.some(lib => context.parentURL?.startsWith(lib))) {
        return next(dependencies.get(id), context);
      }
      return next(id, context);
    }
  });
  const jsigs = require(signatures);
  const {Ed25519Signature2020: Suite} =
    require('@digitalbazaar/ed25519-signature-2020');
  const {generate} = require('@digitalbazaar/ed25519-multikey');
  const {credentials, docs, documentLoader} = require('./credentials');
  const profiling = ['--profile', '--heap'].includes(modeName);
  const compare = modeName === '--proof-set';
  const reference = compare && require(baseline);
  const paired = modeName === '--paired';
  const bases = paired && [jsigs, require(release)].map(
    api => api.suites.LinkedDataSignature);
  if(modeName === '--base58') {
    hooks.deregister();
    return require('./base58')({Suite, jsigs, credentials, docs, documentLoader});
  }
  if(modeName === '--keys') {
    try {
      return await require('./ed25519-keys')({Suite, jsigs, credentials,
        docs, documentLoader, reverse: process.env.REVERSE === '1'});
    } finally {
      hooks.deregister();
    }
  }
  hooks.deregister();
  if(paired) {
    assert.notEqual(...bases);
  }
  assert.equal(Object.getPrototypeOf(Suite), jsigs.suites.LinkedDataSignature);
  const jsonld = require(processor);
  const key = await generate({seed: new Uint8Array(32).fill(42)});
  key.controller = 'did:key:' + key.publicKeyMultibase;
  key.id = key.controller + '#' + key.publicKeyMultibase;
  const signer = key.signer();
  const options = (signer, date) => ({
    suite: new Suite({signer, date}), documentLoader,
    purpose: new jsigs.purposes.AssertionProofPurpose()
  });
  const loader = jsigs.extendContextLoader(documentLoader);
  const rows = [];
  for(const [id, name] of Object.entries(credentials)) {
    const sign = () => jsigs.sign({...docs[id]},
      options(signer, '2025-01-01T00:00:00Z'));
    const signed = await sign();
    const {proof, ...document} = signed;
    const two = await jsigs.sign(structuredClone(signed),
      options(signer, '2025-01-01T00:00:01Z'));
    const verify = input => jsigs.verify(input, options());
    const jobs = {
      verifyData: () => new Suite().createVerifyData({
        document, proof, documentLoader: loader
      }),
      sign, verify: () => verify(signed), verifyTwo: () => verify(two)
    };
    const data = await jobs.verifyData();
    assert.equal(data.length, 64);
    if(paired) {
      const jobs = bases.map(Base => () =>
        new Base({type: proof.type}).createVerifyData({
          document, proof, documentLoader: loader
        }));
      rows.push(await measure({
        name, jobs, iterations: 100, batches: 15,
        check: value => assert.deepEqual(value, data)
      }));
      continue;
    }
    if(modeName === '--trace') {
      rows.push(await require('./signature-trace')({
        processor, Suite, name, document, proof, loader, data,
        verifyData: jobs.verifyData
      }));
      continue;
    }
    assert.equal((await verify({...signed, id: signed.id + '-changed'}))
      .verified, false);
    const check = (mode, result) => {
      if(mode === 'verifyData') {
        assert.deepEqual(result, data);
      } else if(mode === 'sign') {
        assert.deepEqual(result, signed);
      } else {
        if(!result.verified) {
          throw result.error;
        }
        assert.equal(result.results.length, mode === 'verifyTwo' ? 2 : 1);
        assert.ok(result.results.every(r => r.verified));
      }
    };
    // Count actual conversions separately so timing includes no wrappers.
    const original = jsonld.toRDF;
    const conversions = {};
    try {
      for(const mode of modes) {
        conversions[mode] = 0;
        jsonld.toRDF = (...args) => {
          ++conversions[mode];
          return original(...args);
        };
        check(mode, await jobs[mode]());
        assert.ok(conversions[mode] > 0, 'Processor was bypassed');
      }
    } finally {
      jsonld.toRDF = original;
    }
    if(compare) {
      assert.notEqual(reference, jsigs);
      const tests = {};
      for(const [label, input] of [['one', signed], ['two', two]]) {
        for(const stub of [true, false]) {
          const jobs = [jsigs, reference].map(api => () => {
            const opts = options();
            if(stub) {
              opts.suite = {
                async matchProof() { return true; },
                async verifyProof() { return {verified: true}; }
              };
              opts.purpose = {
                async match() { return true; },
                async validate() { return {valid: true}; }
              };
            }
            return api.verify(input, opts);
          });
          const mode = label === 'one' ? 'verify' : 'verifyTwo';
          for(const job of jobs) {
            check(mode, await job());
          }
          tests[label + (stub ? 'Dispatch' : 'Full')] = await measure({
            name, jobs, iterations: stub ? 500 : 40, batches: 11,
            check: result => check(mode, result)
          });
        }
      }
      rows.push({name, tests});
      continue;
    }
    if(profiling) {
      rows.push({name, run: jobs.verify});
      continue;
    }
    const timings = {};
    for(const mode of modes) {
      const {candidate, samples} = await measure({
        name, jobs: [jobs[mode]], iterations: 30, batches: 7,
        check: result => check(mode, result)
      });
      timings[mode] = {us: candidate, samples: samples[0]};
    }
    rows.push({name, conversions, timings, data: Buffer.from(data).toString('hex'),
      proofs: two.proof.map(p => p.proofValue)});
  }
  if(profiling) {
    return require('./signature-profile')({processor, signatures, rows, modeName});
  }
  return rows;
}

function matrix(processorDir, signaturesDir, order = 'ABCD') {
  assert.ok(processorDir && signaturesDir && ['ABCD', 'DCBA'].includes(order),
    'Usage: node signatures.js <jsonld-dir> <signatures-dir> [ABCD|DCBA]');
  const optimized = require.resolve(path.resolve(processorDir));
  const candidate = require.resolve(path.resolve(signaturesDir));
  const upstream = require.resolve('jsonld-reference');
  assert.notEqual(optimized, upstream);
  assert.notEqual(candidate, release);
  const configs = {
    A: [upstream, release], B: [optimized, release],
    C: [optimized, candidate], D: [upstream, candidate]
  };
  const results = {};
  const outputs = rows => rows.map(({name, data, proofs}) =>
    ({name, data, proofs}));
  for(const label of order) {
    const args = configs[label];
    console.error('Running', label, ...args);
    const rows = JSON.parse(execFileSync(process.execPath,
      [__filename, '--worker', ...args], {encoding: 'utf8'}));
    results[label] = rows;
    assert.deepEqual(outputs(rows), outputs(results[order[0]]));
    console.error(label, modes.map(mode => mode + ' ' + rows.reduce(
      (sum, row) => sum + row.timings[mode].us, 0).toFixed(2)).join(', '));
  }
  console.log(JSON.stringify({node: process.version, cpu: require('node:os')
    .cpus()[0].model, iterations: 30, results}, null, 2));
}

const args = process.argv.slice(2);
if(['--base58', '--keys', '--trace', '--paired', '--profile', '--heap', '--proof-set'].includes(args[0])) {
  assert.ok(args[1] && (args[0] === '--trace' || args[2]) &&
    (args[0] !== '--proof-set' || args[3]),
  'Expected processor and signatures checkouts, plus baseline for --proof-set');
  const processor = require.resolve(path.resolve(args[1]));
  const signatures = args[2] ? require.resolve(path.resolve(args[2])) : release;
  const baseline = args[3] && require.resolve(path.resolve(args[3]));
  run(processor, signatures, args[0], baseline)
    .then(rows => console.log(JSON.stringify(rows, null, args[0] === '--base58' ? 0 : 2)));
} else if(args[0] === '--worker') {
  run(...args.slice(1)).then(rows => console.log(JSON.stringify(rows)));
} else {
  matrix(...args);
}
