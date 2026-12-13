'use strict';

const assert = require('node:assert/strict');
const {createRequire} = require('node:module');
const {contexts} = require('@digitalbazaar/credentials-context');
const did = require('did-context');
const {securityLoader} = require('@digitalbazaar/security-document-loader');
const {Ed25519Signature2020: Suite} =
  require('@digitalbazaar/ed25519-signature-2020');
const {generate} = require('@digitalbazaar/ed25519-multikey');
const jsigs = require('jsonld-signatures');
const {measure, rdf, print} = require('./measure');
const {scoped} = require('./scoped-contexts');
const docs = require('./fixtures/credentials.json');

const {expand, measureContexts} = require('./expansion');
const {multivalue} = require('./multivalue');
const path = require('node:path');
const checkout = process.argv[3];
const reference = process.argv[4];
const single = reference === '--single';
if(single) {
  assert.ok(['rdf', 'frozen'].includes(process.argv[2]));
}
const packages = [
  checkout ? path.resolve(checkout) + path.sep : 'jsonld-candidate'
];
if(!single) {
  packages.push(reference ?
    path.resolve(reference) + path.sep : 'jsonld-reference');
}
const processors = packages.map(pkg => require(pkg));
if(!single) {
  assert.notEqual(...processors);
}
const credentials = {
  degree: 'University degree', vc2: 'Alumni (VC 2.0)', status: 'Status list',
  badge: 'Open Badge', citizen: 'Citizenship', resident: 'Permanent resident',
  eu: 'European learning'
};
const local = new Map([...contexts, ...did.contexts,
  [docs.badge['@context'][1], require('./fixtures/ob.json')],
  [docs.vc2['@context'][1], {
    '@context': {'@vocab': 'https://www.w3.org/ns/credentials/examples#'}
  }]
]);
const fallback = securityLoader().build();
async function documentLoader(url) {
  if(!local.has(url)) {
    return fallback(url);
  }
  return {document: local.get(url), documentUrl: url, contextUrl: null,
    tag: 'static'};
}

// Only freeze private copies of the local loader fixtures. Inline contexts
// in the credentials and the standard timing suite stay mutable.
function freezeJson(value) {
  if(value && typeof value === 'object') {
    for(const child of Object.values(value)) {
      freezeJson(child);
    }
    Object.freeze(value);
  }
  return value;
}

async function convert() {
  const rows = [];
  const inputs = {...credentials, integrity: 'Data integrity proof', did: 'DID'};
  for(const [id, name] of Object.entries(inputs)) {
    rows.push(await rdf(name, processors, docs[id], {
      base: null, safe: true, rdfDirection: 'i18n-datatype', documentLoader
    }, 80));
  }
  return rows;
}

async function verify(measureJob = measure) {
  const key = await generate();
  key.controller = 'did:key:' + key.publicKeyMultibase;
  key.id = key.controller + '#' + key.publicKeyMultibase;
  const options = signer => ({
    suite: new Suite({signer}), documentLoader,
    purpose: new jsigs.purposes.AssertionProofPurpose()
  });

  // Only swap the RDF conversion used by the signature library. Calls are
  // serial, and both builds use the same canonicalizer and key resolver.
  const jsonld = createRequire(require.resolve('jsonld-signatures'))('jsonld');
  const original = jsonld.toRDF;
  const rows = [];
  let active, calls;
  jsonld.toRDF = (...args) => {
    ++calls;
    return active.toRDF(...args);
  };
  try {
    for(const [id, name] of Object.entries(credentials)) {
      active = processors[1];
      const signed = await jsigs.sign(structuredClone(docs[id]),
        options(key.signer()));
      const altered = structuredClone(signed);
      altered.id += '-changed';
      const jobs = processors.map(processor => async (input = signed) => {
        active = processor;
        calls = 0;
        const result = await jsigs.verify(input, options());
        assert.ok(calls >= 2, 'Expected document and proof RDF conversions');
        return result;
      });
      for(const run of jobs) {
        assert.equal((await run(altered)).verified, false, name);
      }
      rows.push(await measureJob({
        name, iterations: 30, batches: 7,
        jobs: jobs.map(run => async () => {
          const result = await run();
          if(!result.verified) {
            throw result.error;
          }
          return result;
        }),
        check: result => assert.equal(result.verified, true)
      }));
    }
    return rows;
  } finally {
    jsonld.toRDF = original;
  }
}

// Run separately from timing tests. Forced collection affects elapsed time.
async function allocations() {
  const {getHeapStatistics} = require('node:v8');
  const bytes = () => getHeapStatistics().total_allocated_bytes;
  if(!global.gc || !Number.isFinite(bytes())) {
    throw new Error('Run npm run benchmark:memory on Node.js 26.');
  }
  const rows = [];
  for(const [id, name] of Object.entries(credentials)) {
    const options = {base: null, safe: true, rdfDirection: 'i18n-datatype',
      documentLoader};
    const jobs = processors.map(p => () => p.toRDF(docs[id], options));
    const expected = await jobs[1]();
    const samples = [[], []];
    for(const job of jobs) {
      for(let i = 0; i < 100; ++i) {
        await job();
      }
    }
    for(let batch = 0; batch < 5; ++batch) {
      for(const index of [batch % 2, 1 - batch % 2]) {
        const run = jobs[index];
        let result;
        global.gc();
        const start = bytes();
        for(let i = 0; i < 250; ++i) {
          result = await run();
        }
        samples[index].push((bytes() - start) / 250);
        assert.deepEqual(result, expected);
      }
    }
    const [candidate, reference] = samples.map(values =>
      values.sort((a, b) => a - b)[2]);
    rows.push({name, candidate, reference});
  }
  const sum = key => rows.reduce((total, row) => total + row[key], 0);
  rows.push({name: 'Seven credentials', candidate: sum('candidate'),
    reference: sum('reference')});
  console.table(rows.map(({name, candidate, reference}) => ({
    name, candidateBytes: Math.round(candidate),
    referenceBytes: Math.round(reference),
    reductionPct: (100 * (1 - candidate / reference)).toFixed(1)
  })));
}

async function main(mode = 'all') {
  if(mode === 'proof-rdf') {
    return require('./proof-rdf')({verify, processor: processors[0]});
  }
  if(mode === 'profile') {
    return require('./profile')({verify, candidate: packages[0], checkout});
  }
  if(mode === 'memory') {
    return allocations();
  }
  if(mode === 'frozen') {
    for(const [url, doc] of local) {
      local.set(url, freezeJson(structuredClone(doc)));
    }
    mode = 'rdf';
  }
  if(single) {
    console.log(JSON.stringify(await convert()));
    return;
  }
  const tasks = {
    scoped: () => scoped(processors), rdf: convert, verify,
    expand: () => expand(packages),
    multivalue: () => multivalue(processors),
    contexts: () => measureContexts(packages)
  };
  assert.ok(['all', 'report', ...Object.keys(tasks)].includes(mode));
  const results = {};
  for(const [name, task] of Object.entries(tasks)) {
    if(mode === 'all' || mode === 'report' || mode === name) {
      console.log(name);
      results[name] = await task();
      print(results[name]);
    }
  }
  if(mode === 'report') {
    require('./report')(results, checkout, reference);
  }
}

main(process.argv[2]).catch(error => {
  console.error(error);
  process.exitCode = 1;
});
