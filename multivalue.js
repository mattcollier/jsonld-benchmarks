'use strict';

const {rdf} = require('./measure');

// Keep one subject and predicate fixed to isolate duplicate detection.
// Include controls for short properties and a document with many subjects.
exports.multivalue = async processors => {
  const rows = [];
  const literal = i => ({'@value': i});
  const string = i => ({'@value': 'v' + i});
  const reference = i => ({'@id': 'urn:r' + i});
  const language = i => ({
    '@value': 'v' + (i % 100), '@language': i % 3 ? 'fr' : 'en'
  });
  for(const [name, build, size, quads, iterations, subjects = 1] of [
    ['Unique strings', string, 500, 500, 3],
    ['Unique numbers', literal, 500, 500, 3],
    ['Language tags', language, 500, 200, 5],
    ['Repeated numbers', i => literal(i % 10), 500, 10, 20],
    ['Node references', reference, 500, 500, 3],
    ['Ten values', literal, 10, 10, 150],
    ['One value', literal, 1, 1, 300],
    ['Many subjects', literal, 1, 250, 12, 250]
  ]) {
    const input = Array.from({length: subjects}, (_, k) => ({
      '@id': 'urn:s' + k,
      'urn:p': Array.from({length: size}, (_, i) => build(i))
    }));
    rows.push(await rdf(name, processors, input,
      {safe: true, skipExpansion: true}, iterations, quads));
  }

  const doc = {
    '@context': {v: 'urn:p'},
    '@id': 'urn:s',
    v: Array.from({length: 500}, (_, i) => 'v' + i)
  };
  rows.push(await rdf('With expansion', processors, doc, {safe: true}, 3, 500));
  return rows;
};
