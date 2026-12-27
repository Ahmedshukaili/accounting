// Run with node --test studio/kitchen18.test.js. No host export required.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');

// The parts of the untouched host helpers that the module reads.
const Corner9={geom(d){
  if(d.shape!==1)return null;
  const t=d.depth,b=d.b,options=[0,32,35,40].map((span,i)=>{
    const gap=[5,8,10].includes(d.gap)?d.gap:5,reserve=t+span+gap;
    return {i,span,gap,reserve,ok:Math.min(d.w,b)>=reserve+35};
  });
  const c=options[d.corner].ok?options[d.corner]:options[0];
  return {...c,net:[d.w-c.reserve,b-c.reserve],right:d.returnSide===1,k:true,t,b,w:d.w,valid:c.ok};
}};
const context=vm.createContext({Corner9,JSON,document:{documentElement:{lang:'en'}},Mat6:{woods:[['','','#986443']],stones:[]}});
context.window=context;
context.StudioFinish={paint:(c,f)=>c||f};
for(const file of ['kitchen18','tall18','cook18','cold18'])vm.runInContext(fs.readFileSync(path.join(__dirname,file+'.js'),'utf8'),context);
const K=context.Kitchen18;
const plain=v=>JSON.parse(JSON.stringify(v));

const row=(...list)=>list.map(([w,b,u=0])=>({w,b,u,drawers:3}));
const straight=(room={},extra={})=>{
  const d={kind:'kitchen',shape:0,w:360,b:260,c:240,h:250,depth:60,corner:1,gap:5,returnSide:0,island:0,il:160,iw:85,
    tone:0,upper:0,stone:0,custom16:{},units:[row([60,0],[60,2],[60,4],[60,1],[60,3,4],[60,1])],...extra};
  d.room18={on:1,w:460,d:400,h:270,...room};
  K.initial(d);
  return d;
};
const kinds=d=>plain(K.conflicts(d).map(c=>c.kind));

test('loaded state is clamped, unknown keys and types are dropped, old designs stay plain',()=>{
  assert.equal(K.clean(undefined).on,0);
  assert.deepEqual(plain(K.clean(null).openings),[]);
  const o=plain(K.clean({on:'yes',w:99999,d:-4,h:'x',aisle:5,evil:1,open:['0-1','0-1','9-9','<b>'],
    openings:[{type:'window',wall:9,pos:-5,w:1e9,h:NaN,sill:'a',extra:1},{type:'hatch'},{type:'__proto__'},null],
    points:[{type:'water',wall:1,pos:12.4,z:55},{type:'steam'},7]}));
  assert.deepEqual([o.w,o.d,o.h,o.aisle],[1200,150,0,60]);
  assert.equal('evil' in o,false);
  assert.deepEqual(o.open,['0-1']);
  assert.deepEqual(o.openings,[{type:'window',wall:3,pos:0,w:400,h:110,sill:100,swing:0}]);
  assert.deepEqual(o.points,[{type:'water',wall:1,pos:12,z:55}]);
  assert.deepEqual(plain(K.clean(o)),o);
  const old=straight();delete old.room18;K.initial(old);
  assert.equal(K.room(old),null);
  assert.equal(K.view(old,0,true),null);
  assert.deepEqual(plain(K.conflicts(old)),[]);
  assert.deepEqual(plain(K.summary(old)),[]);
  assert.equal(K.plan(old,null,1,true),'');
  assert.equal(K.elevation(old,null,0,'<rect/>',false),'<rect/>');
});

test('the room is never smaller than the cabinets and says which side was raised',()=>{
  const d=straight({w:200,d:150,h:200});
  const {room}=K.geometry(d);
  assert.deepEqual([room.w,room.d,room.h],[360,150,250]);
  assert.deepEqual(plain(room.short),['w','h']);
  const u=straight({w:700},{shape:2,units:[row([60,1],[60,2],[60,1],[60,1],[60,1],[60,1]),row([100,1],[100,1]),row([90,1],[90,1])]});
  assert.equal(K.geometry(u).room.w,360);
  const r=straight({},{shape:1,returnSide:1});
  assert.deepEqual([K.geometry(r).room.x0,K.geometry(r).room.x1],[-100,360]);
});

