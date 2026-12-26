// Run from the repository root with node scripts/check-study-usage.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const files = Array.from({length: 8}, (_, i) =>
  JSON.parse(fs.readFileSync('study-examples/' + i + '.json', 'utf8')));
const source = fs.readFileSync('study.js', 'utf8');
const window = {};
let requests = 0;
const fetch = async path => {
  requests++;
  const part = path.match(/study-examples\/(\d)\.json/)[1];
  return {ok: true, json: async () => files[part]};
};
vm.runInNewContext(source.replace('return {mount,memory};','return {renderUsage};'), {window, fetch});
async function check() {
  const words = new Set();
  let total = 0;
  for (const file of files) {
    for (const [word,[examples,,,uses]] of Object.entries(file)) {
      assert(!words.has(word), word);
      words.add(word);
      const match = new RegExp('\\b' + word + 's?\\b', 'i');
      assert(uses.length >= 2, word);
      assert.equal(new Set(uses.map(r => r[0].toLowerCase())).size, uses.length, word);
      assert.equal(new Set(uses.map(r => r[2].toLowerCase())).size, uses.length, word);
      assert(examples.some(r => r[1]) || uses.some(r => r[3]), word);
      for (const [phrase,,sentence] of uses) {
        assert.match(phrase, match, word);
        assert.match(sentence, match, word);
        total++;
      }
      const container = {isConnected:true};
      await window.NEStudy.renderUsage(container,{word,en:'<test>',cn:'中文'});
      assert.equal(container.innerHTML.split('class="usage-group"').length-1, uses.length, word);
      assert(!container.innerHTML.includes('<test>'));
      assert(container.innerHTML.includes('<mark>'),word);
    }
  }
  assert.equal(words.size,20000);
  assert.equal(requests,8);
  const detached = {isConnected:false};
  await window.NEStudy.renderUsage(detached,{word:'run',en:'run',cn:'跑'});
  assert.equal(detached.innerHTML,undefined);
  console.log(words.size, 'words,',total,'uses,',requests,'requests');
}
check().catch(error => { console.error(error); process.exitCode = 1; });
