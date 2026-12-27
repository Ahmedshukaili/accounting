// Full-height cabinet with a built-in oven, microwave or both. It stands in for
// the base and the wall unit of its place, so base type 6 always has upper type 3.
// Heights are centimetres from the floor and follow the neighbouring units:
// 87 is the top of the base fronts, 148 the underside of the wall cabinets.
window.Tall18 = (() => {
  const t=(ar,en)=>document.documentElement.lang==='en'?en:ar;
  const TYPE=6, SIZE=60, BASE=87, WALL=148, LEAST=35, MOST=100;
  const kits=[['فرن','Oven'],['ميكروويف','Microwave'],['فرن وميكروويف','Oven and microwave']];
  const choices={
    kit:['الجهاز','Appliance',kits],
    low:['أسفل الجهاز','Below the appliance',[['درجان عميقان','Two deep drawers'],['ضلفة','Door']]],
    skin:['لون الدولاب','Cabinet colour',[['لون السفليات','As base units'],['لون العلويات','As wall units']]],
    steel:['واجهة الجهاز','Appliance front',[['زجاج أسود','Black glass'],['ستانلس','Stainless steel']]]
  };
  const is=m=>m?.b===TYPE;
  const oven=m=>is(m)&&m.kit!==1;
  const appliance=m=>[2,3,4,TYPE].includes(m.b);
  const least=m=>appliance(m)?SIZE:LEAST;
  const runs=d=>d.units.slice(0,d.shape+1);

  function clean(d) {
    for(const run of d.units||[])for(const m of run) {
      for(const [key,[,,list]] of Object.entries(choices)) {
        if(!is(m))delete m[key];
        else if(!Number.isInteger(m[key])||!list[m[key]])m[key]=0;
      }
      if(is(m))m.u=3;
    }
  }

  /* Widths: a built-in appliance needs 60 cm. Plain neighbours give or take the difference. */
  const spare=(run,i)=>run.reduce((n,m,j)=>n+(j===i?0:Math.max(0,m.w-least(m))),0);
  const fits=(run,i)=>run[i].w+spare(run,i)>=SIZE;
  function fit(run,i) {
    const m=run[i],near=run.map((a,j)=>({a,far:Math.abs(j-i)+(appliance(a)?run.length:0)})).filter(({a})=>a!==m).sort((a,b)=>a.far-b.far);
    for(const {a} of near) {
      const move=m.w<SIZE?Math.min(SIZE-m.w,Math.max(0,a.w-least(a))):-Math.min(m.w-SIZE,Math.max(0,MOST-a.w));
      m.w+=move;a.w-=move;
    }
  }
  // After a rebuild every tall cabinet returns to 60 cm; later only one that became too narrow does.
  const refit=(run,rebuilt)=>run.forEach((m,i)=>{if(is(m)&&(rebuilt||m.w<SIZE))fit(run,i)});
  function convert(d,run,i,kit=0) {
    const units=d.units[run],m=units[i];
    if(!is(m)) {
      Object.assign(m,{b:TYPE,u:3,kit:1,low:0,skin:0,steel:0});
      fit(units,i);
    }
    setKit(d,m,kit);
  }
  // One oven is enough: a tall oven takes over from the one under the hob, and gives it back when it goes.
  function swap(d,change) {
    const has=()=>runs(d).flat().some(oven),had=has();
    change();
    if(has()!==had){if(had)Cook18.giveBack(d);else Cook18.lend(d)}
  }
  const setKit=(d,m,kit)=>swap(d,()=>{m.kit=kit});
  const underHob=d=>runs(d).flat().some(m=>Cook18.kind(d,m)===0);
  function remove(d,run,i) {
    swap(d,()=>Object.assign(d.units[run][i],{b:0,u:0,drawers:3}));
    clean(d);
  }

  // The end of each run that does not meet another run.
  function ends(d,run) {
    const last=d.units[run].length-1;
    if(!d.shape)return {free:[0,last],corner:[]};
    if(d.shape===2)return run?{free:[run===1?0:last],corner:[run===1?last:0]}:{free:[],corner:[0,last]};
    const start=(run===0)===!!Corner9.geom(d)?.right;
    return {free:[start?0:last],corner:[start?last:0]};
  }
  const problems=d=>(window.Kitchen18?.conflicts(d)||[]).filter(c=>c.kind.startsWith('tall'));
  function candidates(d) {
    return runs(d).flatMap((units,run)=>units.map((m,i)=>({m,run,i})).filter(({m,i})=>
      [0,1,5].includes(m.b)&&fits(units,i)&&!(d.shape===2&&!run&&ends(d,run).corner.includes(i))));
  }
  // Best practice puts tall cabinets together at a free end, so the worktop stays in one piece.
  function place(d,kit) {
    let best=null;
    for(const {m,run,i} of candidates(d)) {
      const units=d.units[run],trial=JSON.parse(JSON.stringify(d)),{free,corner}=ends(d,run);
      convert(trial,run,i,kit);
      const near=[units[i-1],units[i+1]];
      const score=problems(trial).length*200+(free.includes(i)?0:corner.includes(i)?90:50)-(near.some(is)?60:0)
        +units.filter(a=>[2,3,4].includes(a.b)).length*8+(near.some(a=>a?.b===2)?15:0)+(m.b===0?6:0)
        +Math.max(0,SIZE-m.w)*.5-units.reduce((n,a)=>n+a.w,0)/100;
      if(!best||score<best.score)best={score,run,i};
    }
    return best&&{run:best.run,i:best.i};
  }

  // Front height of the appliance itself. Each zone also holds the fixed shelf above it, so a
  // 60 cm oven and a 45 cm microwave keep a standard opening with an 18 mm board.
  const HIGH={oven:60,micro:46};
  /* What stands where, from the floor up */
  function zones(d,m,toe) {
    const split=(from,to,n)=>Array.from({length:n},(_,j)=>({type:'drawer',from:from+(to-from)*j/n,to:from+(to-from)*(j+1)/n}));
    const top={type:'upper',from:WALL,to:d.h};
    if(m.kit===2)return [...split(toe,39,1),{type:'oven',from:39,to:101},{type:'micro',from:101,to:WALL},top];
    const low=m.low?[{type:'door',from:toe,to:BASE}]:split(toe,BASE,2);
    return m.kit?[...low,...split(BASE,101,1),{type:'micro',from:101,to:WALL},top]:[...low,{type:'oven',from:BASE,to:WALL},top];
  }
  // Worktop, splashback and lights stop at the cabinet. `lead` and `tail` are corner lengths outside the units.
  function tops(units,length,lead=0,tail=0) {
    const list=[];
    let from=-lead,x=0;
    for(const m of units) {
      if(is(m)){if(x>from)list.push([from,x-from]);from=x+m.w}
      x+=m.w;
    }
    if(length+tail>from)list.push([from,length+tail-from]);
    return list;
  }

  const kitName=m=>t(...kits[m.kit||0]);
  const name=m=>`${t('دولاب طولي','Tall cabinet')} · ${kitName(m)}`;
  const below=m=>m.kit===2?t('درج أسفله','one drawer below'):m.kit?m.low?t('درج وضلفة أسفله','a drawer and a door below'):t('ثلاثة أدراج أسفله','three drawers below'):m.low?t('ضلفة أسفله','door below'):t('درجان أسفله','two drawers below');
  const finish=m=>t(...choices.steel[2][m.steel||0]);
  const label=m=>[name(m),below(m),finish(m),...(m.skin?[t('بلون العلويات','wall unit colour')]:[])].join(' · ');
  const full=()=>t('كامل الارتفاع','full height');

  /* Front drawing. x and y are the elevation's own: y runs down from the top of the cabinets. */
  const ink='#332e2a';
  const rect=(x,y,w,h,c,stroke='none',sw=1,r=0)=>w>0&&h>0?`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${c}" stroke="${stroke}" stroke-width="${sw}"/>`:'';
  const tint=m=>m.steel?{body:'#b9bcbc',glass:'#2c2f31',bar:'#8c9091'}:{body:'#1d1e1f',glass:'#34383b',bar:'#c9cccd'};
  function glass(m,type,x,y,h) {
    const c=tint(m);
    let s=rect(x+.6,y+.6,SIZE-1.2,h-1.2,c.body,ink,.8,.8);
    if(type==='oven') {
      s+=rect(x+22,y+3.4,16,4.4,'#0b0c0c','none',1,.6)+rect(x+26,y+4.9,8,1.4,'#ffc27a');
      for(const at of [11,49])s+=`<circle cx="${x+at}" cy="${y+5.6}" r="2.3" fill="${c.bar}" stroke="${ink}" stroke-width=".5"/>`;
      s+=rect(x+.6,y+10.6,SIZE-1.2,.5,'#00000090')+rect(x+6,y+13.4,SIZE-12,2,c.bar,ink,.35,1);
      s+=rect(x+7,y+20,SIZE-14,h-27,c.glass,'#00000080',.7,1);
      return s+`<path d="M${x+11} ${y+h-15}L${x+27} ${y+24}M${x+18} ${y+h-14}L${x+32} ${y+25}" stroke="#ffffff2e" stroke-width="2.2" stroke-linecap="round"/>`;
    }
    s+=rect(x+5,y+5,37,1.9,c.bar,ink,.35,.9)+rect(x+4,y+10,39,h-15,c.glass,'#00000080',.7,1)+rect(x+45.4,y+1,.5,h-2,'#00000090');
    s+=rect(x+48,y+6,8.6,4.6,'#0b0c0c','none',1,.5)+rect(x+49.6,y+7.6,5.4,1.4,'#ffc27a');
    for(let j=0;j<6;j++)s+=`<circle cx="${x+50.2+j%2*4.2}" cy="${y+16+Math.floor(j/2)*4.6}" r="1" fill="${c.bar}"/>`;
    s+=`<circle cx="${x+52.3}" cy="${y+h-10}" r="2.9" fill="${c.bar}" stroke="${ink}" stroke-width=".5"/>`;
    return s+`<path d="M${x+10} ${y+h-10}L${x+24} ${y+14}" stroke="#ffffff2e" stroke-width="2.2" stroke-linecap="round"/>`;
  }
  // leaves, handle and panel are the elevation's own, so fronts and pulls match the other units.
  function front(d,m,x,toe,{leaves,handle,panel,colours,style}) {
    const c=colours[m.skin||0];
    return zones(d,m,toe).map(({type,from,to})=>{
      const y=d.h-to,h=to-from;
      if(type==='upper')return leaves(y,h,c,y+h-7);
      if(type==='door')return leaves(y,h,c,y+5);
      // A framed front needs height; a shallow drawer stays plain.
      if(type==='drawer')return panel(x,y,m.w,h,c,style===0&&h<24?-1:style)+handle(y+5);
      return panel(x,y,m.w,h,c,-1)+glass(m,type,x+(m.w-SIZE)/2,d.h-from-HIGH[type],HIGH[type]);
    }).join('');
  }
  function plan(x,u,t,m,colour) {
    const a=x+(u-SIZE)/2;
    return rect(x,0,u,t,colour,ink,1.4)+`<path d="M${x} 0L${x+u} ${t}M${x+u} 0L${x} ${t}" stroke="${ink}" stroke-width=".7" opacity=".55"/>`
      +rect(a+1,t-4,SIZE-2,4,tint(m).body,ink,.7);
  }
  function opened(d,m,x,toe,wood) {
    const w=m.w,a=x+(w-SIZE)/2,door=tint(m).body;
    let s='';
    for(const {type,from,to} of zones(d,m,toe)) {
      const y=d.h-to,h=to-from;
      if(type==='drawer') {
        s+=rect(x+1,y,w-2,h,'#2b1f17')+`<path d="M${x+4} ${y+1}H${x+w-4}L${x+w+1} ${y+4}H${x-1}Z" fill="#e0ceb0" stroke="${ink}" stroke-width=".6"/>`+rect(x-1,y+4,w+2,h-5,wood,ink,.8);
      } else if(type==='door') {
        s+=rect(x+1,y,w-2,h,'#4a3425',ink,.8)+rect(x+2,y+h*.5,w-4,2.2,'#c9ad84');
        for(const [hinge,dir,size] of w>SIZE?[[x+.5,1,w/2],[x+w-.5,-1,w/2]]:[[x+.5,1,w]]) {
          const e=hinge+dir*size*.24;
          s+=`<path d="M${hinge} ${y}L${e} ${y-4}V${y+h+5}L${hinge} ${y+h}Z" fill="${wood}" stroke="${ink}" stroke-width=".9"/>`;
        }
      } else if(type!=='upper') {
        const top=type==='oven'?11:4;
        s+=rect(a+3,y+top,SIZE-6,h-top-4,'#0f1010',ink,.8,1);
        for(const r of type==='oven'?[.35,.65]:[.8])s+=rect(a+6,y+top+(h-top)*r,SIZE-12,1.4,type==='oven'?'#9a9c9c':'#d6e0e2');
        s+=`<path d="M${a+2} ${y+h-6}H${a+SIZE-2}L${a+SIZE+4} ${y+h+7}H${a-4}Z" fill="${door}" stroke="${ink}" stroke-width=".9"/>`;
      }
    }
    return s;
  }

  /* 3D. box, front, pull, part and leaves come from the model and use its unit position. */
  function model({d,m,x,T,open,colours,box,front,pull,part,leaves}) {
    const w=m.w,H=d.h,c=colours[m.skin||0],a=x+(w-SIZE)/2,g=tint(m);
    for(const at of [x,x+w-2])box(at,BASE,0,2,H-BASE,T-3,c,true);
    box(x,BASE,0,w,H-BASE,2,c,true);box(x,H-2,0,w,2,T-3,c,true);
    let depth=0;
    for(const {type,from,to} of zones(d,m,9)) {
      const h=to-from;
      if(type==='upper'){front(from,h,T-3,c);pull(from+5);continue}
      if(type==='door'){if(open)leaves(c);else{front(from,h,T-3,c);pull(to-7)}continue}
      if(type==='drawer') {
        const draw=()=>{front(from,h-1,T-3,c);pull(to-7)};
        if(!open){draw();continue}
        const deep=T-12,out=Math.min(50,Math.max(45,deep))*(1-.45*depth++);
        part(0,0,out,0,0,()=>{
          draw();box(x+3,from+1,T-3-deep,w-6,1.5,deep,'#d9c7a6');
          for(const side of [x+3,x+w-5])box(side,from+1,T-3-deep,2,h*.6,deep,'#d9c7a6');
        });
        continue;
      }
      const isOven=type==='oven',strip=isOven?10:0,high=HIGH[type],door=high-strip-1,top=from+high;
      box(a,top,T-3,SIZE,to-top,3,c,true);
      for(const at of [x,a+SIZE])box(at,from,T-3,(w-SIZE)/2,h,3,c,true);
      if(strip) {
        box(a+.5,top-strip,T-2,SIZE-1,strip-.5,3,g.body);box(a+25,top-6.5,T+1,10,3,.3,'#ffdb86');
        for(const at of [9,48])box(a+at,top-7,T+1,3.5,3.5,1.6,g.bar);
      }
      const face=(z,flip)=>{
        const y=flip?0:from+.5,left=flip?.5:a+.5;
        box(left,y,z,SIZE-1,door,3,g.body);
        const out=flip?z-.4:z+3;
        box(left+(isOven?6:4),y+door-6,z+3,isOven?SIZE-13:38,1.8,3,g.bar);
        if(isOven)box(left+7,y+6,out,SIZE-15,door-17,.4,g.glass);
        else {
          box(left+4,y+5,out,38,door-15,.4,g.glass);
          if(!flip){box(left+48,y+door-10,out,8,4,.4,'#ffdb86');box(left+50,y+8,out,4,4,1.6,g.bar)}
        }
      };
      if(!open){box(a+2.2,from,2.2,SIZE-4.4,h,T-5,'#0f1010');face(T-2,false);continue}
      box(a+1,from+1,2,SIZE-2,door,1,'#161717');
      for(const at of [a+2.2,a+SIZE-3.2])box(at,from,2.2,1,h,T-5.4,'#0f1010');
      for(const r of isOven?[.35,.7]:[.12])box(a+3,from+door*r,4,SIZE-6,1,T-10,'#a4a7a8');
      part(a,from,T,Math.PI/2,0,()=>face(-3,true));
    }
  }

  /* Advice shared by the layout tab and the room's checks */
  function notes(d,geo) {
    const list=[];
    for(const u of geo.units.filter(u=>is(u.m))) {
      const row=d.units[u.run],at=test=>row.flatMap((m,i)=>test(m)?[i]:[]),between=at(m=>m.b===2).some(s=>at(m=>Cook18.hob(d,m)).some(h=>(s-u.i)*(h-u.i)<0));
      if(Cook18.hob(d,row[u.i-1])||Cook18.hob(d,row[u.i+1]))list.push({kind:'tallHob',unit:u,text:t('ملاصق للموقد. اترك بينهما ٣٠ سم من سطح العمل على الأقل.','is right beside the hob. Leave at least 30 cm of worktop between them.')});
      if(between)list.push({kind:'tallSplit',unit:u,text:t('يقطع سطح العمل بين الحوض والموقد. مكانه الأفضل طرف الضلع.','splits the worktop between the sink and the hob. The end of the run suits it better.')});
    }
    return list;
  }

  /* Controls */
  let said=null;
  const design=()=>window.ksOther?.kind==='kitchen'?window.ksOther:null;
  function node(tag,parent,text,cls) {
    const e=document.createElement(tag);
    if(text!==undefined)e.textContent=text;
    if(cls)e.className=cls;
    parent.append(e);
    return e;
  }
  function button(parent,text,fn,on) {
    const b=node('button',parent,text);
    b.type='button';b.onclick=fn;
    if(on!==undefined)b.setAttribute('aria-pressed',on);
    return b;
  }
  const icon=kit=>{
    const m={kit,w:SIZE,low:0,skin:0,steel:0},d={h:230},toe=8;
    const plain=(x,y,w,h)=>rect(x+1,y+1,w-2,h-2,'#d9bd94','#342218',3);
    const art=zones(d,m,toe).map(({type,from,to})=>type==='oven'||type==='micro'?plain(0,d.h-to,SIZE,to-from)+glass(m,type,0,d.h-from-HIGH[type],HIGH[type]):plain(0,d.h-to,SIZE,to-from)).join('');
    return `<svg viewBox="-3 -3 66 232" aria-hidden="true">${art}</svg>`;
  };
  function add(kit) {
    const d=design(),spot=d&&place(d,kit);
    if(!spot)return;
    const before=underHob(d);
    edited(x=>{
      convert(x,spot.run,spot.i,kit);
      Editor8.select(spot.run,spot.i);
      said={...spot,off:before&&!underHob(x)};
    },{plan:false});
  }
  const edited=(fn,opt)=>window.editRoom18?.(fn,opt);
  function quick(parent,d) {
    const box=node('div',parent,undefined,'tall18');
    node('strong',box,t('أضف دولابًا طوليًا','Add a tall cabinet'));
    const row=node('div',box,undefined,'pick18'),can=candidates(d).length>0;
    kits.forEach((label,kit)=>{
      const b=button(row,'',()=>add(kit));
      b.innerHTML=icon(kit);node('span',b,t(...label));
      b.disabled=!can;b.dataset.kit=kit;
    });
    const hint=node('small',box,can?t('يحل محل وحدة سفلية وعلوية بكامل الارتفاع، ونضعه في أنسب مكان. يمكنك نقله بعد ذلك.','It replaces a base and a wall unit at full height, in the most suitable place. You can move it afterwards.'):
      t('لا توجد وحدة يمكن استبدالها بعرض ٦٠ سم. أضف وحدة أو زد طول الضلع.','No unit can be replaced at 60 cm wide. Add a unit or lengthen the run.'));
    hint.className='note18';
    if(said&&is(d.units[said.run]?.[said.i])) {
      const status=node('div',box,undefined,'said18');status.setAttribute('role','status');
      node('span',status,`${t('أُضيف في','Added to the')} ${Kitchen18.runFull(d,said.run)}${t('، الوحدة ',', unit ')}${said.i+1}.`);
      if(said.off&&!underHob(d))node('span',status,t(' أُلغي الفرن تحت الموقد ليبقى فرن واحد، ومكانه درجان عميقان.',' The oven under the hob was removed, so there is one oven. Two deep drawers take its place.'));
    }
    if(Cook18.lent(d))
      button(box,t('أعد الفرن تحت الموقد','Put the oven back under the hob'),()=>edited(x=>Cook18.giveBack(x))).className='line18';
    return box;
  }
  function options(parent,d,run,i) {
    const m=d.units[run][i],box=node('div',parent,undefined,'tall18');
    for(const [key,[ar,en,list]] of Object.entries(choices)) {
      if(key==='low'&&m.kit===2)continue;
      const group=node('div',box,undefined,'set18');
      group.setAttribute('role','group');group.setAttribute('aria-label',t(ar,en));
      node('small',group,t(ar,en));
      list.forEach((label,j)=>{
        const b=button(group,t(...label),()=>edited(x=>{
          const unit=x.units[run][i];
          if(key==='kit')setKit(x,unit,j);else unit[key]=j;
        }),(m[key]||0)===j);
        b.dataset.set=key+j;
      });
    }
    return box;
  }
  // The fittings tab edits the selected tall cabinet, or the first one.
  function fittings(box) {
    const d=design();
    if(!d?.units?.[0]?.length)return;
    const all=runs(d).flatMap((units,run)=>units.flatMap((m,i)=>is(m)?[{run,i,m}]:[]));
    const now=all.find(a=>a.run===Editor8.arm&&a.i===Editor8.pos)||all[0];
    const sign=JSON.stringify([document.documentElement.lang,d.units,d.custom16?.oven,said,now]);
    if(box.dataset.sign===sign)return;
    const focus=box.contains(document.activeElement)&&(document.activeElement.dataset.set?`[data-set=${document.activeElement.dataset.set}]`:document.activeElement.dataset.kit?`[data-kit="${document.activeElement.dataset.kit}"]`:'');
    box.dataset.sign=sign;box.replaceChildren();
    quick(box,d);
    if(now) {
      const list=node('div',box,undefined,'tall18');
      if(all.length>1) {
        const row=node('div',list,undefined,'set18');
        for(const a of all)button(row,`${Editor8.name(a.run)} ${a.i+1}`,()=>edited(()=>Editor8.select(a.run,a.i),{record:false}),a===now);
      }
      node('strong',list,`${name(now.m)} · ${Editor8.name(now.run)} ${now.i+1}`);
      options(list,d,now.run,now.i);
      button(list,t('أزل الدولاب الطولي','Remove the tall cabinet'),()=>edited(x=>remove(x,now.run,now.i))).className='line18';
    }
    if(focus)box.querySelector(focus)?.focus({preventScroll:true});
  }
  return {ui:{node,button},candidates,fit,TYPE,SIZE,BASE,WALL,is,oven,clean,convert,remove,setKit,fits,refit,place,ends,zones,tops,name,label,below,finish,full,front,plan,opened,model,notes,
    quick,options,fittings,underHob};
})();
