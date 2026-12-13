'use strict';

const assert = require('node:assert/strict');
const {execFileSync} = require('node:child_process');
const {createHash} = require('node:crypto');
const {registerHooks} = require('node:module');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {canonize} = require('rdf-canonize');
const {credentials, docs, documentLoader} = require('./credentials');
const {measure} = require('./measure');

function revision(dir) {
  const git = (...args) => execFileSync('git', args, {
    cwd: dir, encoding: 'utf8'
  }).trim();
  assert.equal(git('status', '--porcelain', '--', 'lib', 'package.json'), '');
  return git('rev-parse', 'HEAD');
}

function loadProof(dir) {
  // The isolated checkout can use the same dependencies as this harness.
  const root = pathToFileURL(path.join(dir, 'lib') + path.sep).href;
  const modules = new Map(['base58-universal', 'base64url-universal',
    'jsonld-signatures'].map(id => [id, require.resolve(id)]));
  const hooks = registerHooks({
    resolve(id, context, next) {
      if(context.parentURL?.startsWith(root) && modules.has(id)) {
        return next(modules.get(id), context);
      }
      return next(id, context);
    }
  });
  try {
    return require(path.join(dir, 'lib/index.js')).DataIntegrityProof;
  } finally {
    hooks.deregister();
  }
}

// Exercise only the default proof-data builder. A suite may override it.
async function canonical(processor, input, options) {
  const dataset = await processor.toRDF(input, {
    ...options, rdfDirection: 'i18n-datatype', produceGeneralizedRdf: false
  });
  return canonize(dataset, {
    algorithm: 'RDFC-1.0', format: 'application/n-quads'
  });
}

async function main(processorDir, proofDir, order = 'forward') {
  assert.ok(['forward', 'reverse'].includes(order));
  const report = {
    node: process.version, processor: revision(processorDir),
    dataIntegrity: revision(proofDir), order, rows: []
  };
  const Proof = loadProof(path.resolve(proofDir));
  const paths = [path.resolve(processorDir), 'jsonld-reference'];
  if(order === 'reverse') {
    paths.reverse();
  }
  const processors = paths.map(id => require(id));
  assert.notEqual(...processors);
  const options = {documentLoader, base: null, safe: true};
  for(const [id, name] of Object.entries(credentials)) {
    const doc = docs[id];
    if(!doc['@context'].includes('https://www.w3.org/ns/credentials/v2')) {
      continue;
    }
    const fields = {...docs.integrity};
    delete fields['@context'];
    const proof = {...fields, proofValue: 'excluded-from-canonicalization'};
    const digest = async input => createHash('sha256')
      .update(await canonical(require('jsonld-reference'), input, options))
      .digest();
    const expected = Buffer.concat([
      await digest({'@context': doc['@context'], ...fields}), await digest(doc)
    ]);
    const check = bytes => assert.deepEqual(Buffer.from(bytes), expected);
    const jobs = processors.map(processor => {
      const suite = new Proof({cryptosuite: {
        name: proof.cryptosuite,
        createVerifier() { throw new Error('Unexpected signature verification'); },
        canonize: (input, opts) => canonical(processor, input, opts)
      }});
      // ProofSet.verify creates a fresh shallow document copy per request.
      return () => suite.createVerifyData({document: {...doc}, proof, documentLoader});
    });
    for(const job of jobs) {
      check(await job());
    }
    const result = await measure({name, jobs, iterations: 60, batches: 11, check});
    if(order === 'reverse') {
      [result.candidate, result.reference] = [result.reference, result.candidate];
      result.samples.reverse();
    }
    report.rows.push(result);
  }
  assert.equal(report.rows.length, 6);
  console.log(JSON.stringify(report));
}

main(...process.argv.slice(2)).catch(error => {
  console.error(error);
  process.exitCode = 1;
});
