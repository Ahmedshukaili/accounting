// Run with node --test studio/extras18.test.js. Needs php for the comparison with the price list.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),{execFileSync}=require('node:child_process');

const woods=[['بلوط','Oak','#986443'],['جوز','Walnut','#5b3a22']];
const geom=d=>{
  if(d.shape!=='L'&&d.shape!==1)return null;
  const reserve=d.depth+37,b=d.kind?d.b:d.w2;
  return {i:d.corner||0,span:32,gap:5,reserve,net:[d.w-reserve,b-reserve],right:false,t:d.depth,b,w:d.w,valid:true};
};
const context=vm.createContext({JSON,console,document:{documentElement:{lang:'en'},querySelector:()=>null,getElementById:()=>null},
  Corner9:{geom},Mat6:{woods,stones:[['','White','#f3eee7']],lang:()=>1},Doors:{woods}});
context.window=context;
for(const file of ['finishes','wardrobe','kitchen18','closet18','leaves18','doors18','fronts18','tall18','cook18','cold18','parts18','extras18'])
  vm.runInContext(fs.readFileSync(path.join(__dirname,file+'.js'),'utf8'),context);
const pick=(list,keys)=>Object.fromEntries(keys.map(key=>[key,list[key]]));
const count=d=>JSON.parse(JSON.stringify(context.Extras18.count(d)));

const unit=(w,b,u=0,more={})=>({w,b,u,drawers:3,...more});
const kitchen=(units,custom16={},more={})=>{
  const w=units.reduce((n,m)=>n+m.w,0);
  return {kind:'kitchen',shape:0,w,b:200,c:200,h:250,depth:60,corner:0,gap:5,returnSide:0,island:0,il:160,iw:85,tone:0,upper:0,stone:0,look:0,pull:0,plinth:0,led:0,
    lengths:[w],units:[units],custom16:{oven:1,hood:1,topThick:2,...custom16},...more};
};
const closet=(bays,custom16={},more={})=>({fit18:1,corner:0,gap:5,returnSide:0,shape:'straight',w:bays.length*60,w2:160,w3:160,h:240,depth:60,door:'regular',glass:4,handles:0,led:0,
  lengths:[bays.length*60],runs:[bays,[],[]],custom16,...more});
const bay=(layout,drawers,shelves,more={})=>({layout,drawers,shelves,...more});

test('base and wall units, their appliances and handles are all counted',()=>{
  const list=count(kitchen([unit(60,0),unit(80,2),unit(60,4,1),unit(60,3,4),unit(60,1,2),unit(60,5,3)],{hob:2,hood:3,sink:1,tap:2,handle:1}));
  assert.deepEqual(list,{base_drawer:3,handle_knob:10,wall_cabinet:2,sink_unit:1,sink_double:1,tap_brass:1,dishwasher:1,wall_glass:1,cook_unit:1,
    hob_induction:1,oven:1,hood_3:1,base_cabinet:1,wall_shelf:1,base_shelf:1});
});


test('a tall cabinet adds its appliance, and a hidden fridge its doors',()=>{
  const tall=(kit,show)=>unit(60,6,3,{kit,show,low:0,skin:0,steel:0});
  for(const [kit,key] of [[3,'fridge'],[4,'freezer'],[5,'fridge_freezer']]) {
    const hidden=count(kitchen([unit(120,1),tall(kit,0)])),shown=count(kitchen([unit(120,1),tall(kit,1)]));
    assert.deepEqual([hidden[key],hidden.tall_cabinet,hidden.cold_hidden],[1,1,1]);
    assert.deepEqual([shown[key],shown.tall_cabinet,shown.cold_hidden],[1,1,undefined]);
  }
  const both=count(kitchen([unit(120,1),tall(2,0)]));
  assert.deepEqual([both.oven,both.microwave],[1,1]);
  assert.deepEqual(pick(count(kitchen([unit(120,1)],{fridge:1})),['fridge','cold_hidden']),{fridge:1,cold_hidden:1},'a design saved before the tall fridge');
  assert.equal(count(kitchen([unit(120,1),tall(3,1)],{fridge:1})).fridge,1,'never twice');
});

