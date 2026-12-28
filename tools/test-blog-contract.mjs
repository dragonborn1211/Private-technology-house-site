// Standalone format check. No publishing or rendering, no network, no key files.
import assert from 'node:assert/strict';
import {generateKeyPairSync, sign} from 'node:crypto';
import {validate, revision, approvalBytes, verifyPackage} from './blog-content.mjs';

const keys = generateKeyPairSync('ed25519');
const publicPem = keys.publicKey.export({format:'pem', type:'spki'});
const fixture = {
  id:'contract-example', version:1, locale:'ru', slug:'contract-example',
  title:'Example', description:'Synthetic contract test', body:'## Section\n\nSample.',
  publishedAt:'2020-03-01', updatedAt:'2020-03-01', status:'published',
  seoTitle:'Fixture', seoDescription:'Test only', category:'Test',
  sources:[{title:'Reference',url:'https://example.org/'}],
  related:['/automation'], canonical:'https://privatechouse.ru/blog/contract-example/'
};
const packet = article => ({
  destination:'privatechouse.ru', schema:'pth.blog.v2', article, approvedRevision:revision(article),
  signature:sign(null, approvalBytes(article), keys.privateKey).toString('base64url')
});
const sample=packet(fixture);
for (let i=0;i<2;i++) assert.equal(verifyPackage(sample, publicPem),fixture);
const english={...fixture,locale:'en', related:['/en/automation'], canonical:fixture.canonical.replace('/blog/','/en/blog/')};
assert.equal(verifyPackage(packet(english),publicPem),english);
for (const p of [
  {...sample, destination:'other'}, {...sample, approvedRevision:'missing'},
  {...sample, article:{...fixture,version:2}}, {...sample, article:{...fixture,body:'Edited'}},
  packet({...fixture, status:'draft'}), packet({...fixture,publishedAt:'2999-01-01',updatedAt:'2999-01-01'})
]) assert.throws(()=>verifyPackage(p,publicPem));
assert.throws(()=>verifyPackage(sample,generateKeyPairSync('ed25519').publicKey.export({format:'pem',type:'spki'})));
assert.throws(()=>verifyPackage(sample));
for(const invalid of [{locale:'xx'},{slug:'../x'},{status:'approved'},{canonical:fixture.canonical+'?test'},
  {sources:[]},{sources:[{url:'javascript:example',title:'unsafe'}]},{related:['/en/services']},{extra:true}])
  assert.throws(()=>validate({...fixture,...invalid}));
console.log('PASS · synthetic v2 envelopes · two locales, repeat, invalid input and signature checks · zero writes');
