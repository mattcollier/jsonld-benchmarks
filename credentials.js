'use strict';

const {contexts} = require('@digitalbazaar/credentials-context');
const did = require('did-context');
const {securityLoader} = require('@digitalbazaar/security-document-loader');
const docs = require('./fixtures/credentials.json');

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

module.exports = {credentials, docs, documentLoader, local};