test('lengths are metres of worktop, wall units and fronts',()=>{
  const list=count(kitchen([unit(90,1),unit(60,1,3)],{edge:1,splash:2,tile:1,cornice:2},{look:2,led:1,island:1}));
  assert.deepEqual(pick(list,['edge_round','splash_high','tile_wide','cornice_classic','light_under','front_fluted']),
    {edge_round:3.1,splash_high:1.5,tile_wide:1.5,cornice_classic:.9,light_under:.9,front_fluted:1.5});
  assert.equal(count(kitchen([unit(90,1)],{tile:1})).tile_wide,undefined,'no pattern without a backsplash');
});

test('wardrobe fittings follow the units, doors and runs',()=>{
  const list=count(closet([bay(0,2,1),bay(1,3,4),bay(2,3,0)],{runner:2,shoes:2,trouser:1,accessory:2,front:3,light:2,strip:1,interior:2,pullShape:2},{led:1}));
  assert.deepEqual(list,{rail:3,drawer:5,runner_full:5,shelf:4,light_sensor:3,light_sides:3,inside_veneer:3,shoe_pullout:1,trouser_rack:1,safe:1,
    door_wood:3,front_gold:3,handle_long:3});
  const slide=count(closet([bay(0,0,1,{slide18:1}),bay(0,0,1,{slide18:1})],{},{front18:[[1,0],[],[]]}));
  assert.deepEqual(pick(slide,['slide_panel','mirror_door','door_wood','handle_bar']),{slide_panel:2,mirror_door:1,door_wood:1,handle_bar:2});
});

test('door fittings are counted once, by leaf or by glass',()=>{
  const inner=(custom16,more={})=>count({kind:'interior-door',w:95,h:220,type:0,look:3,side:0,leaves:1,custom16,...more});
  assert.deepEqual(inner({}),{lock:1,hinge:1,handle_lever:1});
  assert.deepEqual(inner({frame:2,thick:1,glass:1,tint:1,lock:1,hinge:2,closer:1,seal:2,arch:1,handleType:1},{w:160,leaves:2}),
    {frame_2:1,leaf_thick:2,glass_strip:2,glass_frosted:2,lock_magnetic:1,hinge_soft:2,closer_top:1,seal_full:1,arch_both:1,handle_knob:1});
  assert.deepEqual(inner({},{type:1}),{lock:1,handle_pull:1});
  const outer=count({kind:'exterior-door',w:200,h:260,leaves:2,type:0,look:3,side:0,custom16:{side:2,top:2,glassType:1,lock:2,viewer:2,mail:1,seal:1,threshold:1,thick:1}});
  assert.deepEqual(outer,{side_light:2,fan_arch:1,glass_frosted:3,lock_smart:1,hinge:2,handle_pull:1,threshold_metal:1,viewer_digital:1,mail:1,seal_double:1});
});

test('every key the studio can send is in the price list',()=>{
  const php=`require ${JSON.stringify(path.join(__dirname,'../calculators/options.php'))};
    foreach(DESIGN_KINDS as $k=>$i)$o[$k]=array_keys(designExtras($k));echo json_encode($o);`;
  const known=JSON.parse(execFileSync('php',['-r',php]));
  const source=fs.readFileSync(path.join(__dirname,'extras18.js'),'utf8');
  const part=(from,to)=>source.slice(source.indexOf(from),source.indexOf(to));
  const words=text=>new Set([...text.matchAll(/'([a-z]+(?:_[a-z0-9]+)*)'/g)].map(m=>m[1]));
  const skip=new Set(['drawer','door','upper','oven','micro','slide','exterior']);
  for(const [kind,text] of [['kitchen',part('function kitchen','// Only an L')],['closet',part('function closet','function door')]]) {
    for(const key of words(text))assert.ok(known[kind].includes(key)||skip.has(key),kind+' '+key);
    for(const key of known[kind])assert.ok(words(text).has(key)||/^hood_[1-7]$/.test(key),'never counted: '+kind+' '+key);
  }
  const doors=words(part('function door','function count'));
  for(const key of doors)assert.ok(known['interior-door'].includes(key)||known['exterior-door'].includes(key)||skip.has(key),key);
  for(const kind of ['interior-door','exterior-door'])for(const key of known[kind])assert.ok(doors.has(key),'never counted: '+kind+' '+key);
});
