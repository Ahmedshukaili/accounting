// Run with node --test studio/closet18.test.js. No host export required.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');

function load() {
  const window={},document={documentElement:{lang:'en'},querySelector:()=>null,getElementById:()=>null};
  const context=vm.createContext({window,document,console});
  context.Mat6=window.Mat6={woods:[['','','#986443']],stones:[],lang:()=>1};
  for(const file of ['finishes.js','wardrobe.js','closet18.js','leaves18.js']) {
    vm.runInContext(fs.readFileSync(path.join(__dirname,file),'utf8').replace(/^window\.StudioFinish = /m,'var StudioFinish = window.StudioFinish = '),context);
  }
  // Same corner rule as the host script: depth plus the span of the chosen corner and its filler.
  window.Corner9={geom(d) {
    if(d.shape!=='L')return null;
    const i=d.corner??1,span=[0,32,45,40][i],gap=d.gap||5,reserve=d.depth+span+gap,net=[d.w-reserve,d.w2-reserve];
    return {i,span,gap,reserve,net,right:d.returnSide===1,t:d.depth,b:d.w2,w:d.w,valid:Math.min(...net)>=40};
  }};
  return window;
}
const window=load(),C=window.Closet18;
const plain=v=>JSON.parse(JSON.stringify(v));
const bay=(layout=0,more={})=>({layout,drawers:0,shelves:4,...more});
const design=(more={})=>({corner:1,gap:5,returnSide:0,shape:'straight',w:240,w2:160,w3:160,h:240,depth:60,door:'regular',glass:4,handles:0,tone:0,led:1,
  custom16:{interior:1,rail:1},runs:[[bay(0,{drawers:2}),bay(),bay(1)],[bay(),bay(1)],[bay(),bay(1)]],...more});
const sum=a=>a.reduce((x,y)=>x+y,0);
const valid=(d,i)=>{const w=C.widths(d,i);assert.equal(sum(w),C.lengths(d)[i]);assert.ok(w.every(n=>Number.isInteger(n)&&n>=40&&n<=100),String(w))};

test('old designs keep equal bays that add up exactly',()=>{
  for(const w of [100,200,235,241,449]) {
    const n=Math.ceil(w/100)+1,d=design({w,runs:[Array.from({length:n},()=>bay()),[bay()],[bay()]]});
    const list=C.widths(d,0);
    assert.equal(sum(list),w);
    assert.ok(list.every(v=>Math.abs(v-w/n)<1e-9));
  }
  const d=design(),before=plain(d);
  C.sanitize(d);
  assert.deepEqual(plain(d),before);
  assert.equal(C.shelves(d,0,2),null);
  assert.equal(C.rails(d,0,0),null);
  assert.deepEqual(plain(C.summary(d)),[]);
});

test('dividers move two bays only, within 40 to 100 cm',()=>{
  const d=design();
  C.setDivider(d,0,1,95);
  assert.deepEqual(plain(C.widths(d,0)),[95,65,80]);
  C.setDivider(d,0,1,300);
  assert.deepEqual(plain(C.widths(d,0)),[100,60,80]);
  C.setDivider(d,0,2,1);
  assert.deepEqual(plain(C.widths(d,0)),[100,40,100]);
});

test('typed widths borrow from other bays when the neighbour runs out',()=>{
  const d=design({w:200,runs:[[bay(),bay(),bay(),bay()],[bay()],[bay()]]});
  C.setWidth(d,0,1,80);
  assert.equal(C.widths(d,0)[1],80);valid(d,0);
  C.setWidth(d,0,3,500);
  valid(d,0);
  assert.deepEqual(plain(C.widthRange(d,0)),[40,80]);
});

test('custom widths follow a new length, bay count and shape',()=>{
  const d=design();
  C.setDivider(d,0,1,100);
  for(const w of [201,240,299,300])valid({...d,w},0);
  d.runs[0].push(bay(1));valid(d,0);
  d.runs[0].length=3;valid(d,0);
  const corner=design({shape:'L',w:300,w2:220,runs:[[bay(0,{w18:90}),bay(0,{w18:40}),bay()],[bay(0,{w18:50}),bay()],[bay()]]});
  C.sanitize(corner);
  valid(corner,0);valid(corner,1);
  assert.equal(corner.runs[2][0].w18,undefined);
});

