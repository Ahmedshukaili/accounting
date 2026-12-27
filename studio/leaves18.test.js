// Run with node --test studio/leaves18.test.js. No host export required.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');

const window={},document={documentElement:{lang:'en'},querySelector:()=>null,getElementById:()=>null};
const context=vm.createContext({window,document,console});
context.Mat6=window.Mat6={woods:[['','','#986443']],stones:[],lang:()=>1};
for(const file of ['finishes.js','wardrobe.js','closet18.js','leaves18.js','fronts18.js'])
  vm.runInContext(fs.readFileSync(path.join(__dirname,file),'utf8').replace(/^window\.StudioFinish = /m,'var StudioFinish = window.StudioFinish = '),context);
window.Corner9={geom(d) {
  if(d.shape!=='L')return null;
  const i=d.corner??1,span=[0,32,45,40][i],reserve=d.depth+span+(d.gap||5);
  return {i,span,reserve,net:[d.w-reserve,d.w2-reserve],right:d.returnSide===1,t:d.depth,b:d.w2,w:d.w};
}};
const L=window.Leaves18,C=window.Closet18,F=window.Fronts18,plain=v=>JSON.parse(JSON.stringify(v));
const bay=(more={})=>({layout:0,drawers:0,shelves:4,...more});
const bays=(...widths)=>widths.map(w18=>bay(w18?{w18}:{}));
const design=(more={})=>({fit18:1,corner:1,gap:5,returnSide:0,shape:'straight',w:240,w2:160,w3:160,h:240,depth:60,door:'regular',glass:4,handles:0,custom16:{},
  runs:[bays(0,0,0),bays(0,0),bays(0,0)],...more});
const list=(d,i=0)=>plain(L.list(d,i));
const near=(a,b,note)=>assert.ok(Math.abs(a-b)<1e-6,`${note||''} ${a} != ${b}`);
const whole=(d,i=0)=>{
  const all=list(d,i);let x=0;
  for(const leaf of all){near(leaf.x,x,'joined');x+=leaf.w}
  near(x,C.lengths(d)[i],'full run');
  return all;
};

test('hinged doors follow the units, with two in a wide one',()=>{
  const d=design({w:260,runs:[bays(60,100,55,45),bays(0,0),bays(0,0)]});
  assert.deepEqual(whole(d).map(l=>[l.bay,l.w,l.left]),[[0,60,true],[1,50,true],[1,50,false],[2,55,true],[3,45,false]]);
  // Every joint between units is also a joint between doors.
  for(const edge of [60,160,215])assert.ok(list(d).some(l=>Math.abs(l.x-edge)<1e-9));
});

test('no hinged door is wider than 60 cm or narrower than 22.5 cm',()=>{
  for(let w=100;w<=450;w+=7)for(let n=Math.ceil(w/100);n<=Math.min(10,w/40);n++) {
    const d=design({w,runs:[Array.from({length:n},()=>bay()),bays(0,0),bays(0,0)]});
    assert.ok(whole(d).every(l=>l.w<=60.000001&&l.w>=22.5),`${w}/${n}`);
  }
});

test('a unit of 45 to 60 cm takes one or two doors, as the customer asks',()=>{
  const d=design({w:150});
  assert.equal(list(d).length,3);
  L.setDoors(d,0,1,2);
  assert.deepEqual(list(d).map(l=>l.w),[50,25,25,50]);
  L.setDoors(d,0,1,1);
  assert.equal(d.runs[0][1].doors18,undefined);
  const wide=design();L.setDoors(wide,0,0,1);
  assert.equal(list(wide).length,6,'an 80 cm unit always has two');
});

test('sliding panels follow equal units and stay 60 to 120 cm wide',()=>{
  const d=design();L.setMode(d,0,'slide');
  assert.deepEqual(whole(d).map(l=>[l.type,l.w,l.track]),[['slide',80,0],['slide',80,1],['slide',80,0]]);
  for(let w=120;w<=450;w++)for(let n=Math.ceil(w/100);n<=Math.min(10,w/40);n++) {
    const e=design({w,runs:[Array.from({length:n},()=>bay()),bays(0,0),bays(0,0)]});
    L.setMode(e,0,'slide');
    const all=whole(e);
    assert.ok(all.length>1&&all.every(l=>l.type==='slide'&&l.w>=60-1e-6&&l.w<=120+1e-6),`${w}/${n}`);
    all.forEach((l,k)=>assert.equal(l.track,k%2));
  }
  // Narrow units: joints meet every second divider.
  const n=design({w:200,runs:[bays(0,0,0,0),bays(0,0),bays(0,0)]});L.setMode(n,0,'slide');
  assert.deepEqual(list(n).map(l=>l.w),[100,100]);
});

