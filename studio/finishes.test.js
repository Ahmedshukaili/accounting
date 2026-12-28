// Run with node --test studio/finishes.test.js. No host export required.
const {test}=require('node:test');
const assert=require('node:assert/strict');
global.window=global;
global.Mat6={woods:[['','','#986443']],stones:[['','','#f3eee7']]};
global.Doors={woods:Mat6.woods};
require('./finishes');
require('./wardrobe');
require('./cook18');
const fx=global.StudioFinish;

test('paint never enters the wood texture lookup, even for a matching colour',()=>{
  assert.equal(new Set(fx.palette.map(([c])=>c)).size,24);
  for(const [c] of fx.palette)assert.match(fx.paint(c),/^rgb\(\d+,\d+,\d+\)$/);
  assert.equal(fx.paint('#986443'),'rgb(152,100,67)');
  for(const bad of [undefined,null,'fff','#123456"','url(#grain)'])assert.equal(fx.paint(bad,'wood'),'wood');
});

test('changing fixtures leaves separate cabinet paints and hit areas intact',()=>{
  const d={w:195,h:240,led:1,plinth:0,pull:0,look:0,tone:0,upper:0,stone:0,
    units:[[{w:65,b:0,u:0},{w:65,b:2,u:1},{w:65,b:3,u:4}]],
    custom16:{paint:'#21493e',upperPaint:'#faf9f5',wall:'#efeabc'}};
  const render=()=>fx.kitchen(d,0,d.w,fx.rect,i=>`<g data-unit="${i}"/>`,()=>'');
  let previous=render();
  for(const [id,value] of Object.entries({sink:1,tap:2,handle:1,hood:2,hob:2,tint:2,splash:2,tile:1,cornice:2})) {
    d.custom16[id]=value;
    const result=render();
    assert.notEqual(result,previous,id);
    for(const color of ['#21493e','#faf9f5','#efeabc'])assert.ok(result.includes(fx.paint(color)));
    assert.equal(result.match(/data-unit=/g).length,3);
    assert.doesNotMatch(result,/undefined|NaN/);
    previous=result;
  }
  assert.equal(fx.planUnit(0,65,60,{b:2},d.custom16).match(/<circle/g).length,2);
  assert.equal(fx.planUnit(0,65,60,{b:2},{sink:2}),'');
});

test('door options fit changing leaf sizes without changing quoted dimensions',()=>{
  for(const [w,h,leaves] of [[90,200,1],[160,260,1.5],[300,340,2]]) {
    const d={kind:'exterior-door',w,h,tone:0,side:0,look:3,metal:0,
      custom16:{paint:'#abc123',trim:'#223344',side:2,frame:2,top:2,glassType:2,lock:2,mail:1,viewer:2}};
    const image=fx.door(d,leaves,fx.rect);
    assert.ok(image.includes(`${w} cm`) && image.includes(`${h} cm`));
    assert.ok(image.includes(fx.paint(d.custom16.trim)) && image.includes(fx.paint(d.custom16.paint)));
    assert.doesNotMatch(image,/undefined|NaN|width="-|height="-/);
  }
});

test('wardrobe front and inside accessories use their own bay and reserve space',()=>{
  const m={handles:0,led:1,custom16:{shoes:2,trouser:1,accessory:2,mirror:2,front:2}};
  assert.equal(fx.storage(m,0,2,68,190).bottom,119);
  assert.equal(fx.storage(m,1,72,68,190).bottom,190);
  const image=fx.front(m,[0,1,2,3].map(k=>({x:k*52.5,w:52.5,type:'hinge',left:k%2===0})),210,230,fx.paint('#faf9f5'),false);
  assert.equal(image.match(/#b8d2d6/g).length,1);
  assert.doesNotMatch(image,/undefined|NaN|url\(#vein/);
});
