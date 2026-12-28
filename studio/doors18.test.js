// Run with node --test studio/doors18.test.js. No host export required.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const context={console,document:{documentElement:{lang:'en'}}};
context.window=context;
context.Doors={woods:[['جوز','Walnut','#805038']],finishes:['#dfb568','#442714','#e6d9bf'],path:(s,w,h)=>`M0 0L${w} ${h}`};
context.Mat6={woods:context.Doors.woods,stones:[]};
vm.createContext(context);
for(const file of ['finishes.js','doors18.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,file),'utf8'),context);
const D=context.Doors18;
const plain=v=>JSON.parse(JSON.stringify(v));
const door=(swing18={},more={})=>({kind:'interior-door',w:95,h:220,tone:0,side:0,type:0,look:3,inlay:0,metal:0,custom16:{},swing18,...more});
const outer=(swing18={},more={})=>door(swing18,{kind:'exterior-door',...more});

test('loaded state is clamped, unknown keys are dropped and old designs stay empty',()=>{
  for(const bad of [undefined,null,[],'x',7,{angle:'90'},{angle:NaN},{dir:3},{seat:.5}])assert.deepEqual(plain(D.sanitize(bad)),{});
  assert.deepEqual(plain(D.sanitize({angle:400,wall:1,dir:1,evil:'<b>',gt:-4})),{dir:1,angle:120,wall:8});
  assert.deepEqual(plain(D.sanitize({ow:60,oy:10})),{},'an obstacle needs both dimensions');
  assert.deepEqual(plain(D.sanitize({ow:60,od:40})),{ow:60,od:40,ox:0,oy:0});
  assert.deepEqual(plain(D.sanitize({gw:12})),{gw:12,gd:3});
  assert.equal(D.sanitize({gw:20,gd:3,gs:10}).gs,24,'grooves never overlap');
  assert.equal(D.sanitize({gapL:0}).gapL,0,'a wall against the frame is a real distance');
  const once=D.sanitize({angle:77.6,gw:2.4,both:0});
  assert.deepEqual(plain(D.sanitize(once)),plain(once));
});

test('leaf layout follows the door kind, width and active side',()=>{
  const sizes=d=>plain(D.geometry(d).leaves.map(l=>[l.hinge,l.size,l.active,l.moves]));
  assert.deepEqual([outer({},{w:159}),outer({},{w:160}),outer({},{w:180}),door({},{w:120}),door({},{w:121})].map(D.leavesOf),[1,1.5,2,1,2]);
  assert.deepEqual(sizes(door()),[[95,95,true,true]]);
  assert.deepEqual(sizes(door({},{side:1})),[[0,95,true,true]]);
  assert.deepEqual(sizes(outer({},{w:165,side:0})),[[0,55,false,false],[165,110,true,true]]);
  assert.deepEqual(sizes(outer({},{w:165,side:1})),[[0,110,true,true],[165,55,false,false]]);
  assert.deepEqual(sizes(outer({},{w:200})),[[0,100,false,true],[200,100,true,true]]);
  assert.equal(D.geometry(outer({both:0},{w:200})).leaves[0].moves,false);
});

test('clear opening is the real gap past the thickness of the leaf',()=>{
  const at=(a,more)=>D.clearOpening(door({angle:a},more)).cm;
  assert.equal(at(0),0);
  assert.equal(at(90),91);
  assert.equal(at(90,{side:1}),91);
  assert.equal(at(30),Math.round((95*.5-4)*10)/10);
  assert.equal(at(120),Math.round((95-4*Math.sin(2*Math.PI/3))*10)/10);
  assert.equal(at(90,{custom16:{thick:1}}),90.5);
  let last=-1;
  for(let a=0;a<=90;a++){const cm=at(a);assert.ok(cm>=last,`shrinks at ${a}`);last=cm}
  assert.equal(D.clearOpening(outer({angle:90},{w:200})).cm,189.8,'two leaves cost two thicknesses');
  assert.equal(D.clearOpening(outer({angle:90,both:0},{w:200})).cm,94.9);
  assert.equal(D.clearOpening(outer({angle:90},{w:165})).cm,104.9,'the narrow leaf stays closed');
  assert.equal(D.clearOpening(outer({angle:90,both:1},{w:165})).cm,154.8);
});

test('side walls, furniture and the reveal limit the angle only on the swing side',()=>{
  assert.equal(D.maxAngle(door()).max,120);
  const wall=door({angle:110,gapR:0});
  // Frame 6 cm: the handle grip (83-87 cm along the leaf, 6 cm proud) meets the wall first.
  const expected=Math.floor(Math.max(...Array.from({length:12001},(_,i)=>i/100).filter(a=>{
    const r=a*Math.PI/180;
    return [[95,0],[87,6],[83,6]].every(([x,y])=>-(x*Math.cos(r)-y*Math.sin(r))<=6);
  })));
  assert.equal(D.maxAngle(wall).max,expected);
  assert.deepEqual(plain(D.collisions(wall).map(c=>[c.with,c.max])),[['right',expected]]);
  assert.equal(D.clearOpening(wall).at,expected);
  assert.equal(D.maxAngle(door({gapL:0})).max,120,'the latch wall is not in the way');
  assert.equal(D.maxAngle(door({gapR:0,dir:1})).max,120,'opens away from the wall');
  assert.equal(D.maxAngle(door({gapR:0,dir:1,where:1})).max,expected);
  assert.equal(D.maxAngle(door({gapL:0},{side:1})).max,expected,'mirrored');
  assert.equal(D.collisions(door({angle:expected,gapR:0})).length,0);

  const item=door({angle:90,ow:40,od:40,ox:20,oy:30});
  assert.ok(D.maxAngle(item).max<60);
  assert.equal(D.collisions(item)[0].with,'item');
  assert.equal(D.maxAngle(door({ow:40,od:40,ox:200,oy:0})).max,120);
  assert.equal(D.maxAngle(door({ow:40,od:40,ox:20,oy:0})).max,0,'furniture against a closed door');

  assert.equal(D.maxAngle(door({wall:30})).max,120,'flush frame clears the reveal');
  const deep=D.maxAngle(door({wall:30,seat:2}));
  assert.equal(deep.by,'reveal');
  assert.equal(deep.max,Math.floor(180-Math.atan2(20,6)*180/Math.PI));
});

test('each leaf of a pair is checked against its own side',()=>{
  const d=outer({angle:110,gapL:0},{w:200});
  assert.deepEqual(plain(D.collisions(d).map(c=>[c.leaf,c.with])),[[0,'left']]);
  assert.ok(D.clearOpening(d).cm>150);
  assert.equal(D.collisions(outer({angle:110,gapL:0,both:0},{w:200})).length,0);
});

test('a sliding door reports wall space and stops at a side wall',()=>{
  const slide=(s,more)=>door(s,{type:1,...more}), g=D.geometry(slide({}));
  assert.equal(D.need(g,g.leaves[0]),95+3-6);
  assert.equal(D.maxAngle(slide({gapR:92})).max,100);
  const tight=slide({slide:100,gapR:41.5});
  assert.equal(D.maxAngle(tight).max,Math.floor((42+6)/95*100));
  assert.equal(D.collisions(tight)[0].with,'right');
  assert.equal(D.clearOpening(slide({slide:100})).cm,95);
  assert.equal(D.clearOpening(slide({slide:50},{w:160})).cm,80,'both leaves part');
  assert.equal(D.geometry(outer({},{type:1})).sliding,false,'entrance doors are hinged');
});

test('the top view is valid markup inside the 640 by 434 sheet for every layout',()=>{
  const cases=[];
  for(const dir of [0,1])for(const side of [0,1])for(const angle of [0,1,45,90,120])for(const where of [0,1]) {
    const s={dir,angle,where,wall:35,seat:1,gapL:20,gapR:300,ow:120,od:90,ox:-150,oy:60,gw:20,gd:10,gs:30};
    cases.push(door(s,{side}),door({...s,slide:angle*.8},{side,type:1,w:180}),
      outer(s,{side,w:170,custom16:{side:2,frame:2,thick:1}}),outer(s,{side,w:300,custom16:{side:2}}));
  }
  cases.push(door({}),door({angle:90,ow:300,od:300,ox:550,oy:300}),door({gw:2,gd:1},{w:70}));
  for(const d of cases) {
    const s=D.plan(d);
    assert.doesNotMatch(s,/undefined|NaN|Infinity|width="-|height="-/);
    assert.equal((s.match(/<(g|text|svg)\b/g)||[]).length,(s.match(/<\/(g|text|svg)>/g)||[]).length);
    for(const m of s.matchAll(/[ML](-?[\d.]+) (-?[\d.]+)/g)) {
      assert.ok(+m[1]>=0&&+m[1]<=640&&+m[2]>=0&&+m[2]<=434,`${m[0]} outside for ${JSON.stringify(d.swing18)} ${d.kind} ${d.w}`);
    }
  }
});

test('closed and unset doors keep the original drawing; open leaves are foreshortened',()=>{
  for(const s of [undefined,{},{angle:0,dir:1,wall:20}]) {
    assert.equal(D.elevation(door(s)),null);assert.equal(D.through(door(s)),null);
    assert.equal(D.grooves(door(s),0,0,90,210,3),'');assert.equal(D.pose(door(s)),null);
  }
  const open=D.elevation(door({angle:60})).compose('',['<leaf/>','',''],'<knob/>','#805038');
  assert.match(open,/matrix\(0\.5 0 0 1 /);
  assert.match(open,/<leaf\/><knob\/>/);
  assert.doesNotMatch(D.elevation(door({angle:110})).compose('',['<leaf/>','',''],'','#805038'),/<leaf/,'hidden behind the wall');
  assert.match(D.elevation(door({angle:110,dir:1})).compose('',['<leaf/>','',''],'','#805038'),/<leaf/);
});

test('part labels can follow an open leaf',()=>{
  const at=(s,x,more)=>{const r=D.span(door(s,more),0,x,10);return r&&plain(r).map(n=>Math.round(n*10)/10)};
  assert.equal(at({},0),null);
  assert.deepEqual(at({angle:60,dir:1},0,{side:1}),[0,5]);
  assert.deepEqual(at({angle:60},85),[86.5,5],'right hinge, away from the viewer');
  assert.deepEqual(at({angle:110},0),[91.2,3.8],'only the hinge edge is left in view');
  assert.deepEqual(at({slide:100,dir:1},0,{type:1}),[95,10]);
  assert.deepEqual(at({slide:100},0,{type:1}),[95,0]);
  assert.equal(D.span(outer({angle:60},{w:165}),0,0,10),null,'the fixed leaf has not moved');
});

test('grooves are drawn at true width with depth in the shading',()=>{
  const cut=s=>D.grooves(door(s),0,0,90,210,3);
  assert.match(cut({gw:12,gd:3}),/stroke-width="1.2"/);
  assert.notEqual(cut({gw:12,gd:3}),cut({gw:12,gd:9}));
  const count=s=>cut(s).match(/M/g).length;
  assert.ok(count({gw:4,gd:3,gs:20})>count({gw:4,gd:3,gs:100}));
  assert.equal(D.grooves(door({gw:4,gd:3}),0,0,90,210,8),'','a plain door has none');
  assert.match(D.grooves(door({gw:9,gd:4}),0,0,90,210,5),/stroke="#dfb568" stroke-opacity="1" stroke-width="0.9"/);
  assert.match(D.plan(door({gw:12,gd:3})),/12 mm/);
});

test('glass opacity runs from the current opaque pane to a faint tint',()=>{
  assert.equal(D.alpha(0,0),1);
  assert.ok(D.alpha(0,100)<.1&&D.alpha(1,100)>D.alpha(0,100));
  assert.equal(D.hasGlass(door({},{custom16:{glass:1}})),true);
  assert.equal(D.hasGlass(outer({},{custom16:{glass:1}})),false);
  assert.equal(D.hasGlass(outer({},{custom16:{top:1}})),true);
});

test('3D turns each leaf about its own hinge, towards the chosen side',()=>{
  const turn=(s,more)=>D.pose(door({angle:90,...s},more)).leaves[0];
  const depth=(p,size,sign)=>-sign*size*Math.sin(p.turn);
  assert.ok(depth(turn({dir:1},{side:1}),95,1)>0,'left hinge, outward is +z');
  assert.ok(depth(turn({dir:0},{side:1}),95,1)<0);
  assert.ok(depth(turn({dir:1},{side:0}),95,-1)>0,'right hinge, outward is +z');
  assert.equal(D.pose(outer({angle:90},{w:165})).leaves[0],null);
});

test('the summary lists only settings in use, in the page language',()=>{
  assert.deepEqual(plain(D.summary(door())),[]);
  assert.deepEqual(plain(D.summary({kind:undefined,w:1})),[]);
  const lines=D.summary(door({angle:90,dir:1,wall:20,gw:8,gd:4,gt:60},{custom16:{glass:1}})).join('\n');
  for(const part of ['Out of the room','90°','91 cm','Wall thickness: 20 cm','width 8 mm','depth 4 mm','spacing 40 mm','60%'])assert.ok(lines.includes(part),part);
  assert.ok(!D.summary(door({gt:60})).length,'no glass in this door');
  assert.match(D.summary(door({angle:110,gapR:0})).join('\n'),/conflict: stops at \d+° · right side wall/);
  assert.ok(D.summary(door({angle:90})).every(l=>l.includes(': ')),'schedule rows need a label');
  context.document.documentElement.lang='ar';
  assert.match(D.summary(door({angle:90})).join('\n'),/زاوية الفتح: 90°/);
  context.document.documentElement.lang='en';
});