test('openings report wall, overlap, wall cabinet, base cabinet, swing and sill clashes',()=>{
  const win=m=>({type:'window',wall:0,pos:60,w:60,h:100,sill:100,...m});
  const door=m=>({type:'door',wall:3,pos:50,w:90,h:210,...m});
  assert.deepEqual(kinds(straight({openings:[win({wall:3})]})),[]);
  assert.ok(kinds(straight({openings:[win({wall:3,pos:420})]})).includes('outside'));
  assert.ok(kinds(straight({openings:[win({wall:3,h:200})]})).includes('outside'));
  assert.ok(kinds(straight({openings:[win({wall:3}),win({wall:3,pos:100})]})).includes('overlap'));
  assert.ok(!kinds(straight({openings:[win({wall:3}),win({wall:3,pos:120})]})).includes('overlap'));
  const upper=K.conflicts(straight({openings:[win({})]})).find(c=>c.kind==='upper');
  assert.deepEqual(plain(upper.units),['0-1']);
  const bare=straight({openings:[win({})]});bare.units[0][1].u=3;
  assert.deepEqual(kinds(bare),[]);
  assert.ok(kinds(straight({openings:[win({sill:60,h:60})]})).includes('sill'));
  assert.ok(!kinds(straight({openings:[win({pos:370,sill:60})]})).includes('sill'));
  assert.ok(kinds(straight({openings:[door({wall:0,pos:100})]})).includes('blocked'));
  assert.ok(kinds(straight({openings:[door({wall:1,pos:20})]})).includes('blocked'));
  assert.deepEqual(kinds(straight({openings:[door({wall:2,pos:200})]})),[]);
  assert.ok(kinds(straight({w:360,openings:[door({wall:1,pos:62,swing:1})]})).includes('swing')===false);
  assert.ok(kinds(straight({w:360,openings:[door({wall:1,pos:62,swing:0})]})).includes('swing')===false);
  const near=straight({d:150,openings:[door({wall:3,pos:60,w:100})]});
  assert.ok(kinds(near).includes('swing'));
  near.room18.openings[0].swing=2;
  assert.deepEqual(kinds(near),[]);
});

test('service distances follow the walls to the nearest matching unit',()=>{
  const d=straight({points:[{type:'water',wall:0,pos:75,z:55},{type:'electric',wall:1,pos:100,z:110},{type:'gas',wall:0,pos:500,z:60},{type:'drain',wall:0,pos:90,z:300}]});
  const [water,electric]=K.measure(d);
  assert.equal(water.cm,15);
  assert.equal(electric.cm,100+270);
  assert.deepEqual(kinds(d),['point','point']);
  d.units[0][1].b=1;
  assert.equal(K.measure(d)[0].cm,null);
});

test('island offset is clamped to the room and aisles find the nearest run or wall',()=>{
  const d=straight({d:420},{island:1});
  let list=K.aisles(d);
  // Default island: 100..260 across, 169..254 from the main wall.
  assert.deepEqual(plain(list.map(a=>[a.name,a.cm])),[['Main run',109],['Opposite wall',166],['Left wall',100],['Right wall',200]]);
  assert.equal(list.some(a=>a.low),false);
  d.room18.ix=-40;d.room18.iy=-20;
  list=K.aisles(d);
  assert.deepEqual(plain(list.map(a=>[a.cm,a.low])),[[89,true],[186,false],[60,true],[240,false]]);
  assert.deepEqual(kinds(d),['aisle','aisle']);
  d.room18.aisle=60;
  assert.deepEqual(kinds(d),[]);
  d.room18.ix=5000;d.room18.iy=5000;
  const {island}=K.geometry(d);
  assert.deepEqual([island.x+island.w,island.y+island.h],[460,420]);
  d.room18.iy=-150;
  assert.ok(kinds(d).includes('island'));
  const l=straight({w:460,d:400},{shape:1,b:200,island:1,units:[row([88,1],[88,2],[87,3]),row([103,1])]});
  l.room18.ix=70;l.room18.iy=-60;
  const left=K.aisles(l).filter(a=>!a.vertical&&a.line[1][0]<a.line[0][0]);
  assert.deepEqual(plain(left.map(a=>[a.to,a.cm])),[['run',110],['wall',170]]);
});

