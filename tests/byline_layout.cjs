// Run with node tests/byline_layout.cjs. No browser or PDF library is needed.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const app = vm.createContext({});
for (const module of ['core','smart']) {
  vm.runInContext(fs.readFileSync(path.join(__dirname,'../src',module+'.js'),'utf8'),app);
}
const row = (s,x,y,height=10) => ({
  str:s, height, width:s.length*height*.5, transform:[height,0,0,height,x,800-y]
});
const header = [row('Brief communications',30,30),row('A spatial process on random trees',30,94,22)];
function author(lines,properties={}) {
  return app.extract([...header,...lines],800,{Author:'Fake Creator',...properties},'anonymous.pdf').author;
}
const bibliography = [row('1. Smith, J. Example journal.',315,650,8),row('2. Jones, E. Another journal.',315,660,8)];
const lab = row('Department of Applied Mathematics',315,630,8);
const signature = [row('The observed behavior agrees with the prediction.',315,606),
                   row('Mira Patel',315,618),lab,...bibliography];
assert.equal(author([]),'');
assert.equal(author([row('Edited by Mira Patel',30,118)]),'');
assert.equal(author([row('Received: 12 March 2020',30,118),...bibliography]),'');
assert.equal(author([row('Corresponding author: Mira Patel',30,118)]),'');
assert.equal(author([lab,...bibliography]),'');
assert.equal(author(signature),'Mira Patel');
assert.equal(author(signature.slice(1)),'');
assert.equal(author(signature.slice(0,-1)),'');
assert.equal(author([row('Please address correspondence to the following editor.',315,606),...signature.slice(1)]),'');
assert.equal(author([row('Cover page',30,45),...signature]),'');
assert.equal(author([row('There was no author information.',30,120)],{Title:'Unprinted article title'}),'');
console.log('Passed 10 negative layouts and one signed short communication.');
