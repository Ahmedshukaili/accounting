// Run with node --test studio/fronts18.test.js. No host export required.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');

const window={},document={documentElement:{lang:'en'},getElementById:()=>null};
const context=vm.createContext({window,document,console});
context.Mat6=window.Mat6={woods:[['','','#986443']],stones:[],lang:()=>1};
for(const file of ['finishes.js','wardrobe.js','closet18.js','leaves18.js','fronts18.js'])
  vm.runInContext(fs.readFileSync(path.join(__dirname,file),'utf8').replace(/^window\.StudioFinish = /m,'var StudioFinish = window.StudioFinish = '),context);
window.Corner9={geom:()=>null};
const F=window.Fronts18,plain=v=>JSON.parse(JSON.stringify(v));
const design=(more={})=>({shape:'straight',w:200,w2:160,w3:120,h:240,depth:60,door:'regular',glass:4,handles:0,tone:0,custom16:{},runs:[[{},{}],[{}],[{}]],...more});
const draw=(d,run=0)=>window.StudioFinish.front(d,window.Leaves18.list(d,run),200,230,'#986443',d.door==='glass',run);

test('designs without door choices keep their old fronts',()=>{
  assert.deepEqual(plain(F.all(design())),[[0,0,0,0]]);
  assert.deepEqual(plain(F.all(design({door:'glass',glass:5}))),[[2,2,2,2,2]]);
  assert.deepEqual(plain(F.all(design({custom16:{mirror:2}}))),[[0,1,0,0]]);
  assert.deepEqual(plain(F.all(design({door:'glass',custom16:{mirror:2}}))),[[2,1,2,2]]);
  assert.deepEqual(plain(F.all(design({custom16:{mirror:1}}))),[[0,0,0,0]]);
  for(const d of [design(),design({door:'glass'}),design({custom16:{mirror:2}})]) {
    const before=plain(d);
    F.sanitize(d);
    assert.deepEqual(plain(d),before);
    // The older mirror option never said which door it was on.
    assert.deepEqual(plain(F.summary(d)),d.custom16.mirror===2?['Door fronts: AF1 Wood · AF2 Mirror · AF3 Wood · AF4 Wood']:[]);
  }
});

test('one door changes alone and never changes the number of doors',()=>{
  for(const door of ['regular','glass'])for(const kind of [0,1,2]) {
    const d=design({door,shape:'U'}),before=plain(F.all(d));
    F.set(d,1,0,kind);
    before[1][0]=kind;
    assert.deepEqual(plain(F.all(d)),before);
    assert.equal(d.door,door);
  }
});

test('an older mirror door stays put when another door changes, then can be replaced',()=>{
  const d=design({custom16:{mirror:2}});
  F.set(d,0,3,2);
  assert.deepEqual(plain(F.list(d,0)),[0,1,0,2]);
  assert.equal(d.custom16.mirror,0);
  F.set(d,0,1,0);
  assert.deepEqual(plain(F.list(d,0)),[0,0,0,2]);
  d.custom16.mirror=2;F.release(d);
  assert.deepEqual(plain(F.list(d,0)),[0,1,0,2]);
});

test('apply to all covers every run and later doors',()=>{
  const d=design({shape:'L'});
  F.set(d,0,0,2);F.setAll(d,1);
  assert.ok(plain(F.all(d)).flat().every(k=>k===1));
  assert.equal(F.choice(d),'mirror');
  d.w=440;
  assert.ok(plain(F.list(d,0)).every(k=>k===1));
  F.setAll(d,0);
  assert.equal(d.front18,undefined);
  assert.equal(F.choice(d),'regular');
});

test('stored choices survive a reload and bad data is dropped',()=>{
  const d=design();
  F.set(d,0,2,1);F.set(d,0,3,2);
  const again=F.sanitize(plain(d));
  assert.deepEqual(plain(F.list(again,0)),[0,0,1,2]);
  for(const bad of [null,'x',{},[[7,'1',true,null]],[null]])
    assert.equal(F.sanitize(design({front18:bad})).front18,undefined);
});

test('the summary names every door by its sheet code',()=>{
  const d=design({custom16:{tint:1}});
  F.set(d,0,1,1);F.set(d,0,3,2);
  assert.equal(F.choice(d),'mixed');
  assert.deepEqual(plain(F.summary(d)),['Door fronts: AF1 Wood · AF2 Mirror · AF3 Wood · AF4 Glass frosted']);
  assert.deepEqual(plain(F.summary(d,true)),['Door fronts: Door 1: Wood · Door 2: Mirror · Door 3: Wood · Door 4: Glass frosted'],'a customer copy has no codes');
  assert.equal(F.label(d),'Mixed doors: Wood 2, Mirror 1, Glass frosted 1');
  assert.deepEqual(plain(F.handoff(d)),{door:'glass',glass:1});
  assert.deepEqual(plain(F.handoff(design())),{door:'regular',glass:4});
});

test('the elevation draws each door with its own front',()=>{
  const d=design(),wood=draw(d);
  F.set(d,0,0,2);
  const mixed=draw(d);
  assert.notEqual(mixed,wood);
  assert.equal(mixed.split('#92b4be88').length-1,1);
  F.set(d,0,0,0);
  assert.equal(draw(d),wood);
});
