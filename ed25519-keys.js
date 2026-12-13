'use strict';

const assert = require('node:assert/strict');
const {registerHooks} = require('node:module');
const {pathToFileURL} = require('node:url');
const {measure} = require('./measure');
const keys = require('@digitalbazaar/ed25519-multikey');

// Load a second copy of the installed suite, changing only the handoff.
// Keep the method object, validation, export and native verification intact.
async function prototype(project = false) {
  const entry = pathToFileURL(require.resolve('@digitalbazaar/ed25519-signature-2020'));
  const url = new URL('Ed25519Signature2020.js?reuse=' + project, entry).href;
  const hook = registerHooks({
    load(id, context, next) {
      const result = next(id, context);
      if(id !== url) {
        return result;
      }
      let source = result.source.toString();
      // Fixture-only estimate for canonical public keys, not a general
      // replacement for Multikey export or handling other key formats.
      if(project) {
        const exportLine =
          '...await key.export({publicKey: true, includeContext: true}),';
        assert.ok(source.includes(exportLine));
        source = source.replace(exportLine, `id: key.id, controller: key.controller,
          publicKeyMultibase: key.publicKeyMultibase,`);
      }
      const read = 'const key = await Ed25519Multikey.from(verificationMethod);';
      const write = 'await this.assertVerificationMethod({verificationMethod});';
      assert.equal(source.split(read).length, 3);
      assert.ok(source.includes(write));
      return {...result, source: 'const pending = new WeakMap();\n' + source
        .replace(read, `const saved = pending.get(verificationMethod);
      pending.delete(verificationMethod);
      const key = saved && saved.value === verificationMethod.publicKeyMultibase ?
        saved.key : await Ed25519Multikey.from(verificationMethod);`)
        .replace(write, `pending.set(verificationMethod,
      {value: verificationMethod.publicKeyMultibase, key});
    ${write}`)};
    }
  });
  try {
    return (await import(url)).Ed25519Signature2020;
  } finally {
    hook.deregister();
  }
}

module.exports = async ({Suite, jsigs, credentials, docs, documentLoader, reverse}) => {
  const Reuse = await prototype();
  const Project = await prototype(true);
  assert.equal(Object.getPrototypeOf(Reuse), Object.getPrototypeOf(Suite));
  const key = await keys.generate({seed: new Uint8Array(32).fill(42)});
  key.controller = 'did:key:' + key.publicKeyMultibase;
  key.id = key.controller + '#' + key.publicKeyMultibase;
  const raw = (await documentLoader(key.id)).document;
  const imported = await keys.from(raw);
  const options = {publicKey: true, includeContext: true};
  const normalized = await new Suite().getVerificationMethod({
    proof: {verificationMethod: key.id}, documentLoader
  });
  const stages = {};
  for(const [name, job] of Object.entries({
    importLoaded: () => keys.from(raw),
    exportPublic: () => imported.export(options),
    importNormalized: () => keys.from(normalized)
  })) {
    stages[name] = await measure({name, jobs: [job], iterations: 500,
      batches: 15, check: value =>
        assert.equal(value.publicKeyMultibase, key.publicKeyMultibase)});
  }
  const opts = suite => ({suite, documentLoader,
    purpose: new jsigs.purposes.AssertionProofPurpose()});
  const rows = [];
  for(const [id, name] of Object.entries(credentials)) {
    const signed = await jsigs.sign({...docs[id]}, opts(new Suite({
      signer: key.signer(), date: '2025-01-01T00:00:00Z'})));
    const verify = (Type, input) => jsigs.verify(input, opts(new Type()));
    const check = result => {
      if(!result.verified) {
        throw result.error;
      }
      assert.equal(result.results.length, 1);
    };
    const types = reverse ? [Suite, Reuse, Project] : [Project, Reuse, Suite];
    for(const Type of types) {
      const result = await verify(Type, signed);
      check(result);
      assert.deepEqual(result.results[0].verificationMethod, normalized);
      assert.equal((await verify(Type, {...signed, id: signed.id + '-changed'}))
        .verified, false);
    }
    const {samples} = await measure({name, iterations: 40, batches: 15,
      jobs: types.map(Type => () => verify(Type, signed)), check});
    const [project, reuse, original] = reverse ? samples.reverse() : samples;
    rows.push({name, project, reuse, original});
  }
  return {node: process.version, cpu: require('node:os').cpus()[0].model,
    reverse, loadedType: raw.type, stages, rows};
};
