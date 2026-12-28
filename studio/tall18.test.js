// Run with node --test studio/tall18.test.js. No host export required.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');

const Corner9={geom(d){
  if(d.shape!==1)return null;
  const reserve=d.depth+5;
  return {i:0,span:0,gap:5,reserve,net:[d.w-reserve,d.b-reserve],right:d.returnSide===1,t:d.depth,b:d.b,w:d.w,valid:true};
}};
const woods=[['بلوط','Oak','#986443'],['جوز','Walnut','#5b3a22']];
const context=vm.createContext({Corner9,JSON,document:{documentElement:{lang:'en'}},Mat6:{woods,stones:[['','White','#f3eee7']],lang:()=>1},Doors:{woods}});
context.window=context;
for(const file of ['finishes','kitchen18','tall18','cook18','cold18','parts18'])vm.runInContext(fs.readFileSync(path.join(__dirname,file+'.js'),'utf8'),context);
const {Cook18:C,Cold18:F,Tall18:T,Kitchen18:K,Parts18:P,StudioFinish:fx}=context;
const plain=v=>JSON.parse(JSON.stringify(v));

const row=(...list)=>list.map(([w,b,u=0])=>({w,b,u,drawers:3}));
const design=(units,extra={})=>{
  const shape=units.length-1,sum=run=>run.reduce((n,m)=>n+m.w,0);
  const d={kind:'kitchen',shape,h:250,depth:60,corner:0,gap:5,returnSide:0,island:0,il:160,iw:85,tone:0,upper:1,stone:0,look:0,pull:0,plinth:0,led:1,
    custom16:{plinthH:1,oven:1,hood:1,topThick:2},units,...extra};
  d.w=sum(units[0])+(shape===1?65:0);d.b=shape?sum(units[1])+(shape===1?65:60):260;d.c=shape===2?sum(units[2])+60:240;
  d.lengths=[d.w,d.b,d.c].slice(0,shape+1);
  K.initial(d);
  return d;
};
const straight=()=>design([row([60,1],[60,2],[60,4],[60,0],[60,3,4],[60,1])]);
const total=run=>run.reduce((n,m)=>n+m.w,0);

test('a tall cabinet replaces both units, is 60 cm wide and keeps the run length',()=>{
  const d=design([row([45,1],[60,2],[75,0],[60,3,4],[80,1])]),length=total(d.units[0]);
  T.convert(d,0,0,1);
  assert.deepEqual(plain(d.units[0][0]),{w:60,b:6,u:3,drawers:3,low:0,skin:0,steel:0,kit:1});
  assert.equal(total(d.units[0]),length);
  assert.ok(d.units[0].every(m=>m.w>=35&&m.w<=100&&([2,3,4,6].includes(m.b)?m.w>=60:true)));
  const wide=design([row([90,1],[100,2],[100,3,4],[100,1])]);
  T.convert(wide,0,0,0);
  assert.equal(wide.units[0][0].w,90,'the rest cannot take more than 100 cm');
  assert.equal(total(wide.units[0]),390);
});

test('one oven stays in the kitchen, and a microwave leaves the hob oven alone',()=>{
  const d=straight(),hob=d.units[0][4];
  T.convert(d,0,0,1);
  assert.equal(C.kind(d,hob),0);
  T.setKit(d,d.units[0][0],2);
  assert.equal(C.kind(d,hob),1);
  C.setKind(d,hob,0);
  T.setKit(d,d.units[0][0],0);
  assert.equal(C.kind(d,hob),0,'a second oven chosen on purpose is kept');
  const direct=straight();T.convert(direct,0,0,0);
  assert.deepEqual(plain(direct.units[0][4]),{w:60,b:3,u:4,drawers:3,cook:1,under:1,back:1});
});

test('unknown settings are dropped and other units carry none',()=>{
  const d=straight();
  Object.assign(d.units[0][0],{b:6,u:0,kit:9,low:'<b>',skin:1,steel:-1});
  Object.assign(d.units[0][1],{kit:1,steel:1});
  T.clean(d);
  assert.deepEqual(plain(d.units[0][0]),{w:60,b:6,u:3,drawers:3,kit:0,low:0,skin:1,steel:0});
  assert.deepEqual(plain(d.units[0][1]),{w:60,b:2,u:0,drawers:3});
  T.remove(d,0,0);
  assert.deepEqual(plain(d.units[0][0]),{w:60,b:0,u:0,drawers:3});
});

test('zones fill the height, level with the base fronts and the wall cabinets',()=>{
  const d=straight();
  for(const kit of [0,1,2])for(const low of [0,1]) {
    const z=plain(T.zones(d,{kit,low},10));
    assert.equal(z[0].from,10);assert.equal(z.at(-1).to,250);
    z.slice(1).forEach((a,i)=>assert.equal(a.from,z[i].to));
    assert.ok(z.some(a=>a.to===148));
    if(kit!==2)assert.ok(z.some(a=>a.to===87));
    for(const a of z){if(a.type==='oven')assert.ok(a.to-a.from>=60.8);if(a.type==='micro')assert.ok(a.to-a.from>=46.8)}
  }
});

