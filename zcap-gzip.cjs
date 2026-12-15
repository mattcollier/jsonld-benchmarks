'use strict';
const assert = require('node:assert/strict');
const {createRequire} = require('node:module');
const path = require('node:path');
const fs = require('node:fs');
const load = createRequire(path.resolve(__dirname, '../../ezcap-express/package.json'));
const {execFileSync} = require('node:child_process');
const temp = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'zcap-gzip-'));
process.on('exit', () => fs.rmSync(temp, {recursive: true, force: true}));
const source = path.resolve(__dirname, '../http-signature-zcap-invoke');
// Load the unchanged baseline with exactly the candidate's dependencies.
fs.mkdirSync(path.join(temp, 'lib'));
for(const file of ['package.json', 'lib/index.js', 'lib/util.js']) {
  fs.writeFileSync(path.join(temp, file), execFileSync('git',
    ['show', '190952b:' + file], {cwd: source}));
}
fs.symlinkSync(path.join(source, 'node_modules'), path.join(temp, 'node_modules'));
const {signCapabilityInvocation} = require(path.join(temp, 'lib/index.js'));
const candidate = require(path.join(source, 'lib/index.js')).signCapabilityInvocation;
const browser = require(path.join(source, 'lib/util-browser.js'));
const {authorizeZcapInvocation} = load('./lib/index.js');
const {didKeyDriver} = load('./tests/helpers.js');
const keys = load('@digitalbazaar/ed25519-multikey');
const {Ed25519Signature2020: Suite} = load('@digitalbazaar/ed25519-signature-2020');
const {constants, createRootCapability} = load('@digitalbazaar/zcap');
const {ZcapClient} = load('@digitalbazaar/ezcap');

const url = 'https://example.org/documents';

async function fixtures() {
  const keysByDepth = [];
  for(let i = 0; i <= 5; ++i) {
    const key = await keys.generate();
    key.controller = 'did:key:' + key.publicKeyMultibase;
    key.id = key.controller + '#' + key.publicKeyMultibase;
    keysByDepth.push(key);
  }
  const root = keysByDepth[0].controller;
  let capability = createRootCapability({controller: root, invocationTarget: url});
  const requests = [];
  for(const [depth, key] of keysByDepth.entries()) {
    if(depth) {
      const client = new ZcapClient({SuiteClass: Suite,
        delegationSigner: keysByDepth[depth - 1].signer()});
      capability = await client.delegate({capability, controller: key.controller,
        invocationTarget: url, expires: capability.expires});
    }
    if([0, 1, 2, 5].includes(depth)) {
      const signer = key.signer();
      const sign = fn => fn({url, method: 'get',
        headers: {}, capability: depth ? capability : undefined,
        invocationSigner: signer, capabilityAction: 'read'});
      const pako = load('pako/dist/pako.esm.mjs').default;
      const implementations = [signCapabilityInvocation, candidate];
      if(depth) {
        assert.equal(browser.encodeCapability(capability),
          Buffer.from(pako.gzip(JSON.stringify(capability))).toString('base64url'));
      }
      const samples = [[], []];
      const sizes = [[], []];
      for(let batch = 0; batch < 20; ++batch) {
        for(const index of [batch % 2, 1 - batch % 2]) {
          const fn = implementations[index];
          let headers;
          const start = performance.now();
          for(let i = 0; i < 60; ++i) {
            headers = await sign(fn);
          }
          if(batch >= 6) {
            samples[index].push((performance.now() - start) * 1000 / 60);
          }
          sizes[index].push(Buffer.byteLength(headers['capability-invocation']));
          if(depth) {
            const header = headers['capability-invocation'];
            const encoded = header.match(/capability="([^"]+)"/)[1];
            const bytes = Buffer.from(encoded, 'base64url');
            assert.equal(new TextDecoder().decode(pako.ungzip(bytes)),
              JSON.stringify(capability));
          }
        }
      }
      // Schedule an immediate before each burst to measure how long other
      // event-loop work waits. Let the loop turn between bursts.
      const bursts = [[], []];
      for(let batch = 0; batch < 36; ++batch) {
        for(const index of [batch % 2, 1 - batch % 2]) {
          const start = performance.now();
          const delay = new Promise(resolve =>
            setImmediate(() => resolve(performance.now() - start)));
          await Promise.all(Array.from({length: 32}, () =>
            sign(implementations[index])));
          const ms = performance.now() - start;
          const delayMs = await delay;
          if(batch >= 6) {
            bursts[index].push({ms, delayMs});
          }
        }
      }
      console.log(JSON.stringify({node: process.version, depth, samples,
        headerBytes: sizes.map(values => [...new Set(values)]), bursts}));
      for(const fn of implementations) {
        requests.push({depth, headers: await sign(fn)});
      }
    }
  }
  return {root, requests};
}

async function measure() {
  const {root, requests} = await fixtures();
  const loader = load('@digitalbazaar/security-document-loader').securityLoader();
  loader.addStatic(constants.ZCAP_CONTEXT_URL, constants.ZCAP_CONTEXT);
  const resolveDocument = loader.build();
  const [parse, authorize] = authorizeZcapInvocation({
    documentLoader: resolveDocument,
    getExpectedValues: () => ({host: 'example.org', rootInvocationTarget: url}),
    getRootController: () => root,
    suiteFactory: () => new Suite(),
    async getVerifier({keyId}) {
      const verificationMethod = await didKeyDriver.get({url: keyId});
      return {verificationMethod, verifier: (await keys.from(verificationMethod)).verifier()};
    },
    onError({error}) { throw error; }
  });
  for(const {headers} of requests) {
    const run = () => new Promise((resolve, reject) => {
      const req = {headers: {...headers}, method: 'GET', originalUrl: '/documents'};
      const res = {status() {}, send() { reject(Error('Authorization failed')); }};
      parse(req, res, error => error ? reject(error) :
        authorize(req, res, error => error ? reject(error) :
          req.zcap?.verified ? resolve() : reject(Error('Missing verification'))));
    });

    await run();
  }
}
measure().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
