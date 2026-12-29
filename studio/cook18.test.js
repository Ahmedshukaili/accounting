// Run with node --test studio/cook18.test.js. No host export required.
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
const {Cook18:C,Tall18:T,Kitchen18:K,Parts18:P,StudioFinish:fx}=context;
const plain=v=>JSON.parse(JSON.stringify(v));
const row=(...list)=>list.map(([w,b,u=0])=>({w,b,u,drawers:3}));
const design=(units,custom={})=>{
  const shape=units.length-1,sum=run=>run.reduce((n,m)=>n+m.w,0);
  const d={kind:'kitchen',shape,h:250,depth:60,corner:0,gap:5,returnSide:0,island:0,il:160,iw:85,tone:0,upper:1,stone:0,look:0,pull:0,plinth:0,led:1,
    custom16:{plinthH:1,oven:1,hood:1,topThick:2,...custom},units};
  d.w=sum(units[0])+(shape===1?65:0);d.b=shape?sum(units[1])+(shape===1?65:60):260;d.c=shape===2?sum(units[2])+60:240;
  d.lengths=[d.w,d.b,d.c].slice(0,shape+1);
  K.initial(d);
  return d;
};
const straight=custom=>design([row([60,1],[60,2],[60,4],[60,0],[60,3,4],[60,1])],custom);
const total=run=>run.reduce((n,m)=>n+m.w,0);
const art=d=>fx.kitchen(d,0,d.w,fx.rect,()=>'',()=>'');

test('a saved kitchen keeps its data and its drawing',()=>{
  const d=straight(),before=JSON.stringify(d);
  C.clean(d);
  assert.equal(JSON.stringify(d),before);
  assert.equal(C.kind(d,d.units[0][4]),0);
});

test('the old kitchen-wide "no oven" becomes a hob over a door',()=>{
  const d=straight({oven:0}),old=art(d);
  C.clean(d);
  assert.deepEqual(plain(d.units[0][4]),{w:60,b:3,u:4,drawers:3,cook:1,under:0});
  assert.equal(d.custom16.oven,1);
  assert.equal(art(d),old);
  const tall=straight({oven:0});
  Object.assign(tall.units[0][0],{b:6,u:3,kit:0,low:0,skin:0,steel:0});
  C.clean(tall);
  T.remove(tall,0,0);
  assert.equal(C.kind(tall,tall.units[0][4]),0,'the oven a tall cabinet had taken still comes back');
});

test('unknown settings are dropped and other units carry none',()=>{
  const d=straight();
  Object.assign(d.units[0][4],{cook:9,under:'<b>',back:4});
  Object.assign(d.units[0][0],{cook:1,under:1,back:1});
  C.clean(d);
  assert.deepEqual(plain(d.units[0][4]),{w:60,b:3,u:4,drawers:3});
  assert.deepEqual(plain(d.units[0][0]),{w:60,b:1,u:0,drawers:3});
});

test('an oven alone has a plain worktop, no hob and no hood above',()=>{
  const d=straight(),m=d.units[0][4];
  C.setKind(d,m,2);
  assert.deepEqual([m.u,C.hob(d,m),C.oven(d,m)],[0,false,true]);
  assert.ok(!art(d).includes('#cf5142'));
  C.setKind(d,m,1);
  assert.deepEqual([m.u,m.under,C.oven(d,m)],[4,1,false]);
  C.setKind(d,m,0);
  assert.deepEqual(plain(m),{w:60,b:3,u:4,drawers:3});
});

test('a separate oven goes near the hob, 60 cm wide, without changing the run',()=>{
  const d=design([row([45,1],[60,2],[60,4],[75,0],[60,3,4],[50,1],[90,1])]),length=total(d.units[0]);
  C.setKind(d,d.units[0][4],1);
  const spot=C.place(d,2);
  assert.ok(Math.abs(spot.i-4)===1);
  C.put(d,spot.run,spot.i,2);
  assert.ok(d.units[0][spot.i].w>=60);
  assert.equal(total(d.units[0]),length);
  assert.ok(C.anyOven(d)&&C.anyHob(d));
});

test('the second cooking unit starts as the missing part',()=>{
  const d=straight();
  C.convert(d,0,5);
  assert.equal(C.kind(d,d.units[0][5]),2);
  const empty=design([row([60,1],[60,2],[60,1],[60,1])]);
  C.convert(empty,0,3);
  assert.deepEqual([C.kind(empty,empty.units[0][3]),empty.units[0][3].u],[0,4]);
  const tall=design([row([60,1],[60,2],[60,1],[60,1])]);
  T.convert(tall,0,0,0);C.convert(tall,0,3);
  assert.equal(C.kind(tall,tall.units[0][3]),1);
});