test('open units sweep the documented area and list what they hit',()=>{
  const d=straight({w:360,d:300});
  const units=K.geometry(d).units;
  const reach=u=>Math.max(...K.openShapes(d,u).flatMap(s=>s.p.map(p=>p[1])))-60;
  assert.deepEqual(plain(units.map(reach).map(Math.round)),[48,60,65,60,50,60]);
  const wide={...units[1],m:{w:80,b:1}};
  assert.equal(K.openShapes(d,wide).length,2);
  assert.equal(Math.round(reach(wide)),40);
  assert.equal(K.openShapes(d,{...units[0],m:{w:60,b:5}}).length,0);
  d.room18.open=units.map(u=>u.id);
  assert.deepEqual(plain(K.clashes(d)),[]);
  d.room18.d=150;d.room18.openings=[{type:'door',wall:3,pos:100,w:90,h:210,sill:0,swing:0}];
  assert.ok(K.clashes(d).some(c=>c.why.includes('Door 1')));
  const u=straight({d:300},{shape:2,w:200,units:[row([100,1],[100,1]),row([100,0],[100,4]),row([90,0],[90,1])]});
  u.room18.open=['1-1','2-0','0-0'];
  const why=Object.fromEntries(K.clashes(u).map(c=>[c.unit.id,c.why.join(' ')]));
  assert.match(why['1-1'],/Right 1 when open/);
  assert.match(why['0-0'],/Left run/);
  const isle=straight({d:400},{island:1});
  isle.room18.iy=-70;isle.room18.open=['0-3'];
  assert.deepEqual(plain(K.clashes(isle)[0].why),['island']);
});

const valid=d=>{
  const g=Corner9.geom(d);
  const nets=g?g.net:[d.w,d.b-d.depth,d.c-d.depth].slice(0,d.shape+1);
  assert.equal(d.units.length,nets.length);
  nets.forEach((l,i)=>{
    const run=d.units[i];
    assert.equal(run.reduce((n,m)=>n+m.w,0),l);
    assert.ok(run.every(m=>Number.isInteger(m.w)&&m.w>=35&&m.w<=100),JSON.stringify(run));
    assert.ok(run.length>=Math.ceil(l/100)&&run.length<=Math.floor(l/35));
    for(const m of run)if([2,3,4].includes(m.b))assert.ok(m.w>=60);
    for(const m of run)if(m.b===3)assert.equal(m.u,4);
  });
  const flat=d.units.flat(),app=m=>[2,3,4].includes(m.b);
  assert.equal(flat.filter(m=>m.b===2).length,1);
  assert.equal(flat.filter(m=>m.b===3).length,1);
  if(g){
    assert.ok(!app(g.right?d.units[0].at(-1):d.units[0][0]));
    assert.ok(!app(g.right?d.units[1][0]:d.units[1].at(-1)));
  }
  if(d.shape===2)assert.ok(!app(d.units[0][0])&&!app(d.units[0].at(-1)));
  assert.ok(!K.conflicts(d).some(c=>['blocked','swing','island','aisle'].includes(c.kind)));
};
test('alternatives: at least three different valid layouts, with and without a room',()=>{
  const L={shape:1,units:[row([88,1],[88,2],[87,3,4]),row([82,1],[81,1])]};
  const U={shape:2,units:[row([60,1],[60,2],[60,1],[60,1],[60,1],[60,1]),row([100,1],[100,3,4]),row([90,1],[90,1])]};
  for(const extra of [{},L,{...L,returnSide:1},U,{...U,w:420,units:[row([70,1],[70,2],[70,1],[70,1],[70,1],[70,1]),U.units[1],U.units[2]]},{w:240,units:[row([60,1],[60,2],[60,1],[60,3,4])]}]) {
    for(const room of [{on:0},{},{w:560,d:480,openings:[{type:'window',wall:0,pos:200,w:120,h:110,sill:100}],points:[{type:'water',wall:0,pos:120,z:50},{type:'gas',wall:1,pos:150,z:50}]}]) {
      const d=straight(room,extra),before=JSON.stringify(d),list=K.alternatives(d);
      assert.ok(list.length>=3,`${list.length} for shape ${d.shape}, room ${JSON.stringify(room)}`);
      list.forEach(a=>valid(a.design));
      assert.equal(new Set(list.map(a=>JSON.stringify(a.design))).size,list.length);
      assert.equal(JSON.stringify(d),before);
      for(const a of list)assert.doesNotMatch(K.thumb(a.design),/undefined|NaN/);
    }
  }
});