test('both kinds share a run, sliding in the middle or first',()=>{
  const five=design({w:400,runs:[bays(0,0,0,0,0),bays(0,0),bays(0,0)]});L.setMode(five,0,'mix');
  assert.deepEqual(whole(five).map(l=>[l.type[0],l.w]),[['h',40],['h',40],['s',80],['s',80],['s',80],['h',40],['h',40]]);
  const three=design();L.setMode(three,0,'mix');
  assert.deepEqual(whole(three).map(l=>[l.type[0],l.w]),[['s',80],['s',80],['h',40],['h',40]]);
  for(let w=160;w<=450;w++)for(let n=Math.ceil(w/100);n<=Math.min(10,w/40);n++) {
    const d=design({w,runs:[Array.from({length:n},()=>bay()),bays(0,0),bays(0,0)]});
    L.setMode(d,0,'mix');C.sanitize(d);
    const all=whole(d);
    assert.equal(L.mode(d,0),'mix',`${w}/${n}`);
    assert.ok(C.widths(d,0).every(v=>v>=40&&v<=100),`${w}/${n} ${C.widths(d,0)}`);
    assert.ok(all.every(l=>l.type==='slide'?l.w>=60-1e-6&&l.w<=120+1e-6:l.w<=60+1e-6));
  }
});

test('sliding is refused on a short run and falls back in a short group',()=>{
  const d=design({w:110,runs:[bays(0,0),bays(0,0),bays(0,0)]}),before=plain(d);
  assert.ok(L.can(d,0,'slide'));L.setMode(d,0,'slide');L.setMode(d,0,'mix');
  assert.deepEqual(plain(d),before);
  const one=design();L.setSlide(one,0,1,true);
  assert.equal(L.mode(one,0),'hinge');
  L.setSlide(one,0,2,true);
  assert.equal(L.mode(one,0),'mix');
  L.setMode(one,0,'hinge');
  assert.ok(one.runs[0].every(b=>!('slide18' in b)));
});

test('any number of doors in range is met exactly, on every layout',()=>{
  for(const shape of ['straight','L','U'])for(const w of [180,240,317,450])for(const w2 of [160,233,450]) {
    const {lo,hi}=L.range(design({shape,w,w2}));
    for(let n=lo-2;n<=hi+2;n++) {
      const d=design({shape,w,w2,w3:140,door:'glass',glass:n});
      d.runs=[0,1,2].map(i=>Array.from({length:Math.max(1,Math.ceil((C.lengths(d)[i]||160)/85))},()=>bay()));
      const {lo:a,hi:b}=L.range(d),want=Math.min(b,Math.max(a,n));
      L.target(d,n);C.sanitize(d);L.sanitize(d);
      assert.equal(L.total(d),want,`${shape} ${w} ${w2} ${n}`);
      assert.equal(d.glass,want);
      C.lengths(d).forEach((_,i)=>{
        assert.ok(C.widths(d,i).every(v=>v>=Math.min(40,C.lengths(d)[i])-1e-6&&v<=100+1e-6),String(C.widths(d,i)));
        assert.ok(whole(d,i).every(l=>l.w<=60+1e-6));
      });
    }
  }
});

test('the calculator number becomes glass doors, with wood for the rest',()=>{
  const few=design({door:'glass',glass:2,take18:2});L.sanitize(few);F.sanitize(few);
  assert.deepEqual(plain(F.list(few,0)),[0,0,2,2,0,0]);
  assert.deepEqual(plain(F.handoff(few)),{door:'glass',glass:2});
  assert.equal(few.pane18,2);assert.equal(few.take18,undefined);
  const four=design({door:'glass',glass:4,take18:4});L.sanitize(four);F.sanitize(four);
  assert.deepEqual(plain(F.list(four,0)),[2,2,2,2]);
  const slide=design({door:'glass'});L.setMode(slide,0,'slide');slide.take18=1;L.sanitize(slide);
  assert.deepEqual(plain(F.list(slide,0)),[0,2,0]);
  slide.take18=7;delete slide.front18;L.sanitize(slide);
  assert.equal(L.mode(slide,0),'hinge');assert.equal(L.total(slide),7);
});