test('a downdraft hood frees the wall, and another hood takes it back',()=>{
  const d=straight(),m=d.units[0][4];
  C.setHood(d,C.DOWN);
  assert.equal(m.u,0);
  assert.deepEqual(plain(K.conflicts(d).map(c=>c.kind)),['cookDown']);
  C.setKind(d,m,1);
  assert.equal(m.u,0);
  assert.equal(K.conflicts(d).length,0);
  C.setHood(d,3);
  assert.equal(m.u,4);
});

test('every combination draws, and its parts carry the right names',()=>{
  for(const h of [180,250,320])for(let hood=0;hood<C.hoods.length;hood++)for(const cook of [0,1,2])for(const under of [0,1])for(const look of [0,1,2]) {
    const d=straight({hood,cornice:look,hob:look});d.look=look;d.h=Math.max(200,h);
    Object.assign(d.units[0][4],{cook,under});C.clean(d);
    const m=d.units[0][4],s=art(d)+fx.planUnit(240,60,60,m,d.custom16,d);
    assert.doesNotMatch(s,/undefined|NaN|(?:width|height)="-/);
    const parts=P.list(d),base=parts.find(p=>p.code==='A5');
    assert.equal(base.name,['Oven and hob unit','Hob unit','Oven unit'][cook]);
    const upper=parts.find(p=>p.code==='A5U');
    if(m.u===4)assert.equal(upper.finish==='—',!C.painted(d));
  }
});

test('the drawing of the first four hoods is unchanged',()=>{
  const d=straight(),rect=fx.rect,ink='#332e2a',draw=hood=>C.hoodFront({custom16:{hood}},10,60,100,{upper:'#abc',panel:rect,style:0});
  assert.equal(draw(0),'');
  assert.equal(draw(1),rect(10+60*.32,0,60*.36,88,'#969697')+fx.path(`M10 96l${60*.32} -11h${60*.36}l${60*.32} 11Z`,ink,1,'#9f9e99')+rect(10,95,60,5,ink));
  assert.equal(draw(2),rect(10,0,60,100,'#abc',0)+rect(10,95,60,5,ink));
  assert.equal(draw(3),rect(10,0,60,100,'#abc',0));
});

test('other layouts keep the hob, its drawers and the separate oven',()=>{
  const d=straight();
  Object.assign(d.room18,{on:1,w:460,d:420,h:270});
  C.setKind(d,d.units[0][4],1);C.put(d,0,5,2);
  const list=K.alternatives(d);
  assert.ok(list.length>2);
  for(const {design:x} of list) {
    const all=x.units.slice(0,x.shape+1).flat().filter(C.is);
    assert.deepEqual(plain(all.map(m=>C.kind(x,m)).sort()),[1,2]);
    assert.equal(all.find(m=>C.kind(x,m)===1).under,1);
    assert.ok(all.every(m=>m.w>=60&&m.w<=100));
    K.geometry(x).frames.forEach((f,i)=>assert.equal(total(x.units[i]),f.len));
  }
});

test('with a downdraft hood the hob may stand under a window',()=>{
  const d=straight();
  Object.assign(d.room18,{on:1,w:360,d:400,h:270,openings:[{type:'window',wall:0,pos:5,w:350,h:110,sill:100,swing:0}]});
  const hobs=()=>K.alternatives(d).filter(({design:x})=>x.shape===0).length;
  assert.equal(hobs(),0);
  C.setHood(d,C.DOWN);
  assert.ok(hobs()>0);
});

test('gas is measured to the hob, not to a separate oven',()=>{
  const d=straight();
  Object.assign(d.room18,{on:1,w:360,d:400,h:270,points:[{type:'gas',wall:0,pos:30,z:50}]});
  C.put(d,0,0,2);
  assert.equal(K.measure(d)[0].unit.i,4);
});

test('open drawers under the hob sweep the floor like drawers',()=>{
  const d=straight();C.setKind(d,d.units[0][4],1);
  const shapes=()=>K.openShapes(d,K.geometry(d).units[4]).map(s=>s.kind);
  assert.deepEqual(plain(shapes()),['drawer']);
  C.setKind(d,d.units[0][4],2);assert.deepEqual(plain(shapes()),['flap']);
});