test('the worktop stops at the cabinet and includes the corner',()=>{
  const units=row([60,1],[60,6,3],[60,1]);
  assert.deepEqual(plain(T.tops(units,180)),[[0,60],[120,60]]);
  assert.deepEqual(plain(T.tops(row([60,6,3],[60,1]),120,65)),[[-65,65],[60,60]]);
  assert.deepEqual(plain(T.tops(row([60,1]),60)),[[0,60]]);
  for(const returnSide of [0,1]) {
    const d=design([row([60,1],[60,2],[60,1]),row([60,1],[60,3,4])],{returnSide});
    assert.deepEqual(plain(P.tops(d)),[{code:'TA',run:0,length:245},{code:'TB',run:1,length:125}]);
    const free=T.ends(d,0).free[0];
    T.convert(d,0,free,0);
    assert.deepEqual(plain(P.tops(d))[0],{code:'TA',run:0,length:185});
  }
});

test('drawings and parts cover every option without gaps in the markup',()=>{
  for(const look of [0,1,2])for(const kit of [0,1,2])for(const low of [0,1])for(const skin of [0,1]) {
    const d=straight();d.look=look;
    T.convert(d,0,5,kit);Object.assign(d.units[0][5],{low,skin,steel:low});
    const art=fx.kitchen(d,0,d.w,fx.rect,i=>`<g data-unit="${i}"/>`,()=>'')+T.opened(d,d.units[0][5],300,10,'#abc')+fx.planUnit(300,60,60,d.units[0][5],d.custom16,d);
    assert.doesNotMatch(art,/undefined|NaN|(?:width|height)="-/);
    assert.equal(art.match(/data-unit=/g).length,6);
    const part=P.list(d).find(p=>p.type==='tall');
    assert.equal(part.code,'A6');assert.deepEqual(plain(part.size),[60,240,60]);
    assert.ok(!P.list(d).some(p=>p.code==='A6U'));
  }
});

test('a kitchen without a tall cabinet is drawn as before',()=>{
  const d=straight(),art=fx.kitchen(d,0,d.w,fx.rect,()=>'',()=>'');
  assert.ok(art.includes('<rect x="-2" y="159" width="364" height="4"'));
  assert.equal(art.match(/x="-2"/g).length,1);
});

test('advice names the hob, a split worktop and a window behind the cabinet',()=>{
  const d=design([row([60,1],[60,2],[60,6,3],[60,3,4],[60,1])]);T.clean(d);
  const kinds=()=>plain(K.conflicts(d).map(c=>c.kind));
  assert.deepEqual(kinds(),['tallHob','tallSplit']);
  Object.assign(d.room18,{on:1,w:460,d:400,h:270,openings:[{type:'window',wall:0,pos:130,w:40,h:100,sill:110,swing:0}]});
  assert.ok(kinds().includes('tallWindow'));
});

test('alternative layouts keep the tall cabinet with its settings',()=>{
  const d=straight();Object.assign(d.room18,{on:1,w:460,d:420,h:270});
  T.convert(d,0,5,2);d.units[0][5].skin=1;
  const list=K.alternatives(d);
  assert.ok(list.length>2);
  for(const {design:x} of list) {
    const talls=x.units.slice(0,x.shape+1).flat().filter(T.is);
    assert.deepEqual(plain(talls),[plain(d.units[0][5])]);
    K.geometry(x).frames.forEach((f,i)=>assert.equal(total(x.units[i]),f.len));
    assert.ok(!K.conflicts(x).some(c=>['tallHob','tallSplit','tallWindow'].includes(c.kind)),K.conflicts(x).map(c=>c.text).join());
  }
});

test('the open appliance door and drawers sweep the floor in front',()=>{
  const d=straight();T.convert(d,0,0,0);d.room18.open=['0-0'];
  const unit=K.geometry(d).units[0];
  assert.deepEqual(plain(K.openShapes(d,unit).map(s=>[s.kind,s.reach])),[['flap',50]]);
  unit.m.low=1;
  assert.deepEqual(plain(K.openShapes(d,unit).map(s=>s.kind)),['flap','leaf']);
});

test('removing the tall oven gives the hob its oven back, once the last one goes',()=>{
  const d=straight(),hob=d.units[0][4];
  T.convert(d,0,0,0);T.convert(d,0,5,2);
  assert.equal(C.kind(d,hob),1);
  T.remove(d,0,0);
  assert.equal(C.kind(d,hob),1,'another tall oven is still there');
  T.setKit(d,d.units[0][5],1);
  assert.deepEqual(plain(hob),{w:60,b:3,u:4,drawers:3},'as it was before');
  C.setKind(d,hob,1);
  T.setKit(d,d.units[0][5],0);T.remove(d,0,5);
  assert.equal(C.kind(d,hob),1,'a hob chosen without an oven stays without one');
});

test('a tall cabinet never stays narrower than the appliance',()=>{
  const narrow=row([57,6,3],[63,1],[60,2]);
  T.refit(narrow,false);
  assert.equal(narrow[0].w,60);assert.equal(total(narrow),180);
  const wide=row([80,6,3],[50,1],[60,2]);
  T.refit(wide,false);
  assert.equal(wide[0].w,80,'a width chosen by the customer is kept');
  T.refit(wide,true);
  assert.equal(wide[0].w,60);assert.equal(total(wide),190);
});

test('a fridge cabinet has its own settings and drops them when the appliance changes',()=>{
  const d=straight(),m=d.units[0][0];
  T.convert(d,0,0,3);
  assert.deepEqual(plain(m),{w:60,b:6,u:3,drawers:3,low:0,skin:0,steel:1,kit:3,show:0,wide:0});
  assert.equal(C.kind(d,d.units[0][4]),0,'a fridge takes no oven');
  Object.assign(m,{show:7,wide:'9',steel:2});T.clean(d);
  assert.deepEqual([m.show,m.wide,m.steel],[0,0,2]);
  T.setWide(d,m,2);
  assert.equal(m.w,90);
  T.setKit(d,m,1);
  assert.deepEqual(plain(m),{w:60,b:6,u:3,drawers:3,low:0,skin:0,steel:0,kit:1});
});

test('a wide fridge keeps the run length and its width after a rebuild',()=>{
  const d=straight(),length=total(d.units[0]);
  T.convert(d,0,5,5);T.setWide(d,d.units[0][5],2);
  assert.equal(total(d.units[0]),length);
  assert.ok(d.units[0].every(m=>m.w>=35&&m.w<=100&&([2,3,4].includes(m.b)?m.w>=60:true)));
  const row18=row([72,1],[72,0],[72,6,3],[72,1]);Object.assign(row18[2],{kit:3,show:1,wide:2});
  T.refit(row18,true);
  assert.equal(row18[2].w,90);assert.equal(total(row18),288);
});

test('fridge doors cover the front exactly, whatever the width',()=>{
  for(const kit of [3,4,5])for(const show of [0,1])for(const w of [60,65,70,75,80,90,100]) {
    const m={b:6,kit,show,w},list=F.doors(m,10);
    const area=list.reduce((n,a)=>n+a.w*(a.to-a.from),0);
    assert.ok(Math.abs(area-w*(F.TOP-10))<1e-6);
    assert.deepEqual([...new Set(list.map(a=>a.role))].sort().join(),['fridge','freezer','freezer,fridge'][kit-3]);
    if(!show)assert.ok(list.every(a=>a.w<=60));
    for(const a of F.shown(m))assert.ok(a.x>=2&&a.x+a.w<=w-2+1e-6&&a.from>=4&&a.to<=F.TOP-5);
  }
});

test('every fridge draws closed, open and in plan, at every height',()=>{
  for(const h of [200,214,216,250,320])for(const kit of [3,4,5])for(const show of [0,1])for(const wide of [0,1,2])for(const look of [0,1,2]) {
    const d=straight();d.h=h;d.look=look;
    T.convert(d,0,5,kit);const m=d.units[0][5];
    Object.assign(m,{show,steel:look,skin:look%2});T.setWide(d,m,wide);
    const z=plain(T.zones(d,m,10));
    assert.equal(z.at(-1).to,h);assert.equal(z[1].type,h-190<25?'cover':'upper');
    const art=fx.kitchen(d,0,d.w,fx.rect,()=>'',()=>'')+T.opened(d,m,300,10,'#abc')+fx.planUnit(300,m.w,60,m,d.custom16,d)+F.icon(m);
    assert.doesNotMatch(art,/undefined|NaN|(?:width|height)="-/);
    const part=P.list(d).find(p=>p.type==='tall');
    assert.ok(part.detail&&!/ · $/.test(part.detail));
  }
});

test('open fridge doors sweep their own width, once per column',()=>{
  const d=straight();T.convert(d,0,5,5);const m=d.units[0][5],sweep=()=>plain(K.openShapes(d,K.geometry(d).units[5]).map(s=>[s.kind,Math.round(s.r)]));
  assert.deepEqual(sweep(),[['leaf',60]]);
  T.setWide(d,m,2);
  assert.deepEqual(sweep(),[['leaf',38],['leaf',52]]);
});

test('a fridge beside a tall oven or the hob gets advice',()=>{
  const d=design([row([60,1],[60,2],[60,0],[60,3,4],[60,1],[60,1])]);
  T.convert(d,0,5,3);T.convert(d,0,4,1);
  const kinds=()=>plain(K.conflicts(d).map(c=>c.kind));
  assert.deepEqual(kinds(),['tallHob']);
  T.setKit(d,d.units[0][4],0);
  assert.deepEqual(kinds(),['tallHob','tallHeat']);
});

test('a tall cabinet in the corner of a U kitchen gets advice',()=>{
  const d=design([row([90,0],[60,1],[60,1],[60,3,4],[90,1]),row([60,1],[60,1]),row([60,1],[60,1])],{shape:2});
  T.convert(d,0,0,3);
  assert.ok(plain(K.conflicts(d).map(c=>c.kind)).includes('tallCorner'));
  T.remove(d,0,0);T.convert(d,1,0,3);
  assert.ok(!plain(K.conflicts(d).map(c=>c.kind)).includes('tallCorner'));
});