test('an older draft is matched to its units and keeps each front in place',()=>{
  const d=design({w:200,runs:[bays(0,0),bays(0,0),bays(0,0)],front18:[[1,null,2,null]]});delete d.fit18;
  F.sanitize(d);
  L.sanitize(d);
  assert.equal(d.fit18,1);
  assert.deepEqual(plain(F.list(d,0)),[1,0,2,0]);
  const all=design({w:240,front18:[0,1,2].map(()=>Array(10).fill(1))});delete all.fit18;
  L.sanitize(all);
  assert.deepEqual(plain(F.list(all,0)),[1,1,1,1,1,1]);
  const glass=design({w:150,door:'glass',glass:5});delete glass.fit18;L.sanitize(glass);
  assert.equal(L.total(glass),5,'a count its units allow is kept');
});

test('a request already sent keeps its old doors until they are matched',()=>{
  const d=design({fit18:0,w:241}),before=plain(d);
  C.sanitize(d);L.sanitize(d);F.sanitize(d);
  assert.deepEqual(plain(d),before);
  assert.equal(L.list(d,0).length,5);
  assert.deepEqual(plain(L.summary(d)),[]);
  L.upgrade(d);
  assert.equal(L.list(d,0).length,6);
});

test('fronts stay where they were when the door system changes',()=>{
  const d=design();F.set(d,0,0,1);F.set(d,0,1,1);F.set(d,0,5,2);
  L.setMode(d,0,'slide');
  assert.deepEqual(plain(F.list(d,0)),[1,0,2]);
  L.setMode(d,0,'hinge');
  assert.deepEqual(plain(F.list(d,0)),[1,1,0,0,2,2]);
});

test('sliding doors never swing, and drawers must clear both rails',()=>{
  const d=design({shape:'U',w:240,runs:[bays(0,0,0),bays(0,0),bays(0,0)]});
  assert.ok(C.collisions(d).some(c=>c.code==='leaf-leaf'||c.code==='leaf-run'));
  for(const i of [0,1,2])L.setMode(d,i,'slide');
  assert.equal(C.collisions(d).filter(c=>c.code.startsWith('leaf')).length,0);
  const s=design({w:200,runs:[bays(50,50,50,50),bays(0,0),bays(0,0)]});L.setMode(s,0,'slide');
  s.runs[0].forEach(b=>{b.drawers=2});
  assert.deepEqual(plain(L.blocked(s,0)),[]);
  const odd=design({w:150,runs:[bays(50,50,50),bays(0,0),bays(0,0)]});L.setMode(odd,0,'slide');
  odd.runs[0].forEach(b=>{b.drawers=2});
  assert.deepEqual(plain(L.blocked(odd,0)),[1],'the middle unit sits behind both panels');
  assert.ok(C.collisions(odd).some(c=>c.code==='drawer-slide'&&c.bay===1));
});

test('hanging behind sliding doors needs 60 cm of depth',()=>{
  const d=design({depth:50});
  assert.ok(C.capacity(d).total.long>0);
  L.setMode(d,0,'slide');
  assert.ok(L.shallow(d,0));assert.equal(C.capacity(d).total.long,0);
  d.depth=60;
  assert.ok(!L.shallow(d,0));assert.ok(C.capacity(d).total.long>0);
});

test('a glass total always equals the doors drawn',()=>{
  const d=design({shape:'U',door:'glass'});L.sanitize(d);
  for(const step of [()=>L.setMode(d,1,'slide'),()=>L.setMode(d,0,'mix'),()=>{d.w=330},()=>{d.runs[0].push(bay())},()=>L.setMode(d,0,'hinge')]) {
    step();C.sanitize(d);L.sanitize(d);
    assert.equal(d.glass,F.all(d).flat().length);
  }
});

test('the drawing shows every door once and the summary names both kinds',()=>{
  const d=design({w:400,runs:[bays(0,0,0,0,0),bays(0,0),bays(0,0)]});L.setMode(d,0,'mix');F.set(d,0,3,1);F.set(d,0,2,2);
  const s=window.StudioFinish.front(d,L.list(d,0),400,230,'#986443',false,0);
  assert.ok(s.includes('#92b4be88')&&s.includes('M'));
  assert.deepEqual(plain(L.summary(d)),['Door system: 3 sliding doors, 80 cm wide; 4 hinged doors, 40 cm wide']);
  assert.equal(L.label(d),'Sliding and hinged doors');
  assert.ok(L.plan(d).match(/<path/g).length>=4);
  assert.equal(L.plan(design()),'');
});
