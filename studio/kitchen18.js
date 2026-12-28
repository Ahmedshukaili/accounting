// Kitchen room: walls, openings, service points, island aisles, open units and
// alternative arrangements. Plan coordinates are centimetres: x runs along the
// main wall, y goes from the main wall into the room.
window.Kitchen18 = (() => {
  const t=(ar,en)=>document.documentElement.lang==='en'?en:ar;
  const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
  const int=(v,a,b,f)=>Number.isFinite(v)?clamp(Math.round(v),a,b):f;
  const comma=()=>t('، ',', ');
  const copy=d=>JSON.parse(JSON.stringify(d));
  const WALL=12, FLAP={3:50,4:65,6:[50,40,50]}, EPS=.6;
  const wallNames=[['الجدار الرئيسي','Main wall'],['الجدار الأيسر','Left wall'],['الجدار الأيمن','Right wall'],['الجدار المقابل','Opposite wall']];
  const kinds={window:['نافذة','Window'],door:['باب','Door']};
  const services={
    water:['ماء','Water','#2b7fb0'],drain:['صرف','Drain','#56666f'],
    electric:['كهرباء','Electric','#d99a1c'],gas:['غاز','Gas','#b9502b']
  };
  const swings=[['للداخل · المفصلة عند البداية','Inward, hinge at start'],['للداخل · المفصلة عند النهاية','Inward, hinge at end'],
    ['للخارج · المفصلة عند البداية','Outward, hinge at start'],['للخارج · المفصلة عند النهاية','Outward, hinge at end']];
  const limits={window:{w:[30,400],h:[30,250],sill:[0,250]},door:{w:[60,300],h:[180,300],sill:[0,0]}};
  const ink='#34291f', good='#1f6a58', bad='#bf3a22', picked='#cc7a27';
  const baseNames=[['أدراج','Drawers'],['ضلفة','Cabinet'],['حوض','Sink'],['موقد','Hob'],['غسالة صحون','Dishwasher'],['رفوف','Shelves'],['دولاب طولي','Tall cabinet']];

  function clean(raw) {
    const o=raw&&typeof raw==='object'?raw:{};
    const list=(value,max,fn)=>(Array.isArray(value)?value:[]).slice(0,max).map(fn).filter(Boolean);
    const wall=v=>int(v,0,3,0);
    return {
      on:o.on?1:0,
      w:o.w?int(o.w,150,1200,0):0,d:o.d?int(o.d,150,1200,0):0,h:o.h?int(o.h,200,400,0):0,
      aisle:int(o.aisle,60,200,100),ix:int(o.ix,-1200,1200,0),iy:int(o.iy,-1200,1200,0),
      openings:list(o.openings,12,m=>{
        const lim=limits[Object.hasOwn(limits,m?.type)?m.type:''];
        return lim&&{type:m.type,wall:wall(m.wall),pos:int(m.pos,0,1200,0),
          w:int(m.w,...lim.w,m.type==='door'?90:120),h:int(m.h,...lim.h,m.type==='door'?210:110),
          sill:int(m.sill,...lim.sill,m.type==='door'?0:100),swing:m.type==='door'?int(m.swing,0,3,0):0};
      }),
      points:list(o.points,16,m=>Object.hasOwn(services,m?.type)&&
        {type:m.type,wall:wall(m.wall),pos:int(m.pos,0,1200,0),z:int(m.z,0,400,50)}),
      open:[...new Set(list(o.open,60,id=>/^[0-2]-\d{1,2}$/.test(id)&&id))]
    };
  }
  const initial=d=>{d.room18=clean(d.room18)};

  /* Geometry */
  const rect=(x,y,w,h)=>[[x,y],[x+w,y],[x+w,y+h],[x,y+h]];
  const box=p=>{
    const x=p.map(a=>a[0]),y=p.map(a=>a[1]);
    return {x0:Math.min(...x),x1:Math.max(...x),y0:Math.min(...y),y1:Math.max(...y)};
  };
  // Separating axes between convex shapes. Contact within EPS is not a clash.
  function hits(a,b) {
    for(const p of [a,b])for(let i=0;i<p.length;i++) {
      const q=p[(i+1)%p.length],n=[q[1]-p[i][1],p[i][0]-q[0]],l=Math.hypot(...n);
      if(!l)continue;
      const span=s=>{const v=s.map(c=>(c[0]*n[0]+c[1]*n[1])/l);return [Math.min(...v),Math.max(...v)]};
      const [a0,a1]=span(a),[b0,b1]=span(b);
      if(Math.min(a1,b1)-Math.max(a0,b0)<EPS)return false;
    }
    return true;
  }
  const sector=(o,shut,open,r)=>[o,...Array.from({length:10},(_,i)=>{
    const a=i*Math.PI/18;
    return [0,1].map(k=>o[k]+r*(Math.cos(a)*shut[k]+Math.sin(a)*open[k]));
  })];
  const at=(f,a,b)=>[0,1].map(k=>f.o[k]+a*f.u[k]+b*f.v[k]);
  const cache={};
  function frames(d) {
    const g=Corner9.geom(d),T=d.depth;
    const list=[{o:[g&&!g.right?g.reserve:0,0],u:[1,0],v:[0,1],wall:0,len:g?g.net[0]:d.w}];
    if(d.shape)list.push(g?.right?{o:[d.w,g.reserve],u:[0,1],v:[-1,0],wall:2,len:g.net[1]}:
      {o:[0,d.b],u:[0,-1],v:[1,0],wall:1,len:g?g.net[1]:d.b-T});
    if(d.shape===2)list.push({o:[d.w,T],u:[0,1],v:[-1,0],wall:2,len:d.c-T});
    return {g,list};
  }
  function defaultIsland(d) {
    const reach=Math.max(d.depth+85,d.shape?d.b:0,d.shape===2?d.c:0);
    return {x:(d.w-d.il)/2,y:reach+24};
  }
  function geometry(d) {
    const r=d.room18||clean(),T=d.depth,{g,list}=frames(d);
    const left=d.shape&&!g?.right?d.b:0,right=g?.right?d.b:d.shape===2?d.c:0;
    const need={w:Math.max(d.w,d.island?d.il:0),d:Math.max(T+(d.island?d.iw:0),left,right),h:d.h};
    const want=defaults(d);
    const size={};
    const short=[];
    for(const k of ['w','d','h']) {
      const asked=r[k]||want[k];
      size[k]=Math.max(asked,need[k]);
      if(asked<need[k])short.push(k);
    }
    if(d.shape===2)size.w=need.w=d.w;
    const x1=g?.right?d.w:size.w,x0=g?.right?d.w-size.w:0;
    const room=r.on?{...size,x0,x1,need,short:short.filter(k=>k!=='w'||d.shape!==2)}:null;
    const bodies=[{run:0,p:rect(0,0,d.w,T)}];
    if(left)bodies.push({run:1,p:rect(0,T,T,left-T)});
    if(right)bodies.push({run:g?1:2,p:rect(d.w-T,T,T,right-T)});
    const corner=g?{p:g.i===3?(g.right?[[d.w,0],[d.w-T-g.span,0],[d.w-T-g.span,T],[d.w-T,T+g.span],[d.w,T+g.span]]:
      [[0,0],[T+g.span,0],[T+g.span,T],[T,T+g.span],[0,T+g.span]]):
      rect(g.right?d.w-g.reserve:0,0,g.reserve,T),side:rect(g.right?d.w-T:0,0,T,g.reserve)}:null;
    const units=[];
    list.forEach((f,run)=>{
      let a=0;
      (d.units?.[run]||[]).forEach((m,i)=>{
        units.push({id:run+'-'+i,run,i,m,a,f,p:[at(f,a,0),at(f,a+m.w,0),at(f,a+m.w,T),at(f,a,T)],
          upper:[at(f,a,0),at(f,a+m.w,0),at(f,a+m.w,T*.57),at(f,a,T*.57)],mid:at(f,a+m.w/2,0)});
        a+=m.w;
      });
    });
    let island=null;
    if(d.island) {
      const base=defaultIsland(d);
      let {x,y}=base;
      if(room) {
        x=clamp(x+r.ix,room.x0,Math.max(room.x0,room.x1-d.il));
        y=clamp(y+r.iy,0,Math.max(0,room.d-d.iw));
      }
      island={x,y,w:d.il,h:d.iw,dx:x-base.x,dy:y-base.y,p:rect(x,y,d.il,d.iw)};
    }
    return {on:!!r.on,g,T,frames:list,room,bodies,corner,units,island,left,right};
  }
  function defaults(d) {
    const reach=Math.max(d.depth+180,d.shape?d.b+60:0,d.shape===2?d.c+60:0,d.island?defaultIsland(d).y+d.iw+100:0,300);
    const up=n=>Math.ceil(n/10)*10;
    return {w:d.shape===2?d.w:up(d.w+100),d:up(reach),h:Math.max(270,up(d.h+10))};
  }
  function walls(room) {
    const {x0,x1,w,d}=room;
    return [
      {o:[x0,0],u:[1,0],v:[0,1],len:w},{o:[x0,0],u:[0,1],v:[1,0],len:d},
      {o:[x1,0],u:[0,1],v:[-1,0],len:d},{o:[x0,d],u:[1,0],v:[0,-1],len:w}
    ];
  }
  const wallPos=(room,k,p)=>k===0||k===3?p[0]-room.x0:p[1];
  const strip=(f,m)=>[at(f,m.pos,1),at(f,m.pos+m.w,1),at(f,m.pos+m.w,8),at(f,m.pos,8)];
  function doorSwing(f,m) {
    const end=m.swing%2,out=m.swing>1;
    const pivot=at(f,m.pos+(end?m.w:0),out?-WALL:0);
    const shut=f.u.map(n=>n*(end?-1:1)),open=f.v.map(n=>n*(out?-1:1));
    return {pivot,shut,open,r:m.w,p:sector(pivot,shut,open,m.w),out};
  }
  // Swept plan area of an open base unit. Allowances: drawer 45–50, oven 50, dishwasher 65 cm.
  function openShapes(d,unit) {
    const {m,a,f}=unit,T=d.depth,w=m.w;
    const leaf=(from,sign,r)=>{
      const pivot=at(f,from,T),shut=f.u.map(n=>n*sign);
      return {kind:'leaf',pivot,shut,open:f.v,r,p:sector(pivot,shut,f.v,r)};
    };
    // Fridge and freezer doors above one another sweep the same floor.
    if(window.Tall18?.cold(m))return Cold18.doors(m).filter((b,i,all)=>all.findIndex(c=>c.x===b.x)===i).map(b=>leaf(a+b.x+(b.right?b.w:0),b.right?-1:1,b.w));
    // The appliance door drops over the drawers, so the longer of the two counts.
    const tall=m.b===6?Math.max(FLAP[6][m.kit||0],m.low&&m.kit!==2?0:clamp(T-12,45,50)):0;
    const pulls=m.b===0||Cook18.drawers(d,m),flap=tall||(m.b===4?FLAP[4]:Cook18.oven(d,m)?FLAP[3]:pulls?clamp(T-12,45,50):0);
    if(m.b===5)return [];
    const drop=flap?[{kind:pulls?'drawer':'flap',reach:flap,p:[at(f,a,T),at(f,a+w,T),at(f,a+w,T+flap),at(f,a,T+flap)]}]:[];
    if(flap&&!(tall&&m.low&&m.kit!==2))return drop;
    return [...drop,...w>60?[leaf(a,1,w/2),leaf(a+w,-1,w/2)]:[leaf(a,1,w)]];
  }
  const isOpen=(d,run,i)=>!!d.room18?.open.includes(run+'-'+i)&&d.units?.[run]?.[i]?.b!==5;
  const runName=(d,i)=>d.shape===1&&i===1?t('العودة','Return'):[t('الرئيسي','Main'),t('الأيسر','Left'),t('الأيمن','Right')][i];
  const runFull=(d,i)=>d.shape===1&&i===1?t('ضلع العودة','Return run'):[t('الضلع الرئيسي','Main run'),t('الضلع الأيسر','Left run'),t('الضلع الأيمن','Right run')][i];
  const unitName=(d,u)=>`${runName(d,u.run)} ${u.i+1}`;
  const wallName=k=>t(...wallNames[k]);
  const openingName=(d,i)=>{
    const m=d.room18.openings[i];
    return `${t(...kinds[m.type])} ${d.room18.openings.slice(0,i+1).filter(a=>a.type===m.type).length}`;
  };
  const pointName=(d,i)=>{
    const m=d.room18.points[i],same=d.room18.points.filter(a=>a.type===m.type);
    return t(...services[m.type])+(same.length>1?' '+(same.indexOf(m)+1):'');
  };

  function clashes(d,geo=geometry(d)) {
    const units=geo.units.filter(u=>isOpen(d,u.run,u.i)).map(u=>({u,shapes:openShapes(d,u)}));
    const doors=geo.room?d.room18.openings.map((m,i)=>({m,i})).filter(({m})=>m.type==='door'&&m.swing<2)
      .map(({m,i})=>({i,p:doorSwing(walls(geo.room)[m.wall],m).p})):[];
    const result=[];
    for(const {u,shapes} of units) {
      const why=new Set();
      for(const {p} of shapes) {
        const b=box(p);
        if(geo.room&&(b.x0<geo.room.x0-EPS||b.x1>geo.room.x1+EPS||b.y0<-EPS||b.y1>geo.room.d+EPS))why.add(t('جدار الغرفة','room wall'));
        for(const body of geo.bodies)if(body.run!==u.run&&hits(p,body.p))why.add(runFull(d,body.run));
        if(geo.corner&&geo.g.i===3&&hits(p,geo.corner.p))why.add(t('الركن','corner unit'));
        if(geo.island&&hits(p,geo.island.p))why.add(t('الجزيرة','island'));
        for(const door of doors)if(hits(p,door.p))why.add(openingName(d,door.i));
        for(const other of units)if(other.u.run!==u.run&&other.shapes.some(s=>hits(p,s.p)))why.add(unitName(d,other.u)+t(' وهي مفتوحة',' when open'));
      }
      if(why.size)result.push({unit:u,why:[...why]});
    }
    return result;
  }

  // For every stretch of an island side, only the nearest run or wall faces it.
  function aisles(d,geo=geometry(d)) {
    const {island:s,room}=geo,out=[];
    if(!s||!room)return out;
    const I=box(s.p);
    const things=geo.bodies.map(b=>({...box(b.p),run:b.run}));
    const sides=[
      ['x','y',I.y0,-1,0,0],['x','y',I.y1,1,room.d,3],['y','x',I.x0,-1,room.x0,1],['y','x',I.x1,1,room.x1,2]
    ];
    for(const [along,across,face,dir,limit,wall] of sides) {
      const a0=I[along+'0'],a1=I[along+'1'];
      const near=things.map(b=>({b,cm:dir<0?face-b[across+'1']:b[across+'0']-face}))
        .filter(({b,cm})=>cm>=-EPS&&b[along+'1']>a0&&b[along+'0']<a1).sort((a,b)=>a.cm-b.cm);
      const cuts=[...new Set([a0,a1,...near.flatMap(({b})=>[b[along+'0'],b[along+'1']])])].filter(n=>n>=a0&&n<=a1).sort((a,b)=>a-b);
      const found=new Map();
      for(let i=1;i<cuts.length;i++) {
        const from=cuts[i-1],to=cuts[i],mid=(from+to)/2;
        const hit=near.find(({b})=>b[along+'0']<mid&&b[along+'1']>mid);
        const key=hit?'run'+hit.b.run:'wall';
        const cm=hit?hit.cm:Math.abs(limit-face);
        const old=found.get(key);
        if(!old||to-from>old.span)found.set(key,{span:to-from,mid,cm,run:hit?.b.run});
      }
      for(const [key,e] of found) {
        if(e.cm<1||e.span<8)continue;
        const p=n=>along==='x'?[e.mid,n]:[n,e.mid];
        out.push({to:key==='wall'?'wall':'run',wall:key==='wall'?wall:undefined,run:e.run,
          name:key==='wall'?wallName(wall):runFull(d,e.run),cm:Math.round(e.cm),
          low:Math.round(e.cm)<d.room18.aisle,vertical:along==='x',line:[p(face),p(face+dir*e.cm)]});
      }
    }
    return out;
  }

  // Pipes follow the walls, so measure round the perimeter by the shorter way.
  function perimeter(room,k,p) {
    const {w,d}=room;
    return [d+p,d-p,d+w+p,2*d+w+(w-p)][k];
  }
  function onPerimeter(room,s,off) {
    const {w,d,x0,x1}=room,total=2*(w+d);
    s=(s%total+total)%total;
    if(s<=d)return [x0-off,d-s];
    if(s<=d+w)return [x0+s-d,-off];
    if(s<=2*d+w)return [x1+off,s-d-w];
    return [x1-(s-2*d-w),d+off];
  }
  function measure(d,geo=geometry(d)) {
    if(!geo.room)return [];
    const {room}=geo,total=2*(room.w+room.d);
    return d.room18.points.map((m,i)=>{
      const wet=m.type==='water'||m.type==='drain';
      const from=perimeter(room,m.wall,m.pos);
      const ends=geo.units.filter(u=>wet?u.m.b===2:Cook18.hob(d,u.m)).map(u=>{
        const to=perimeter(room,u.f.wall,wallPos(room,u.f.wall,u.mid));
        let gap=to-from;
        if(gap>total/2)gap-=total;
        if(gap<-total/2)gap+=total;
        return {u,gap};
      }).sort((a,b)=>Math.abs(a.gap)-Math.abs(b.gap));
      const best=ends[0];
      return {i,m,to:wet?'sink':'hob',from,gap:best?.gap,unit:best?.u,cm:best?Math.round(Math.abs(best.gap)):null};
    });
  }
  const worktop=d=>89+(d.custom16?.topThick??2);

  function conflicts(d,geo=geometry(d)) {
    const list=[],{room}=geo,o=d.room18;
    const add=(kind,text,refs={})=>list.push({kind,text,...refs});
    if(room) {
      const W=walls(room),top=worktop(d);
      o.openings.forEach((m,i)=>{
        const f=W[m.wall],name=openingName(d,i),p=strip(f,m);
        const face=geo.units.filter(u=>hits(p,u.p));
        const inCorner=geo.corner&&(hits(p,geo.corner.p)||hits(p,geo.corner.side));
        const body=face.length||inCorner||geo.bodies.some(b=>hits(p,b.p));
        if(m.pos+m.w>f.len)add('outside',`${name}: ${t('خارج نهاية الجدار بمقدار','extends past the wall by')} ${m.pos+m.w-f.len} ${t('سم','cm')}`,{opening:i});
        if(m.sill+m.h>room.h)add('outside',`${name}: ${t('أعلى من سقف الغرفة','higher than the ceiling')}`,{opening:i});
        for(let j=0;j<i;j++) {
          const n=o.openings[j];
          if(n.wall===m.wall&&n.pos<m.pos+m.w&&m.pos<n.pos+n.w&&n.sill<m.sill+m.h&&m.sill<n.sill+n.h)
            add('overlap',`${openingName(d,j)} ${t('و','and')} ${name}: ${t('متداخلان','overlap')}`,{opening:i,other:j});
        }
        if(m.type==='door') {
          if(body)add('blocked',`${name}: ${t('خلف الوحدات','blocked by cabinets')}${face.length?' '+face.map(u=>unitName(d,u)).join(comma()):''}`,{opening:i,units:face.map(u=>u.id)});
          else if(m.swing<2) {
            const s=doorSwing(f,m).p;
            if(geo.bodies.some(b=>hits(s,b.p))||geo.corner&&hits(s,geo.corner.p))add('swing',`${name}: ${t('مسار الفتح يصطدم بالوحدات','swing hits the cabinets')}`,{opening:i});
          }
          if(m.swing<2) {
            const s=doorSwing(f,m).p;
            if(geo.island&&hits(s,geo.island.p))add('swing',`${name}: ${t('مسار الفتح يصطدم بالجزيرة','swing hits the island')}`,{opening:i});
            for(let j=0;j<i;j++)if(o.openings[j].type==='door'&&o.openings[j].swing<2&&hits(s,doorSwing(W[o.openings[j].wall],o.openings[j]).p))
              add('swing',`${openingName(d,j)} ${t('و','and')} ${name}: ${t('يتصادمان عند الفتح','clash when open')}`,{opening:i,other:j});
          }
        } else {
          const high=geo.units.filter(u=>u.m.u!==3&&hits(p,u.upper));
          if(m.sill+m.h>148&&m.sill<d.h&&(high.length||inCorner))
            add('upper',`${name}: ${t('خلف الخزائن العلوية','behind the wall cabinets')}${high.length?' '+high.map(u=>unitName(d,u)).join(comma()):' '+t('في الركن','in the corner')}`,{opening:i,units:high.map(u=>u.id)});
          const tall=face.filter(u=>u.m.b===6);
          if(tall.length&&m.sill<d.h)add('tallWindow',`${name}: ${t('خلف الدولاب الطولي','behind the tall cabinet')} ${tall.map(u=>unitName(d,u)).join(comma())}`,{opening:i,units:tall.map(u=>u.id)});
          if(body&&m.sill<top)add('sill',`${name}: ${t('الجلسة أخفض من سطح العمل','sill is below the worktop')} (${m.sill} < ${top} ${t('سم','cm')})`,{opening:i});
        }
      });
      o.points.forEach((m,i)=>{
        if(m.pos>W[m.wall].len||m.z>room.h)add('point',`${pointName(d,i)}: ${t('خارج حدود الجدار','outside the wall')}`,{point:i});
      });
      if(geo.island) {
        for(const b of geo.bodies)if(hits(geo.island.p,b.p))add('island',`${t('الجزيرة تتداخل مع','The island overlaps:')} ${runFull(d,b.run)}`,{island:1});
        if(geo.corner&&geo.g.i===3&&hits(geo.island.p,geo.corner.p)&&!list.some(c=>c.island))add('island',t('الجزيرة تتداخل مع الركن','The island overlaps the corner unit'),{island:1});
        for(const a of aisles(d,geo))if(a.low)add('aisle',`${t('ممر الجزيرة إلى','Island aisle to')} ${a.name}: ${a.cm} ${t('سم، أقل من','cm, below')} ${o.aisle} ${t('سم','cm')}`,{island:1});
      }
    }
    for(const {kind,unit,text} of window.Tall18?.notes(d,geo)||[])add(kind,`${t('الدولاب الطولي','Tall cabinet')} (${unitName(d,unit)}) ${text}`,{units:[unit.id]});
    for(const {kind,unit,text} of Cook18.notes(d,geo))add(kind,`${t('الموقد','Hob')} (${unitName(d,unit)}) ${text}`,{units:[unit.id]});
    for(const {unit,why} of clashes(d,geo))add('open',`${t('عند فتح','Opening')} ${unitName(d,unit)}: ${t('يصطدم مع','hits')} ${why.join(comma())}`,{units:[unit.id],open:1});
    return list;
  }

  /* Alternative arrangements */
  function fill(l) {
    if(!l)return [];
    if(l<35)return null;
    const n=clamp(Math.round(l/60),Math.ceil(l/100),Math.floor(l/35));
    return Array.from({length:n},(_,i)=>Math.round(l*(i+1)/n)-Math.round(l*i/n));
  }
  // Place appliances of at least 60 cm near their targets. Every remaining gap
  // is either zero or can hold cabinets of 35 to 100 cm.
  function place(l,apps,{lead=0,tail=0,apart=35}={}) {
    let best=null;
    const walk=(i,x,score,out,widths)=>{
      if(best&&score>=best.score)return;
      if(i===apps.length) {
        const rest=l-x;
        if(rest<tail||rest&&rest<35)return;
        best={score,out:[...out,...fill(rest).map(w=>({w,b:1}))]};
        return;
      }
      const a=apps[i],before=apps[i-1];
      const min=!i?lead:!a.next&&(a.b===3||before.b===3)?apart:0;
      for(const w of widths)for(let gap=0;x+gap+w<=l;gap=gap?gap+5:35) {
        if(gap<min||a.next&&gap)continue;
        if(a.avoid?.some(([from,to])=>x+gap<to&&x+gap+w>from))continue;
        const off=a.at===undefined?0:Math.abs(x+gap+w/2-a.at);
        walk(i+1,x+gap+w,score+off+(w-60)*.2,[...out,...fill(gap).map(n=>({w:n,b:1})),{w,b:a.b}],widths);
      }
    };
    walk(0,0,0,[],[60]);
    if(!best)walk(0,0,0,[],[60,65,70,75,80,90,100,...(l>=60&&l<100?[l]:[])]);
    return best;
  }
  const signature=d=>JSON.stringify([d.shape,d.w,d.shape?d.b:0,d.shape===2?d.c:0,d.shape===1?d.returnSide:0,d.island,
    d.island&&d.room18.on?[geometry(d).island.x,geometry(d).island.y].map(n=>Math.round(n/10)):0,
    d.units.slice(0,d.shape+1).map(run=>{let x=0;return run.flatMap(m=>{x+=m.w;return m.b>1&&m.b!==5?[[m.cook===2?3.5:m.b,Math.round((x-m.w/2)/20)]]:[]})})]);
  function centreIsland(d,il,iw) {
    const geo=geometry(d),{room,T}=geo,m=d.room18.aisle;
    const x0=geo.left?T:room.x0,x1=geo.right?d.w-T:room.x1;
    il=Math.min(il,Math.floor((x1-x0-2*m)/5)*5);
    iw=Math.min(iw,Math.floor((room.d-T-2*m)/5)*5);
    if(il<90||iw<60)return false;
    const slack=room.d-T-2*m-iw;
    Object.assign(d,{island:1,il,iw});
    const base=defaultIsland(d);
    d.room18.ix=Math.round((x0+x1-il)/2-base.x);
    d.room18.iy=Math.round(T+m+Math.min(20,slack/2)-base.y);
    return true;
  }
  function freeWall(d,room,wall,fromEnd) {
    const len=wall===0?room.w:room.d;
    const doors=d.room18.openings.filter(m=>m.type==='door'&&m.wall===wall&&m.pos<len);
    return doors.reduce((n,m)=>Math.min(n,fromEnd?len-m.pos-m.w-5:m.pos-5),len);
  }
  const blocking=new Set(['blocked','swing','upper','island','aisle','tallWindow']);
  function alternatives(source) {
    const key=JSON.stringify([source.shape,source.w,source.h,source.b,source.c,source.depth,source.corner,source.gap,source.returnSide,
      source.island,source.il,source.iw,source.units,{...source.room18,open:0},document.documentElement.lang]);
    if(cache.key===key)return cache.value;
    const now=copy(source);
    now.room18=clean(now.room18);now.room18.open=[];
    const here=geometry(now),{room}=here,o=now.room18;
    const all=now.units.slice(0,now.shape+1).flat();
    const count=b=>all.filter(m=>m.b===b).length;
    const washer=count(4)>0;
    const uppers=all.filter(m=>m.u<4&&m.b!==6).map(m=>m.u);
    // Tall cabinets keep their settings and move to a free end of the new layout.
    const talls=all.filter(m=>m.b===6).map(m=>({...m,w:Math.max(60,m.w)})),wide=talls.reduce((n,m)=>n+m.w,0);
    const cooker=all.find(m=>Cook18.hob(now,m)),apart=all.filter(m=>Cook18.kind(now,m)===2),free=Cook18.down(now);
    // The hob keeps what stands below it; without a hob yet, an existing oven stays the only one.
    const below=cooker?{cook:cooker.cook,under:cooker.under,back:cooker.back}:apart.length?{cook:1,under:1}:{};
    const look=[0,1,2,3].sort((a,b)=>uppers.filter(u=>u===b).length-uppers.filter(u=>u===a).length)[0];
    const seen=new Set([signature(now)]),result=[];
    // A layout states where the sink and hob go: [run, 0..1 along it, or null for a wall position].
    function attempt(title,shape,sink,hob,extra={},tweak) {
      const d=copy(now);
      Object.assign(d,shape);
      if(tweak&&tweak(d)===false)return;
      const g=Corner9.geom(d);
      if(g&&!g.valid)Object.assign(d,{corner:0});
      if(d.shape===2&&d.w<2*d.depth+80)return;
      const {g:corner,list}=frames(d);
      if(list.some(f=>f.len<35))return;
      const geo=geometry(d);
      const local=(run,p)=>{
        const f=list[run];
        const q=at(walls(geo.room)[f.wall],p,0);
        return (q[0]-f.o[0])*f.u[0]+(q[1]-f.o[1])*f.u[1];
      };
      const target=(spec,run)=>spec.p!==undefined?local(run,spec.p):list[run].len*spec.f;
      const ends=!wide?[null]:d.shape===0?[[0,'tail'],[0,'lead']]:d.shape===2?[[1,'lead'],[2,'tail']]:[[0,corner.right?'lead':'tail'],[1,corner.right?'tail':'lead']];
      if(wide)ends.sort((p,q)=>[sink.run,hob.run].filter(r=>r===p[0]).length-[sink.run,hob.run].filter(r=>r===q[0]).length);
      const build=end=>{
      const units=[];
      for(const [run,wall] of list.entries()) {
        const side=end?.[0]===run?end[1]:'',before=side==='lead'?wide:0,f=side?{...wall,len:wall.len-wide}:wall;
        if(f.len<0)return null;
        const apps=[];
        if(sink.run===run)apps.push({b:2,at:target(sink,run)-before});
        if(hob.run===run)apps.push({b:3,at:target(hob,run)-before});
        apps.sort((a,b)=>a.at-b.at);
        // Corner cabinets stay free of appliances; in a U the legs also hide the first and last units.
        const hidden=d.shape===2&&run===0?Math.max(60,Math.min(100,d.depth+5)):0;
        const near=corner?(run===0)!==!!corner.right?'lead':'tail':run===1?'tail':run===2?'lead':'';
        const plain=n=>fill(n)?.map(w=>({w,b:1}));
        let row;
        if(!apps.length)row=hidden?[{w:hidden,b:1},...plain(f.len-2*hidden)||[],{w:hidden,b:1}]:plain(f.len);
        else {
          const l=f.len-2*hidden,opt=hidden||!near?{}:{[near]:35};
          if(side)opt[side]=35;
          for(const a of apps)a.at-=hidden;
          // A hood cannot hang in front of a window.
          const cooker=apps.find(a=>a.b===3);
          if(cooker&&geo.room&&!free)cooker.avoid=d.room18.openings.filter(m=>m.type==='window'&&m.wall===f.wall&&m.sill+m.h>148&&m.sill<d.h)
            .map(m=>[local(run,m.pos)-hidden-before,local(run,m.pos+m.w)-hidden-before].sort((a,b)=>a-b));
          const j=apps.findIndex(a=>a.b===2),rows=[apps];
          // The dishwasher goes on whichever side of the sink keeps both nearer their targets.
          if(washer&&j>=0) {
            const head=apps.slice(0,j),rest=apps.slice(j+1);
            rows.splice(0,1,[...head,apps[j],{b:4,next:true},...rest],[...head,{b:4},{...apps[j],next:true},...rest]);
          }
          const best=options=>rows.map(a=>place(l,a,options)).filter(Boolean).sort((a,b)=>a.score-b.score)[0]?.out;
          row=l>0?best(opt)||best({...opt,apart:0}):null;
          if(row&&hidden)row=[{w:hidden,b:1},...row,{w:hidden,b:1}];
        }
        if(!row||row.reduce((n,m)=>n+m.w,0)!==f.len)return null;
        const plainRow=row.map((m,i)=>({drawers:3,w:m.w,b:m.b===1&&(row[i-1]?.b===3||row[i+1]?.b===3)?0:m.b,u:m.b===3&&!free?4:look,...(m.b===3?JSON.parse(JSON.stringify(below)):{})}));
        units.push(side==='lead'?[...copy(talls),...plainRow]:side?[...plainRow,...copy(talls)]:plainRow);
      }
      return units;
      };
      const units=ends.reduce((done,end)=>done||build(end),null);
      if(!units)return;
      d.units=units;
      // Ovens on their own take the plain unit nearest the hob.
      for(const own of apart) {
        const spots=units.flatMap((row,run)=>row.flatMap((m,i)=>m.b<2&&Tall18.fits(row,i)&&!(d.shape===2&&!run&&(!i||i===row.length-1))
          ?[{row,m,i,far:Math.min(...row.map((a,j)=>a.b===3?Math.abs(j-i):99))+(row[i-1]?.b===2||row[i+1]?.b===2?1.5:0)}]:[])).sort((p,q)=>p.far-q.far);
        if(!spots.length)return;
        const {row,m,i}=spots[0];
        Object.assign(m,{b:3,cook:2,u:own.u===4?look:own.u});
        if(m.w<60)Tall18.fit(row,i);
      }
      if(!units.flat().some(m=>m.b===0)) {
        const spare=units.flat().find(m=>m.b===1);
        if(spare)spare.b=0;
      }
      if(d.room18.on) {
        const wide=geometry(d),W=walls(wide.room);
        for(const m of d.room18.openings)if(m.type==='window'&&m.sill+m.h>148&&m.sill<d.h)
          for(const u of wide.units)if(hits(strip(W[m.wall],m),u.upper)) {
            if(u.m.u===4)return;
            if(u.m.b!==6)u.m.u=3;
          }
      }
      const id=signature(d);
      if(seen.has(id))return;
      if(conflicts(d).some(c=>blocking.has(c.kind)&&(c.kind!=='upper'||c.units.length)))return;
      seen.add(id);
      const near=d.room18.on?measure(d).filter(m=>m.cm!==null&&(m.m.type==='water'||m.m.type==='gas')):[];
      const lengths=[d.w,d.b,d.c].slice(0,d.shape+1).join(' + ')+(d.island?' · '+t('جزيرة','island')+` ${d.il}×${d.iw}`:'');
      result.push({title,note:near.length?`${t(...services[near[0].m.type])} ${near[0].cm} ${t('سم','cm')} · ${lengths}`:lengths+' '+t('سم','cm'),design:d,extra});
    }
    // Doors on a cabinet wall shorten that run instead of being covered.
    const trim=d=>{
      if(!room)return;
      const right=Corner9.geom(d)?.right;
      const main=freeWall(now,room,0,right);
      if(d.shape===2){if(main<room.w||room.w>650)return false;d.w=room.w}
      else {
        d.w=Math.min(d.w,main,650);
        if(right)d.w=Math.min(d.w,room.w);
      }
      if(d.w<180)return false;
      if(d.shape){d.b=Math.min(d.b,freeWall(now,room,right?2:1),500);if(d.b<140)return false}
      if(d.shape===2){d.c=Math.min(d.c,freeWall(now,room,2),500);if(d.c<140)return false}
    };
    // Keep the drawn room in place when a new layout has a different natural size.
    const fixRoom=d=>{if(room)Object.assign(d.room18,{w:room.w,d:room.d,h:room.h})};
    const tweak=d=>{fixRoom(d);if(trim(d)===false)return false;return d.island&&room&&d.shape!==now.shape?centreIsland(d,d.il,d.iw):true};
    const runsOn=shape=>shape.shape===undefined?here.frames.map(f=>f.wall):shape.shape===0?[0]:shape.shape===2?[0,1,2]:[0,shape.returnSide?2:1];
    const sidesOf=n=>n>1?[1,0]:[0];
    const window_=(shape,wantsHob)=>{
      if(!room)return;
      const runs=runsOn(shape);
      for(const m of o.openings.filter(m=>m.type==='window')) {
        const run=runs.indexOf(m.wall);
        if(run>=0)for(const h of sidesOf(runs.length))for(const f of [.8,.2])
          attempt(t('الحوض تحت النافذة','Sink under the window'),shape,{run,p:m.pos+m.w/2},{run:h,f},{},tweak);
      }
    };
    const services_=shape=>{
      if(!room)return;
      const runs=runsOn(shape);
      const wet=o.points.filter(m=>m.type==='water'||m.type==='drain'),hot=o.points.filter(m=>m.type==='gas').concat(o.points.filter(m=>m.type==='electric'));
      for(const a of wet.slice(0,3)) {
        const run=runs.indexOf(a.wall);
        if(run<0)continue;
        for(const b of hot.slice(0,2)) {
          const other=runs.indexOf(b.wall);
          if(other>=0)attempt(t('قرب نقاط الخدمات','Near the service points'),shape,{run,p:a.pos},{run:other,p:b.pos},{},tweak);
        }
        for(const f of [.85,.15])attempt(t('الحوض قرب الماء','Sink near the water point'),shape,{run,p:a.pos},{run:runs.length>1?1-Math.min(run,1):0,f},{},tweak);
      }
    };
    const basic=(shape,name)=>{
      const n=runsOn(shape).length,label=(ar,en)=>name||t(ar,en);
      if(n>1) {
        attempt(label('الحوض رئيسي والموقد جانبي','Sink on main, hob on the side'),shape,{run:0,f:.5},{run:1,f:.5},{},tweak);
        attempt(label('الموقد رئيسي والحوض جانبي','Hob on main, sink on the side'),shape,{run:1,f:.5},{run:0,f:.5},{},tweak);
      }
      attempt(label('الحوض يسارًا والموقد يمينًا','Sink left, hob right'),shape,{run:0,f:.25},{run:0,f:.75},{},tweak);
      attempt(label('الموقد يسارًا والحوض يمينًا','Hob left, sink right'),shape,{run:0,f:.75},{run:0,f:.25},{},tweak);
      attempt(label('الحوض في الوسط والموقد يمينًا','Sink centred, hob right'),shape,{run:0,f:.5},{run:0,f:1},{},tweak);
      attempt(label('الموقد في الوسط والحوض يسارًا','Hob centred, sink left'),shape,{run:0,f:0},{run:0,f:.5},{},tweak);
      if(n>2)attempt(label('الحوض رئيسي والموقد يمينًا','Sink on main, hob on the right'),shape,{run:0,f:.5},{run:2,f:.5},{},tweak);
    };
    window_({});services_({});
    const own=result.splice(0).slice(0,3);
    basic({});
    own.push(...result.splice(0).slice(0,room?Math.max(1,4-own.length):6));
    // Keep other shapes to one entry each, so the gallery stays short.
    const forms=[];
    const variant=(shape,name)=>{window_(shape);services_(shape);basic(shape,name);const pick=result.splice(0)[0];if(pick)forms.push({...pick,title:name})};
    if(now.shape!==0)variant({shape:0},t('ضلع واحد مستقيم','Straight run'));
    if(room||now.shape===1)for(const side of [0,1])if(now.shape!==1||now.returnSide!==side)
      if(room)variant({shape:1,returnSide:side},side?t('شكل L بعودة يمين','L shape, right return'):t('شكل L بعودة يسار','L shape, left return'));
    if(room&&now.shape!==2)variant({shape:2},t('شكل U','U shape'));
    if(room) {
      const sinkRun=now.units.findIndex((run,i)=>i<=now.shape&&run.some(m=>m.b===2)),hobRun=now.units.findIndex((run,i)=>i<=now.shape&&run.some(m=>Cook18.hob(now,m)));
      const spot=(run,b)=>{
        if(run<0)return {run:0,f:b===2?.3:.8};
        let x=0;for(const m of now.units[run]){if(b===3?Cook18.hob(now,m):m.b===b)break;x+=m.w}
        return {run,f:(x+30)/here.frames[run].len};
      };
      attempt(now.island?t('الجزيرة بممرات متوازنة','Island with even aisles'):t('إضافة جزيرة','With an island'),{},spot(sinkRun,2),spot(hobRun,3),{},
        d=>{fixRoom(d);if(trim(d)===false)return false;return centreIsland(d,now.island?now.il:180,now.island?now.iw:90)});
      if(now.island)attempt(t('بدون جزيرة','Without an island'),{},spot(sinkRun,2),spot(hobRun,3),{},d=>{fixRoom(d);d.island=0;return trim(d)});
      forms.push(...result.splice(0));
    }
    const list=[...own,...forms];
    Object.assign(cache,{key,value:list});
    return list;
  }

  /* Drawing */
  const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c]);
  const n2=n=>Math.round(n*100)/100;
  const path=(pts,close)=>'M'+pts.map(p=>n2(p[0])+' '+n2(p[1])).join('L')+(close?'Z':'');
  const draw=(d,stroke,w,fill='none',more='')=>`<path d="${d}" stroke="${stroke}" stroke-width="${n2(w)}" fill="${fill}"${more}/>`;
  const block=(x,y,w,h,fill,stroke='none',sw=1,more='')=>`<rect x="${n2(x)}" y="${n2(y)}" width="${n2(w)}" height="${n2(h)}" fill="${fill}" stroke="${stroke}" stroke-width="${n2(sw)}"${more}/>`;
  const dash=(a,b)=>` stroke-dasharray="${n2(a)} ${n2(b)}"`;
  function text(x,y,s,size,{fill=ink,anchor='middle',turn=0,rtl=false,halo=false,bold=false}={}) {
    return `<text x="${n2(x)}" y="${n2(y)}" direction="${rtl?'rtl':'ltr'}" text-anchor="${anchor}" font-family="Tajawal,Arial,sans-serif" font-size="${n2(size)}"${bold?' font-weight="700"':''} fill="${fill}"`
      +(halo?` stroke="#fbf6ec" stroke-width="${n2(size*.28)}" paint-order="stroke" stroke-linejoin="round"`:'')
      +(turn?` transform="rotate(${turn} ${n2(x)} ${n2(y)})"`:'')+`>${esc(s)}</text>`;
  }
  function symbol(type,x,y,r,warn) {
    const c=services[type][2],line=warn?bad:'#fff',sw=warn?.22:.12;
    const shape={
      water:`<circle r="1" fill="${c}" stroke="${line}" stroke-width="${sw}"/><path d="M0 -.66C.52 -.02 .46 .56 0 .56S-.52 -.02 0 -.66Z" fill="#fff"/>`,
      drain:`<rect x="-.95" y="-.95" width="1.9" height="1.9" rx=".3" fill="${c}" stroke="${line}" stroke-width="${sw}"/><path d="M0 -.6V.46M-.42 .06L0 .5L.42 .06" fill="none" stroke="#fff" stroke-width=".24"/>`,
      electric:`<circle r="1" fill="${c}" stroke="${line}" stroke-width="${sw}"/><path d="M.18 -.72L-.44 .12H-.04L-.18 .72L.44 -.14H.04Z" fill="#241b10"/>`,
      gas:`<path d="M0 -1.15L1.15 0L0 1.15L-1.15 0Z" fill="${c}" stroke="${line}" stroke-width="${sw}"/><path d="M.02 -.6C.12 -.2 .42 -.02 .42 .24A.42 .4 0 0 1 -.42 .24C-.42 .02 -.24 -.06 -.2 -.3C-.02 -.24 .04 -.4 .02 -.6Z" fill="#fff"/>`
    }[type];
    return `<g transform="translate(${n2(x)} ${n2(y)}) scale(${n2(r)})">${shape}</g>`;
  }
  let selected=null, drag=null;
  const zoomed=()=>{
    const svg=document.querySelector?.('#sk4'),scale=Math.min((svg?.clientWidth||640)/640,(svg?.clientHeight||434)/434);
    return clamp(.95/scale,1,1.5);
  };
  const legendPoints=(d,geo,wall)=>measure(d,geo).filter(e=>wall===undefined||e.m.wall===wall);
  // Exports use a neutral size. Small screens get larger labels and symbols.
  function view(d,run,top,interactive) {
    const geo=geometry(d),{room}=geo;
    if(!room)return null;
    const k=interactive?zoomed():1,f=geo.frames[run];
    const rows=Math.ceil(legendPoints(d,geo,top?undefined:f?.wall).length/2);
    let x,y,w,h;
    if(top){x=room.x0-WALL;y=-WALL;w=room.w+2*WALL;h=room.d+2*WALL}
    else {
      const [a,b]=wallSpan(room,f);
      x=a;w=b-a;y=d.h-room.h;h=room.h;
    }
    const side=(top?54:58)*k,head=(top?48:36)*k,foot=(top?46:50)*k+rows*20*k;
    const z=Math.min((640-2*side)/w,(434-head-foot)/h);
    const cx=320,cy=head+(434-head-foot)/2;
    return {geo,k,z,rows,x:n2(cx-(x+w/2)*z),y:n2(cy-(y+h/2)*z),bottom:cy+h*z/2,top,run,box:{x,y,w,h}};
  }
  // Position p on a wall equals c + s*p in the elevation, which is seen from inside the room.
  function wallMap(room,f) {
    const start=walls(room)[f.wall],q=at(start,0,0);
    const c=(q[0]-f.o[0])*f.u[0]+(q[1]-f.o[1])*f.u[1];
    return {c,s:start.u[0]*f.u[0]+start.u[1]*f.u[1],len:start.len};
  }
  function wallSpan(room,f) {
    const {c,s,len}=wallMap(room,f);
    return [Math.min(c,c+s*len),Math.max(c,c+s*len)];
  }
  function dim(v,a,b,label,side,gap,color=ink) {
    const p=v.k/v.z,o=gap*p,flat=Math.abs(a[1]-b[1])<.01;
    const shift=side*o,A=flat?[a[0],a[1]+shift]:[a[0]+shift,a[1]],B=flat?[b[0],b[1]+shift]:[b[0]+shift,b[1]];
    const tick=4*p,mid=[(A[0]+B[0])/2,(A[1]+B[1])/2];
    const s=draw(path([A,B])+(flat?`M${n2(A[0])} ${n2(A[1]-tick)}v${n2(2*tick)}M${n2(B[0])} ${n2(B[1]-tick)}v${n2(2*tick)}`:
      `M${n2(A[0]-tick)} ${n2(A[1])}h${n2(2*tick)}M${n2(B[0]-tick)} ${n2(B[1])}h${n2(2*tick)}`),color,p*.9);
    return s+(flat?text(mid[0],mid[1]+(side<0?-5:15.5)*p,label,13.5*p,{fill:color}):
      text(mid[0]+(side<0?-5:14)*p,mid[1],label,13.5*p,{fill:color,turn:-90}));
  }
  function legend(d,v,wall) {
    const {geo,k,z}=v,list=legendPoints(d,geo,wall),p=k/z;
    if(!list.length)return '';
    const rtl=t('1','')==='1';
    const X=n=>(n-v.x)/z,Y=n=>(n-v.y)/z;
    const base=434-(v.rows*20-9)*k;
    return list.map((e,j)=>{
      const col=j%2,row=Math.floor(j/2);
      const x=rtl?(col?300:600):(col?340:40),y=base+row*20*k;
      const to=e.cm===null?(e.to==='sink'?t('لا توجد وحدة حوض','no sink unit'):t('لا توجد وحدة موقد','no hob unit')):
        `${e.cm} ${t('سم','cm')} ${e.to==='sink'?t('إلى الحوض','to sink'):t('إلى الموقد','to hob')}`;
      return symbol(e.m.type,X(x),Y(y),7.5*p)+text(X(x+(rtl?-14:14)*k),Y(y)+4.5*p,`${pointName(d,e.i)} · ${to}`,13*p,{anchor:'start',rtl});
    }).join('');
  }
  function handleAttrs(list,i){return ` data-handle="${list}-${i}" class="grip18"`}
  function backdrop(d,v) {
    const {geo,z,k,box:b,top,run}=v,{room}=geo,p=k/z;
    if(top) {
      let s=`<path fill-rule="evenodd" d="${path(rect(b.x,b.y,b.w,b.h),true)}${path(rect(room.x0,0,room.w,room.d),true)}" fill="#bcae98" stroke="${ink}" stroke-width="${n2(p)}"/>`;
      s+=block(room.x0,0,room.w,room.d,'#f8f2e6');
      const outer=y=>[[room.x0,y],[room.x1,y]];
      s+=dim(v,[0,-WALL],[d.w,-WALL],`${d.w} cm`,-1,27);
      s+=dim(v,...outer(room.d+WALL),`${room.w} cm`,1,24);
      if(geo.left)s+=dim(v,[-WALL,0],[-WALL,geo.left],`${geo.left} cm`,-1,24);
      if(geo.right)s+=dim(v,[d.w+WALL,0],[d.w+WALL,geo.right],`${geo.right} cm`,1,24);
      const right=!geo.right,x=right?room.x1+WALL:room.x0-WALL;
      return s+dim(v,[x,0],[x,room.d],`${room.d} cm`,right?1:-1,right||!geo.left?24:42);
    }
    const f=geo.frames[run],len=f.len,floor=d.h;
    const fx=window.StudioFinish;
    let s=block(b.x,b.y,b.w,b.h,fx?fx.paint(d.custom16?.wall,'#e3dbcc'):'#e3dbcc',ink,p);
    for(const [a,c] of cornerSpan(d,geo,run)) {
      s+=block(a,floor-worktop(d),c-a,worktop(d),'#c4b49c',ink,p*.7)+block(a,0,c-a,d.h-148,'#d2c4ae',ink,p*.7);
      s+=draw(`M${n2(a)} ${n2(floor)}L${n2(c)} ${n2(floor-worktop(d))}M${n2(a)} ${n2(d.h-148)}L${n2(c)} 0`,ink,p*.6,'none',dash(4*p,3*p));
    }
    s+=dim(v,[b.x,b.y],[b.x+b.w,b.y],`${Math.round(b.w)} cm`,-1,14);
    s+=dim(v,[b.x,b.y],[b.x,floor],`${room.h} cm`,-1,14);
    if(room.h!==d.h)s+=dim(v,[b.x+b.w,0],[b.x+b.w,floor],`${d.h} cm`,1,14);
    if(len<b.w-1)s+=dim(v,[0,floor],[len,floor],`${len} cm`,1,24);
    return s;
  }
  // Part of the elevation covered by the adjoining run or corner unit.
  function cornerSpan(d,geo,run) {
    const {g,T}=geo,len=geo.frames[run].len;
    if(g)return run===0?(g.right?[[len,len+g.reserve]]:[[-g.reserve,0]]):g.right?[[-g.reserve,0]]:[[len,len+g.reserve]];
    if(d.shape===2&&run)return run===1?[[len,len+T]]:[[-T,0]];
    return [];
  }
  function openingElevation(d,v,i,warn,front) {
    const {geo,k,z,run}=v,m=d.room18.openings[i],p=k/z,map=wallMap(geo.room,geo.frames[run]);
    const x=map.s>0?map.c+m.pos:map.c-m.pos-m.w,y=d.h-m.sill-m.h;
    if(front)return draw(path(rect(x,y,m.w,m.h),true),warn?bad:picked,p*2,'none',dash(6*p,4*p));
    let s='';
    if(m.type==='window') {
      s+=block(x,y,m.w,m.h,'#f7f4ed',ink,p*.9)+block(x+4,y+4,m.w-8,m.h-8,'#b8d6e2',ink,p*.6);
      const n=m.w>140?3:2;
      for(let j=1;j<n;j++)s+=block(x+m.w*j/n-1.5,y+4,3,m.h-8,'#f7f4ed',ink,p*.4);
      s+=draw(`M${n2(x+m.w*.1)} ${n2(y+m.h*.55)}l${n2(m.w*.25)} ${n2(-m.h*.3)}`,'#ffffffb0',p*1.6)+block(x-3,y+m.h,m.w+6,3,'#efe9dc',ink,p*.5);
    } else {
      s+=block(x-5,y-5,m.w+10,m.h+5,'#efe6d6',ink,p*.8)+block(x,y,m.w,m.h,'#cdb592',ink,p*.8);
      const start=m.swing%2===0,left=map.s>0?start:!start;
      s+=draw(`M${n2(left?x:x+m.w)} ${n2(y)}L${n2(left?x+m.w:x)} ${n2(y+m.h/2)}L${n2(left?x:x+m.w)} ${n2(y+m.h)}`,ink,p*.6,'none',dash(5*p,4*p));
      s+=block(left?x+m.w-12:x+4,y+m.h-104,8,3,ink);
    }
    return s;
  }
  function openElevation(d,run,clash) {
    let s='',x=0;
    const o=d.custom16||{},toe=[8,10,12,15][o.plinthH??1],y=d.h-87,h=87-toe;
    const wood=window.StudioFinish?.paint(o.paint,Mat6.woods[d.tone][2])||'#b98a56';
    for(const [i,m] of d.units[run].entries()) {
      const w=m.w,c=clash.has(run+'-'+i)?bad:good;
      if(isOpen(d,run,i)) {
        if(m.b===0||Cook18.drawers(d,m)) {
          const n=m.b?2:m.drawers||3,step=h/n;
          s+=block(x+1,y,w-2,h,'#2b1f17');
          for(let j=0;j<n;j++) {
            const drop=2+j*1.4,top=y+j*step+drop;
            s+=`<path d="M${x+4} ${n2(top-drop+1)}H${x+w-4}L${x+w+1} ${n2(top)}H${x-1}Z" fill="#e0ceb0" stroke="${ink}" stroke-width=".6"/>`;
            s+=block(x-1,top,w+2,Math.max(5,step-drop-1.5),wood,ink,.8);
          }
        } else if(m.b===6)s+=Tall18.opened(d,m,x,toe,m.skin?window.StudioFinish?.paint(o.upperPaint,Mat6.woods[d.upper][2])||wood:wood);
        else if(Cook18.oven(d,m)||m.b===4) {
          const top=m.b===3?17:11,low=d.h-toe;
          s+=block(x+2,y+top,w-4,h-top-8,'#1d1c1b',ink,.8);
          for(const r of [.35,.65])s+=block(x+4,y+top+(h-top)*r,w-8,1.4,'#9a9c9c');
          s+=`<path d="M${x+2} ${low-9}H${x+w-2}L${x+w+4} ${low+4}H${x-4}Z" fill="${m.b===3?'#4a4d50':'#b4babb'}" stroke="${ink}" stroke-width=".9"/>`;
        } else {
          s+=block(x+1,y,w-2,h,'#4a3425',ink,.8)+block(x+2,y+h*.5,w-4,2.2,'#c9ad84');
          if(m.b===2)s+=`<path d="M${x+w/2} ${y}v${n2(h*.35)}q0 7 7 7t7 -7v-4h${n2(w*.2)}" fill="none" stroke="#c5ced0" stroke-width="3"/>`;
          const leaf=(hinge,dir,size)=>{
            const e=n2(hinge+dir*size*.24);
            s+=`<path d="M${hinge} ${y}L${e} ${y-4}V${n2(y+h+5)}L${hinge} ${n2(y+h)}Z" fill="${wood}" stroke="${ink}" stroke-width=".9"/>`;
          };
          leaf(x+.5,1,w>60?w/2:w);
          if(w>60)leaf(x+w-.5,-1,w/2);
        }
        const high=m.b===6?d.h-87:0;
        s+=block(x+.5,y-.5-high+(high?1:0),w-1,h+1+high,'none',c,clash.has(run+'-'+i)?2.6:1.6);
      }
      x+=w;
    }
    return s;
  }
  function pointsOn(d,geo,wall){return d.room18.points.map((m,i)=>({m,i})).filter(({m})=>m.wall===wall)}
  // `parts` is the finished elevation: wall, plinth, optional splashback and tiles, then units.
  function elevation(d,v,run,parts,interactive) {
    const geo=v?.geo||geometry(d),list=conflicts(d,geo),clash=new Set(list.filter(c=>c.open).flatMap(c=>c.units));
    const opened=openElevation(d,run,clash);
    if(!v)return parts+opened;
    const head=parts.match(d.custom16?.splash?/^(<rect[^>]*>)(<rect[^>]*>)(<rect[^>]*>(?:<path[^>]*>)*)/:/^(<rect[^>]*>)(<rect[^>]*>)()/);
    const wall=geo.frames[run].wall,p=v.k/v.z,map=wallMap(geo.room,geo.frames[run]);
    const mine=d.room18.openings.map((m,i)=>i).filter(i=>d.room18.openings[i].wall===wall);
    const warn=i=>list.some(c=>c.opening===i||c.other===i);
    let s=(head?head[2]+head[3]:parts)+mine.map(i=>openingElevation(d,v,i)).join('')+(head?parts.slice(head[0].length):'');
    s+=opened;
    for(const i of mine) {
      const chosen=interactive&&selected?.list==='openings'&&selected.i===i,m=d.room18.openings[i];
      if(warn(i)||chosen)s+=openingElevation(d,v,i,warn(i),true);
      const x=map.c+map.s*(m.pos+m.w/2),label=`${m.w}×${m.h}`;
      const size=Math.min(13*p,m.w/label.length*1.7);
      if(size>7/v.z)s+=text(x,m.type==='window'?d.h-m.sill-m.h+size*1.25:d.h-m.h+size*1.25,label,size,{halo:true,fill:warn(i)?bad:ink});
    }
    for(const {m,i} of pointsOn(d,geo,wall)) {
      const x=map.c+map.s*m.pos,out=list.some(c=>c.point===i);
      s+=symbol(m.type,x,d.h-m.z,9*p,out);
      if(interactive&&selected?.list==='points'&&selected.i===i)s+=`<circle cx="${n2(x)}" cy="${n2(d.h-m.z)}" r="${n2(13*p)}" fill="none" stroke="${picked}" stroke-width="${n2(2*p)}"/>`;
    }
    s+=legend(d,v,wall);
    if(interactive) {
      for(const i of mine) {
        const m=d.room18.openings[i],x=map.s>0?map.c+m.pos:map.c-m.pos-m.w;
        s+=block(x,d.h-m.sill-m.h,m.w,m.h,'transparent','none',0,handleAttrs('openings',i));
      }
      for(const {m,i} of pointsOn(d,geo,wall))s+=block(map.c+map.s*m.pos-17*p,d.h-m.z-17*p,34*p,34*p,'transparent','none',0,handleAttrs('points',i));
      s+=dragTag(d,v);
    }
    return s;
  }
  function dragTag(d,v) {
    if(!drag?.moved)return '';
    const p=v.k/v.z,geo=v.geo;
    let x,y,label;
    if(drag.list==='island') {
      x=geo.island.x+geo.island.w/2;y=geo.island.y+geo.island.h/2;
      label=`${geo.island.dx>0?'+':''}${Math.round(geo.island.dx)} , ${geo.island.dy>0?'+':''}${Math.round(geo.island.dy)}`;
    } else {
      const m=d.room18[drag.list][drag.i],mid=m.pos+(m.w||0)/2;
      label=`${m.pos} cm`;
      if(v.top)[x,y]=at(walls(geo.room)[m.wall],mid,26*p);
      else {const map=wallMap(geo.room,geo.frames[v.run]);x=map.c+map.s*mid;y=d.h-(m.sill??m.z)-(m.h||0)-16*p}
    }
    return `<g data-handle="tag" pointer-events="none">${block(x-34*p,y-11*p,68*p,22*p,'#173a35','none',0,` rx="${n2(5*p)}"`)}${text(x,y+5*p,label,14*p,{fill:'#fff'})}</g>`;
  }
  function planOpening(d,v,i,warn) {
    const m=d.room18.openings[i],f=walls(v.geo.room)[m.wall],p=v.k/v.z,c=warn?bad:ink;
    const q=(a,b)=>at(f,m.pos+a,b);
    let s=draw(path([q(0,0),q(m.w,0),q(m.w,-WALL),q(0,-WALL)],true),c,p,warn?'#f6ddd2':'#fffdf8');
    if(m.type==='window') {
      for(const b of [.33,.67])s+=draw(path([q(0,-WALL*b),q(m.w,-WALL*b)]),warn?bad:'#2b7fb0',p*1.6);
      return s;
    }
    const swing=doorSwing(f,m),leaf=swing.pivot.map((n,k)=>n+swing.open[k]*m.w);
    s+=draw(path(swing.p,true),'none',0,warn?'#bf3a2214':'#34291f0c');
    s+=draw(path(swing.p.slice(1)),c,p*.9,'none',dash(5*p,3*p));
    return s+draw(path([swing.pivot,leaf]),c,p*3);
  }
  function openPlan(d,geo,z,k,clash) {
    const p=k/z;
    let s='';
    for(const u of geo.units)if(isOpen(d,u.run,u.i)) {
      const hit=clash.has(u.id),c=hit?bad:good;
      for(const a of openShapes(d,u)) {
        s+=draw(path(a.p,true),a.kind==='leaf'?'none':c,p*1.3,hit?'#bf3a2238':'#1f6a581c');
        if(a.kind==='leaf') {
          s+=draw(path(a.p.slice(1)),c,p,'none',dash(4*p,3*p));
          s+=draw(path([a.pivot,a.pivot.map((n,j)=>n+a.open[j]*a.r)]),c,p*3);
        } else s+=draw(path([a.p[3],a.p[2]]),c,p*(a.kind==='drawer'?3:2))+(a.kind==='flap'?draw(path([a.p[0],a.p[2]])+path([a.p[1],a.p[3]]),c,p*.6,'none',dash(3*p,3*p)):'');
      }
      if(hit){const q=at(u.f,u.a+u.m.w/2,d.depth/2);s+=text(q[0],q[1]+5*p,u.i+1,15*p,{fill:bad,halo:true,bold:true})}
    }
    return s;
  }
  function plan(d,v,z,interactive) {
    const geo=v?.geo||geometry(d),list=conflicts(d,geo),k=v?v.k:interactive?zoomed():1,p=k/z;
    const clash=new Set(list.filter(c=>c.open).flatMap(c=>c.units));
    let s=openPlan(d,geo,z,k,clash);
    if(!v)return s;
    const {room}=geo,W=walls(room);
    if(geo.island&&!(interactive&&drag?.moved&&drag.list==='island')) {
      const {x,y,w,h}=geo.island,label=`${w} × ${h} cm`;
      s+=text(x+w/2,y+h/2+5*p,label,Math.min(13.5*p,w/label.length*1.6));
    }
    if(list.some(c=>c.kind==='island'))s+=draw(path(geo.island.p,true),bad,p*2.4,'#bf3a2226');
    d.room18.openings.forEach((m,i)=>{
      s+=planOpening(d,v,i,list.some(c=>c.opening===i||c.other===i));
      if(interactive&&selected?.list==='openings'&&selected.i===i) {
        const q=(a,b)=>at(W[m.wall],m.pos+a,b);
        s+=draw(path([q(-2,3),q(m.w+2,3),q(m.w+2,-WALL-3),q(-2,-WALL-3)],true),picked,p*2);
      }
    });
    // Routes sit inside the wall band, one lane per service, from the point to its appliance.
    const lane={water:.25,drain:.75,electric:.25,gas:.75};
    for(const e of measure(d,geo)) {
      const f=W[e.m.wall],out=list.some(c=>c.point===e.i);
      if(e.cm!==null) {
        const off=WALL*lane[e.m.type],corners=[0,room.d,room.d+room.w,2*room.d+room.w];
        const total=2*(room.w+room.d),end=e.from+e.gap;
        const between=corners.flatMap(c=>[c-total,c,c+total]).filter(c=>c>Math.min(e.from,end)&&c<Math.max(e.from,end)).sort((a,b)=>(a-b)*Math.sign(e.gap));
        const turn=c=>{const j=corners.indexOf((c%total+total)%total);return [[room.x0-off,room.d+off],[room.x0-off,-off],[room.x1+off,-off],[room.x1+off,room.d+off]][j]};
        const pts=[onPerimeter(room,e.from,off),...between.map(turn),onPerimeter(room,end,off)];
        s+=draw(path(pts),services[e.m.type][2],p*2,'none',dash(5*p,3*p));
        const [x,y]=pts.at(-1);
        s+=`<circle cx="${n2(x)}" cy="${n2(y)}" r="${n2(2.6*p)}" fill="${services[e.m.type][2]}"/>`;
      }
      const q=at(f,e.m.pos,-WALL-9*p),stem=at(f,e.m.pos,0);
      s+=draw(path([stem,q]),services[e.m.type][2],p*1.6)+symbol(e.m.type,...q,8.5*p,out);
      if(interactive&&selected?.list==='points'&&selected.i===e.i)s+=`<circle cx="${n2(q[0])}" cy="${n2(q[1])}" r="${n2(12*p)}" fill="none" stroke="${picked}" stroke-width="${n2(2*p)}"/>`;
    }
    const free=aisles(d,geo),placed=[];
    for(const a of free) {
      const c=a.low?bad:good,[A,B]=a.line,tick=4*p;
      const ends=[A,B].map(q=>a.vertical?`M${n2(q[0]-tick)} ${n2(q[1])}h${n2(2*tick)}`:`M${n2(q[0])} ${n2(q[1]-tick)}v${n2(2*tick)}`).join('');
      s+=draw(path([A,B])+ends,c,p*(a.low?2:1.3));
      // Keep labels apart when two aisles run side by side: other side of the line first, then along it.
      const wide=48*p,spots=[.5,.3,.7].flatMap(k=>{
        const x=A[0]+(B[0]-A[0])*k,y=A[1]+(B[1]-A[1])*k;
        return a.vertical?[[x+6*p,y+5*p],[x-6*p-wide,y+5*p]]:[[x-wide/2,y-6*p],[x-wide/2,y+16*p]];
      }).map(([x,y])=>({x0:x,x1:x+wide,y0:y-12*p,y1:y+3*p}));
      const others=free.filter(o=>o!==a).map(o=>o.line);
      const score=q=>placed.filter(o=>q.x0<o.x1&&q.x1>o.x0&&q.y0<o.y1&&q.y1>o.y0).length*2+
        others.filter(([M,N])=>Math.min(M[0],N[0])<q.x1&&Math.max(M[0],N[0])>q.x0&&Math.min(M[1],N[1])<q.y1&&Math.max(M[1],N[1])>q.y0).length;
      const spot=spots.reduce((m,q)=>score(q)<score(m)?q:m);
      placed.push(spot);
      s+=text((spot.x0+spot.x1)/2,spot.y1-3*p,`${a.cm} cm`,13*p,{fill:c,halo:true,bold:a.low,anchor:'middle'});
    }
    s+=legend(d,v);
    if(interactive) {
      if(geo.island)s+=block(geo.island.x,geo.island.y,geo.island.w,geo.island.h,'transparent',drag?.list==='island'?picked:'none',p*2,handleAttrs('island',0));
      const grip=20*p;
      d.room18.openings.forEach((m,i)=>{
        const q=(a,b)=>at(W[m.wall],m.pos+a,b);
        s+=`<path d="${path([q(0,grip-WALL/2),q(m.w,grip-WALL/2),q(m.w,-grip-WALL/2),q(0,-grip-WALL/2)],true)}" fill="transparent"${handleAttrs('openings',i)}/>`;
      });
      d.room18.points.forEach((m,i)=>{
        const q=at(W[m.wall],m.pos,-WALL-9*p);
        s+=block(q[0]-17*p,q[1]-17*p,34*p,34*p,'transparent','none',0,handleAttrs('points',i));
      });
      s+=dragTag(d,v);
    }
    return s;
  }
  function thumb(d) {
    const geo=geometry(d),b=geo.room?{x:geo.room.x0,y:0,w:geo.room.w,h:geo.room.d}:
      {x:0,y:0,w:d.w,h:Math.max(d.depth+60,geo.left,geo.right,geo.island?geo.island.y+d.iw:0)};
    const pad=14;
    let s=`<svg viewBox="${b.x-pad} ${b.y-pad} ${b.w+2*pad} ${b.h+2*pad}" aria-hidden="true">`;
    s+=block(b.x,b.y,b.w,b.h,'#f8f2e6',geo.room?'#6f6252':'none',geo.room?9:0);
    for(const x of geo.bodies)s+=draw(path(x.p,true),ink,3,'#d9bd94');
    if(geo.corner&&geo.g.i===3)s+=draw(path(geo.corner.p,true),ink,3,'#d9bd94');
    if(geo.island)s+=draw(path(geo.island.p,true),ink,3,'#d9bd94');
    for(const u of geo.units) {
      const fillColour={2:'#5fa3c4',3:'#26292b',4:'#8d999c',6:'#7a5b3c'}[u.m.b];
      s+=draw(path(u.p,true),'#7a5b3c',2,fillColour||'none');
      const q=at(u.f,u.a+u.m.w/2,d.depth/2);
      if(u.m.b===2)s+=`<circle cx="${n2(q[0])}" cy="${n2(q[1])}" r="7" fill="#fff"/>`;
      if(Cook18.hob(d,u.m))for(const a of [-13,13])for(const c of [-13,13])s+=`<circle cx="${n2(q[0]+a)}" cy="${n2(q[1]+c)}" r="7" fill="none" stroke="#fff" stroke-width="3"/>`;
    }
    if(geo.room)for(const m of d.room18.openings) {
      const f=walls(geo.room)[m.wall];
      s+=draw(path([at(f,m.pos,0),at(f,m.pos+m.w,0)]),m.type==='window'?'#58b0d8':'#fff',11);
      if(m.type==='door')s+=draw(path(doorSwing(f,m).p,true),'#6f6252',3);
    }
    return s+'</svg>';
  }

  /* 3D: used by the orbit patch. Boxes are in plan coordinates. */
  function solids(d) {
    const geo=geometry(d),out=[];
    if(!geo.room)return out;
    const W=walls(geo.room),side=['back','left','right'];
    const put=(wall,pos,w,y,h,deep,colour)=>{
      const a=at(W[wall],pos,0),b=at(W[wall],pos+w,deep);
      out.push([side[wall],Math.min(a[0],b[0]),y,Math.min(a[1],b[1]),Math.abs(a[0]-b[0]),h,Math.abs(a[1]-b[1]),colour]);
    };
    for(const m of d.room18.openings) {
      const w=Math.min(m.w,W[m.wall].len-m.pos),h=Math.min(m.h,geo.room.h-m.sill);
      if(m.wall===3||w<10||h<10)continue;
      put(m.wall,m.pos,w,m.sill,h,.8,m.type==='door'?'#e9dfcd':'#f7f4ed');
      put(m.wall,m.pos+4,w-8,m.sill+(m.type==='door'?0:4),h-(m.type==='door'?4:8),1.4,m.type==='door'?'#b89b74':'#a9cbd9');
      if(m.type==='window')put(m.wall,m.pos+w/2-2,4,m.sill,h,2,'#f7f4ed');
      else put(m.wall,m.pos+(m.swing%2?10:w-22),12,98,3,5,'#27231f');
    }
    for(const m of d.room18.points)if(m.wall!==3&&m.pos<W[m.wall].len&&m.z<geo.room.h)put(m.wall,m.pos-4,8,Math.max(0,m.z-4),8,2.5,services[m.type][2]);
    return out;
  }

  /* Controls */
  const design=()=>window.ksOther?.kind==='kitchen'?window.ksOther:null;
  let host, parts={};
  function make(tag,parent,cls,content) {
    const el=document.createElement(tag);
    if(cls)el.className=cls;
    if(content!==undefined)el.textContent=content;
    parent?.append(el);
    return el;
  }
  function flat() {
    if(!document.querySelector('#atelier').classList.contains('orbitOn'))return;
    if(document.querySelector('#room11')?.getAttribute('aria-pressed')==='true')document.querySelector('#live15 button')?.click();
    else document.querySelector('#flat5').click();
  }
  const edit=(fn,opt)=>window.editRoom18?.(fn,opt);
  // Show the view where the edited item is visible.
  function showFor(d,wall) {
    const f=geometry(d).frames[Editor8.arm];
    return d.plan||f?.wall!==wall;
  }
  function editItem(fn,wall) {
    const d=design();
    flat();
    edit(x=>fn(x.room18),{plan:showFor(d,wall??d.room18[selected.list][selected.i]?.wall)});
  }
  function enable(o,d) {
    if(o.on)return;
    const want=defaults(d);
    for(const k of ['w','d','h'])o[k]=o[k]||want[k];
    o.on=1;
  }
  function addOpening(type) {
    flat();
    edit(d=>{
      const o=d.room18;
      enable(o,d);
      if(o.openings.length>=12)return;
      const geo=geometry(d),W=walls(geo.room);
      const item=type==='door'?{type,wall:3,pos:0,w:90,h:210,sill:0,swing:0}:{type,wall:0,pos:0,w:120,h:110,sill:100,swing:0};
      const free=(k,pos)=>{
        const m={...item,wall:k,pos};
        return pos>=0&&pos+m.w<=W[k].len&&!o.openings.some(n=>n.wall===k&&n.pos<pos+m.w&&pos<n.pos+n.w)&&
          (type==='window'||!geo.bodies.some(b=>hits(strip(W[k],m),b.p)||hits(doorSwing(W[k],m).p,b.p)));
      };
      const sink=geo.units.find(u=>u.m.b===2);
      const spots=[];
      if(type==='window'&&sink)spots.push([sink.f.wall,Math.round(wallPos(geo.room,sink.f.wall,sink.mid)-item.w/2)]);
      for(const k of type==='door'?[3,2,1,0]:[0,1,2,3])for(let p=20;p<=W[k].len-item.w;p+=10)spots.push([k,p]);
      const spot=spots.find(([k,p])=>free(k,p));
      if(spot)[item.wall,item.pos]=spot;
      o.openings.push(item);
      selected={list:'openings',i:o.openings.length-1};
    },{plan:true});
  }
  function addPoint(type) {
    flat();
    edit(d=>{
      const o=d.room18;
      enable(o,d);
      if(o.points.length>=16)return;
      const geo=geometry(d),wet=type==='water'||type==='drain';
      const unit=geo.units.find(u=>u.m.b===(wet?2:3));
      const wall=unit?.f.wall||0,len=walls(geo.room)[wall].len;
      const step={water:-18,drain:18,electric:45,gas:0}[type];
      let pos=clamp(Math.round((unit?wallPos(geo.room,wall,unit.mid):len/2)+step),0,len);
      while(o.points.some(m=>m.wall===wall&&Math.abs(m.pos-pos)<12)&&pos<len)pos=Math.min(len,pos+15);
      o.points.push({type,wall,pos,z:{water:60,drain:40,electric:110,gas:70}[type]});
      selected={list:'points',i:o.points.length-1};
    },{plan:true});
  }
  function section(id,title) {
    const el=make('details',host,'fold18');
    el.dataset.fold=id;
    el.open=folds[id]??(id==='room'||id==='items');
    el.ontoggle=()=>{folds[id]=el.open};
    make('summary',el,'',title);
    return make('div',el,'body18');
  }
  const folds={};
  function button(parent,content,fn,key,cls='') {
    const b=make('button',parent,cls,content);
    b.type='button';b.onclick=fn;
    if(key)b.dataset.key=key;
    return b;
  }
  function number(parent,label,get,set,key) {
    const field=make('label',parent,'num18',label),input=make('input',field);
    input.type='number';input.step='any';input.inputMode='numeric';input.dir='ltr';input.dataset.key=key;
    const show=()=>{const v=get();if(v!==undefined)input.value=v};
    const commit=()=>{
      const n=Number(input.value);
      if(input.value===''||!Number.isFinite(n)||Math.round(n)===Number(get())){show();return}
      set(Math.round(n));show();
    };
    input.onchange=commit;
    // The native form would send the quote on Enter.
    input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();commit()}};
    live.push(()=>{if(document.activeElement!==input)show()});
    show();
    return field;
  }
  function choice(parent,label,items,get,set,key) {
    const field=make('label',parent,'num18',label),select=make('select',field);
    select.dataset.key=key;
    items.forEach((name,i)=>select.add(new Option(name,i)));
    select.onchange=()=>set(+select.value);
    live.push(()=>{if(document.activeElement!==select||+select.value!==get())select.value=get()});
    select.value=get();
    return field;
  }
  let live=[];
  // Rebuild a block only when its structure changes, and keep keyboard focus in place.
  function refresh(box,signature,build) {
    if(box.dataset.sign===signature)return;
    const key=box.contains(document.activeElement)&&document.activeElement.dataset.key;
    box.dataset.sign=signature;
    box.replaceChildren();
    build(box);
    if(key)box.querySelector(`[data-key="${key}"]`)?.focus({preventScroll:true});
  }
  function mount(el) {
    host=el;live=[];
    parts={};
    host.classList.add('kitchen18');
    host.replaceChildren();
    parts.checks=make('div',host,'checks18');
    parts.checks.setAttribute('role','status');
    let box=section('room',t('أبعاد الغرفة','Room size'));
    const toggle=make('label',box,'switch18'),input=make('input',toggle);
    input.type='checkbox';input.dataset.key='on';
    make('span',toggle,'',t('ارسم جدران الغرفة','Draw the room walls'));
    input.onchange=()=>{flat();edit(d=>{if(d.room18.on)d.room18.on=0;else enable(d.room18,d)},{plan:true})};
    live.push(()=>{input.checked=!!design()?.room18.on});
    parts.size=make('div',box,'row18');
    for(const [k,ar,en] of [['w','العرض','Width'],['d','العمق','Depth'],['h','الارتفاع','Height']]) {
      const f=number(parts.size,`${t(ar,en)} (${t('سم','cm')})`,()=>{const g=design()&&geometry(design()).room;return g?g[k]:undefined},
        v=>{flat();edit(d=>{d.room18[k]=v},{plan:k!=='h'||design().plan})},'room-'+k);
      if(k==='w')live.push(()=>{f.lastChild.disabled=design()?.shape===2});
    }
    parts.need=make('small',box,'note18');
    parts.need.setAttribute('role','status');

    box=section('items',t('النوافذ والأبواب والخدمات','Windows, doors and services'));
    const adders=make('div',box,'add18');
    for(const type of ['window','door'])button(adders,'+ '+t(...kinds[type]),()=>addOpening(type),'add-'+type);
    for(const type of Object.keys(services))button(adders,'+ '+t(...services[type]),()=>addPoint(type),'add-'+type);
    parts.items=make('div',box);
    parts.editor=make('div',box);
    make('small',box,'note18',t('اسحب العنصر على جداره في الرسم أو اكتب موضعه. يُقاس الجداران الجانبيان من الجدار الرئيسي، والرئيسي والمقابل من يسار المسقط.',
      'Drag an item along its wall in the drawing, or type its position. Side walls are measured from the main wall; main and opposite walls from the left of the plan.'));

    parts.units=section('units',t('فتح الوحدات','Open the units'));
    parts.unitList=make('div',parts.units);
    make('small',parts.units,'note18',t('قيم تخطيطية: الأدراج ٤٥–٥٠ سم، باب الفرن ٥٠، الميكروويف ٤٠، غسالة الصحون ٦٥، وضلفتان إذا زاد عرض الوحدة على ٦٠. تُفتح السفلية وباب الجهاز في الدولاب الطولي.',
      'Planning assumptions: drawers extend 45–50 cm, oven door 50, microwave 40, dishwasher door 65, two leaves above 60 cm. Base units and the appliance door of a tall cabinet open.'));

    parts.island=section('island',t('ممرات الجزيرة','Island aisles'));
    parts.islandBody=make('div',parts.island);

    parts.other=section('other',t('توزيعات بديلة','Alternative layouts'));
    make('small',parts.other,'note18',t('توزيعات تناسب الجدران الحالية بأجهزة لا يقل عرضها عن ٦٠ سم. اضغط لتطبيق أحدها، ويمكنك التراجع.',
      'Arrangements for the current walls with appliances of at least 60 cm. Tap to apply one; undo restores yours.'));
    parts.cards=make('div',parts.other,'cards18');
    bind();
  }
  function select(list,i) {
    selected={list,i};
    window.redrawRoom18?.();
    sync();
  }
  function itemEditor(box,d) {
    const {list,i}=selected,item=()=>design()?.room18[list]?.[i],m=item(),window_=m.type==='window',point=list==='points';
    const head=make('div',box,'head18');
    make('strong',head,'',point?pointName(d,i):openingName(d,i));
    button(head,t('حذف','Remove'),()=>{
      const wall=item().wall;
      editItem(o=>{o[list].splice(i,1);selected=null},wall);
      parts.items.querySelector('button')?.focus();
    },'remove');
    const grid=make('div',box,'row18');
    const set=(k,v,a,b)=>editItem(o=>{o[list][i][k]=clamp(v,a,b)});
    choice(grid,t('الجدار','Wall'),wallNames.map(n=>t(...n)),()=>item()?.wall,v=>{
      editItem(o=>{
        const n=o[list][i],len=walls(geometry(design()).room)[v].len;
        n.wall=v;n.pos=clamp(n.pos,0,Math.max(0,len-(n.w||0)));
      },v);
    },'wall').classList.add('wide18');
    number(grid,t('الموضع','Position'),()=>item()?.pos,v=>set('pos',v,0,1200),'pos');
    if(point)number(grid,t('الارتفاع عن الأرض','Height above floor'),()=>item()?.z,v=>set('z',v,0,400),'z');
    else {
      number(grid,t('العرض','Width'),()=>item()?.w,v=>set('w',v,...limits[m.type].w),'w');
      number(grid,t('الارتفاع','Height'),()=>item()?.h,v=>set('h',v,...limits[m.type].h),'h');
      if(window_)number(grid,t('ارتفاع الجلسة','Sill height'),()=>item()?.sill,v=>set('sill',v,...limits.window.sill),'sill');
      else choice(grid,t('اتجاه الفتح','Swing'),swings.map(n=>t(...n)),()=>item()?.swing,v=>set('swing',v,0,3),'swing').classList.add('wide18');
    }
    if(point) {
      const out=make('small',box,'note18');
      live.push(()=>{
        const now=design(),e=now&&measure(now)[i];
        if(!e)return;
        out.textContent=e.cm===null?(e.to==='sink'?t('أضف وحدة حوض لقياس المسافة.','Add a sink unit to measure the distance.'):t('أضف وحدة موقد لقياس المسافة.','Add a hob unit to measure the distance.')):
          `${e.to==='sink'?t('المسافة إلى منتصف وحدة الحوض','Distance to the sink unit centre'):t('المسافة إلى منتصف وحدة الموقد','Distance to the hob unit centre')}: ${e.cm} ${t('سم على امتداد الجدار','cm along the walls')}`;
      });
    }
  }
  function apply(alt) {
    const next=alt.design;
    flat();
    edit(d=>{
      for(const k of ['shape','w','b','c','corner','returnSide','island','il','iw'])d[k]=next[k];
      d.units=copy(next.units);
      d.room18={...clean(next.room18),open:[]};
    },{plan:true,rebuild:true});
  }
  function sync() {
    const d=design();
    if(!d?.room18||!host?.isConnected||!d.units?.[0]?.length)return;
    const o=d.room18,geo=geometry(d);
    if(selected&&!o[selected.list]?.[selected.i])selected=null;
    const list=conflicts(d,geo);
    refresh(parts.checks,JSON.stringify([list.map(c=>c.text)]),box=>{
      box.hidden=!list.length;
      if(!list.length)return;
      make('strong',box,'',`${t('للمراجعة','To check')} (${list.length})`);
      const ul=make('ul',box);
      for(const c of list) {
        const li=make('li',ul,'',c.text);
        if(c.kind==='upper'&&c.units.length)button(li,t('أزل العلويات هنا','Remove these uppers'),()=>edit(x=>{
          for(const id of c.units){const [r,i]=id.split('-');if(x.units[r][i].b!==3)x.units[r][i].u=3}
        }),'upper'+c.opening);
      }
    });
    parts.size.hidden=!geo.room;
    const names={w:t('عرض','width'),d:t('عمق','depth'),h:t('ارتفاع','height')};
    const need=!geo.room?'':[...geo.room.short.map(k=>`${t('تحتاج الخزائن إلى','The cabinets need a')} ${names[k]} ${t('لا يقل عن','of at least')} ${geo.room.need[k]} ${t('سم، واستُخدم هذا الحد.','cm, so that is used.')}`),
      ...(d.shape===2?[t('في شكل U يساوي عرض الغرفة طول الضلع الرئيسي.','In a U layout the room width equals the main run.')]:[])].join(' ');
    if(parts.need.textContent!==need)parts.need.textContent=need;
    parts.need.classList.toggle('warn18',!!geo.room?.short.length);
    if(drag){live.forEach(fn=>fn());return}
    refresh(parts.items,JSON.stringify([o.on,o.openings.map(m=>m.type),o.points.map(m=>m.type),selected,list.map(c=>[c.opening,c.other,c.point])]),box=>{
      box.className='chips18';
      if(!o.on&&(o.openings.length||o.points.length)){make('small',box,'note18',t('فعّل رسم الغرفة لإظهار العناصر المحفوظة.','Turn on the room to show the saved items.'));return}
      const chip=(kind,i,label,warn)=>{
        const b=button(box,label,()=>select(kind,i),kind+i,warn?'warn18':'');
        b.setAttribute('aria-pressed',selected?.list===kind&&selected.i===i);
      };
      o.openings.forEach((m,i)=>chip('openings',i,openingName(d,i),list.some(c=>c.opening===i||c.other===i)));
      o.points.forEach((m,i)=>chip('points',i,pointName(d,i),list.some(c=>c.point===i)));
    });
    const shown=o.on?selected:null;
    refresh(parts.editor,JSON.stringify([shown,shown&&o[shown.list][shown.i].type,shown&&o[shown.list].length]),box=>{
      box.className='editor18';box.hidden=!shown;
      live=live.filter(fn=>!fn.editor);
      const before=live.length;
      if(shown)itemEditor(box,d);
      for(const fn of live.slice(before))fn.editor=true;
    });
    const clash=new Set(list.filter(c=>c.open).flatMap(c=>c.units));
    refresh(parts.unitList,JSON.stringify([geo.units.map(u=>[u.id,u.m.b]),o.open,Editor8.arm,Editor8.pos,[...clash]]),box=>{
      const pick=geo.units.find(u=>u.run===Editor8.arm&&u.i===Editor8.pos);
      const flip=id=>edit(x=>{const s=new Set(x.room18.open);s.has(id)?s.delete(id):s.add(id);x.room18.open=[...s]});
      const row=make('div',box,'head18');
      const can=geo.units.filter(u=>u.m.b!==5).map(u=>u.id),every=can.length&&can.every(id=>o.open.includes(id));
      if(pick) {
        const on=o.open.includes(pick.id),b=button(row,`${on?t('أغلق','Close'):t('افتح','Open')} ${unitName(d,pick)} · ${t(...baseNames[pick.m.b])}`,()=>flip(pick.id),'open-one');
        b.disabled=pick.m.b===5;b.setAttribute('aria-pressed',on&&pick.m.b!==5);
      }
      button(row,every?t('أغلق الكل','Close all'):t('افتح الكل','Open all'),()=>{
        const inPlan=design().plan;
        edit(x=>{x.room18.open=every?[]:can},{plan:every?inPlan:true});
      },'open-all').setAttribute('aria-pressed',!!every);
      for(let run=0;run<geo.frames.length;run++) {
        const line=make('div',box,'units18');
        make('span',line,'',runName(d,run));
        for(const u of geo.units.filter(u=>u.run===run)) {
          const b=button(line,u.i+1,()=>flip(u.id),u.id,clash.has(u.id)?'warn18':'');
          b.disabled=u.m.b===5;
          b.setAttribute('aria-pressed',isOpen(d,run,u.i));
          b.setAttribute('aria-label',`${unitName(d,u)} · ${t(...baseNames[u.m.b])}`);b.title=b.getAttribute('aria-label');
        }
      }
    });
    const ready=!!(d.island&&geo.room);
    refresh(parts.islandBody,JSON.stringify([d.island,!!geo.room]),box=>{
      live=live.filter(fn=>!fn.island);
      const before=live.length;
      if(!d.island) {
        make('small',box,'note18',t('أضف جزيرة إلى التصميم لقياس الممرات حولها.','Add an island to measure the aisles around it.'));
        button(box,t('أضف جزيرة','Add an island'),()=>{flat();edit(x=>{x.island=1},{plan:true,rebuild:true})},'island-add');
      } else if(!geo.room) {
        make('small',box,'note18',t('ارسم الغرفة لقياس الممرات وتحريك الجزيرة.','Draw the room to measure aisles and move the island.'));
        button(box,t('ارسم الغرفة','Draw the room'),()=>{flat();edit(x=>enable(x.room18,x),{plan:true})},'island-room');
      } else {
        const grid=make('div',box,'row18');
        const shift=(k,v)=>{flat();edit(x=>{
          x.room18[k]=clamp(v,-1200,1200);
          const s=geometry(x).island;
          x.room18.ix=Math.round(s.dx);x.room18.iy=Math.round(s.dy);
        },{plan:true})};
        number(grid,t('إزاحة يمين (+)','Shift right (+)'),()=>{const s=design()&&geometry(design()).island;return s?Math.round(s.dx):undefined},v=>shift('ix',v),'ix');
        number(grid,t('إزاحة للأسفل (+)','Shift down (+)'),()=>{const s=design()&&geometry(design()).island;return s?Math.round(s.dy):undefined},v=>shift('iy',v),'iy');
        number(grid,t('أقل ممر','Minimum aisle'),()=>design()?.room18.aisle,v=>edit(x=>{x.room18.aisle=clamp(v,60,200)}),'aisle');
        parts.aisles=make('div',box,'aisles18');
        make('small',box,'note18',t('أقل ممر قيمة تخطيطية يمكنك تغييرها، والبداية ١٠٠ سم. اسحب الجزيرة في المسقط لتحريكها.',
          'The minimum aisle is a planning assumption you can change; it starts at 100 cm. Drag the island in the plan to move it.'));
      }
      for(const fn of live.slice(before))fn.island=true;
    });
    if(ready)refresh(parts.aisles,JSON.stringify(aisles(d,geo).map(a=>[a.name,a.cm,a.low])),box=>{
      for(const a of aisles(d,geo)) {
        const row=make('div',box,a.low?'warn18':'');
        make('span',row,'',t('إلى ','To ')+a.name);
        make('bdi',row,'',a.cm+' cm').dir='ltr';
      }
    });
    live.forEach(fn=>fn());
    const options=alternatives(d);
    refresh(parts.cards,JSON.stringify(cache.key),box=>{
      if(!options.length)make('small',box,'note18',t('لا يوجد توزيع آخر صالح لهذه الجدران. غيّر الأطوال أو مواضع الأبواب.','No other valid arrangement fits these walls. Change the lengths or door positions.'));
      options.forEach((alt,i)=>{
        const b=button(box,'',()=>apply(alt),'alt'+i);
        const picture=make('span',b);picture.innerHTML=thumb(alt.design);
        make('b',b,'',alt.title);make('small',b,'',alt.note);
      });
    });
    quickButtons(d);
  }
  // The strip above the sketch is rebuilt by the native editor after each change.
  function quickButtons(d) {
    const strip=document.querySelector('#runs8 .row8');
    if(!strip)return;
    let b=strip.querySelector('.open18');
    if(!b){b=button(strip,'',()=>{},'','open18')}
    const id=Editor8.arm+'-'+Editor8.pos,m=d.units[Editor8.arm]?.[Editor8.pos],on=isOpen(d,Editor8.arm,Editor8.pos);
    const label=on?t('أغلق الوحدة','Close unit'):t('افتح الوحدة','Open unit');
    if(b.textContent!==label)b.textContent=label;
    b.disabled=!m||m.b===5;
    b.setAttribute('aria-pressed',on);
    b.onclick=()=>edit(x=>{const s=new Set(x.room18.open);s.has(id)?s.delete(id):s.add(id);x.room18.open=[...s]});
  }

  /* Dragging. Capture sits on the SVG, whose children are replaced on every redraw. */
  let bound=false, frame=0, skipClick=false;
  function bind() {
    const svg=document.querySelector('#sk4');
    if(bound||!svg)return;
    bound=true;
    const point=e=>{
      const m=svg.getScreenCTM().inverse(),q=new DOMPoint(e.clientX,e.clientY).matrixTransform(m);
      return [(q.x-drag.view.x)/drag.view.z,(q.y-drag.view.y)/drag.view.z];
    };
    svg.addEventListener('pointerdown',e=>{
      skipClick=false;
      const grip=e.target.closest?.('[data-handle]'),d=design();
      if(!grip||!d||drag||e.button)return;
      const [list,i]=grip.dataset.handle.split('-');
      const v=view(d,Editor8.arm,d.plan,true);
      if(!v)return;
      e.stopPropagation();e.preventDefault();
      drag={list,i:+i,id:e.pointerId,view:v,moved:false,x:e.clientX,y:e.clientY};
      drag.from=point(e);
      if(list==='island')drag.start=[v.geo.island.dx,v.geo.island.dy];
      else drag.start=d.room18[list][i].pos;
      svg.setPointerCapture(e.pointerId);
    },true);
    // The redraw removes the touched node, so touch-action alone does not keep the browser from panning.
    const hold=e=>{if(drag&&e.cancelable)e.preventDefault()};
    for(const type of ['touchstart','touchmove'])svg.addEventListener(type,hold,{passive:false,capture:true});
    svg.addEventListener('pointermove',e=>{
      if(!drag||e.pointerId!==drag.id)return;
      e.stopPropagation();
      if(!drag.moved&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<4)return;
      const q=point(e),dx=q[0]-drag.from[0],dy=q[1]-drag.from[1];
      const first=!drag.moved;
      drag.moved=true;
      if(first) {
        Editor8.remember(window.kitchenState18());
        if(drag.list!=='island')selected={list:drag.list,i:drag.i};
      }
      move(dx,dy);
      cancelAnimationFrame(frame);
      frame=requestAnimationFrame(()=>window.redrawRoom18?.());
    },true);
    const end=e=>{
      if(!drag||e.pointerId!==drag.id)return;
      const {moved,list,i}=drag;
      cancelAnimationFrame(frame);
      drag=null;
      if(moved){skipClick=true;edit(()=>{},{record:false})}
      else if(e.type==='pointerup'&&list!=='island'){skipClick=true;select(list,i);openItems()}
    };
    for(const type of ['pointerup','pointercancel','lostpointercapture'])svg.addEventListener(type,end,true);
    svg.addEventListener('click',e=>{if(skipClick){e.stopImmediatePropagation();skipClick=false}},true);
  }
  function openItems() {
    const tab=host?.closest('.inspector17')?.querySelector('[data-id=space]');
    if(tab?.getAttribute('aria-pressed')!=='true')tab?.click();
    const fold=host?.querySelector('[data-fold=items]');
    if(fold)fold.open=true;
    parts.editor?.scrollIntoView({block:'nearest'});
  }
  function move(dx,dy) {
    const d=window.kitchenState18(),o=d.room18,geo=drag.view.geo;
    if(drag.list==='island') {
      o.ix=Math.round(drag.start[0]+dx);o.iy=Math.round(drag.start[1]+dy);
      const s=geometry(d).island;
      o.ix=Math.round(s.dx);o.iy=Math.round(s.dy);
      return;
    }
    const m=o[drag.list][drag.i],W=walls(geo.room)[m.wall];
    const by=drag.view.top?dx*W.u[0]+dy*W.u[1]:dx*wallMap(geo.room,geo.frames[drag.view.run]).s;
    m.pos=clamp(Math.round(drag.start+by),0,Math.max(0,W.len-(m.w||0)));
  }

  function summary(d,plain) {
    if(!d?.room18?.on||!d.units?.[0]?.length)return [];
    const geo=geometry(d),{room}=geo,o=d.room18,cm=t('سم','cm'),out=[];
    out.push(`${t('مقاس الغرفة','Room size')}: ${room.w} × ${room.d} × ${room.h} ${cm}`);
    if(o.openings.length)out.push(`${t('النوافذ والأبواب','Windows and doors')}: `+o.openings.map((m,i)=>
      `${openingName(d,i)} ${m.w}×${m.h}${m.type==='window'?` ${t('جلسة','sill')} ${m.sill}`:''}، ${wallName(m.wall)} ${t('عند','at')} ${m.pos}`.replaceAll('،',t('،',','))).join(' | '));
    const lines=measure(d,geo);
    if(lines.length)out.push(`${t('نقاط الخدمات','Service points')}: `+lines.map(e=>
      `${pointName(d,e.i)}${t('،',',')} ${wallName(e.m.wall)} ${t('عند','at')} ${e.m.pos}${t('، ارتفاع',', height')} ${e.m.z}${e.cm===null?'':` (${e.cm} ${cm} ${e.to==='sink'?t('إلى الحوض','to sink'):t('إلى الموقد','to hob')})`}`).join(' | '));
    const free=aisles(d,geo);
    if(free.length)out.push(`${t('ممرات الجزيرة','Island aisles')}: `+free.map(a=>`${a.name} ${a.cm} ${cm}`).join(t('، ',', ')));
    const checks=conflicts(d,geo).filter(c=>!c.open);
    if(checks.length&&!plain)out.push(`${t('للمراجعة قبل التنفيذ','To review before production')}: `+checks.slice(0,4).map(c=>c.text).join(' | ')+(checks.length>4?` (+${checks.length-4})`:''));
    return out;
  }
  const island=d=>geometry(d).island;
  const room=d=>d.room18?geometry(d).room:null;
  return {mount,sync,summary,initial,clean,geometry,conflicts,clashes,aisles,alternatives,measure,openShapes,isOpen,island,room,solids,
    view,backdrop,plan,elevation,thumb,defaults,runFull,FLAP};
})();
