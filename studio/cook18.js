// Hob, oven and hood choices. Base type 3 is the cooking unit; `cook` says what it holds and is
// left out for the usual hob with an oven below, so designs saved before this keep their data.
//   cook   0 hob and oven, 1 hob only, 2 oven only under a plain worktop
//   under  below a hob on its own: 0 door, 1 two deep drawers
//   back   1 when a tall oven took this unit's oven; it returns when the tall oven goes
// The oven style, hob type and hood design are one choice for the whole kitchen, in custom16.
window.Cook18 = (() => {
  const t=(ar,en)=>document.documentElement.lang==='en'?en:ar;
  const WALL=148, DOWN=8;
  const kinds=[['موقد وفرن','Hob and oven'],['موقد سطحي','Hob only'],['فرن','Oven only']];
  const unders=[['ضلفة','Door'],['درجان عميقان','Two deep drawers']];
  // The first four keep the numbers of saved designs.
  const hoods=[['بدون','None'],['مدخنة هرمية','Chimney'],['مدمج بشريط ظاهر','Built-in with visible strip'],['مخفي داخل الخزانة','Hidden in the cabinet'],
    ['منزلق','Slide-out'],['زجاج مائل','Slanted glass'],['حرف T','T-shape'],['كلاسيكي بكسوة خشبية','Classic wood canopy'],['مدمج في سطح الموقد','Downdraft in the hob']];
  const order=[3,2,4,1,6,5,7,DOWN];
  const about={
    1:['هرم ستانلس ظاهر مع مدخنة.','A visible steel canopy with a chimney.'],
    2:['داخل خزانة بلون العلويات، ويظهر منه شريط السحب فقط.','Inside a cabinet in the wall unit colour. Only the intake strip shows.'],
    3:['يختفي خلف واجهة بلون العلويات.','Out of sight behind a front in the wall unit colour.'],
    4:['خزانة بلون العلويات، تُسحب واجهته الرفيعة للأمام عند الطبخ.','A cabinet in the wall unit colour. Its slim front pulls out for cooking.'],
    5:['لوح زجاج أسود مائل يترك مساحة للرأس.','A slanted black glass panel that leaves headroom.'],
    6:['خط أفقي رفيع مع مدخنة مستقيمة.','A slim flat bar with a straight chimney.'],
    7:['كسوة خشبية بلون العلويات للمطابخ الكلاسيكية.','A wood cover in the wall unit colour, for classic kitchens.'],
    [DOWN]:['يسحب من وسط الموقد، فيبقى الجدار فوقه حرًا لخزانة أو رف.','Draws from the middle of the hob, so the wall above is free for a cabinet or shelves.']
  };

  const is=m=>m?.b===3;
  const kind=(d,m)=>is(m)?m.cook??(d.custom16?.oven===0?1:0):-1;
  const hob=(d,m)=>is(m)&&kind(d,m)!==2;
  const oven=(d,m)=>is(m)&&kind(d,m)!==1;
  const drawers=(d,m)=>kind(d,m)===1&&m.under===1;
  const hood=d=>d.custom16?.hood??1;
  const down=d=>hood(d)===DOWN;
  // These hoods stand in a wall cabinet of their own; the canopy only borrows its colour.
  const boxed=d=>[2,3,4].includes(hood(d));
  const painted=d=>boxed(d)||hood(d)===7;
  const runs=d=>d.units.slice(0,d.shape+1);
  const units=d=>runs(d).flat();
  const anyOven=d=>units(d).some(m=>oven(d,m)||window.Tall18?.oven(m));
  const anyHob=d=>units(d).some(m=>hob(d,m));

  function clean(d) {
    const all=(d.units||[]).flat(),old=d.custom16?.oven===0,tall=old&&all.some(m=>window.Tall18?.oven(m));
    for(const m of all) {
      if(!is(m)){delete m.cook;delete m.under;delete m.back;continue}
      if(![0,1,2].includes(m.cook)) {
        m.cook=old?1:0;
        if(tall)m.back=1;
      }
      if(m.cook===1)m.under=m.under===1?1:0;else delete m.under;
      if(m.cook!==1||m.back!==1)delete m.back;
      if(!m.cook)delete m.cook;
    }
    // "No oven" used to be a kitchen-wide choice. Each unit says it now, so the field keeps only the style.
    if(old)d.custom16={...d.custom16,oven:1};
    if(down(d))for(const m of all)if(m.u===4)m.u=0;
  }
  function setKind(d,m,to) {
    const from=kind(d,m);
    m.cook=to;delete m.back;
    if(to===1)m.under??=1;
    if(to===2&&m.u===4)m.u=0;
    if(from===2&&to!==2&&!down(d))m.u=4;
    clean(d);
  }
  function setHood(d,to) {
    d.custom16={...d.custom16,hood:to};
    if(to!==DOWN&&!units(d).some(m=>m.u===4))for(const m of units(d))if(hob(d,m))m.u=4;
    clean(d);
  }
  // A second cooking unit starts as the part the kitchen still lacks.
  function convert(d,run,i) {
    const m=d.units[run][i],to=anyHob(d)?2:anyOven(d)?1:0;
    Object.assign(m,{b:3,cook:0});
    if(to!==2)m.u=4;
    setKind(d,m,to);
  }
  // A tall oven takes over from the oven under the hob, and gives it back when it goes.
  function lend(d) {
    for(const m of units(d))if(kind(d,m)===0)Object.assign(m,{cook:1,under:1,back:1});
  }
  function giveBack(d) {
    for(const m of units(d))if(m.back)m.cook=0;
    clean(d);
  }
  const lent=d=>units(d).some(m=>m.back);

  /* Where a separate hob or oven suits best */
  function place(d,to) {
    let best=null;
    for(const {run,i} of window.Tall18.candidates(d)) {
      const row=d.units[run],trial=JSON.parse(JSON.stringify(d));
      put(trial,run,i,to);
      const bad=(window.Kitchen18?.conflicts(trial)||[]).filter(c=>['upper','tallHob','tallSplit'].includes(c.kind)).length;
      const near=[row[i-1],row[i+1]],mates=row.flatMap((m,j)=>is(m)?[Math.abs(j-i)]:[]);
      // An oven belongs close to the hob; a hob needs worktop between it and the sink.
      const score=bad*200+(near.some(m=>m?.b===2)?to===2?12:60:0)+(to===1&&near.some(m=>m?.b===6)?60:0)
        +(mates.length?Math.min(...mates)*6:30)+(window.Tall18.ends(d,run).corner.includes(i)?40:0)+(row[i].b===0?4:0)+Math.max(0,60-row[i].w)*.5;
      if(!best||score<best.score)best={score,run,i};
    }
    return best&&{run:best.run,i:best.i};
  }
  function put(d,run,i,to) {
    const row=d.units[run],m=row[i];
    Object.assign(m,{b:3,cook:to});
    if(to!==2)m.u=down(d)?m.u:4;
    if(to===1)m.under=1;
    if(m.w<60)window.Tall18.fit(row,i);
    clean(d);
  }

  /* Words */
  const name=(d,m)=>t(...kinds[kind(d,m)]);
  const unitName=(d,m)=>t(...[['وحدة فرن وموقد','Oven and hob unit'],['وحدة موقد سطحي','Hob unit'],['وحدة فرن','Oven unit']][kind(d,m)]);
  const below=(d,m)=>kind(d,m)!==1?'':m.under?t('درجان أسفله','two drawers below'):t('ضلفة أسفله','door below');
  const label=(d,m)=>[name(d,m),below(d,m)].filter(Boolean).join(' · ');
  const detail=(d,m)=>[below(d,m),hob(d,m)&&down(d)?t('شفاط مدمج في سطح الموقد','downdraft hood in the hob'):''].filter(Boolean).join(' · ');
  const hoodName=d=>t(...(hoods[hood(d)]||hoods[1]));
  const hoodPart=d=>hood(d)?`${t('شفاط','Hood')} · ${hoodName(d)}`:t('مكان الشفاط','Hood space');
  // Order, quotation and print lines, in place of the kitchen-wide selects.
  function lines(d,o,rows) {
    const list=[],value=id=>{const [,ar,en,a,b]=rows.find(([key])=>key===id);return `${t(ar,en)}: ${t(a,b)[o[id]||0]}`};
    if(anyHob(d))list.push(value('hob'));
    if(units(d).some(m=>oven(d,m)))list.push(value('oven'));
    else list.push(units(d).some(m=>window.Tall18?.oven(m))?t('الفرن: في الدولاب الطولي','Oven: in the tall cabinet'):t('الفرن: بدون','Oven: none'));
    if(units(d).some(m=>m.u===4)||down(d)&&anyHob(d))list.push(`${t('الشفاط','Hood')}: ${hoodName(d)}`);
    return list;
  }

  /* Front drawing. y runs down from the top of the cabinets. */
  const ink='#332e2a',steel='#a9abab',black='#1d1f21';
  const fx=()=>window.StudioFinish;
  function hoodFront(d,x,u,a,{upper,panel,style}) {
    const {rect,path,circle}=fx(),kind=hood(d);
    let s='';
    if(kind===1)s+=rect(x+u*.32,0,u*.36,a-12,'#969697')+path(`M${x} ${a-4}l${u*.32} -11h${u*.36}l${u*.32} 11Z`,ink,1,'#9f9e99');
    if(kind===2||kind===3)s+=panel(x,0,u,a,upper,style);
    if(kind===1||kind===2)s+=rect(x,a-5,u,5,ink);
    if(kind===4)s+=panel(x,0,u,a-7,upper,style)+rect(x,a-7,u,1.6,'#0009')+rect(x+.5,a-5.4,u-1,5.4,steel,ink,.8)+rect(x+2,a-2.2,u-4,1,'#ffffff90')
      +rect(x+u/2-6,a-3.9,12,1.1,black);
    if(kind===5) {
      const g=Math.min(48,a*.62);
      s+=rect(x+u*.34,0,u*.32,a-g,'#8f9192',ink,.8)+rect(x+u*.22,a-g-4,u*.56,5,'#6d6f70',ink,.7)+rect(x+1,a-g,u-2,g,black,ink,1,1.5)
        +rect(x+u*.16,a-g*.72,u*.68,g*.44,'#2d3033','#ffffff30',.6,1)+path(`M${x+u*.12} ${a-6}L${x+u*.5} ${a-g+5}M${x+u*.24} ${a-6}L${x+u*.58} ${a-g+8}`,'#ffffff26',2);
      for(const at of [-6,-2,2,6])s+=circle(x+u/2+at,a-4,.8,'#ffc27a','none');
    }
    if(kind===6) {
      s+=rect(x+u*.35,0,u*.3,a-6,'#a2a4a4',ink,.8)+rect(x+u*.35+2,1,1.4,a-8,'#ffffff60')+rect(x,a-7,u,7,steel,ink,.9)+rect(x+u*.36,a-5,u*.28,3,black);
      for(const at of [-5,0,5])s+=circle(x+u/2+at,a-3.5,.8,'#ffc27a','none');
      s+=rect(x+3,a,u-6,1.2,'#ffe2a0');
    }
    if(kind===7) {
      const band=Math.min(13,a*.2);
      s+=path(`M${x+u*.2} 0H${x+u*.8}L${x+u-1} ${a-band-3}H${x+1}Z`,ink,1,upper)+path(`M${x+u*.35} 0L${x+u*.29} ${a-band-3}M${x+u*.65} 0L${x+u*.71} ${a-band-3}`,'#00000038',1);
      s+=rect(x+u*.17,0,u*.66,4,upper,ink,.9)+rect(x-1.5,a-band-3.5,u+3,3.5,upper,ink,.9)+rect(x,a-band,u,band,upper,ink,1)+rect(x+4,a-band+3,u-8,Math.max(1,band-6),'none','#00000055',.8);
    }
    return s;
  }
  // The intake of a downdraft hob, on top of the usual hob drawing.
  const slot=(d,x,u,top)=>down(d)?fx().rect(x+u/2-6,top-4.6,12,4.6,'#4a4e51',ink,.7,.8)+fx().path(`M${x+u/2-3.5} ${top-4}v3M${x+u/2} ${top-4}v3M${x+u/2+3.5} ${top-4}v3`,'#c9cccd',.8):'';
  function plan(d,m,x,u,depth) {
    const {rect,path}=fx();
    if(!hob(d,m))return rect(x+2,depth-4,u-4,4,(d.custom16?.oven)===2?'#b7bab9':'#292827',ink,.7)+rect(x+6,6,u-12,depth-16,'none','#332e2a80',.8)+path(`M${x+6} ${depth*.72}h${u-12}`,'#332e2a80',.8);
    return down(d)?rect(x+u/2-5,8,10,depth-16,'#4a4e51',ink,.8,1)+path(`M${x+u/2} 11V${depth-11}`,'#c9cccd',1.4):'';
  }

  /* 3D. Every helper comes from the model and uses its unit position. */
  function model({d,m,x,T,open,dark,colour,box,front,pull,part,leaves,flap}) {
    const w=m.w;
    if(oven(d,m)) {
      const face=d.custom16?.oven===2?'#b7bab9':dark;
      if(open)flap(17,67,'#1d1c1b',face);
      else {
        box(x,9,T-3,w,78,3,face);box(x+4,21,T,w-8,44,1,'#43454a');box(x+5,69,T+1,w-10,3,4,'#bbb9b4');
      }
    } else if(!m.under) {
      if(open)leaves();else{front(9,78,T-3,colour);pull(80)}
    } else for(const j of [0,1]) {
      const from=9+j*39,draw=()=>{front(from,38,T-3,colour);pull(from+32)};
      if(!open){draw();continue}
      const deep=T-12;
      part(0,0,Math.min(50,Math.max(45,deep))*(1-.45*j),0,0,()=>{
        draw();box(x+3,from+1,T-3-deep,w-6,1.5,deep,'#d9c7a6');
        for(const side of [x+3,x+w-5])box(side,from+1,T-3-deep,2,22,deep,'#d9c7a6');
      });
    }
    if(!hob(d,m))return;
    box(x+2,91,4,w-4,1,T-8,dark);
    if(!d.custom16?.hob)for(const a of [.27,.73])for(const b of [.3,.7]) {
      box(x+w*a-7,92,T*b-.8,14,1,1.6,'#5b5e60');box(x+w*a-.8,92,T*b-7,1.6,1,14,'#5b5e60');
    }
    if(down(d))box(x+w/2-5,92,8,10,1,T-16,'#6a6e71');
  }
  // The canopy is the model's unit box, narrower at the top and flat against the wall.
  let taper;
  function slope(box) {
    const shape=box.clone(),at=shape.attributes.position;
    for(let i=0;i<at.count;i++)if(at.getY(i)>0)at.setXYZ(i,at.getX(i)*.6,at.getY(i),(at.getZ(i)+.5)*.55-.5);
    shape.computeVertexNormals();
    return shape;
  }
  function hoodModel({d,m,x,T,dark,colour,box,front,part}) {
    const w=m.w,H=d.h,D=T*.57,kind=hood(d),grey='#a4a6a6';
    if(kind===1){box(x+w*.32,160,0,w*.36,H-160,T*.44,'#888889');box(x,WALL,0,w,12,T*.86,dark)}
    if(boxed(d)) {
      const from=kind===4?154:WALL;
      box(x,from,0,w,H-from,2,colour,true);
      for(const at of [x,x+w-2])box(at,from,0,2,H-from,D,colour,true);
      for(const at of [from,H-2])box(x,at,0,w,2,D,colour,true);
      front(from,H-from,D,colour);
      if(kind===2)box(x,WALL,D,w,5,3.4,dark);
      if(kind===4){box(x+.5,WALL,0,w-1,5.4,D+7,grey);box(x+w/2-7,WALL+1.6,D+7,14,1.4,.6,dark)}
      if(kind===3)box(x+4,WALL-.6,4,w-8,.8,D-6,'#8b8d8e');
    }
    if(kind===5) {
      box(x+w*.34,178,0,w*.32,H-178,T*.36,'#8f9192');box(x+w*.2,162,0,w*.6,24,T*.3,'#6d6f70');
      // Tilted forward at the top, so the intake faces the pans and leaves headroom.
      part(x+1,150,T*.2,.55,0,()=>{box(0,0,0,w-2,48,3,black);box(w*.16,14,3,w*.68,20,.4,'#33373a');box(w*.42,4,3,w*.16,1.4,.4,'#ffdb86')});
    }
    if(kind===6) {
      box(x+w*.35,154,0,w*.3,H-154,T*.4,grey);box(x,WALL,0,w,6,T*.82,grey);
      box(x+w*.36,WALL+1.6,T*.82,w*.28,2.6,.5,dark);box(x+6,WALL-.4,T*.3,w-12,.5,3,'#ffe2a0');
    }
    if(kind===7) {
      box(x,WALL,0,w,13,T*.8,colour,true);box(x-1.5,161,0,w+3,3,T*.8+2,colour,true);
      const cover=box(x+1,164,0,w-2,H-167,T*.78,colour,true);
      cover.geometry=taper??=slope(cover.geometry);
      box(x+w*.17,H-5,0,w*.66,5,T*.46,colour,true);
    }
  }

  /* Advice shared by the layout tab and the room's checks */
  function notes(d,geo) {
    const list=[];
    for(const u of geo.units)if(kind(d,u.m)===0&&down(d))
      list.push({kind:'cookDown',unit:u,text:t('الشفاط المدمج في سطح الموقد يحتاج المساحة أسفله. الأنسب نقل الفرن إلى وحدة وحده أو إلى دولاب طولي.','the downdraft hood needs the space below the hob. Move the oven to its own unit or to a tall cabinet.')});
    return list;
  }

  /* Controls */
  let said=null;
  const design=()=>window.ksOther?.kind==='kitchen'?window.ksOther:null;
  const edited=(fn,opt)=>window.editRoom18?.(fn,opt);
  const svg=(box,art)=>`<svg viewBox="${box}" aria-hidden="true">${art}</svg>`;
  const wood='#d9bd94',line='#342218';
  function kindIcon(to) {
    const {rect,circle}=fx();
    let s=rect(1,12,58,50,wood,line,2)+rect(-2,8,64,5,'#efe6d6',line,1.6);
    if(to!==2)s+=rect(7,4,46,4,black)+rect(13,1,11,3,'#cf5142')+rect(36,1,11,3,'#cf5142');
    if(to===1)s+=rect(1,12,58,25,'none',line,1.4)+rect(20,17,20,2.4,line)+rect(20,42,20,2.4,line);
    else s+=rect(4,15,52,44,'#292827',line,1)+rect(11,28,38,24,'#55595c')+rect(10,23,40,2.4,'#cfd1d1')+circle(15,19,1.7,'#cfd1d1','none')+circle(45,19,1.7,'#cfd1d1','none');
    return svg('-4 -1 68 66',s);
  }
  function hoodIcon(to) {
    const {rect,path}=fx(),d={custom16:{hood:to}},panel=(x,y,w,h,c)=>rect(x+.6,y+.6,w-1.2,h-1.2,c,line,1.6)+rect(x+7,y+7,w-14,Math.max(1,h-16),'none','#34221855',1);
    let s=rect(-16,0,14,64,wood,line,1.6)+rect(62,0,14,64,wood,line,1.6);
    if(to===DOWN)s+=panel(0,0,60,64,wood)+path('M14 72C15 66 24 66 27 71M46 72C45 66 36 66 33 71','#b98a2e',2.4);
    else s+=hoodFront(d,0,60,64,{upper:wood,panel,style:0});
    return svg('-11 -1 82 86',s+rect(-14,79,88,5,'#efe6d6',line,1.4)+rect(8,75,44,4,black)+(to===DOWN?rect(24,73,12,6,'#7b8184',line,.8):''));
  }
  const ui=()=>window.Tall18.ui;
  function add(to) {
    const d=design(),spot=d&&place(d,to);
    if(!spot)return;
    edited(x=>{
      put(x,spot.run,spot.i,to);
      Editor8.select(spot.run,spot.i);
      said={...spot,to};
    },{plan:false});
  }
  function options(parent,d,run,i) {
    const {node,button}=ui(),m=d.units[run][i],now=kind(d,m);
    const box=node('div',parent,undefined,'tall18 cook18');
    const row=node('div',box,undefined,'pick18');
    row.setAttribute('role','group');row.setAttribute('aria-label',t('تجهيز وحدة الطبخ','Cooking unit'));
    kinds.forEach((text,to)=>{
      const b=button(row,'',()=>edited(x=>{said=null;setKind(x,x.units[run][i],to)},{plan:false}),now===to);
      b.innerHTML=kindIcon(to);b.dataset.set='cook'+to;
      node('span',b,to===2?t('فرن وحده','Oven only'):t(...text));
    });
    if(now===1) {
      const group=node('div',box,undefined,'set18');
      group.setAttribute('role','group');
      node('small',group,t('أسفل الموقد','Below the hob'));group.setAttribute('aria-label',t('أسفل الموقد','Below the hob'));
      for(const j of [1,0])button(group,t(...unders[j]),()=>edited(x=>{x.units[run][i].under=j},{plan:false}),(m.under||0)===j).dataset.set='under'+j;
    }
    if(now===2)node('small',box,t('سطح العمل فوق الفرن متصل، والخزانة العلوية فوقه تختارها أنت.','The worktop runs over the oven, and you choose the wall unit above it.'),'note18');
    const lacks=now===1&&!anyOven(d)?2:now===2&&!anyHob(d)?1:0;
    if(lacks) {
      const b=button(box,lacks===2?t('أضف فرنًا في وحدة وحده','Add an oven in its own unit'):t('أضف موقدًا في وحدة وحده','Add a hob in its own unit'),()=>add(lacks));
      b.className='line18';b.dataset.set='add'+lacks;b.disabled=!place(d,lacks);
    }
    if(said&&kind(d,d.units[said.run]?.[said.i])===said.to) {
      const status=node('div',box,`${said.to===2?t('أُضيف الفرن في','Oven added to the'):t('أُضيف الموقد في','Hob added to the')} ${Kitchen18.runFull(d,said.run)}${t('، الوحدة ',', unit ')}${said.i+1}.`,'said18');
      status.setAttribute('role','status');
    }
    return box;
  }
  function hoodPicker(parent,d) {
    const {node,button}=ui(),now=hood(d),box=node('div',parent,undefined,'tall18 cook18');
    node('strong',box,t('تصميم الشفاط','Hood design'));
    const row=node('div',box,undefined,'pick18 hoods18');
    row.setAttribute('role','group');row.setAttribute('aria-label',t('تصميم الشفاط','Hood design'));
    for(const to of order) {
      const b=button(row,'',()=>edited(x=>setHood(x,to),{plan:false}),now===to);
      b.innerHTML=hoodIcon(to);b.dataset.set='hood'+to;
      node('span',b,t(...hoods[to]));
    }
    node('small',box,about[now]?t(...about[now]):t('لا يوجد شفاط في التصميم.','The design has no hood.'),'note18');
    return box;
  }
  // The fittings tab edits the selected cooking unit, or the first one.
  function fittings(box) {
    const d=design();
    if(!d?.units?.[0]?.length)return;
    const all=runs(d).flatMap((row,run)=>row.flatMap((m,i)=>is(m)?[{run,i,m}]:[]));
    const now=all.find(a=>a.run===Editor8.arm&&a.i===Editor8.pos)||all[0];
    const sign=JSON.stringify([document.documentElement.lang,d.units,d.custom16?.hood,said,now]);
    if(box.dataset.sign===sign)return;
    const {node,button}=ui(),focus=box.contains(document.activeElement)&&document.activeElement.dataset.set;
    box.dataset.sign=sign;box.replaceChildren();
    if(!now) {
      const empty=node('div',box,undefined,'tall18 cook18');
      node('strong',empty,t('أضف وحدة طبخ','Add a cooking unit'));
      const row=node('div',empty,undefined,'pick18');
      kinds.forEach((text,to)=>{
        const b=button(row,'',()=>add(to));
        b.innerHTML=kindIcon(to);b.dataset.set='cook'+to;b.disabled=!place(d,to);
        node('span',b,to===2?t('فرن وحده','Oven only'):t(...text));
      });
    } else {
      if(all.length>1) {
        const row=node('div',node('div',box,undefined,'tall18'),undefined,'set18');
        for(const a of all)button(row,`${name(d,a.m)} · ${Editor8.name(a.run)} ${a.i+1}`,()=>edited(()=>Editor8.select(a.run,a.i),{record:false}),a===now);
      } else node('strong',node('div',box,undefined,'tall18'),`${name(d,now.m)} · ${Editor8.name(now.run)} ${now.i+1}`);
      options(box,d,now.run,now.i);
    }
    if(units(d).some(m=>hob(d,m)||m.u===4))hoodPicker(box,d);
    if(focus)box.querySelector(`[data-set="${focus}"]`)?.focus({preventScroll:true});
  }
  // Selects that apply to what the kitchen holds.
  const uses=(d,id)=>id==='hob'?anyHob(d):units(d).some(m=>oven(d,m));
  return {DOWN,WALL,hoods,is,kind,hob,oven,drawers,hood,down,boxed,painted,anyOven,anyHob,clean,setKind,setHood,convert,lend,giveBack,lent,place,put,
    name,unitName,below,label,detail,hoodName,hoodPart,lines,hoodFront,slot,plan,model,hoodModel,notes,options,hoodPicker,fittings,uses};
})();
