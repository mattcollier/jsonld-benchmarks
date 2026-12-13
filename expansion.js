'use strict';

const assert = require('node:assert/strict');
const path = require('node:path');
const {measure, print} = require('./measure');

function graph(kind, width, count) {
  const context = {ex: 'https://example.org/', child: 'ex:child'};
  const row = {};
  for(let i = 0; i < width; ++i) {
    const term = 'p' + i;
    const iri = context.ex + term;
    context[term] = iri;
    const key = kind === 'Full IRIs' ? iri :
      kind === 'Compact IRIs' ? 'ex:' + term : term;
    row[key] = 'a';
  }
  const nodes = Array.from({length: count}, () =>
    kind === 'Nested' ? {child: {...row}} : {...row});
  return {'@context': context, '@graph': nodes};
}

function definitions(kind) {
  const context = {ex: 'https://example.org/'};
  for(let i = 0; i < 250; ++i) {
    const iri = context.ex + 'p' + i;
    let value = iri;
    if(kind === 'Typed') {
      value = {'@id': iri, '@type': '@id'};
    } else if(kind === 'Prefix') {
      value = 'ex:p' + i;
    } else if(kind === 'Protected') {
      value = {'@id': iri, '@protected': true};
    }
    context['p' + i] = value;
  }
  return {'@context': context, p1: 'urn:test'};
}

async function run(builds, name, doc, cold, iterations = cold ? 40 : 10) {
  const jobs = builds.map(({jsonld, ContextResolver}) => () => {
    const options = {safe: true};
    if(cold) {
      options.contextResolver = new ContextResolver({sharedCache: new Map()});
    }
    return jsonld.expand(doc, options);
  });
  const expected = await jobs.at(-1)();
  assert.equal(expected.length, doc['@graph']?.length ?? 1);
  return measure({
    name, jobs, iterations,
    check: result => assert.deepEqual(result, expected)
  });
}

function loadBuilds(packages) {
  return packages.map(pkg => ({
    jsonld: require(pkg),
    ContextResolver: require(pkg + '/lib/ContextResolver')
  }));
}

exports.measureContexts = async function(packages) {
  const builds = loadBuilds(packages);
  const rows = [];
  for(const kind of ['Compact IRI', 'Full IRI', 'Scoped', 'Protected']) {
    for(const size of [50, 250, 500]) {
      const context = {ex: 'https://ex.org/'};
      for(let i = 0; i < size; ++i) {
        const term = 't' + i;
        const id = context.ex + term;
        if(kind === 'Compact IRI') {
          context['ex:' + term] = {'@id': id, '@type': '@id'};
        } else if(kind === 'Full IRI') {
          context[id] = {'@id': 'ex:' + term, '@type': '@id'};
        } else if(kind === 'Scoped') {
          context[term] = {'@id': id, '@context': {prop: 'urn:p'}};
        } else {
          context[term] = {'@id': id, '@protected': true};
        }
      }
      const doc = {'@context': context, 'ex:t0': 'urn:value'};
      const calls = size === 50 ? 8 : size === 250 ? 2 : 1;
      rows.push(await run(builds, kind + ' / ' + size, doc, true, calls));
    }
  }
  return rows;
};

exports.expand = async function(packages) {
  const builds = loadBuilds(packages);
  const rows = [];
  for(const [kind, width, count] of [
    ['Flat', 10, 100], ['Wide', 100, 10], ['Full IRIs', 10, 100],
    ['Single node', 200, 1], ['Compact IRIs', 10, 100], ['Nested', 10, 100]
  ]) {
    rows.push(await run(builds, kind, graph(kind, width, count), false));
  }
  for(const kind of ['Simple', 'Typed', 'Prefix', 'Protected']) {
    rows.push(await run(builds, 'Cold / ' + kind, definitions(kind), true));
  }
  const mixed = [null, false, 42, 'ok', {'@value': 'v'}];
  for(const [name, size, makeItem] of [
    ['Strings', 1000, i => 'value' + i],
    ['Mixed values', 1000, i => mixed[i % mixed.length]],
    ['Nested pairs', 1000, i => [i, i + 1]],
    ['Objects', 250, i => ({v: i})],
    ['References', 250, i => ({'@id': 'urn:node:' + i})],
    ['Value objects', 250, i => ({'@value': i})],
    ['Numbers', 1000, i => i]
  ]) {
    const v = Array.from({length: size}, (_, i) => makeItem(i));
    const doc = {'@context': {v: 'urn:v'}, v};
    rows.push(await run(builds, 'Array / ' + name, doc, false, 8));
  }
  return rows;
};

if(require.main === module) {
  const args = process.argv.slice(2);
  if(args.length > 2) {
    throw new Error('Usage: node expansion.js [candidate [reference]]');
  }
  const packages = args.length ? args.map(dir => path.resolve(dir) + path.sep) :
    ['jsonld-candidate', 'jsonld-reference'];
  exports.expand(packages).then(print).catch(error => {
    console.error(error);
    process.exitCode = 1;
  });
}
