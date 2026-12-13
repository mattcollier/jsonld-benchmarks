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
const packages = [
  checkout ? path.resolve(checkout) + path.sep : 'jsonld-candidate',
  'jsonld-reference'
];
const processors = packages.map(pkg => require(pkg));
assert.notEqual(...processors);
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

async function verify() {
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
      rows.push(await measure({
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

async function main(mode = 'all') {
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
    require('./report')(results, checkout);
  }
}

main(process.argv[2]).catch(error => {
  console.error(error);
  process.exitCode = 1;
});