test('shelves stay 15 cm apart through drags, counts and drawers',()=>{
  const d=design();
  C.setShelf(d,0,2,0,5);
  let list=C.shelves(d,0,2);
  assert.equal(list[0],C.base(d,0,2)+15);
  C.setShelf(d,0,2,0,400);
  list=C.shelves(d,0,2);
  assert.equal(list[1]-list[0],15);
  for(const shelves of [7,2,5])for(const drawers of [0,4]) {
    const next=plain(d);Object.assign(next.runs[0][2],{shelves,drawers});
    C.sanitize(next);
    const a=next.runs[0][2].shelf18;
    assert.equal(a.length,shelves);
    assert.ok(a[0]>=C.base(next,0,2)+15&&a.at(-1)<=222);
    a.slice(1).forEach((v,k)=>assert.ok(v-a[k]>=15));
  }
  const low=plain(d);Object.assign(low,{h:150});Object.assign(low.runs[0][2],{shelves:7,drawers:4});
  C.sanitize(low);
  assert.equal(low.runs[0][2].shelf18,undefined);
  assert.equal(C.shelfRange(low,0,2,0),null);
});

test('storage base matches the space reserved in the drawing',()=>{
  for(const shoes of [0,1])for(const trouser of [0,1])for(const accessory of [0,2])for(const plinthH of [0,2]) {
    const d=design({custom16:{shoes,trouser,accessory,plinthH}});
    for(const j of [0,1]) {
      const floor=d.h-[8,10,12][plinthH]-d.runs[0][j].drawers*15;
      assert.equal(d.h-C.base(d,0,j),window.StudioFinish.storage(d,j,2,77,floor).bottom);
    }
  }
});

test('capacity follows width, clear height and depth',()=>{
  const d=design({runs:[[bay(0,{use18:'long'}),bay(2,{use18:'short'}),bay(1,{use18:'shoes',shelves:7})],[bay()],[bay()]]});
  assert.equal(C.capacity(d).bays[0][0].count,15);
  // The original double rail leaves under 100 cm below each rail.
  assert.equal(C.capacity(d).bays[0][1].count,0);
  C.fitRails(d,0,1);
  assert.equal(C.capacity(d).bays[0][1].count,30);
  assert.equal(C.capacity(d).total.shoes,24);
  d.needs18={lenLong:200};
  assert.equal(C.capacity(d).total.long,0);
  assert.equal(C.capacity(design({depth:45})).total.long,0);
});

test('suggested layouts are buildable and really meet the need',()=>{
  const d=design({w:320,needs18:{long:10,short:20,folded:6,shoes:12,bags:4}});
  const result=C.suggest(d);
  assert.equal(result.missing.length,0);
  const next={...plain(d),runs:plain(result.runs)};
  valid(next,0);
  assert.ok(C.coverage(next).every(r=>r.have>=r.need));
  const saved=plain(next);
  C.sanitize(next);
  assert.deepEqual(plain(next),saved);
  assert.ok(C.sanitize({...plain(d),runs:plain(result.runs)}).runs[0].some(b=>b.drawers>0));
});

test('a wardrobe that is too small says what does not fit',()=>{
  const small=C.suggest(design({w:100,needs18:{long:60,shoes:80}}));
  assert.ok(small.missing.length>0);
  const low=C.suggest(design({h:150,needs18:{long:5}}));
  assert.equal(low.runs,null);
  assert.equal(low.missing[0].use,'long');
  assert.equal(C.suggest(design()),null);
});

test('large three-sided searches stay quick',()=>{
  const d=design({shape:'U',w:450,w2:450,w3:450,needs18:{long:60,short:150,folded:40,shoes:90,bags:30}});
  const start=process.hrtime.bigint(),result=C.suggest(d);
  assert.ok(Number(process.hrtime.bigint()-start)/1e6<3000);
  const next={...plain(d),runs:plain(result.runs)};
  for(const i of [0,1,2])valid(next,i);
});

