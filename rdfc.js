'use strict';

const assert = require('node:assert/strict');
const {createRequire} = require('node:module');
const {execFileSync} = require('node:child_process');
const path = require('node:path');
const {credentials, docs, documentLoader} = require('./credentials');
const {measure} = require('./measure');
const {DataIntegrityProof} = require('../data-integrity/lib/index.js');
const jsigs = createRequire(require.resolve('../data-integrity/lib/index.js'))(
  'jsonld-signatures');

function revision(dir) {
  const git = (...args) => execFileSync('git', args,
    {cwd: dir, encoding: 'utf8'}).trim();
  assert.equal(git('status', '--porcelain', '--', 'lib', 'package.json'), '');
  return git('rev-parse', 'HEAD');
}

async function benchmark(curve, optimized, reverse, experiment, variant) {
  const ed = curve === 'Ed25519';
  const dir = ed ? '../eddsa-rdfc-2022-cryptosuite' :
    '../ecdsa-rdfc-2019-cryptosuite';
  const entry = require.resolve(dir + '/lib/index.js');
  const {cryptosuite} = require(entry);
  const load = createRequire(entry);
  const jsonld = load('jsonld');
  assert.equal(load('jsonld/package.json').version, '9.0.0');
  if(optimized) {
    assert.notEqual(jsonld, optimized);
  }
  const keys = load(ed ? '@digitalbazaar/ed25519-multikey' :
    '@digitalbazaar/ecdsa-multikey');
  const key = await keys.generate(ed ? {} : {curve});
  key.controller = 'did:example:issuer';
  key.id = key.controller + '#key-1';
  const vm = await key.export({publicKey: true, includeContext: true});
  const controller = {'@context': 'https://www.w3.org/ns/did/v1',
    id: key.controller, assertionMethod: [key.id]};
  const loader = async url => {
    if(url === key.id || url === key.controller) {
      return {document: url === key.id ? vm : controller,
        documentUrl: url, contextUrl: null};
    }
    return documentLoader(url);
  };
  const options = signer => ({
    suite: new DataIntegrityProof({cryptosuite, signer, date: '2025-01-01T00:00:00Z'}),
    purpose: new jsigs.purposes.AssertionProofPurpose(),
    documentLoader: loader
  });
  const signer = key.signer();
  const signing = options(signer);
  const verifying = options();
  let alternative;
  if(experiment) {
    const Proof = require(path.join(experiment,
      'data-integrity/lib/index.js')).DataIntegrityProof;
    const suite = ed ? cryptosuite : require(path.join(experiment,
      'ecdsa-rdfc-2019-cryptosuite/lib/index.js')).cryptosuite;
    alternative = {...options(), suite: new Proof({cryptosuite: suite})};
    if(variant === 'release' && !ed) {
      const baseline = createRequire(path.join(experiment, dir.slice(3),
        'lib/index.js'));
      assert.equal(baseline('jsonld'), jsonld);
    }
  }
  const prepare = () => cryptosuite.createVerifier({verificationMethod: vm});
  const setup = await measure({name: curve, jobs: [prepare], iterations: 40,
    batches: 9, check: result => assert.equal(result.algorithm, signer.algorithm)});
  const original = jsonld.toRDF;
  const processors = [optimized?.toRDF, original];
  if(reverse) {
    processors.reverse();
  }
  const rows = [];
  try {
    for(const [id, name] of Object.entries(credentials)) {
      const doc = docs[id];
      if(!doc['@context'].includes('https://www.w3.org/ns/credentials/v2')) {
        continue;
      }
      const sign = () => jsigs.sign({...doc}, signing);
      const verify = input => jsigs.verify(input, verifying);
      const valid = result => {
        if(!result.verified) {
          throw result.error;
        }
      };
      if(experiment) {
        jsonld.toRDF = optimized ? optimized.toRDF : original;
        const signed = await sign();
        const changed = {...signed, id: signed.id + '-changed'};
        const inputs = variant === 'release' ?
          [verifying, alternative] : [alternative, verifying];
        const jobs = inputs.map(opts => () => jsigs.verify(signed, opts));
        const {subtle} = require('node:crypto').webcrypto;
        const imports = [];
        const repeatImports = variant === 'curve' && !ed;
        for(const [i, opts] of inputs.entries()) {
          const originalImport = subtle.importKey;
          let calls = 0;
          try {
            subtle.importKey = function(...args) {
              ++calls;
              return originalImport.apply(this, args);
            };
            valid(await jobs[i]());
            imports.push(calls);
            if(repeatImports) {
              calls = 0;
              valid(await jobs[i]());
              imports.push(calls);
            }
          } finally {
            delete subtle.importKey;
            assert.equal(subtle.importKey, originalImport);
          }
          assert.equal((await jsigs.verify(changed, opts)).verified, false);
        }
        if(!ed) {
          assert.deepEqual(imports, repeatImports ?
            [rows.length ? 1 : 2, 1, 2, 2] : [1, 2]);
        }
        if(reverse) {
          jobs.reverse();
        }
        const result = await measure({name, jobs, iterations: 20, batches: 9,
          check: valid});
        if(reverse) {
          [result.candidate, result.reference] = [result.reference, result.candidate];
          result.samples.reverse();
        }
        rows.push({name, verify: result, imports});
        continue;
      }
      const signed = [];
      // Confirm actual suite dispatch and compare the canonicalization
      // inputs' RDF datasets outside the timed loops.
      const datasets = [];
      for(const convert of processors) {
        const outputs = {};
        jsonld.toRDF = async (...args) => {
          const dataset = await convert(...args);
          outputs[args[0].type === 'DataIntegrityProof' ? 'proof' : 'document'] =
            dataset;
          return dataset;
        };
        signed.push(await sign());
        assert.ok(outputs.proof?.length && outputs.document?.length);
        datasets.push(outputs);
      }
      assert.deepEqual(...datasets);
      for(const convert of processors) {
        jsonld.toRDF = convert;
        for(const input of signed) {
          valid(await verify(input));
        }
        const changed = {...signed[0], id: signed[0].id + '-changed'};
        assert.equal((await verify(changed)).verified, false);
      }
      const row = {name};
      for(const [mode, job] of Object.entries({sign, verify: () => verify(signed[0])})) {
        const jobs = processors.map(convert => () => {
          jsonld.toRDF = convert;
          return job();
        });
        const result = await measure({name, jobs, iterations: 10, batches: 7,
          check: mode === 'sign' ?
            value => assert.equal(value.proof.cryptosuite, cryptosuite.name) : valid});
        if(reverse) {
          [result.candidate, result.reference] = [result.reference, result.candidate];
          result.samples.reverse();
        }
        row[mode] = result;
      }
      rows.push(row);
    }
  } finally {
    jsonld.toRDF = original;
  }
  assert.equal(rows.length, 6);
  return {curve, suite: revision(dir), verifierUs: setup.candidate,
    verifierSamples: setup.samples[0], rows};
}

async function main(dir, order = 'forward', experiment, variant) {
  assert.ok(['forward', 'reverse'].includes(order));
  const report = {order, experiment: variant, reuse: Boolean(experiment),
    node: process.version, cpu: require('node:os').cpus()[0].model,
    processor: dir === 'installed' ? '9.0.0' : revision(dir), proof: revision('../data-integrity'), suites: []};
  const optimized = dir === 'installed' ? null : require(path.resolve(dir));
  assert.ok(optimized || variant === 'release');
  for(const curve of ['P-256', 'P-384', 'Ed25519']) {
    const suite = await benchmark(curve, optimized, order === 'reverse',
      experiment, variant);
    report.suites.push(suite);
    console.error(curve, suite.verifierUs, ...(experiment ? ['verify'] : ['sign', 'verify']).map(mode =>
      ['candidate', 'reference'].map(k =>
        suite.rows.reduce((n, r) => n + r[mode][k], 0).toFixed(2))));
  }
  console.log(JSON.stringify(report));
}

main(...process.argv.slice(2)).catch(error => {
  console.error(error);
  process.exitCode = 1;
});
