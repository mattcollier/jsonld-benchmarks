'use strict';

const {rdf, print} = require('./measure');

function makeDocument(terms, scopedNodes) {
  const context = {
    type: '@type',
    Scoped: {
      '@id': 'urn:example:Scoped',
      '@context': {value: 'urn:example:value'}
    }
  };
  for(let i = 0; i < terms; ++i) {
    context[`t${i}`] = `urn:example:t${i}`;
  }
  // Hold the number of nodes fixed as the number of scoped nodes changes.
  const graph = Array.from({length: 10}, (_, i) =>
    i < scopedNodes ? {type: 'Scoped', value: 'example'} : {t0: 'example'});
  return {'@context': context, '@graph': graph};
}

exports.scoped = async function(processors) {
  const rows = [];
  for(const [terms, nodes] of [[5, 0], [100, 0], [100, 1], [100, 10],
    [500, 10]]) {
    rows.push(await rdf(`${terms} terms / ${nodes} scoped`, processors,
      makeDocument(terms, nodes), {safe: true, base: null},
      terms > 100 ? 20 : 80, 10 + nodes));
  }
  return rows;
};

if(require.main === module) {
  const paths = process.argv.slice(2);
  if(paths.length > 2) {
    console.error('Usage: node scoped-contexts.js [candidate [reference]]');
    process.exit(1);
  }
  const processors = paths.length ?
    paths.map(dir => require(require('node:path').resolve(dir))) :
    [require('jsonld-candidate'), require('jsonld-reference')];
  exports.scoped(processors).then(print);
}
