// The drawing uses centimetres. Keep paint independent of the priced substrate.
window.StudioFinish = (() => {
  const palette = [
    ['#faf9f5', 'أبيض ثلجي', 'Snow'], ['#f4eddd', 'عاجي', 'Ivory'],
    ['#e4d4b9', 'كتان', 'Linen'], ['#c5ad90', 'رملي', 'Sand'],
    ['#a4948b', 'تاوب', 'Taupe'], ['#72554c', 'كاكاو', 'Cocoa'],
    ['#d8dcda', 'ضبابي', 'Mist'], ['#a1a7aa', 'رمادي حجري', 'Stone'],
    ['#616b70', 'أردوازي', 'Slate'], ['#35393b', 'فحمي', 'Charcoal'],
    ['#191b1c', 'أسود', 'Black'], ['#253852', 'كحلي', 'Navy'],
    ['#aec4d0', 'أزرق هادئ', 'Powder blue'], ['#58768a', 'أزرق دخاني', 'Denim'],
    ['#23545a', 'بترولي', 'Petrol'], ['#a2b19c', 'مريمي', 'Sage'],
    ['#6e7551', 'زيتوني', 'Olive'], ['#21493e', 'أخضر غابة', 'Forest'],
    ['#e4c4be', 'وردي غباري', 'Dusty rose'], ['#b96950', 'طيني', 'Clay'],
    ['#843b43', 'عنابي', 'Burgundy'], ['#bb8947', 'مغرة', 'Ochre'],
    ['#b6a9be', 'خزامى', 'Lavender'], ['#554055', 'برقوقي', 'Plum']
  ];
  // RGB syntax also avoids the legacy texture lookup when an exact wood HEX is picked.
  const valid = c => typeof c === 'string' && /^#[a-f0-9]{6}$/i.test(c);
  const paint = (c, fallback) => valid(c)
    ? `rgb(${c.slice(1).match(/../g).map(n => parseInt(n, 16)).join(',')})` : fallback;
  const ink = '#332e2a';
  const metal = ['#c5ced0', '#242629', '#b87a47', '#edc36a'];
  const glass = ['#b8d2d6', '#e3e9e6', '#8ba3a1', '#a69887'];
  const rect = (x,y,w,h,c,stroke='none',sw=1,r=0) => w>0 && h>0
    ? `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${c}" stroke="${stroke}" stroke-width="${sw}"/>` : '';
  const path = (d,c,b=1,fill='none') => `<path d="${d}" stroke="${c}" stroke-width="${b}" stroke-linecap="round" fill="${fill}"/>`;
  const circle = (x,y,r,c,border=ink) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" stroke="${border}" stroke-width=".7"/>`;
  function pane(x,y,w,h,type=0) {
    let s = rect(x,y,w,h,glass[type],ink,1.6);
    if (type===2) {
      const rows = Math.max(1,Math.round(h/w));
      for (let j=0;j<rows;j++) {
        const a = h/rows;
        s += path(`M${x+w/2} ${y+j*a}l${w/2} ${a/2}l${-w/2} ${a/2}l${-w/2} ${-a/2}Z`,ink,.9);
      }
    } else if (type!==1) {
      for (const f of [.32,.4]) s += path(`M${x+w*.14} ${y+h*f}l${w*.72} ${-Math.min(w*.55,h*.23)}`,'#ffffff99',1.5);
    }
    return s;
  }
  function door(d, leaves, panel) {
    const {w,h,side,metal:finish,look,type,custom16:o={}} = d;
    const outside = d.kind==='exterior-door';
    const f = (outside?8:6)+2*(o.frame||0);
    const extra = outside && o.side ? Math.min(w*.24,36)+f : 0;
    const l = o.side===2 ? extra : 0, r=extra;
    const top = outside && o.top ? Math.min(h*.18,50) : 0;
    const width=w+l+r+2*f, height=h+f+top;
    const scale=Math.min(472/width,318/height);
    const wood=paint(o.paint,Doors.woods[d.tone][2]);
    const frame=paint(o.trim,wood), hardware=['#e5b85f','#222324','#d0d5d8'][finish];
    const a=leaves===1?w:leaves===2?w/2:side?w*2/3:w/3;
    const x=leaves===1?(side?w-10:10):a+(side?-9:9), y=h-100-(o.handleH||0)*5;
    const left=-l-f, right=w+r+f, head=-top-f;
    let s=`<g transform="translate(${320-(width/2+left)*scale} ${224-(height/2+head)*scale}) scale(${scale})">`;
    const dim=(x,y,n)=>`<text x="${x}" y="${y}" text-anchor="middle" direction="ltr" font-family="Arial" font-size="${14/scale}" fill="${ink}">${n} cm</text>`;
    const bar=head-14/scale, vert=left-12/scale;
    s+=path(`M0 ${bar}h${w}M0 ${bar-4}v8M${w} ${bar-4}v8M${vert} 0v${h}M${vert-4} 0h8M${vert-4} ${h}h8`,ink,.8)
      + dim(w/2,bar-9/scale,w)+dim(vert-29/scale,h/2,h);
    if (top) {
      if (o.top===2) {
        const mid=(left+right)/2;
        s+=path(`M${left} ${-f}a${width/2} ${top} 0 0 1 ${width} 0Z`,ink,1,frame)
          +path(`M${left+f} ${-f}a${width/2-f} ${top-f} 0 0 1 ${width-2*f} 0Z`,ink,1,glass[o.glassType||0]);
        for(const angle of [-1,0,1]) s+=path(`M${mid} ${-f}L${mid+Math.sin(angle)*(width/2-f)} ${-f-Math.cos(angle)*(top-f)}`,frame,3);
      } else s+=rect(left,head,width,top,frame,ink)+pane(left+f,head+f,width-2*f,top-f,o.glassType);
    }
    s+=rect(left,-f,width,h+f,frame,ink)+rect(0,0,w,h,ink);
    if(r) s+=pane(w+f,0,r-f,h-f,o.glassType);
    if(l) s+=pane(-l,0,l-f,h-f,o.glassType);
    for (const [u,b] of [[0,a],[a,w-a]]) {
      if(!b) continue;
      s+=panel(u+1,1,b-2,h-2,wood,look);
      if(o.glass) {
        const gw=o.glass===1?b*.21:b*.65;
        s+=pane(u+(b-gw)/2,h*.1,gw,h*(o.glass===1?.8:.41),o.tint===2?3:o.tint);
      }
      if(!type && o.hinge!==1) {
        const hinge=leaves===1?(side?0:w):u? w:0;
        if(outside && o.hinge===2) {
          const pivot=hinge===0?12:w-12;
          for(const y of [0,h-3]) s+=rect(pivot-4,y,8,3,hardware,ink,.6);
        } else for (const p of [.1,.5,.9]) {
          s+=rect(hinge-1.4,h*p,2.8,8,hardware,ink,.55,1);
          if(o.hinge===2) s+=rect(hinge-2,h*p+2,4,4,ink);
        }
      }
    }
    if(type) s+=rect(-f,-f-3,w+2*f,4,ink);
    if(o.closer===1) s+=rect(6,4,23,5,hardware,ink)+path('M8 5L24 -2H36',ink,2);
    if(outside && o.threshold!==2) s+=rect(-f,h-2,w+2*f,3,o.threshold?'#afb5b8':frame,ink);
    if(o.seal) s+=path(`M2 ${h}V2H${w-2}V${h}${o.seal===2?'H2':''}`,'#181715',1.8);
    const mid=leaves===1?w/2:side?a/2:a+(w-a)/2;
    if(o.viewer) s+=o.viewer===1?circle(mid,h-155,2.7,hardware):rect(mid-6,h-161,12,10,ink,'#aaa',1,2)+circle(mid,h-156,3,'#709398');
    if(o.mail) s+=rect(mid-15,h-65,30,8,hardware,ink,1,1)+rect(mid-13,h-63,26,3,ink);
    const handle=outside?[2,0,3][o.handleType||0]:o.handleType??(type?2:0);
    const lockX=handle>=2?x+(side?6:-6):x;
    if(outside && o.lock===2) {
      s+=rect(lockX-3,y-24,6,38,'#171b20','#98948e',1,2);
      for (let j=0;j<9;j++) s+=circle(lockX-1.6+j%3*1.6,y-21+Math.floor(j/3)*3,.55,'#eee','none');
    } else if (outside || o.lock!==2) {
      if(o.lock===1) s+=rect(lockX-2.7,y-6,5.4,outside?27:19,hardware,ink,.8,1);
      s+=circle(lockX,y+10,2.6,hardware)+rect(lockX-.8,y+9,1.6,3,ink);
    }
    if(handle<2) s+=circle(x,y,handle?4:3,hardware)
      +(handle?'':rect(x-(side?14:0),y-1.6,14,3.2,hardware,ink,.6,1));
    else {
      const b=handle===3?h*.68:68;
      s+=rect(x-2,handle===3?h*.16:y-34,4,b,hardware,ink,.8,1);
    }
    return s+path(`M${left-6} ${h+1}H${right+6}`,ink)+'</g>';
  }

  function planUnit(x,u,t,m,o,d) {
    let s='';
    if(m.b===6 && d) return Tall18.plan(x,u,t,m,m.skin?paint(o.upperPaint,Mat6.woods[d.upper][2]):paint(o.paint,Mat6.woods[d.tone][2]));
    if(m.b===2 && o.sink!==2) {
      const n=o.sink===1?2:1, size=(u-8)/n;
      for(let i=0;i<n;i++) s+=rect(x+4+i*size,7,size-1,t-12,'#aebbbf',ink,.8,3)+circle(x+4+(i+.5)*size,t*.52,2,ink);
      s+=rect(x+u/2-1.5,2,3,14,metal[o.tap||0],ink);
    }
    if(m.b===3) {
      const model=d||{custom16:o};
      if(!Cook18.hob(model,m)) return Cook18.plan(model,m,x,u,t);
      s+=rect(x+3,4,u-6,t-8,o.hob?'#212529':'#696762',ink,1,2);
      for(const a of [.3,.7]) for(const b of [.3,.7]) {
        const px=x+u*a,py=t*b;
        s+=circle(px,py,5,'none',o.hob===1?'#fa7558':'#ddd');
        if(!o.hob) s+=path(`M${px-6} ${py}h12M${px} ${py-6}v12`,ink,2);
        if(o.hob===2) s+=circle(px,py,3,'none','#888');
      }
      s+=Cook18.plan(model,m,x,u,t);
    }
    return s;
  }

  function kitchen(d,run,w,panel,hit,label) {
    const {custom16:o={},h}=d;
    const base=paint(o.paint,Mat6.woods[d.tone][2]), upper=paint(o.upperPaint,Mat6.woods[d.upper][2]);
    const stone=Mat6.stones[d.stone][2], style=[-1,0,3][d.look];
    const toe=[8,10,12,15][o.plinthH??1], counter=2+(o.topThick??2), splash=[0,10,57][o.splash||0];
    const floor=h-toe, top=h-87-counter, a=h-148, b=87-toe;
    let x=0, overlay='', s=rect(0,0,w,h,paint(o.wall,'#e3dbcc'))+rect(0,floor,w,toe,[ink,base,'#adada9'][d.plinth]);
    if(splash) {
      s+=rect(0,top-splash,w,splash,stone);
      if(o.tile) {
        const pitch=o.tile===1?10:6;
        const grout=[1,5].includes(d.stone)?'#efe8d4ac':'#716760a8';
        for(let y=top-splash,i=0;y<top;y+=pitch,i++) {
          s+=path(`M0 ${y}h${w}`,grout,1);
          for(let j=i%2?pitch:2*pitch;j<w;j+=pitch*2) s+=path(`M${j} ${y}v${Math.min(pitch,top-y)}`,grout,1);
        }
      }
    }
    const light=['#ffe2a0','#f6fbff','#d2eeff'][o.ledTone||0];
    const pull=[ink,'#eec170','#cdd1d2'][d.pull];
    const tall=d.units[run].some(m=>m.b===6)&&window.Tall18;
    for(const [i,m] of d.units[run].entries()) {
      const u=m.w, cx=x+u/2;
      const handle=(y,x0=x,w0=u)=>!pull||o.handle===3?'':o.handle===1?circle(x0+w0/2,y,2.4,pull):
        o.handle===2?rect(x0+1,y-4,w0-2,3,pull):rect(x0+w0*.32,y,w0*.36,2.2,pull,ink,.35,.8);
      // One leaf wider than 60 cm sags on its hinges, so wide cabinets get a pair.
      const leaves=(y,b,color,at)=>(u>60?[x,cx]:[x]).map(left=>panel(left,y,u>60?u/2:u,b,color,style)+handle(at,left,u>60?u/2:u)).join('');
      const crown=color=>rect(x,0,u,o.cornice===2?9:5,color,ink)+(o.cornice===2?rect(x,3,u,2,'#0005'):'');
      if(m.u===0) s+=leaves(0,a,upper,a-7);
      if(m.u===1||m.u===2) {
        s+=rect(x,0,u,a,o.light===2?'#a88e68':'#50392d',ink);
        for(let j=1;j<4;j++) s+=rect(x,a*j/4,u,2,upper);
        if(m.u===1) s+=rect(x+2,2,u-4,a-4,['#9cc1c782','#e9f0eed9','#493d3999'][o.tint||0],upper,4)
          +path(`M${x+5} ${a*.65}L${x+u-4} ${a*.3}`,'#ffffff80',2)+handle(a-7);
        if(o.light===2) s+=rect(x+3,3,1.8,a-6,light)+rect(x+u-5,3,1.8,a-6,light);
      }
      if(m.u===4) {
        s+=Cook18.hoodFront(d,x,u,a,{upper,panel,style});
        if(o.cornice&&Cook18.boxed(d)) s+=crown(upper);
      }
      if(m.u<3) {
        if(o.cornice) s+=crown(upper);
        if(d.led) s+=rect(x,a,u,16,light+'4d')+rect(x,a,u,2.6,light);
      }
      if(m.b===6) {
        s+=Tall18.front(d,m,x,toe,{leaves,handle,panel,colours:[base,upper],style});
        if(o.cornice) s+=crown(m.skin?upper:base);
      } else if(Cook18.oven(d,m)) {
        const c=o.oven===2?'#b7bab9':'#292827';
        s+=rect(x+1,h-87,u-2,b,c,ink)+rect(x+6,h-70,u-12,42,'#414346',ink,1,2)+rect(x+5,h-77,u-10,3,'#adaca9');
        for(const f of [.22,.78]) s+=circle(x+u*f,h-82,2.4,'#b8bab9');
      } else if(m.b===4) s+=rect(x+1,h-87,u-2,b,'#999e9e',ink)+rect(x+1,h-86,u-2,11,ink)+rect(x+u*.25,h-72,u*.5,2,ink);
      else if(m.b===5) s+=rect(x+1,h-87,u-2,b,'#50392d')+rect(x,h-62,u,2,base)+rect(x,h-37,u,2,base);
      else {
        if(m.b && !Cook18.drawers(d,m)) s+=leaves(h-87,b,base,h-82);
        else {
          const n=m.b?2:m.drawers||3;
          s+=panel(x,h-87,u,b,base,style);
          for(let j=0;j<n;j++) {
            const y=h-87+j*b/n;
            if(j) s+=path(`M${x} ${y}h${u}`,ink);
            s+=handle(y+5);
          }
        }
      }
      if(m.b===2 && o.sink!==2) {
        const tap=metal[o.tap||0];
        const bowls=o.sink===1?2:1;
        for(let j=0;j<bowls;j++) s+=rect(x+3+j*(u-6)/bowls,top-4,(u-6)/bowls-1,4,'#9aa7a9',ink,.85,1);
        const pipe=`M${cx} ${top-2}v-17q0 -7 6 -7t6 7`;
        s+=path(pipe,ink,4.4)+path(pipe,tap,3.3);
      }
      if(Cook18.hob(d,m)) {
        s+=rect(x+2,top-3,u-4,3,ink);
        for(const f of [.25,.75]) s+=rect(x+u*f-5,top-5,10,2,[ink,'#cf5142','#637178'][o.hob||0]);
        s+=Cook18.slot(d,x,u,top);
      }
      overlay+=hit(i,x,u)+label(cx,u);
      x+=u;
    }
    // The worktop overhangs at the ends of the run and stops flush at a tall cabinet.
    for(const [from,length] of tall?tall.tops(d.units[run],w):[[0,w]]) {
      const l=from?0:1,r=from+length<w?0:1;
      s+=rect(from-2*l,top,length+2*(l+r),counter,stone,ink,.8,o.edge===1?counter/2:0);
      if(o.edge===2) s+=rect(from-l,top+counter/2,length+l+r,counter/2,'#0004');
    }
    return s+overlay;
  }
  return {palette, valid, paint, rect, path, circle, pane, door, kitchen, planUnit};
})();