test('openings report real conflicts',()=>{
  const codes=d=>C.collisions(d).map(c=>c.code);
  assert.deepEqual(plain(codes(design())),[]);
  assert.ok(codes(design({clear18:40})).includes('clear-leaf'));
  assert.ok(codes(design({clear18:49})).includes('clear-drawer'));
  assert.deepEqual(plain(codes(design({clear18:90}))),[]);
  // Hinges stand at 0, 96 and 192 cm, so a drawer bay across 96 cm is blocked.
  const drawer=design();drawer.runs[0][1].drawers=2;
  assert.ok(codes(drawer).includes('drawer-hinge'));
  assert.ok(codes(design({shape:'U'})).includes('leaf-run'));
  assert.ok(codes(design({shape:'L',w:260,w2:200,corner:0})).includes('leaf-leaf'));
  assert.ok(codes(design({door:'glass',glass:1})).includes('wide'));
});

test('plan frames keep every run in front of its own wall',()=>{
  for(const returnSide of [0,1]) {
    const d=design({shape:'L',w:300,w2:220,returnSide}),g=window.Corner9.geom(d);
    const leaf=C.openings(d).find(s=>s.id==='leaf:1:0');
    const x=leaf.poly.map(p=>p[0]);
    assert.ok(returnSide?Math.max(...x)<=g.w-60+1e-6:Math.min(...x)>=60-1e-6);
  }
  const box=C.bounds(design({open18:true,clear18:120}));
  assert.ok(box[3]>=180&&box[0]<=0&&box[2]>=240);
});

test('damaged saved state is cleaned without touching native fields',()=>{
  const d=design({needs18:{long:'9',shoes:-4,bags:3.4,extra:1,lenLong:9},open18:'yes',clear18:1e9});
  Object.assign(d.runs[0][0],{w18:'<b>',use18:'toString',rail18:[NaN],evil:1,shelf18:[1]});
  Object.assign(d.runs[0][2],{shelf18:[50,'x',90],use18:'long'});
  C.sanitize(d);
  assert.deepEqual(plain(d.runs[0][0]),{layout:0,drawers:2,shelves:4});
  assert.deepEqual(plain(d.runs[0][2]),{layout:1,drawers:0,shelves:4});
  assert.deepEqual(plain(d.needs18),{bags:3});
  assert.ok(!('open18' in d)&&!('clear18' in d));
});

test('drawings are finite for every use and shape',()=>{
  const uses=[bay(0,{use18:'long'}),bay(2,{use18:'short'}),bay(1,{use18:'shoes',shelves:8}),bay(1,{use18:'bags'}),bay(1,{use18:'folded'})];
  for(const shape of ['straight','L','U'])for(const door of ['regular','glass']) {
    const d=design({shape,door,w:420,w2:300,w3:300,corner:3,open18:true,clear18:60,runs:[plain(uses),plain(uses.slice(0,3)),plain(uses.slice(2))]});
    C.sanitize(d);C.setDivider(d,0,1,70);C.setShelf(d,0,2,1,60);
    const art=[C.planOverlay(d,0,0,1.2),C.openLeaves(d,0,232,'#986443'),C.notes(d,0,1.2),C.handles(d,0,2,1.2),...d.runs[0].map((_,j)=>C.items(d,0,j,2,60)),C.garments(d,'long',2,60,30,200)].join('');
    assert.doesNotMatch(art,/undefined|NaN|Infinity|width="-|height="-/);
    assert.ok(C.handles(d,0,2,1.2).match(/data-handle/g).length>10);
    assert.doesNotMatch(C.planOverlay(d,0,0,1.2)+C.notes(d,0,1.2),/data-handle/);
  }
  const d=design({runs:[uses,[bay()],[bay()]]});
  assert.ok(C.summary(d).every(line=>line.includes(': ')&&!/undefined|NaN/.test(line)));
  assert.match(C.summary(d).join(),/\b[ABC]\d/);
  assert.doesNotMatch(C.summary(d,true).join(),/\b[ABC]\d|undefined|NaN/);
  assert.equal(C.summary(d,true).length,C.summary(d).length);
});