test('alternatives follow the window and water, and shorten a run for a door',()=>{
  const d=straight({w:460,d:400,openings:[{type:'window',wall:0,pos:180,w:120,h:110,sill:100}],points:[{type:'water',wall:0,pos:100,z:50}]});
  const list=K.alternatives(d),mid=a=>{let x=0;for(const m of a.design.units[0]){if(m.b===2)return x+m.w/2;x+=m.w}};
  const under=list.find(a=>a.title==='Sink under the window'),water=list.find(a=>a.title==='Sink near the water point');
  assert.ok(Math.abs(mid(under)-240)<=5);
  assert.ok(Math.abs(mid(water)-100)<=5);
  for(const a of list)assert.ok(!K.conflicts(a.design).some(c=>c.kind==='upper'&&c.units.length));
  assert.ok(list.some(a=>a.design.island===1));
  const blocked=straight({w:460,openings:[{type:'door',wall:0,pos:300,w:90,h:210,sill:0,swing:0}]});
  assert.ok(kinds(blocked).includes('blocked'));
  const fixed=K.alternatives(blocked);
  assert.ok(fixed.length>=3);
  for(const a of fixed)assert.ok(a.design.w<=295&&!K.conflicts(a.design).length);
});

test('drawings include walls, symbols and dimensions, and handles only when interactive',()=>{
  const d=straight({openings:[{type:'window',wall:0,pos:60,w:120,h:110,sill:100},{type:'door',wall:3,pos:50,w:90,h:210,sill:0,swing:0}],
    points:[{type:'water',wall:0,pos:90,z:55},{type:'gas',wall:2,pos:90,z:55}],open:['0-0']},{island:1,custom16:{splash:2}});
  for(const top of [true,false]) {
    const v=K.view(d,0,top),b=v.box;
    assert.ok(b.x*v.z+v.x>=0&&(b.x+b.w)*v.z+v.x<=640&&b.y*v.z+v.y>=0&&(b.y+b.h)*v.z+v.y<=434);
    const wall='<rect id="wall"/><rect id="toe"/><rect id="splash"/>';
    const s=K.backdrop(d,v)+(top?K.plan(d,v,v.z,false):K.elevation(d,v,0,wall+'<rect id="unit"/>',false));
    assert.doesNotMatch(s,/undefined|NaN|data-handle/);
    assert.match(s,/460 cm/);
    if(!top){assert.doesNotMatch(s,/id="wall"/);assert.ok(s.indexOf('120×110')>0&&s.indexOf('#b8d6e2')>s.indexOf('id="splash"')&&s.indexOf('#b8d6e2')<s.indexOf('id="unit"'))}
    const live=top?K.plan(d,v,v.z,true):K.elevation(d,v,0,wall,true);
    assert.match(live,/data-handle="openings-0"/);
  }
  const lines=plain(K.summary(d)).join('\n');
  assert.match(lines,/Room size: 460 × 400 × 270 cm/);
  assert.match(lines,/Island aisles: /);
  assert.doesNotMatch(lines,/undefined|NaN/);
  assert.ok(K.solids(d).every(b=>['back','left','right'].includes(b[0])&&b.slice(1,7).every(Number.isFinite)));
});
