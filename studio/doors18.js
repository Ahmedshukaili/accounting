// Door swing, grooves and glazing. Plan geometry is in centimetres: x runs left
// to right as seen from outside, y runs from the wall face towards the swing.
window.Doors18=(()=>{
  const LIMIT=120, HANDLE=6, GAP=2, SPARE=3, SAFE=.2;
  const t=(ar,en)=>document.documentElement.lang==='en'?en:ar;
  const round=n=>Math.round(n*10)/10;
  const rad=a=>a*Math.PI/180;
  const range={
    dir:[0,1],angle:[0,LIMIT],slide:[0,100],both:[0,1],wall:[8,60],seat:[0,2],
    where:[0,1],gapL:[0,300],gapR:[0,300],ow:[5,300],od:[5,300],ox:[-250,550],oy:[0,300],
    gw:[2,20],gd:[1,10],gs:[10,500],gt:[0,100]
  };
  const choices=['dir','both','seat','where'];
  function sanitize(data) {
    const s={};
    if(!data||typeof data!=='object'||Array.isArray(data))return s;
    for(const [key,[min,max]] of Object.entries(range)) {
      const n=data[key];
      if(typeof n!=='number'||!Number.isFinite(n))continue;
      if(choices.includes(key)&&(!Number.isInteger(n)||n<min||n>max))continue;
      s[key]=Math.max(min,Math.min(max,['gd','gw'].includes(key)?Math.round(n*2)/2:Math.round(n)));
    }
    for(const key of ['dir','angle','slide','seat','where','gt'])if(!s[key])delete s[key];
    if(!s.ow||!s.od)for(const key of ['ow','od','ox','oy'])delete s[key];
    else {s.ox??=0;s.oy??=0}
    if(!s.gw&&!s.gd)for(const key of ['gw','gd','gs'])delete s[key];
    else {
      s.gw??=6;s.gd??=3;
      if(s.gs)s.gs=Math.max(s.gs,Math.ceil(s.gw)+4);
    }
    return s;
  }
  const leavesOf=d=>d.kind==='exterior-door'?(d.w>=180?2:d.w>=160?1.5:1):d.w>120?2:1;

  function geometry(d) {
    const s=sanitize(d.swing18), o=d.custom16||{}, w=d.w;
    const outside=d.kind==='exterior-door', n=leavesOf(d), sliding=!outside&&!!d.type;
    const frame=(outside?8:6)+2*(o.frame||0);
    const extra=outside&&o.side?Math.min(w*.24,36)+frame:0;
    const left=-(o.side===2?extra:0)-frame, right=w+extra+frame;
    const thick=(outside?[5.1,7.6]:[4,4.5])[o.thick||0]||4;
    const wall=s.wall??(outside?20:15), depth=Math.min(wall,10);
    const recess=sliding?0:[0,(wall-depth)/2,wall-depth][s.seat||0];
    const a=n===1?w:n===2?w/2:d.side?w*2/3:w/3;
    const active=n===1||d.side?0:1;
    const both=!!(s.both??(n===2?1:0));
    const dir=s.dir||0, near=(s.where||0)===dir;
    const leaves=(n===1?[d.side?[0,1,w]:[w,-1,w]]:[[0,1,a],[w,-1,w-a]])
      .map(([hinge,sign,size],i)=>({i,hinge,sign,size,active:i===active,moves:i===active||both}));
    const reach=Math.max(...leaves.map(l=>sliding?40:l.size))+15;
    const solids=[], add=(id,x0,y0,x1,y1)=>solids.push({id,box:[x0,y0,x1,y1],poly:[[x0,y0],[x1,y0],[x1,y1],[x0,y1]]});
    if(s.gapL!==undefined)add('left',left-s.gapL-10,0,left-s.gapL,reach);
    if(s.gapR!==undefined)add('right',right+s.gapR,0,right+s.gapR+10,reach);
    if(s.ow)add('item',s.ox,s.oy,s.ox+s.ow,s.oy+s.od);
    const around=[...solids];
    const blocks=near?[...solids]:[];
    if(recess>0)for(const [x0,x1] of [[left-400,left],[right,right+400]])
      blocks.push({id:'reveal',poly:[[x0,-wall],[x1,-wall],[x1,0],[x0,0]]});
    return {s,w,h:d.h,n,outside,sliding,frame,extra,left,right,thick,wall,depth,recess,dir,near,active,both,leaves,around,blocks,reach,o};
  }

  // A travel of 0-120 is degrees for a hinged leaf; 0-100 is percent for a slider.
  function shapes(g,leaf,travel) {
    const {hinge,sign,size}=leaf, grip=leaf.active?[size-12,size-8]:null;
    let place;
    if(g.sliding) {
      const shift=-sign*size*travel/100;
      place=(x,y)=>[hinge+sign*x+shift,GAP+g.thick+y];
    } else {
      const c=Math.cos(rad(travel)),q=Math.sin(rad(travel));
      place=(x,y)=>[hinge+sign*(x*c-y*q),x*q+y*c-g.recess];
    }
    const box=(x0,x1,y0,y1)=>[[x0,y0],[x1,y0],[x1,y1],[x0,y1]].map(p=>place(...p));
    return {body:box(0,size,-g.thick,0),grip:grip&&box(...grip,0,HANDLE),back:grip&&box(...grip,-g.thick-HANDLE,-g.thick),place};
  }
  function overlaps(a,b) {
    for(const poly of [a,b])for(let i=0;i<poly.length;i++) {
      const [x,y]=poly[i],[u,v]=poly[(i+1)%poly.length],len=Math.hypot(u-x,v-y);
      const nx=(v-y)/len,ny=(x-u)/len;
      const span=p=>{const q=p.map(([m,k])=>m*nx+k*ny);return [Math.min(...q),Math.max(...q)]};
      const [p0,p1]=span(a),[q0,q1]=span(b);
      if(Math.min(p1,q1)-Math.max(p0,q0)<.01)return false;
    }
    return true;
  }
  function nearest(a,b) {
    let best={d:Infinity};
    const scan=(p,q,flip)=>{
      for(const [x,y] of p)for(let i=0;i<q.length;i++) {
        const [u,v]=q[i],[m,k]=q[(i+1)%q.length],dx=m-u,dy=k-v;
        const f=Math.max(0,Math.min(1,((x-u)*dx+(y-v)*dy)/(dx*dx+dy*dy||1)));
        const e=[u+f*dx,v+f*dy],dist=Math.hypot(x-e[0],y-e[1]);
        if(dist<best.d)best={d:dist,a:flip?e:[x,y],b:flip?[x,y]:e};
      }
    };
    scan(a,b);scan(b,a,true);
    return best;
  }
  const struck=(g,leaf,travel)=>{
    const {body,grip}=shapes(g,leaf,travel);
    return g.blocks.find(b=>overlaps(body,b.poly)||grip&&overlaps(grip,b.poly));
  };
  function leafLimit(g,leaf) {
    const end=g.sliding?100:LIMIT;
    let free=0, hit=struck(g,leaf,0);
    if(hit)return {max:0,hit};
    for(let a=1;a<=end;a++) {
      hit=struck(g,leaf,a);
      if(!hit){free=a;continue}
      let lo=free,hi=a;
      for(let i=0;i<8;i++){const mid=(lo+hi)/2;if(struck(g,leaf,mid))hi=mid;else lo=mid}
      return {max:lo,hit};
    }
    return {max:end,hit:null};
  }
  // The furthest whole degree (or percent) that every moving leaf can reach.
  function maxAngle(d,g=geometry(d)) {
    const limits=g.leaves.filter(l=>l.moves).map(l=>({leaf:l.i,...leafLimit(g,l)}));
    const worst=limits.reduce((a,b)=>b.max<a.max?b:a);
    return {max:Math.floor(worst.max+.001),by:worst.hit?.id||null,limits};
  }
  const travelOf=g=>(g.sliding?g.s.slide:g.s.angle)||0;
  function collisions(d,g=geometry(d)) {
    const travel=travelOf(g);
    return maxAngle(d,g).limits.filter(l=>l.hit&&Math.floor(l.max+.001)<travel)
      .map(l=>({leaf:l.leaf,with:l.hit.id,max:Math.floor(l.max+.001),hit:l.hit}));
  }
  // Clear passage between the leaves, or a leaf and the opposite jamb, where the
  // leaves actually stop. Frame stops, seals and handles are not deducted.
  function clearOpening(d,g=geometry(d)) {
    const {limits}=maxAngle(d,g), travel=travelOf(g);
    const at=leaf=>{const l=limits.find(x=>x.leaf===leaf.i);return l?Math.min(travel,Math.floor(l.max+.001)):0};
    const moving=g.leaves.filter(l=>l.moves), stop=Math.min(...moving.map(at));
    if(g.sliding) {
      const cm=moving.reduce((sum,l)=>sum+l.size*at(l)/100,0);
      return {cm:round(cm),at:stop,line:null};
    }
    const jamb=(x0,x1)=>[[x0,-g.recess-g.thick],[x1,-g.recess-g.thick],[x1,-g.recess],[x0,-g.recess]];
    const first=moving[0], other=moving[1], edge=first.hinge+first.sign*first.size;
    const near=nearest(shapes(g,first,at(first)).body,other?shapes(g,other,at(other)).body
      :first.sign>0?jamb(edge,edge+5):jamb(edge-5,edge));
    let cap=other?g.w:first.size;
    const level=-g.recess, ends=moving.map(l=>{
      const a=at(l), cut=a>=90?g.thick*Math.sin(rad(a)):0;
      cap-=cut;
      return [l.hinge+l.sign*cut,level];
    });
    if(!other)ends.push([edge,level]);
    const wide=near.d>cap||moving.every(l=>at(l)>=90);
    return {cm:round(Math.max(0,wide?cap:near.d)),at:stop,line:stop>0?(wide?ends:[near.a,near.b]):null};
  }
  const hasGlass=d=>d.kind==='exterior-door'?!!(d.custom16?.side||d.custom16?.top):!!d.custom16?.glass;
  const spaced=look=>[1,2,3].includes(look);
  const pitch=(look,width)=>look===3?40:look===1?170:Math.min(500,Math.round(width*10/3));
  const leafWidth=d=>Math.max(...geometry(d).leaves.map(l=>l.size));

  // ---- drawing -----------------------------------------------------------
  const INK='#332e2a', RED='#b3372b', TEAL='#1c6a5e';
  const esc=v=>String(v).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c]);
  const nr=n=>+n.toFixed(2);
  const line=(pts,c=INK,b=1,more='')=>`<path d="M${pts.map(([x,y])=>nr(x)+' '+nr(y)).join('L')}" fill="none" stroke="${c}" stroke-width="${b}" ${more}/>`;
  const area=(pts,c,stroke=INK,b=1,more='')=>`<path d="M${pts.map(([x,y])=>nr(x)+' '+nr(y)).join('L')}Z" fill="${c}" stroke="${stroke}" stroke-width="${b}" ${more}/>`;
  const box=(x,y,w,h,c,stroke='none',b=1,more='')=>w>0&&h>0?`<rect x="${nr(x)}" y="${nr(y)}" width="${nr(w)}" height="${nr(h)}" fill="${c}" stroke="${stroke}" stroke-width="${b}" ${more}/>`:'';
  const text=(x,y,v,{size=15,color=INK,bold=0,ltr=0,halo=0}={})=>`<text x="${nr(x)}" y="${nr(y)}" text-anchor="middle" font-family="Arial" font-size="${size}" fill="${color}"${bold?' font-weight="700"':''}${ltr?' direction="ltr"':''}${halo?' stroke="#f7f5ef" stroke-width="4" stroke-linejoin="round" paint-order="stroke"':''}>${esc(v)}</text>`;
  function hatch(x0,y0,x1,y1) {
    let d='';
    const h=y1-y0;
    for(let c=x0-h+4;c<x1;c+=8) {
      const a=Math.max(c,x0),b=Math.min(c+h,x1);
      if(b>a)d+=`M${nr(a)} ${nr(y1-(a-c))}L${nr(b)} ${nr(y1-(b-c))}`;
    }
    return d?`<path d="${d}" stroke="#8f867a" stroke-width=".8"/>`:'';
  }
  const solid=(x0,y0,x1,y1)=>box(x0,y0,x1-x0,y1-y0,'#dcd5c8')+hatch(x0,y0,x1,y1)+box(x0,y0,x1-x0,y1-y0,'none',INK,1);
  function dimension(x0,x1,y,label,{color=INK,side=-5}={}) {
    return line([[x0,y],[x1,y]],color)+line([[x0,y-4],[x0,y+4]],color)+line([[x1,y-4],[x1,y+4]],color)
      +text((x0+x1)/2,side<0?y+side:y+side+11,label,{ltr:1,color,halo:1});
  }

  function plan(d) {
    const g=geometry(d), {s,w,left,right,wall}=g, limit=maxAngle(d,g), clear=clearOpening(d,g), bad=collisions(d,g);
    const travel=travelOf(g), up=g.dir===0?1:-1, roomUp=(s.where||0)===0?1:-1;
    const wood=StudioFinish.paint(g.o.paint,Doors.woods[d.tone]?.[2]||'#805038'), frame=StudioFinish.paint(g.o.trim,wood);
    const poses=g.leaves.map(l=>({...l,...shapes(g,l,l.moves?travel:0)}));
    // Fit everything that is drawn into the area left of the notes column.
    const xs=[left-26,right+26], hi=[14], lo=[-wall-14];
    const reachY=v=>(up>0?hi:lo).push(up>0?v:-v-wall);
    for(const p of poses)for(const [x,y] of [...p.body,...(p.grip||[])]){xs.push(x-4,x+4);reachY(y+4)}
    if(g.sliding)for(const l of g.leaves.filter(l=>l.moves))xs.push(l.hinge-l.sign*(l.size+SPARE+6));
    else reachY(Math.max(...g.leaves.filter(l=>l.moves).map(l=>l.size))+3);
    for(const {id,box:[x0,,x1,y1]} of g.around) {
      xs.push(x0-3,x1+3);
      if(id==='item')(roomUp>0?hi:lo).push(roomUp>0?y1+3:-y1-wall-3);
    }
    const x0=Math.min(...xs),x1=Math.max(...xs),top=Math.max(...hi),low=Math.min(...lo);
    const area0=[26,34,462,374];
    const k=Math.min((area0[2]-area0[0])/(x1-x0),(area0[3]-area0[1])/(top-low),2.5);
    const ox=(area0[0]+area0[2])/2-k*(x0+x1)/2, oy=(area0[1]+area0[3])/2+k*(top+low)/2;
    // Absolute coordinates: y=0 is the inside wall face, positive is up into the room.
    const X=x=>ox+x*k, abs=y=>oy-y*k;
    const face=(y,sideUp)=>abs(sideUp>0?y:-wall-y);
    const P=([x,y])=>[X(x),face(y,up)], all=pts=>pts.map(P);
    const wallL=Math.max(22,X(x0)), wallR=Math.min(468,X(x1));
    let out=solid(wallL,abs(0),X(left),abs(-wall))+solid(X(right),abs(0),wallR,abs(-wall));
    // Frame, sidelights and the floor line of the opening.
    const f0=face(-g.recess,up),f1=face(-g.recess-g.depth,up),fy=Math.min(f0,f1),fh=Math.abs(f1-f0);
    const post=(a,b)=>box(X(a),fy,(b-a)*k,fh,frame,INK);
    out+=line([[X(left),abs(0)],[X(right),abs(0)]],'#8f867a',.7,'stroke-dasharray="3 3"')+line([[X(left),abs(-wall)],[X(right),abs(-wall)]],'#8f867a',.7,'stroke-dasharray="3 3"');
    out+=post(-g.frame,0)+post(w,w+g.frame);
    if(right>w+g.frame)out+=post(right-g.frame,right)+box(X(w+g.frame),fy+fh/2-2,(right-w-2*g.frame)*k,4,'#b8d2d6',INK,.8);
    if(left<-g.frame)out+=post(left,left+g.frame)+box(X(left+g.frame),fy+fh/2-2,(-left-2*g.frame)*k,4,'#b8d2d6',INK,.8);
    // Surroundings.
    let itemLabel='';
    for(const {id,box:[a,b,c,e]} of g.around) {
      const y0=face(b,roomUp),y1=face(e,roomUp),ya=Math.max(26,Math.min(y0,y1)),yb=Math.min(384,Math.max(y0,y1));
      const hit=bad.some(c=>c.with===id);
      if(id==='item') {
        out+=box(X(a),ya,(c-a)*k,yb-ya,hit?'#f0c9bf':'#ddd3be',hit?RED:INK,1.2)+line([[X(a),ya],[X(c),yb]],'#8f867a',.7)+line([[X(c),ya],[X(a),yb]],'#8f867a',.7);
        const cx=Math.max(48,Math.min(436,X((a+c)/2)));
        itemLabel=text(cx,(ya+yb)/2+5,`${s.ow} × ${s.od}`,{size:14,ltr:1,halo:1});
      } else {
        out+=solid(X(a),ya,X(c),yb);
        if(hit)out+=box(X(a),ya,(c-a)*k,yb-ya,'none',RED,1.8);
        const gap=id==='left'?s.gapL:s.gapR, y=roomUp>0?ya+10:yb-10;
        if(gap*k>7)out+=dimension(id==='left'?X(c):X(right),id==='left'?X(left):X(a),y,gap,{side:roomUp>0?5:-5});
      }
    }
    // Movement.
    for(const l of poses) {
      if(!l.moves)continue;
      const free=limit.limits.find(x=>x.leaf===l.i).max;
      if(g.sliding) {
        const at=v=>all(shapes(g,l,v).body), closed=at(0), open=at(100);
        out+=area(closed,'none','#7c7266',.9,'stroke-dasharray="4 3"')+area(open,'#1c6a5e14','#7c7266',.9,'stroke-dasharray="4 3"');
        const rail=face(1,up), end=l.hinge-l.sign*l.size;
        out+=line([[X(l.hinge+l.sign*l.size),rail],[X(end),rail]],INK,1.6);
        const y=face(GAP+g.thick+HANDLE+4,up)-up*4, mid=X(l.hinge+l.sign*l.size/2), tip=X(l.hinge-l.sign*l.size/2);
        const n=Math.sign(tip-mid);
        out+=line([[mid,y],[tip,y]],TEAL,1.6)+line([[tip-n*7,y-4],[tip,y],[tip-n*7,y+4]],TEAL,1.6);
        const outer=l.sign>0?left:right, need=need18(g,l);
        out+=dimension(...[X(outer),X(outer-l.sign*need)].sort((a,b)=>a-b),face(-wall,up)+up*20,`${round(need)} cm`,{color:TEAL,side:up>0?5:-5});
        continue;
      }
      const c=P([l.hinge,-g.recess]), arc=(from,to)=>{
        const pts=[];
        for(let a=from;a<to;a+=2)pts.push(a);
        return [...pts,to].map(a=>P([l.hinge+l.sign*l.size*Math.cos(rad(a)),l.size*Math.sin(rad(a))-g.recess]));
      };
      const stop=Math.min(travel,free);
      if(stop>0)out+=area([c,...arc(0,stop)],'#1c6a5e12','none',0)+line(arc(0,stop),TEAL,1.4);
      if(travel>free)out+=area([c,...arc(free,travel)],'#b3372b1c','none',0)+line(arc(free,travel),RED,1.6);
      if(travel<90)out+=line(arc(travel,90),'#7c7266',1,'stroke-dasharray="4 4"');
      if(travel>free)out+=area(all(shapes(g,l,free).body),'none',INK,1,'stroke-dasharray="4 3"');
    }
    for(const p of poses) {
      const hit=bad.some(b=>b.leaf===p.i);
      out+=area(all(p.body),hit?'#e2917f':wood,hit?RED:INK,1.2);
      if(g.o.glass&&!g.outside) {
        const half=p.size*(g.o.glass===1?.105:.325), m=p.size/2;
        out+=line([p.place(m-half,-g.thick/2),p.place(m+half,-g.thick/2)].map(P),'#d3e8ec',Math.max(1.5,g.thick*k*.34));
      }
      for(const grip of [p.grip,p.back])if(grip)out+=area(all(grip),'#6f6a62',INK,.6);
      if(!g.sliding)out+=`<circle cx="${nr(X(p.hinge))}" cy="${nr(face(-g.recess,up))}" r="2.6" fill="${INK}"/>`;
    }
    for(const b of bad) {
      const l=g.leaves[b.leaf], {body,grip}=shapes(g,l,limit.limits.find(x=>x.leaf===l.i).max);
      const near=[body,grip].filter(Boolean).map(p=>nearest(p,b.hit.poly)).sort((a,c)=>a.d-c.d)[0], [x,y]=P(near.b);
      out+=`<circle cx="${nr(x)}" cy="${nr(y)}" r="9" fill="#fffaf4e6" stroke="${RED}" stroke-width="2"/>`+line([[x-4,y-4],[x+4,y+4]],RED,2)+line([[x+4,y-4],[x-4,y+4]],RED,2);
    }
    // Dimensions: the clear passage where the leaf stops, and the leaf width on the free side.
    const free=face(-wall,up);
    out+=itemLabel;
    out+=dimension(X(0),X(w),free+up*20,`${w} cm`,{side:up>0?5:-5});
    if(clear.line&&clear.cm>=1) {
      const [a,b]=clear.line.map(P), len=Math.hypot(b[0]-a[0],b[1]-a[1])||1, nx=(b[1]-a[1])/len*4,ny=-(b[0]-a[0])/len*4;
      out+=line([a,b],TEAL,1.6)+line([[a[0]-nx,a[1]-ny],[a[0]+nx,a[1]+ny]],TEAL,1.6)+line([[b[0]-nx,b[1]-ny],[b[0]+nx,b[1]+ny]],TEAL,1.6);
      if(len>62)out+=text((a[0]+b[0])/2,(a[1]+b[1])/2-(up>0?7:-17),`${clear.cm} cm`,{color:TEAL,bold:1,ltr:1,halo:1});
    }
    if(s.wall!==undefined) {
      const x=wallL-8,a=abs(0),b=abs(-wall);
      out+=line([[x,a],[x,b]])+line([[x-4,a],[x+4,a]])+line([[x-4,b],[x+4,b]])+text(Math.max(x+8,24),b+17,`${wall} cm`,{size:14,ltr:1,halo:1});
    }
    out+=text(244,20,t('الداخل','Inside'),{color:'#6d6459'})+text(244,412,t('الخارج · منها تُرى الواجهة','Outside · front elevation is seen from here'),{color:'#6d6459'});
    return `<g>${out}<g data-workshop>${notes(d,g,{travel,limit,clear,bad})}</g></g>`;
  }
  const need18=(g,l)=>l.size+SPARE-Math.abs((l.sign>0?g.left:g.right)-l.hinge);

  function notes(d,g,{travel,limit,clear,bad}) {
    const x=553, rows=[], unit=g.sliding?'%':'°', moving=g.leaves.filter(l=>l.moves);
    rows.push([g.sliding?t('مقدار الفتح','Open amount'):t('زاوية الفتح','Opening angle'),travel+unit,bad.length]);
    rows.push([bad.length?t('الصافي قبل التعارض','Clear before contact'):t('عرض المرور الصافي','Clear opening'),clear.cm+' cm']);
    rows.push([t('أقصى فتح حر','Maximum free opening'),limit.max+unit,bad.length]);
    if(g.sliding)rows.push([t('الجدار المطلوب بعد الحلق','Wall needed past frame'),round(need18(g,moving[0]))+' cm']);
    else rows.push([t('نصف قطر الحركة','Swing radius'),[...new Set(moving.map(l=>round(l.size)))].join(' / ')+' cm']);
    rows.push([g.s.wall===undefined?t('سمك الجدار (مفترض)','Wall (assumed)'):t('سمك الجدار','Wall thickness'),g.wall+' cm']);
    const cut=g.s.gw&&d.look!==8, step=cut?35:46;
    let out=line([[474,28],[474,404]],'#cfc6b6',1);
    rows.forEach(([label,value,alarm],i)=>{
      out+=text(x,38+i*step,label,{size:13.5,color:'#6d6459'})+text(x,55+i*step,value,{size:17,bold:1,ltr:1,color:alarm?RED:INK});
    });
    return out+(cut?section(d,g,x):'');
  }
  function section(d,g,x) {
    const {gw,gd}=g.s, mm=g.thick*10, k=Math.min(1.7,72/mm), half=46, y=270, b=y+mm*k;
    const spacing=spaced(d.look)?g.s.gs||pitch(d.look,leafWidth(d)):0, cuts=[0];
    if(spacing&&(spacing+gw/2)*k<half-3)for(let i=1;(i*spacing+gw/2)*k<half-3;i++){cuts.push(i*spacing);cuts.unshift(-i*spacing)}
    const wood=StudioFinish.paint(g.o.paint,Doors.woods[d.tone]?.[2]||'#805038');
    const pts=[[x-half,y]];
    for(const c of cuts)pts.push([x+(c-gw/2)*k,y],[x+(c-gw/2)*k,y+gd*k],[x+(c+gw/2)*k,y+gd*k],[x+(c+gw/2)*k,y]);
    pts.push([x+half,y],[x+half,b],[x-half,b]);
    const l=x-gw/2*k,r=x+gw/2*k,e=x+half+8;
    return line([[486,220],[620,220]],'#cfc6b6')+text(x,237,t('مقطع الأخدود · مكبّر','Groove section, enlarged'),{size:12.5,color:'#6d6459'})
      +area(pts,wood,INK,1.2)
      +line([[l,y-3],[l,y-9]])+line([[r,y-3],[r,y-9]])+line([[l-8,y-6],[l,y-6]])+line([[r,y-6],[r+8,y-6]])
      +text(x,y-12,`${gw} mm`,{size:13.5,ltr:1})
      +line([[r+2,y+gd*k],[e+3,y+gd*k]],INK,.6,'stroke-dasharray="2 2"')+line([[x+half,y],[e+3,y]],INK,.6)+line([[e,y-5],[e,y]])+line([[e,y+gd*k],[e,y+gd*k+5]])
      +text(e+14,y-10,`${gd} mm`,{size:13.5,ltr:1})
      +text(x,b+17,t('سمك الضلفة','Leaf thickness'),{size:13.5,color:'#6d6459'})+text(x,b+33,`${mm} mm`,{size:13.5,ltr:1})
      +(spacing?text(x,b+49,t('المسافة بين المراكز','Centre spacing'),{size:13.5,color:'#6d6459'})+text(x,b+65,`${spacing} mm`,{size:13.5,ltr:1}):'');
  }

  // Grooves replace the stock line pattern of one leaf, at true width.
  function grooves(d,x,y,a,b,style) {
    const s=sanitize(d.swing18);
    if(!s.gw||style===8)return '';
    const W=s.gw/10, D=s.gd/10, step=Math.max(W+.4,(s.gs||pitch(style,a))/10);
    let p='';
    if(style>=4)p=Doors.path(style,a,b);
    else if(style===3) {
      const n=Math.max(1,Math.floor((a-W-1)/step)), from=(a-n*step)/2;
      for(let i=0;i<=n;i++)p+=`M${nr(from+i*step)} 0V${nr(b)}`;
    } else if(style===0) {
      for(const [v,m] of [[6,b*.61-10],[b*.61+4,b*.39-10]])p+=`M6 ${nr(v+1)}H${nr(a-6)}V${nr(v+m-1)}H6Z`;
    } else for(let j=-a;j<b+a;j+=step) {
      p+=`M0 ${nr(j)}L${nr(a/2)} ${nr(j+a*.36)}L${nr(a)} ${nr(j)}`;
      if(style===2)p+=`M0 ${nr(j)}L${nr(a/2)} ${nr(j-a*.36)}L${nr(a)} ${nr(j)}`;
    }
    const stroke=(c,opacity,shift,width)=>`<path transform="translate(${nr(shift)} ${nr(shift)})" d="${p}" fill="none" stroke="${c}" stroke-opacity="${nr(opacity)}" stroke-width="${nr(width)}" stroke-linejoin="round"/>`;
    const dark=.5+.04*s.gd;
    const body=style>=4
      ? stroke('#170d07',dark,D*.6,W)+stroke(Doors.finishes[d.inlay]||Doors.finishes[0],1,0,W)
      : stroke('#fff3dd',.5,D*.45,W)+stroke('#1d120b',dark,0,W);
    return `<svg x="${nr(x)}" y="${nr(y)}" width="${nr(a)}" height="${nr(b)}" overflow="hidden" data-groove="${s.gw}">${body}</svg>`;
  }

  // A plain room, in door coordinates, seen through the glazing or the open door.
  function scene(g) {
    const {w,h,left,right}=g, W=right-left, m=w/2;
    return box(left,-60,W,h+60,'#e9dfca')+box(left,-60,W,38,'#f6f1e6')+box(left,h*.86,W,h*.14,'#b99873')
      +box(left,h*.84,W,h*.02,'#fbf7ee')+box(left,h*.52,W,1.2,'#cdbd9f')
      +box(m-w*.24,h*.2,w*.48,h*.2,'#7f9b8e','#8a6a45',2.4)+`<path d="M${m-w*.24} ${h*.4}l${w*.17} ${-h*.1} ${w*.11} ${h*.05} ${w*.2} ${-h*.09}V${h*.4}Z" fill="#dcbf8d"/>`
      +box(m-w*.3,h*.64,w*.6,2.6,'#6c4a32')+box(m-w*.27,h*.64,2.4,h*.24,'#6c4a32')+box(m+w*.27-2.4,h*.64,2.4,h*.24,'#6c4a32')
      +[left+10,right-10].map(x=>`<path d="M${x} ${h*.8}q-9 ${-h*.12} -4 ${-h*.24}q4 ${h*.1} 4 ${h*.24}q0 ${-h*.18} 7 ${-h*.21}q3 ${h*.12} -7 ${h*.21}" fill="#55775a"/>`+box(x-5,h*.8,10,h*.08,'#a5613f')).join('');
  }
  const haze=[.06,.35,.1,.14];
  const alpha=(type,gt)=>(haze[type]??.06)+(1-(haze[type]??.06))*(1-gt/100);
  // Backdrop and tint opacity for one pane. An open leaf squeezes its contents, so
  // the backdrop is sampled across the pane's true position in the opening.
  function through(d) {
    const g=geometry(d);
    if(!g.s.gt)return null;
    const back=scene(g), travel=travelOf(g);
    return (x,y,w,h,type,leaf)=>{
      let a=x,b=w;
      const l=g.leaves[leaf];
      if(l?.moves&&travel) {
        if(g.sliding)a=x-l.sign*l.size*travel/100;
        else {
          const c=Math.cos(rad(travel)),map=v=>l.hinge+(v-l.hinge)*c+l.sign*(g.dir===0||travel>90?g.thick*Math.sin(rad(travel)):0);
          a=Math.min(map(x),map(x+w));b=Math.max(.1,Math.abs(w*c));
        }
      }
      return {s:`<svg x="${nr(x)}" y="${nr(y)}" width="${nr(w)}" height="${nr(h)}" viewBox="${nr(a)} ${nr(y)} ${nr(b)} ${nr(h)}" preserveAspectRatio="none" overflow="hidden" data-glass="${g.s.gt}">${back}</svg>`,
        a:Math.round(alpha(type||0,g.s.gt)*255).toString(16).padStart(2,'0')};
    };
  }

  // Orthographic front view of open leaves. Null keeps the closed drawing untouched.
  function elevation(d) {
    const g=geometry(d), travel=travelOf(g);
    if(!travel)return null;
    const {w,h,thick}=g, away=g.dir===0, c=Math.cos(rad(travel)), q=Math.sin(rad(travel))*thick;
    const spans=g.leaves.filter(l=>l.moves&&!away).map(l=>g.sliding
      ? [l.hinge-l.sign*l.size*travel/100,l.hinge+l.sign*l.size*(1-travel/100)]
      : [l.hinge+l.sign*Math.min(0,l.size*c),l.hinge+l.sign*Math.max(q,l.size*c+q)]).flat();
    const min=Math.min(g.left,...spans), max=Math.max(g.right,...spans), middle=(g.left+g.right)/2;
    return {away,min,fit:250/Math.max(middle-min,max-middle),
      behind:`<svg x="0" y="0" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" overflow="hidden">${scene(g)}</svg>`,
      compose(fixed,parts,hardware,wood) {
        let out=fixed;
        for(const l of g.leaves) {
          const body=parts[l.i]+(l.active?hardware:'');
          if(!l.moves){out+=body;continue}
          if(g.sliding) {
            const moved=`<g data-leaf="${l.i}" transform="translate(${nr(-l.sign*l.size*travel/100)} 0)">${body}</g>`;
            const end=l.hinge-l.sign*l.size;
            out+=away?`<svg x="0" y="0" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" overflow="hidden">${moved}</svg>`
              :box(Math.min(l.hinge,end),-g.frame-3,l.size,4,INK)+moved;
            continue;
          }
          const edge=(from,to)=>box(Math.min(from,to),1,Math.abs(to-from),h-2,wood,INK,.7)+box(Math.min(from,to),1,Math.abs(to-from),h-2,'#00000059');
          const X=v=>l.hinge+l.sign*v, shift=away||travel>90?q:0;
          const shown=Math.abs(c)>.012&&(!away||travel<90);
          if(shown)out+=`<g data-leaf="${l.i}" transform="matrix(${nr4(c)} 0 0 1 ${nr4(l.hinge*(1-c)+l.sign*shift)} 0)">${body}${box(Math.min(l.hinge,l.hinge+l.sign*l.size)+1,1,l.size-2,h-2,'#000',"none",0,`fill-opacity="${nr(.26*Math.sin(rad(travel)))}"`)}</g>`;
          out+=away?edge(X(0),X(q)):edge(X(l.size*c),X(l.size*c+q));
        }
        return out+(away?'':parts[2]);
      }};
  }
  const nr4=n=>+n.toFixed(4);

  // Where a strip of a leaf, given in closed-door coordinates, is seen from the
  // front. Behind the wall only the hinge edge stays visible. Null when closed.
  function span(d,leaf,x,width) {
    const g=geometry(d), travel=travelOf(g), l=g.leaves[leaf];
    if(!travel||!l?.moves)return null;
    if(g.sliding) {
      const from=x-l.sign*l.size*travel/100;
      if(g.dir)return [from,width];
      const a=Math.max(0,Math.min(g.w,from)),b=Math.max(0,Math.min(g.w,from+width));
      return [a,b-a];
    }
    const c=Math.cos(rad(travel)), q=g.thick*Math.sin(rad(travel));
    const ends=g.dir===0&&travel>=90?[l.hinge,l.hinge+l.sign*q]
      :[x,x+width].map(v=>l.hinge+(v-l.hinge)*c+l.sign*(g.dir===0||travel>90?q:0));
    return [Math.min(...ends),Math.abs(ends[1]-ends[0])];
  }

  // Transforms for the 3D leaves. The model front faces +z, which is outside.
  function pose(d) {
    const g=geometry(d), travel=travelOf(g), sign=g.dir?1:-1;
    if(!travel)return null;
    const moving=g.leaves.filter(l=>l.moves);
    // Seen from the usual right-hand camera, these single leaves would be edge-on.
    return {sliding:g.sliding,out:!!g.dir,fromLeft:!g.sliding&&moving.length===1&&(moving[0].sign<0)===!g.dir,active:g.active,leaves:g.leaves.map(l=>!l.moves?null:g.sliding
      ? {hinge:0,z:0,turn:0,x:-l.sign*l.size*travel/100,dz:g.dir?11:-12}
      : {hinge:l.hinge,z:g.dir?6:0,turn:-sign*l.sign*rad(travel),x:0,dz:0})};
  }

  function names(d) {
    const g=geometry(d);
    const right=t('الجدار الجانبي الأيمن','right side wall'),left=t('الجدار الجانبي الأيسر','left side wall');
    return {g,item:t('العائق','obstacle'),left,right,reveal:t('حافة الجدار','wall reveal')};
  }
  const direction=(g)=>g.sliding
    ? (g.dir?t('سحّاب على الوجه الخارجي','Sliding on the outside face'):t('سحّاب على الوجه الداخلي','Sliding on the inside face'))
    : g.outside?(g.dir?t('إلى الخارج','Outward'):t('إلى الداخل','Inward'))
      : (g.dir?t('إلى خارج الغرفة','Out of the room'):t('إلى داخل الغرفة','Into the room'));
  function summary(d) {
    if(!d?.kind?.endsWith?.('door'))return [];
    const g=geometry(d), {s}=g, out=[], travel=travelOf(g), bad=collisions(d,g), n=names(d);
    if(['dir','angle','slide','both','seat','wall','gapL','gapR','ow'].some(key=>s[key])) {
      const hand=g.sliding?[t('تنزلق يمينًا','slides right'),t('تنزلق يسارًا','slides left')]
        :g.n===1?[t('المفصلات يمينًا','hinged right'),t('المفصلات يسارًا','hinged left')]
        :[t('الضلفة النشطة يمينًا','active leaf right'),t('الضلفة النشطة يسارًا','active leaf left')];
      out.push(t('اتجاه الفتح','Opening direction')+': '+direction(g)+' · '+(g.sliding&&g.both&&g.n>1?t('ضلفتان','two leaves')
        :hand[d.side]+t(' عند النظر من الخارج',' seen from outside')));
      if(travel) {
        const clear=clearOpening(d,g);
        out.push((g.sliding?t('مقدار الفتح','Open amount'):t('زاوية الفتح','Opening angle'))+': '+travel+(g.sliding?'%':'°'));
        out.push(t('عرض المرور الصافي','Clear opening')+`: ${clear.cm} cm`+(bad.length?t(' قبل التعارض',' before contact'):''));
      }
      for(const b of bad)out.push(t('تعارض في الفتح','Opening conflict')+': '+t('يتوقف عند ','stops at ')+b.max+(g.sliding?'%':'°')+' · '+n[b.with]);
    }
    if(s.wall!==undefined)out.push(t('سمك الجدار','Wall thickness')+`: ${s.wall} cm`);
    if(s.gw&&d.look!==8) {
      out.push(t('الأخاديد','Grooves')+': '+t('عرض ','width ')+s.gw+' mm · '+t('عمق ','depth ')+s.gd+' mm'
        +(spaced(d.look)?' · '+t('تباعد ','spacing ')+(s.gs||pitch(d.look,leafWidth(d)))+' mm':''));
    }
    if(s.gt&&hasGlass(d))out.push(t('شفافية الزجاج','Glass transparency')+`: ${s.gt}%`);
    return out;
  }

  // ---- controls ----------------------------------------------------------
  const design=()=>window.ksOther;
  const state=()=>sanitize(design()?.swing18);
  const opened=new Set(['swing']);
  let ui=null, before=null;
  const set=(changes,keep)=>{
    if(!keep)before=null;
    const next={...state(),...changes};
    for(const key in next)if(next[key]==null)delete next[key];
    window.swingDoor18?.(sanitize(next));
  };
  const el=(tag,parent,cls,content)=>{
    const e=document.createElement(tag);
    if(cls)e.className=cls;
    if(content!=null)e.textContent=content;
    parent.append(e);
    return e;
  };
  let serial=0;
  function mount(host) {
    host.replaceChildren();host.classList.add('doors18');
    const syncs=[], onSync=fn=>syncs.push(fn);
    ui={host,syncs};
    const segment=(parent,label,items,value,pick)=>{
      const group=el('div',parent,'seg18');
      group.setAttribute('role','group');group.setAttribute('aria-label',label());
      const caption=el('span',group,'cap18'), row=el('div',group);
      const buttons=items.map((name,i)=>{
        const b=el('button',row);b.type='button';b.onclick=()=>pick(i);
        return [b,name];
      });
      onSync(()=>{
        const v=value();
        caption.textContent=label();group.setAttribute('aria-label',label());
        buttons.forEach(([b,name],i)=>{b.textContent=name();b.setAttribute('aria-pressed',String(v===i))});
      });
      return group;
    };
    // Bounds are enforced here, not by HTML validity, so a half-typed number never
    // marks the whole native form invalid.
    const number=(parent,label,key,{slider=false,unit='cm',step=1,fallback=()=>null,write}={})=>{
      const field=el('div',parent,slider?'num18 wide18':'num18'), id='door18-'+(++serial), [min,max]=range[key];
      const name=el('label',field);name.htmlFor=id;
      const row=el('div',field), bar=slider?el('input',row):null, input=el('input',row);
      input.id=id;input.type='number';input.step=step;input.inputMode=min<0?'text':step<1?'decimal':'numeric';
      const suffix=el('span',row,null,unit);suffix.dir='ltr';
      const save=write||(v=>set({[key]:v}));
      const clamp=v=>Math.max(min,Math.min(max,v));
      input.oninput=()=>{const v=input.valueAsNumber;if(Number.isFinite(v)&&v>=min&&v<=max)save(v)};
      // Blur, not change: typing a value and deleting it again fires no change event.
      input.onblur=()=>{
        if(input.value===String(shown()))return;
        const v=input.valueAsNumber;
        save(Number.isFinite(v)?clamp(v):null);
        input.value=shown();
      };
      input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();input.blur()}};
      if(bar) {
        bar.type='range';bar.min=min;bar.max=max;bar.step=step;
        bar.oninput=()=>save(+bar.value);
      }
      const shown=()=>state()[key]??fallback()??'';
      onSync(()=>{
        const caption=label(), v=shown();
        name.textContent=caption;
        if(input!==document.activeElement&&input.value!==String(v))input.value=v;
        if(bar) {
          bar.setAttribute('aria-label',caption);
          bar.setAttribute('aria-valuetext',v+' '+unit);
          if(+bar.value!==+v)bar.value=v;
        }
      });
      return {field,input,bar};
    };
    const fold=(id,title)=>{
      const box=el('details',host,'fold18');
      box.open=opened.has(id);
      box.ontoggle=()=>box.open?opened.add(id):opened.delete(id);
      el('summary',box,null,title);
      return el('div',box,'body18');
    };
    const G=()=>geometry(design());

    segment(host,()=>t('طريقة العرض','View'),[()=>t('الواجهة','Front'),()=>t('المسقط العلوي','Top view')],
      ()=>document.querySelector('#atelier')?.classList.contains('orbitOn')?-1:+!!design().plan,i=>window.doorPlan18(!!i));

    const swing=fold('swing',t('حركة الباب','Door movement'));
    segment(swing,()=>G().sliding?t('جهة السحب (من الخارج)','Slides towards (from outside)'):t('جهة المفصلات (من الخارج)','Hinge side (from outside)'),
      [()=>t('يمين','Right'),()=>t('يسار','Left')],()=>design().side,i=>{
        const native=document.querySelector('#controls4 [name=side]');
        native.value=i;native.dispatchEvent(new Event('input',{bubbles:true}));
      });
    segment(swing,()=>G().sliding?t('وجه تركيب المجرى','Track is on the'):t('اتجاه الفتح','Opening direction'),
      [()=>G().sliding?t('الوجه الداخلي','Inside face'):G().outside?t('إلى الداخل','Inward'):t('إلى داخل الغرفة','Into the room'),
        ()=>G().sliding?t('الوجه الخارجي','Outside face'):G().outside?t('إلى الخارج','Outward'):t('إلى خارج الغرفة','Out of the room')],
      ()=>G().dir,i=>set({dir:i}));
    const angle=number(swing,()=>t('زاوية الفتح (0–120)','Opening angle (0–120)'),'angle',{slider:true,unit:'°',fallback:()=>0});
    const slide=number(swing,()=>t('مقدار الفتح (0–100)','Open amount (0–100)'),'slide',{slider:true,unit:'%',fallback:()=>0});
    const second=segment(swing,()=>t('الضلفة الثانية','Second leaf'),[()=>t('مغلقة','Closed'),()=>t('تفتح معها','Opens too')],()=>+G().both,i=>set({both:i}));
    const result=el('div',swing,'result18');result.setAttribute('role','status');
    const wall=number(swing,()=>t('سمك الجدار (8–60)','Wall thickness (8–60)'),'wall');
    const seat=segment(swing,()=>t('موضع الحلق في الجدار','Frame position in the wall'),
      [()=>t('جهة الفتح','Swing side'),()=>t('الوسط','Centre'),()=>t('الجهة الأخرى','Far side')],()=>G().s.seat||0,i=>set({seat:i}));

    const around=fold('around',t('محيط الباب (اختياري)','Surroundings (optional)'));
    segment(around,()=>t('الجدران والعائق','Walls and obstacle are'),[()=>t('في الداخل','Inside'),()=>t('في الخارج','Outside')],()=>G().s.where||0,i=>set({where:i}));
    const role=right=>{
      const g=G(), hinged=g.n!==1||(design().side?!right:right);
      return g.sliding?(hinged?t('جهة السحب','slide side'):t('جهة المقبض','handle side')):hinged?t('جهة المفصلات','hinge side'):t('جهة القفل','latch side');
    };
    const pair=el('div',around,'pair18');
    const wallR=number(pair,()=>t('إلى الجدار الأيمن · ','To the right wall · ')+role(true),'gapR');
    const wallL=number(pair,()=>t('إلى الجدار الأيسر · ','To the left wall · ')+role(false),'gapL');
    for(const f of [wallR,wallL])f.input.placeholder=t('بدون','None');
    el('small',around,null,t('تُقاس من الحافة الخارجية للحلق. اتركها فارغة إن لم يوجد جدار قريب.','Measured from the outer edge of the frame. Leave empty if no wall is near.'));
    const toggle=el('button',around,'line18');toggle.type='button';
    toggle.onclick=()=>{
      const g=G();
      set(g.s.ow?{ow:null,od:null,ox:null,oy:null}:{ow:60,od:40,ox:Math.round(design().side?g.left-70:g.right+10),oy:0});
    };
    const item=el('div',around,'pair18');
    number(item,()=>t('عرض العائق','Obstacle width'),'ow');
    number(item,()=>t('عمقه','Depth'),'od');
    number(item,()=>t('بُعده الأفقي','Horizontal position'),'ox');
    number(item,()=>t('بُعده عن الجدار','Distance from wall'),'oy');
    const origin=el('small',around,null,t('البُعد الأفقي من الحافة اليسرى للباب إلى الحافة اليسرى للعائق، والسالب إلى اليسار.','Horizontal position runs from the left edge of the door to the left edge of the obstacle; negative is further left.'));

    const cut=fold('grooves',t('الأخاديد','Grooves'));
    const enable=el('label',cut,'check18'), check=el('input',enable);check.type='checkbox';
    el('span',enable,null,t('تخصيص عرض الأخدود وعمقه','Set groove width and depth'));
    check.onchange=()=>set(check.checked?{gw:6,gd:3}:{gw:null,gd:null,gs:null});
    const sizes=el('div',cut,'body18');
    number(sizes,()=>t('عرض الأخدود (2–20)','Groove width (2–20)'),'gw',{slider:true,unit:'mm',step:.5});
    number(sizes,()=>t('عمق الأخدود (1–10)','Groove depth (1–10)'),'gd',{slider:true,unit:'mm',step:.5});
    const gap=number(sizes,()=>t('المسافة بين المراكز (10–500)','Centre spacing (10–500)'),'gs',{slider:true,unit:'mm',fallback:()=>pitch(design().look,leafWidth(design()))});
    const cutNote=el('small',cut);cutNote.setAttribute('role','status');

    const glazing=fold('glass',t('الزجاج','Glass'));
    const clear=number(glazing,()=>t('الشفافية (0–100)','Transparency (0–100)'),'gt',{slider:true,unit:'%',fallback:()=>0,write:v=>{
      set({gt:v});
      if(design().plan)window.doorPlan18(false);
    }});
    const glassNote=el('small',glazing);

    const basis=el('small',host,'basis18');
    const reset=el('button',host,'line18');reset.type='button';
    reset.onclick=()=>{
      if(before){const old=before;before=null;window.swingDoor18?.(old);return}
      before=state();window.swingDoor18?.({});
    };

    onSync(()=>{
      const d=design(), g=G(), {s}=g, bad=collisions(d,g), limit=maxAngle(d,g), c=clearOpening(d,g), n=names(d), unit=g.sliding?'%':'°';
      angle.field.hidden=seat.hidden=g.sliding;slide.field.hidden=!g.sliding;second.hidden=g.n===1;
      wall.input.placeholder=t(`${g.wall} مفترض`,`${g.wall} assumed`);
      item.hidden=origin.hidden=!s.ow;
      toggle.textContent=s.ow?t('إزالة العائق','Remove obstacle'):t('إضافة عائق (أثاث)','Add an obstacle (furniture)');
      const lines=[t('عرض المرور الصافي','Clear opening')+`: ${c.cm} cm`+(bad.length?t(' قبل التعارض',' before contact'):'')];
      if(g.sliding)lines.push(t('الجدار المطلوب بعد الحلق','Wall needed past the frame')+`: ${round(need18(g,g.leaves.find(l=>l.moves)))} cm`);
      if(limit.by)lines.push(t('أقصى فتح حر','Maximum free opening')+`: ${limit.max}${unit} · ${n[limit.by]}`);
      else lines.push(t('لا يوجد تعارض حتى ','No conflict up to ')+limit.max+unit);
      if(g.around.length&&!g.near)lines.push(t('المحيط في الجهة الأخرى من حركة الباب.','The surroundings are on the other side of the swing.'));
      const message=lines.join('\n');
      if(result.textContent!==message)result.textContent=message;
      result.classList.toggle('bad18',bad.length>0);
      const plain=d.look===8, on=!!s.gw;
      check.checked=on;check.disabled=plain;sizes.hidden=!on||plain;gap.field.hidden=!spaced(d.look);
      const deep=on&&s.gd>g.thick*10*SAFE+1e-6;
      cutNote.classList.toggle('bad18',deep&&!plain);
      const note=plain?t('الواجهة السادة بلا أخاديد. اختر نقشًا من الخامات.','A plain front has no grooves. Choose a pattern under Finish.')
        :deep?t(`العمق ${s.gd} مم يتجاوز ${round(g.thick*10*SAFE)} مم، وهو خُمس سمك الضلفة المعتمد هنا كحد تخطيطي.`,`${s.gd} mm is deeper than ${round(g.thick*10*SAFE)} mm, one fifth of the leaf thickness, used here as the planning limit.`)
        :on?t('يظهر المقطع بالمليمتر في المسقط العلوي.','The section in millimetres is shown in the top view.')
        :t('بدون تخصيص يبقى الرسم الأصلي للنقش.','Without this, the pattern keeps its standard drawing.');
      if(cutNote.textContent!==note)cutNote.textContent=note;
      const glass=hasGlass(d);
      clear.bar.disabled=clear.input.disabled=!glass;
      glassNote.textContent=glass?t('0% زجاج معتم، و100% أوضح رؤية لنوع الزجاج المختار.','0% is opaque; 100% is the clearest view for the chosen glass.')
        :g.outside?t('أضف جزءًا جانبيًا أو علويًا من التجهيزات أولًا.','Add a sidelight or fanlight under Fittings first.'):t('أضف زجاجًا من التجهيزات أولًا.','Add glass under Fittings first.');
      basis.textContent=t('للتخطيط: ','For planning: ')+[
        t(`سمك الضلفة ${g.thick} سم من التجهيزات`,`leaf ${g.thick} cm thick, from Fittings`),
        t(`بروز المقبض ${HANDLE} سم`,`handle projects ${HANDLE} cm`),
        g.sliding?t(`خلوص ${GAP} سم خلف الضلفة و${SPARE} سم في نهاية المجرى`,`${GAP} cm behind the leaf and ${SPARE} cm at the end of the track`):t(`عمق الحلق ${g.depth} سم`,`frame ${g.depth} cm deep`),
        t('العرض الصافي لا يخصم مصدّ الحلق والمقبض. تُراجع في الموقع.','clear width does not deduct frame stops or handles. Check on site.')
      ].join(t('، ',', '));
      reset.textContent=before?t('التراجع عن إعادة الضبط','Undo reset'):t('إعادة ضبط الفتح والأخاديد والزجاج','Reset swing, grooves and glass');
      reset.disabled=!before&&!Object.keys(s).length;
    });
  }
  function sync() {
    if(!ui||!ui.host.isConnected||!design()?.kind?.endsWith('door'))return;
    ui.syncs.forEach(fn=>fn());
  }
  return {mount,sync,summary,sanitize,geometry,clearOpening,collisions,maxAngle,shapes,overlaps,leavesOf,hasGlass,
    plan,elevation,through,grooves,span,pose,alpha,pitch,need:need18};
})();
