// Wardrobe bays: real widths, shelf and rail heights, storage capacity and openings.
// The first half is pure geometry in centimetres. Heights are measured from the floor.
window.Closet18=(()=>{
  const t=(ar,en)=>document.documentElement.lang==='en'?en:ar;
  const MIN=40,MAX=100,GAP=15,PLANK=2.5,TOP=3,RAIL_TOP=16,RAIL_GAP=50,RAIL_FLOOR=40;
  // Planning assumptions, all stated in the panel.
  const PER={long:5,short:5,folded:35,shoes:25,bags:35};
  const CLEAR={folded:30,shoes:16,bags:35};
  const HANG_DEPTH=50,FRONT=2,PULL=3,WIDE=60;
  const doors=()=>window.Leaves18;
  const USES=['long','short','folded','shoes','bags'];
  const FITS={long:[0],short:[0,2],folded:[1],shoes:[1],bags:[1]};
  const LENGTHS={lenLong:[150,110,200],lenShort:[100,60,130]};
  const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v));
  const sum=list=>list.reduce((a,b)=>a+b,0);
  const real=v=>typeof v==='number'&&Number.isFinite(v);
  const copy=v=>JSON.parse(JSON.stringify(v));

  // Run lengths and bay widths ------------------------------------------------
  function lengths(d) {
    const g=window.Corner9?.geom(d);
    return g?g.net:[d.w,d.w2,d.w3].slice(0,{L:2,U:3}[d.shape]||1);
  }
  // Whole widths in the given proportions that add up to the run exactly.
  function share(weights,net) {
    const n=weights.length;
    if(!n||!(net>0))return weights.map(()=>net/n);
    const lo=Math.min(MIN,Math.floor(net/n)),hi=Math.max(MAX,Math.ceil(net/n));
    const known=weights.filter(w=>real(w)&&w>0),mean=known.length?sum(known)/known.length:1;
    const want=weights.map(w=>real(w)&&w>0?w:mean),scale=net/sum(want);
    const goal=want.map(w=>clamp(w*scale,lo,hi)),out=goal.map(w=>clamp(Math.round(w),lo,hi));
    for(let rest=net-sum(out);Math.abs(rest)>=1;rest=net-sum(out)) {
      const step=Math.sign(rest);let pick=-1;
      for(let k=0;k<n;k++) {
        if(out[k]+step<lo||out[k]+step>hi)continue;
        if(pick<0||(goal[k]-out[k])*step>(goal[pick]-out[pick])*step)pick=k;
      }
      if(pick<0)break;
      out[pick]+=step;
    }
    out[n-1]+=net-sum(out);
    return out;
  }
  function widths(d,i,net=lengths(d)[i]) {
    const run=d.runs[i],n=run.length;
    if(run.some(b=>real(b.w18)))return share(run.map(b=>b.w18),net);
    const out=Array(n).fill(net/n);
    if(n>1)out[n-1]=net-sum(out.slice(0,-1));
    return out;
  }
  const whole=(d,i)=>d.runs[i].some(b=>real(b.w18))?widths(d,i):share(d.runs[i].map(()=>1),lengths(d)[i]);
  const store=(d,i,list)=>d.runs[i].forEach((b,j)=>{b.w18=list[j]});
  // Divider j stands between bay j-1 and bay j. Its value is the width on its left.
  function dividerRange(d,i,j) {
    const w=whole(d,i),pair=w[j-1]+w[j];
    return [Math.max(MIN,pair-MAX),Math.min(MAX,pair-MIN)];
  }
  function setDivider(d,i,j,value) {
    const w=whole(d,i),[lo,hi]=dividerRange(d,i,j),pair=w[j-1]+w[j];
    if(lo>hi)return;
    w[j-1]=clamp(Math.round(value),lo,hi);w[j]=pair-w[j-1];
    store(d,i,w);
  }
  function widthRange(d,i) {
    const net=lengths(d)[i],n=d.runs[i].length;
    return n===1?[net,net]:[Math.max(MIN,net-MAX*(n-1)),Math.min(MAX,net-MIN*(n-1))];
  }
  function setWidth(d,i,j,value) {
    const w=whole(d,i),n=w.length,[lo,hi]=widthRange(d,i);
    if(n===1||lo>hi)return;
    const next=j+1<n?j+1:j-1,size=clamp(Math.round(value),lo,hi),left=w[next]+w[j]-size;
    if(left>=MIN&&left<=MAX){w[j]=size;w[next]=left}
    else {
      const rest=share(w.filter((_,k)=>k!==j),lengths(d)[i]-size);
      rest.splice(j,0,size);w.splice(0,n,...rest);
    }
    store(d,i,w);
  }

  // Shelf and rail heights ----------------------------------------------------
  const toe=d=>[8,10,12][d.custom16?.plinthH||0]||8;
  // Top of the drawers and pull-outs, matching the space StudioFinish.storage keeps.
  function base(d,i,j,bay=d.runs[i][j]) {
    const o=d.custom16||{};
    let y=d.h-toe(d)-(bay.layout===2?0:bay.drawers)*15;
    if(!j) {
      if(o.shoes)y-=18;
      if(o.trouser)y-=27;
      if(o.accessory&&y>=52)y-=26;
    }
    return d.h-y;
  }
  function spaced(list,lo,hi,gap) {
    const n=list.length;
    lo=Math.ceil(lo);hi=Math.floor(hi);
    if(!n||!list.every(real)||lo+(n-1)*gap>hi)return null;
    const a=list.map(Math.round).sort((x,y)=>x-y);
    a.forEach((v,k)=>{a[k]=Math.max(v,k?a[k-1]+gap:lo)});
    for(let k=n-1;k>=0;k--)a[k]=Math.min(a[k],k<n-1?a[k+1]-gap:hi);
    return a;
  }
  const shelfBox=(d,i,j)=>[Math.ceil(base(d,i,j)+GAP),Math.floor(d.h-TOP-GAP)];
  // Keep the shelves the user placed when one is added or removed.
  function recount(list,n,lo,hi) {
    const a=list.filter(real).sort((x,y)=>x-y);
    while(a.length<n) {
      const all=[lo-GAP,...a,hi+GAP];let at=0;
      for(let k=1;k<all.length-1;k++)if(all[k+1]-all[k]>all[at+1]-all[at])at=k;
      a.splice(at,0,(all[at]+all[at+1])/2);
    }
    while(a.length>n) {
      const all=[lo-GAP,...a,hi+GAP];let at=0;
      for(let k=1;k<a.length;k++)if(all[k+2]-all[k]<all[at+2]-all[at])at=k;
      a.splice(at,1);
    }
    return a;
  }
  function shelves(d,i,j) {
    const bay=d.runs[i][j];
    if(bay.layout!==1||!Array.isArray(bay.shelf18))return null;
    const [lo,hi]=shelfBox(d,i,j);
    return spaced(recount(bay.shelf18,bay.shelves,lo,hi),lo,hi,GAP);
  }
  function shelfHeights(d,i,j) {
    const n=d.runs[i][j].shelves,bottom=d.h-base(d,i,j);
    return shelves(d,i,j)||Array.from({length:n},(_,k)=>d.h-4-(n-k)*(bottom-5)/(n+1));
  }
  const shelfRange=(d,i,j,k)=>{
    const [lo,hi]=shelfBox(d,i,j),a=spaced(shelfHeights(d,i,j),lo,hi,GAP);
    return a&&[k?a[k-1]+GAP:lo,k<a.length-1?a[k+1]-GAP:hi];
  };
  function setShelf(d,i,j,k,value) {
    const range=shelfRange(d,i,j,k);
    if(!range)return;
    const a=spaced(shelfHeights(d,i,j),...shelfBox(d,i,j),GAP);
    a[k]=clamp(Math.round(value),...range);
    d.runs[i][j].shelf18=a;
  }
  const railCount=bay=>bay.layout===1?0:bay.layout===2?2:1;
  const railBox=(d,i,j)=>[Math.ceil(base(d,i,j)+RAIL_FLOOR),d.h-RAIL_TOP];
  function rails(d,i,j) {
    const bay=d.runs[i][j],n=railCount(bay);
    if(!n||!Array.isArray(bay.rail18)||bay.rail18.length!==n)return null;
    return spaced(bay.rail18,...railBox(d,i,j),RAIL_GAP);
  }
  function railHeights(d,i,j) {
    const own=rails(d,i,j),n=railCount(d.runs[i][j]),bottom=d.h-base(d,i,j);
    if(own||!n)return own||[];
    if(n===1)return [d.h-Math.min(bottom-14,Math.max(RAIL_TOP,d.h-[160,180,200][d.custom16?.rail??1]))];
    const half=(bottom-6)/2;
    return [1,0].map(k=>d.h-(6+k*half+half*.22));
  }
  const railRange=(d,i,j,k)=>{
    const [lo,hi]=railBox(d,i,j),a=spaced(railHeights(d,i,j),lo,hi,RAIL_GAP);
    return a&&[k?a[k-1]+RAIL_GAP:lo,k<a.length-1?a[k+1]-RAIL_GAP:hi];
  };
  function setRail(d,i,j,k,value) {
    const range=railRange(d,i,j,k);
    if(!range)return;
    const a=spaced(railHeights(d,i,j),...railBox(d,i,j),RAIL_GAP);
    a[k]=clamp(Math.round(value),...range);
    d.runs[i][j].rail18=a;
  }

  // Capacity ------------------------------------------------------------------
  const garment=(d,use)=>{
    const key=use==='long'?'lenLong':'lenShort';
    return d.needs18?.[key]||LENGTHS[key][0];
  };
  // Free length below every rail, lowest rail first.
  function drops(d,i,j) {
    const own=rails(d,i,j),a=railHeights(d,i,j),floor=base(d,i,j);
    if(own)return a.map((h,k)=>k?h-a[k-1]-2:h-floor);
    return a.length===1?[a[0]-floor]:a.map(()=>(d.h-floor-6)/2*.78);
  }
  // Every surface that can carry things, with the clear height above it.
  function levels(d,i,j) {
    const a=shelfHeights(d,i,j),surfaces=[base(d,i,j),...a],tops=[...a.map(h=>h-PLANK),d.h-TOP];
    return surfaces.map((h,k)=>({h,gap:tops[k]-h}));
  }
  function useOf(d,i,j) {
    const bay=d.runs[i][j];
    if(bay.use18)return bay.use18;
    if(bay.layout===1)return 'folded';
    return bay.layout===0&&drops(d,i,j)[0]>=garment(d,'long')?'long':'short';
  }
  function rows(d,i,j) {
    const use=useOf(d,i,j);
    if(use==='long'||use==='short')return doors().depth(d,i,j)<HANG_DEPTH?0:drops(d,i,j).filter(v=>v>=garment(d,use)).length;
    return levels(d,i,j).filter(l=>l.gap>=CLEAR[use]).length;
  }
  const perRow=(use,w)=>Math.max(0,Math.floor((w-3)/PER[use]+1e-6));
  function capacity(d) {
    const total=Object.fromEntries(USES.map(u=>[u,0]));
    const bays=lengths(d).map((_,i)=>widths(d,i).map((w,j)=>{
      const use=useOf(d,i,j),count=rows(d,i,j)*perRow(use,w);
      total[use]+=count;
      const rack=!j&&d.custom16?.shoes?perRow('shoes',w):0;
      total.shoes+=rack;
      return {use,count,rack,tagged:!!d.runs[i][j].use18};
    }));
    return {bays,total};
  }
  function coverage(d) {
    const {total}=capacity(d);
    return USES.map(use=>{
      const need=d.needs18?.[use]||0;
      return {use,need,have:total[use],missing:Math.max(0,need-total[use])};
    });
  }

  // Layout suggestion ---------------------------------------------------------
  function arrange(d,i,j,use) {
    const floor=base(d,i,j,{layout:0,drawers:0}),reach=d.h-RAIL_TOP,len=garment(d,use);
    if(use==='long') {
      const drawers=clamp(Math.floor((reach-floor-len-3)/15),0,2);
      return {layout:0,drawers,shelves:4,use18:use,rail18:[Math.min(reach,Math.ceil(floor+drawers*15+len+3))]};
    }
    if(use==='short') {
      if(floor+2*len+6<=reach)
        return {layout:2,drawers:0,shelves:4,use18:use,rail18:[Math.ceil(floor+len+3),Math.ceil(floor+len+3)+len+3]};
      const drawers=clamp(Math.floor((reach-floor-len-3)/15),0,4);
      return {layout:0,drawers,shelves:4,use18:use,rail18:[Math.min(reach,Math.ceil(floor+drawers*15+len+3))]};
    }
    const drawers=use==='folded'&&d.h>=200?2:0,bottom=d.h-floor-drawers*15;
    return {layout:1,drawers,shelves:clamp(Math.floor((bottom-5)/(CLEAR[use]+PLANK))-1,1,10),use18:use};
  }
  // Presets keep their fixtures and only move rails to suit the garment length.
  function fitRails(d,i,j) {
    const bay=d.runs[i][j];
    if(bay.layout!==2||!bay.use18)return;
    const next=arrange(d,i,j,bay.use18);
    if(next.layout===2)bay.rail18=next.rail18;
  }
  function suggest(d) {
    const net=lengths(d),needs=USES.map(u=>d.needs18?.[u]||0);
    if(!sum(needs))return null;
    // Rows per use do not depend on width, so one lookup serves the whole search.
    const table=net.map((_,i)=>[0,1].map(j=>USES.map(use=>{
      const probe={...d,runs:d.runs.map(()=>[])};
      probe.runs[i]=[arrange(d,i,0,use),arrange(d,i,1,use)];
      return rows(probe,i,j);
    })));
    const racks=u=>u===3&&d.custom16?.shoes;
    const able=USES.map((_,u)=>needs[u]>0&&table.some(run=>run.some(r=>r[u]>0)));
    const useful=USES.map((_,u)=>u).filter(u=>able[u]);
    if(!useful.length)return {runs:null,missing:coverage(d).filter(r=>r.need)};
    const totals=plan=>{
      const have=needs.map(()=>0);
      plan.forEach((run,i)=>run.forEach((bay,j)=>{
        have[bay.u]+=table[i][j?1:0][bay.u]*perRow(USES[bay.u],bay.w);
        if(!j&&racks(3))have[3]+=perRow('shoes',bay.w);
      }));
      return have;
    };
    const score=plan=>{
      const have=totals(plan);let s=0;
      for(const u of useful)s+=1000*Math.min(1,have[u]/needs[u])+8*Math.min(1.5,have[u]/needs[u]);
      for(const run of plan) {
        const mean=sum(run.map(b=>b.w))/run.length;
        s-=2*run.length+sum(run.map(b=>Math.abs(b.w-mean)*.04+Math.max(0,50-b.w)*.1));
      }
      return s;
    };
    const tidy=plan=>plan.map(run=>[...run].sort((a,b)=>a.u-b.u));
    let plans=[[]];
    net.forEach(l=>{
      const next=[];
      const least=Math.max(1,Math.ceil(l/MAX)),most=Math.max(least,Math.min(10,Math.floor(l/MIN)));
      for(const plan of plans)for(let n=least;n<=most;n++)next.push([...plan,share(Array(n).fill(1),l).map(w=>({w,u:useful[0]}))]);
      plans=next;
    });
    const ranked=plans.map(plan=>{
      const have=needs.map(()=>0);
      for(const [i,run] of plan.entries())for(const [j,bay] of run.entries()) {
        const row=table[i][j?1:0],open=useful.filter(u=>row[u]);
        bay.u=(open.length?open:useful).reduce((a,b)=>have[b]/needs[b]<have[a]/needs[a]?b:a);
        have[bay.u]+=row[bay.u]*perRow(USES[bay.u],bay.w);
      }
      const done=tidy(plan);
      return [score(done),done];
    }).sort((a,b)=>b[0]-a[0]).slice(0,4);
    let best=ranked[0];
    for(let [value,plan] of ranked) {
      for(let round=0;round<60;round++) {
        let better=null;
        const attempt=change=>{
          const next=plan.map(run=>run.map(b=>({...b})));
          change(next);
          const done=tidy(next),s=score(done);
          if(s>(better?better[0]:value)+1e-6)better=[s,done];
        };
        plan.forEach((run,i)=>run.forEach((bay,j)=>{
          for(const u of useful)if(u!==bay.u)attempt(next=>{next[i][j].u=u});
          run.forEach((other,k)=>{
            if(k!==j)for(const step of [1,3,5,10,20])
              if(bay.w-step>=MIN&&other.w+step<=MAX)attempt(next=>{next[i][j].w-=step;next[i][k].w+=step});
          });
        }));
        if(!better)break;
        [value,plan]=better;
      }
      if(value>best[0])best=[value,plan];
    }
    const next=copy(d);
    best[1].forEach((run,i)=>{next.runs[i]=run.map((b,j)=>({...arrange(d,i,j,USES[b.u]),w18:b.w}))});
    return {runs:next.runs,missing:coverage(next).filter(r=>r.missing)};
  }

  // Opening space -------------------------------------------------------------
  // Run coordinates (along the run, out from the wall) to plan coordinates.
  function frame(d,i) {
    const g=window.Corner9?.geom(d),list=lengths(d);
    if(g) {
      if(!i)return (u,v)=>[(g.right?0:g.reserve)+u,v];
      return g.right?(u,v)=>[g.w-v,g.reserve+u]:(u,v)=>[v,g.b-u];
    }
    const off=list.length>1?d.depth:0;
    return [(u,v)=>[off+u,v],(u,v)=>[v,d.depth+list[1]-u],(u,v)=>[off+list[0]+d.depth-v,d.depth+u]][i];
  }
  const arc=(from,to)=>Array.from({length:10},(_,k)=>from+(to-from)*k/9);
  const pullOut=d=>d.depth-10;
  function openings(d) {
    const out=[];
    lengths(d).forEach((l,i)=>{
      const at=frame(d,i),wide=widths(d,i);
      doors().list(d,i).forEach((leaf,k)=>{
        if(leaf.type==='slide')return;
        const sign=leaf.left?1:-1,swing=arc(0,Math.PI/2).map(a=>at(leaf.hinge+sign*leaf.w*Math.cos(a),d.depth+leaf.w*Math.sin(a)));
        out.push({id:`leaf:${i}:${k}`,type:'leaf',run:i,index:k,w:leaf.w,at:leaf.hinge,poly:[at(leaf.hinge,d.depth),...swing]});
      });
      let u=0;
      d.runs[i].forEach((bay,j)=>{
        if(bay.layout!==2&&bay.drawers) {
          const a=u+2,b=u+wide[j]-2,v=d.depth+pullOut(d);
          out.push({id:`drawer:${i}:${j}`,type:'drawer',run:i,index:j,from:a,to:b,poly:[at(a,d.depth),at(b,d.depth),at(b,v),at(a,v)]});
        }
        u+=wide[j];
      });
    });
    const g=window.Corner9?.geom(d);
    if(g?.i===3) {
      const p=g.t+g.span,r=g.span*Math.SQRT2,flip=([x,y])=>[g.right?g.w-x:x,y];
      out.push({id:'corner',type:'leaf',run:-1,index:0,w:r,poly:[[p,g.t],...arc(Math.PI*.75,Math.PI*.25).map(a=>[p+r*Math.cos(a),g.t+r*Math.sin(a)])].map(flip)});
    }
    return out;
  }
  // Convex polygons overlap by more than half a centimetre.
  function overlap(a,b,slack=.5) {
    for(const poly of [a,b])for(let k=0;k<poly.length;k++) {
      const [x1,y1]=poly[k],[x2,y2]=poly[(k+1)%poly.length],len=Math.hypot(x2-x1,y2-y1);
      if(len<1e-6)continue;
      const side=list=>list.map(([x,y])=>(x*(y2-y1)-y*(x2-x1))/len),p=side(a),q=side(b);
      if(Math.max(...p)<Math.min(...q)+slack||Math.max(...q)<Math.min(...p)+slack)return false;
    }
    return true;
  }
  const clearRuns=d=>lengths(d).map((_,i)=>i).slice(0,d.shape==='U'?1:3);
  function collisions(d) {
    const net=lengths(d),shapes=openings(d),found=[];
    if(net.some(l=>!(l>0)))return found;
    const add=(level,code,data,marks)=>found.push({level,code,...data,marks});
    const swing=shapes.filter(s=>s.type==='leaf'),drawers=shapes.filter(s=>s.type==='drawer');
    // Closed fronts and pulls of another run stand in front of its cabinet.
    const reach=d.depth+FRONT+(d.handles===2?0:PULL);
    const bodies=net.map((l,i)=>{const at=frame(d,i);return [at(0,0),at(l,0),at(l,reach),at(0,reach)]});
    bodies.forEach((body,other)=>{
      for(const run of [-1,...net.keys()]) {
        const hit=swing.filter(s=>s.run===run&&run!==other&&overlap(s.poly,body));
        if(hit.length)add('hit','leaf-run',{run,other,items:hit.map(s=>s.index)},hit.map(s=>s.id));
      }
      for(const s of drawers)if(s.run!==other&&overlap(s.poly,body))add('hit','drawer-run',{run:s.run,bay:s.index,other},[s.id]);
    });
    for(const s of drawers) {
      const door=swing.find(l=>l.run===s.run&&l.at>s.from+1&&l.at<s.to-1);
      if(door)add('hit','drawer-hinge',{run:s.run,bay:s.index,leaf:door.index},[s.id,door.id]);
    }
    net.forEach((_,run)=>{for(const j of doors().blocked(d,run))add('hit','drawer-slide',{run,bay:j},[`drawer:${run}:${j}`])});
    swing.forEach((a,k)=>swing.slice(k+1).forEach(b=>{
      if(a.run!==b.run&&overlap(a.poly,b.poly))add('meet','leaf-leaf',{run:a.run,leaf:a.index,other:b.run,with:b.index},[a.id,b.id]);
    }));
    for(const run of net.keys()) {
      const wide=swing.filter(s=>s.run===run&&s.w>WIDE+.01);
      if(wide.length)add('note','wide',{run,size:wide[0].w},wide.map(s=>s.id));
    }
    if(d.clear18)for(const run of clearRuns(d)) {
      const far=swing.filter(s=>s.run===run&&s.w>d.clear18),out=drawers.filter(s=>s.run===run&&pullOut(d)>d.clear18);
      if(far.length)add('hit','clear-leaf',{run,need:Math.ceil(far[0].w),have:d.clear18},['clear:'+run]);
      if(out.length)add('hit','clear-drawer',{run,need:pullOut(d),have:d.clear18},['clear:'+run]);
    }
    return found;
  }
  function bounds(d) {
    const points=openings(d).flatMap(s=>s.poly);
    lengths(d).forEach((l,i)=>{
      const at=frame(d,i),v=d.depth+(d.clear18&&clearRuns(d).includes(i)?Math.min(d.clear18,200)+4:0);
      points.push(at(0,0),at(l,0),at(0,v),at(l,v));
    });
    const g=window.Corner9?.geom(d);
    if(g)points.push([0,0],[g.w,g.b]);
    const x=points.map(p=>p[0]),y=points.map(p=>p[1]);
    return [Math.min(...x),Math.min(...y),Math.max(...x),Math.max(...y)];
  }

  // Stored state --------------------------------------------------------------
  function sanitize(d) {
    const int=(v,lo,hi)=>real(v)&&v>=lo&&v<=hi?Math.round(v):undefined;
    const net=lengths(d),usable=net.every(l=>l>0);
    d.runs.forEach((run,i)=>{
      const live=usable&&i<net.length;
      run.forEach((bay,j)=>{
        for(const key of Object.keys(bay))if(!['layout','drawers','shelves','w18','shelf18','rail18','use18','doors18','slide18'].includes(key))delete bay[key];
        const set=(key,value)=>{if(value===undefined||value===null)delete bay[key];else bay[key]=value};
        set('w18',int(bay.w18,1,450));
        set('use18',FITS[bay.use18]&&Object.hasOwn(FITS,bay.use18)&&FITS[bay.use18].includes(bay.layout)?bay.use18:undefined);
        const heights=(key,on,read)=>{
          const list=bay[key];
          set(key,on&&Array.isArray(list)&&list.length<=10&&list.length&&list.every(real)?(live?read(d,i,j):list):undefined);
        };
        heights('shelf18',bay.layout===1,shelves);
        heights('rail18',bay.layout!==1,rails);
      });
      if(live&&run.some(b=>b.w18))store(d,i,widths(d,i,net[i]));
    });
    if(d.needs18&&typeof d.needs18==='object') {
      const next={};
      for(const use of USES){const n=int(d.needs18[use],1,500);if(n)next[use]=n}
      for(const [key,[usual,lo,hi]] of Object.entries(LENGTHS)){const n=int(d.needs18[key],lo,hi);if(n&&n!==usual)next[key]=n}
      if(Object.keys(next).length)d.needs18=next;else delete d.needs18;
    } else delete d.needs18;
    if(d.open18!==true)delete d.open18;
    if(!(d.clear18=int(d.clear18,10,600)))delete d.clear18;
    return d;
  }

  // Drawing -------------------------------------------------------------------
  const rect=(x,y,w,h,f,extra='')=>w>0&&h>0?`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f}" ${extra}/>`:'';
  const path=(p,f,extra='')=>`<path d="${p}" fill="${f}" ${extra}/>`;
  const line='stroke="#463a30" stroke-width=".6" stroke-linejoin="round"';
  const cloth=['#5d6a73','#c9a58c','#f0e8da','#7d5a5a','#8c9a86','#33414f'];
  function garments(d,use,u,z,y,end) {
    const len=Math.min(garment(d,use),end-y-1);
    if(len<20)return '';
    const n=clamp(Math.floor(z/13),2,7),step=z/n,sx=Math.min(1,step*1.5/32);
    let s='';
    for(let k=0;k<n;k++) {
      const color=cloth[(k*2+(use==='long'?1:0))%cloth.length],drop=len-(k%3)*3;
      const body=use==='long'
        ?`M-5 12L-13 16L-9 ${drop*.38}L-15 ${drop}Q0 ${drop+3} 15 ${drop}L9 ${drop*.38}L13 16L5 12Q0 17 -5 12Z`
        :`M-6 12L-15 17L-19 ${drop*.56}L-13 ${drop*.58}L-12 ${drop*.4}L-12 ${drop}H12L12 ${drop*.4}L13 ${drop*.58}L19 ${drop*.56}L15 17L6 12Q0 18 -6 12Z`;
      s+=`<g transform="translate(${u+(k+.5)*step} ${y}) scale(${sx} 1)">`+path('M0 1q4 1 2 4l-2 3M-14 16L0 8L14 16','none','stroke="#ddd0bd" stroke-width="1.4"')
        +path(body,color,line)+(use==='long'?path(`M-9 ${drop*.38}Q0 ${drop*.42} 9 ${drop*.38}M-3 ${drop*.5}L-6 ${drop-3}M4 ${drop*.5}L7 ${drop-3}`,'none','stroke="#0003" stroke-width="1"')
          :path(`M0 18V${drop-1}`,'none','stroke="#0003" stroke-width="1"'))+'</g>';
    }
    return s;
  }
  const things={
    shoes(x,y,w,gap,k) {
      const c=['#5b3b2a','#20242a','#b98a5d','#e9e3d6'][k%4],s=w/25;
      const shoe=at=>path(`M${at} ${y-1}v-7q3 2.5 5 1.5q2 4 6 4.2q1.2 .8 .5 1.3Z`,c,line);
      return `<g transform="translate(${x+w/2} 0) scale(${s} 1) translate(${-x-w/2} 0)">`+shoe(x+w/2-11.5)+shoe(x+w/2+.5)+'</g>';
    },
    bags(x,y,w,gap,k) {
      const c=['#a5583f','#2c3a45','#c7a06a','#6b6f58'][k%4],h=20-(k%2)*3,b=Math.min(28,w-4),l=x+(w-b)/2;
      return path(`M${l+b*.28} ${y-h}q0 -10 ${b*.22} -10q${b*.22} 0 ${b*.22} 10`,'none',`stroke="${c}" stroke-width="1.8"`)
        +path(`M${l+2} ${y-h}h${b-4}l2 ${h}h${-b}Z`,c,line)+path(`M${l+2} ${y-h}h${b-4}l-3 ${h*.42}h${10-b}Z`,'#0002')+rect(l+b/2-1.5,y-h*.62,3,3,'#e3c698');
    },
    folded(x,y,w,gap,k) {
      const b=Math.min(30,w-3),n=Math.min(5-(k%2),Math.floor((gap-3)/5));
      return Array.from({length:n},(_,r)=>rect(x+(w-b)/2+(r%2)*.8,y-(r+1)*5,b-(r%2)*1.6,4.6,['#e8d7bf','#8ea0a6','#af9382','#f1ece2','#6f7f74'][(r+k*2)%5],`rx="1.6" ${line}`)).join('');
    }
  };
  function items(d,i,j,u,z) {
    const use=d.runs[i][j].use18,draw=things[use],n=Math.floor(z/PER[use]+1e-6);
    if(!draw||!n)return '';
    return levels(d,i,j).filter(l=>l.gap>=CLEAR[use]).map((l,r)=>
      Array.from({length:n},(_,k)=>draw(u+k*z/n,d.h-l.h,z/n,l.gap,k+r)).join('')).join('');
  }
  const words=(x,y,label,size,extra='')=>`<text direction="ltr" text-anchor="middle" x="${x}" y="${y}" font-size="${size}" font-family="Arial" fill="#46382a" ${extra}>${label}</text>`;
  function pill(x,y,label,scale,dark) {
    const size=11/scale,w=(label.length*6.3+10)/scale,h=17/scale;
    return '<g class="pill18">'+rect(x-w/2,y-h/2,w,h,dark?'#342218':'#fffaf0',`rx="${h/2}" stroke="#342218" stroke-width="${.7/scale}"`)
      +`<text direction="ltr" text-anchor="middle" x="${x}" y="${y+size*.36}" font-size="${size}" font-family="Arial" fill="${dark?'#fff':'#342218'}">${label}</text></g>`;
  }
  // Dimensions of anything the customer placed by hand. These also reach the exports.
  function notes(d,i,scale,open) {
    const wide=widths(d,i);let x=0,s='';
    d.runs[i].forEach((bay,j)=>{
      if(bay.w18)s+=words(x+wide[j]/2,d.h+13/scale,wide[j],11/scale);
      const list=!open&&(shelves(d,i,j)||rails(d,i,j));
      if(list)for(const h of list)s+=pill(x+wide[j]-15/scale,d.h-h-(bay.layout===1?0:-1),String(h),scale*1.25);
      x+=wide[j];
    });
    return s;
  }
  function openLeaves(d,i,h,color) {
    const kinds=window.Fronts18?.list(d,i),o=d.custom16||{};
    return `<g pointer-events="none">`+window.StudioFinish.slides(d,i,h,color,doors().opened(d,i))+doors().list(d,i).map(({w,left,hinge,type},k)=>{
      if(type==='slide')return '';
      const glass=kinds?kinds[k]===2:d.door==='glass',s=left?1:-1,x=hinge+s*.8,far=hinge+s*w*.24,y=5;
      const shape=`M${x} 1L${far} ${1-y}V${h+y}L${x} ${h}Z`;
      const fill=glass?['#92b4be88','#e4ecebd9','#625449b8'][o.tint||0]:color;
      const pull=d.handles<2?rect(far-s*2.2-.9,h*.46,1.8,h*.2,['#eac47a','#201f1e'][d.handles]):'';
      return path(shape,fill,'stroke="#332d28" stroke-width="1.2" stroke-linejoin="round"')+(glass?'':path(shape,'#00000026'))
        +path(`M${far} ${1-y}V${h+y}`,'none','stroke="#fff9" stroke-width="1"')
        +[.14,.5,.86].map(f=>rect(hinge-(left?0:3),h*f-2,3,4,'#b9bcbc','stroke="#332d28" stroke-width=".4"')).join('')+pull;
    }).join('')+'</g>';
  }
  const centre=poly=>[sum(poly.map(p=>p[0]))/poly.length,sum(poly.map(p=>p[1]))/poly.length];
  const around=[-2,-1,0,1,2].flatMap(a=>[-2,-1,0,1,2].map(b=>[a,b])).sort((a,b)=>Math.hypot(...a)-Math.hypot(...b));
  function planOverlay(d,arm,bay,scale) {
    const list=collisions(d),worst=new Map();
    for(const c of list)for(const id of c.marks)if(c.level!=='note'&&worst.get(id)!=='hit')worst.set(id,c.level);
    const tone={hit:['#b3261e','#d9382c40'],meet:['#a35b00','#e8a23a45']},px=n=>n/scale;
    const points=p=>p.map(([x,y],k)=>(k?'L':'M')+x.toFixed(2)+' '+y.toFixed(2)).join('')+'Z';
    let s='';
    if(d.clear18)for(const i of clearRuns(d)) {
      const at=frame(d,i),l=lengths(d)[i],v=d.depth+Math.min(d.clear18,200),bad=list.some(c=>c.code.startsWith('clear')&&c.run===i);
      const [a,b]=[at(0,v),at(l,v)],[x,y]=at(l-px(26),v);
      s+=path(`M${a}L${b}`,'none',`stroke="${bad?'#b3261e':'#20594f'}" stroke-width="${px(2)}" stroke-dasharray="${px(7)} ${px(4)}"`)+pill(x,y,d.clear18+' cm',scale);
    }
    const pulled=[],inside=([x,y])=>pulled.some(p=>{const xs=p.map(v=>v[0]),ys=p.map(v=>v[1]);return x>Math.min(...xs)&&x<Math.max(...xs)&&y>Math.min(...ys)&&y<Math.max(...ys)});
    for(const shape of openings(d).sort((a,b)=>a.type.localeCompare(b.type))) {
      const level=worst.get(shape.id),[ink,fill]=tone[level]||['#20594f','#4d8c7e24'];
      if(shape.type==='drawer') {
        if(!level&&!(shape.run===arm&&shape.index===bay))continue;
        const [,,c,e]=shape.poly;pulled.push(shape.poly);
        s+=path(points(shape.poly),level?fill:'#c9a06a99',`stroke="${level?ink:'#594739'}" stroke-width="${px(1.4)}"`)+path(`M${c}L${e}`,'none',`stroke="${ink}" stroke-width="${px(4)}"`);
        const [x,y]=centre(shape.poly);
        if(!level)s+=words(x,y+px(4),pullOut(d)+' cm',px(11));
        continue;
      }
      const [hinge,...swing]=shape.poly,end=shape.run<0?swing[0]:swing.at(-1);
      const mid=swing[5],x=hinge[0]+(mid[0]-hinge[0])*.62,y=hinge[1]+(mid[1]-hinge[1])*.62;
      s+=path(points(shape.poly),fill)+path(swing.map((p,k)=>(k?'L':'M')+p.map(v=>v.toFixed(2)).join(' ')).join(''),'none',`stroke="${ink}" stroke-width="${px(1.2)}" stroke-dasharray="${px(5)} ${px(3)}"`)
        +(shape.run<0?'':path(`M${hinge}L${end}`,'none',`stroke="${ink}" stroke-width="${px(3)}"`));
      if(shape.w*scale>42&&!level&&!inside([x,y]))s+=words(x,y+px(4),Math.round(shape.w),px(11));
    }
    // Numbers match the warnings listed beside the drawing.
    const placed=[],spots=new Map(openings(d).map(shape=>[shape.id,centre(shape.poly)]));
    if(d.clear18)for(const i of clearRuns(d))spots.set('clear:'+i,frame(d,i)(lengths(d)[i]/2,d.depth+Math.min(d.clear18,200)));
    list.forEach((c,k)=>{
      if(c.level==='note')return;
      const [x0,y0]=spots.get(c.marks[0]);
      const [at,y]=around.map(([a,b])=>[x0+px(18*a),y0+px(18*b)]).find(([a,b])=>placed.every(p=>Math.hypot(p[0]-a,p[1]-b)>=px(17)))||[x0,y0];
      placed.push([at,y]);
      s+=`<g class="mark18"><circle cx="${at}" cy="${y}" r="${px(8)}" fill="${tone[c.level][0]}" stroke="#fff" stroke-width="${px(1)}"/>`
        +`<text direction="ltr" text-anchor="middle" x="${at}" y="${y+px(4)}" font-size="${px(11)}" font-weight="bold" font-family="Arial" fill="#fff">${k+1}</text></g>`;
    });
    return `<g pointer-events="none">${s}</g>`;
  }

  // Handles are drawn hidden and revealed by CSS on the live canvas only.
  let drag=null;
  const code=(i,j)=>'ABC'[i]+(j+1);
  // Part codes belong to management; a customer sees the section's number.
  const tag=(i,j,run=false)=>document.querySelector('#room11')?.dataset.mode==='admin'?code(i,j)
    :t('القسم ','section ')+(j+1)+(run?t(' في ضلع ',' on run ')+(i+1):'');
  function handles(d,arm,bay,scale) {
    const pixel=document.getElementById('cabinet')?.getScreenCTM()?.a||1;
    const touch=36/(pixel*scale),wide=widths(d,arm),mid=d.h*.52;
    // Phones show the canvas at about half size, so enlarge the grips and labels there.
    scale/=clamp(1/pixel,1,1.6);
    const wrap=(id,label,now,range,text,body,{upright,quiet}={})=>
      `<g data-handle="${id}" display="none" role="slider" tabindex="${quiet?-1:0}" class="${upright?'level18':'side18'}${quiet?' quiet18':''}${drag?.id===id?' drag18':''}" aria-orientation="${upright?'vertical':'horizontal'}" aria-label="${label}" aria-valuemin="${range[0]}" aria-valuemax="${range[1]}" aria-valuenow="${Math.round(now)}" aria-valuetext="${text}">${body}</g>`;
    const grip=(x,y,turn)=>`<g class="grip18" transform="translate(${x} ${y}) scale(${1/scale})${turn?' rotate(90)':''}"><rect x="-13" y="-7.5" width="26" height="15" rx="7.5" fill="#fffaf0" stroke="#342218" stroke-width="1.5"/><path d="M-4.5 -3L-8 0L-4.5 3M4.5 -3L8 0L4.5 3" fill="none" stroke="#342218" stroke-width="1.6"/></g>`;
    let s='',x=0;
    d.runs[arm].forEach((run,j)=>{
      const quiet=j!==bay,u=x+2,z=wide[j]-3,level=run.layout===1;
      const list=level?shelfHeights(d,arm,j):railHeights(d,arm,j);
      list.forEach((h,k)=>{
        const range=(level?shelfRange:railRange)(d,arm,j,k);
        if(!range||range[0]>=range[1])return;
        const y=d.h-h+1,up=Math.min(touch/2,k<list.length-1?(list[k+1]-h)/2:touch/2),down=Math.min(touch/2,k?(h-list[k-1])/2:touch/2);
        const name=level?t('ارتفاع الرف ','Shelf height ')+(k+1):t('ارتفاع العلّاقة ','Rail height ')+(k+1);
        const at=u+z*.38;
        s+=wrap(`${level?'s':'r'}:${j}:${k}`,`${name} · ${tag(arm,j)}`,h,range,Math.round(h)+' cm',
          rect(u,y-up,z,up+down,'transparent')+`<path class="edge18" d="M${u} ${y}h${z}" stroke="#fdd684" stroke-width="${2/scale}" fill="none"/>`
          +(quiet?'':grip(at,y,true))+`<g class="tag18">${pill(at,y-20/scale,Math.round(h)+' cm',scale,true)}</g>`,{upright:true,quiet});
      });
      x+=wide[j];
    });
    x=0;
    for(let j=1;j<wide.length;j++) {
      x+=wide[j-1];
      const range=dividerRange(d,arm,j);
      if(range[0]>=range[1])continue;
      const reach=Math.min(touch/2,wide[j-1]*.42,wide[j]*.42),thin=Math.min(reach,7/scale),[a,b]=[wide[j-1],wide[j]].map(Math.round);
      s+=wrap(`w:${j}`,t('الفاصل بين ','Divider between ')+tag(arm,j-1)+t(' و ',' and ')+tag(arm,j),a,range,`${a} cm, ${b} cm`,
        rect(x-thin,2,2*thin,d.h-10,'transparent')+rect(x-reach,mid-touch*.6,2*reach,touch*1.2,'transparent')
        +`<path class="edge18" d="M${x} 3V${d.h-9}" stroke="#fdd684" stroke-width="${2/scale}" fill="none"/>`+grip(x,mid)
        +`<g class="tag18">${pill(x-wide[j-1]/2,mid-24/scale,a+' cm',scale,true)}${pill(x+wide[j]/2,mid-24/scale,b+' cm',scale,true)}</g>`);
    }
    return s;
  }

  // Pointer and keyboard editing ----------------------------------------------
  const target=id=>{const [kind,a,b]=id.split(':');return {kind,j:+a,k:+b}};
  function read(d,i,id) {
    const {kind,j,k}=target(id);
    if(kind==='w')return {value:whole(d,i)[j-1],range:dividerRange(d,i,j)};
    const list=(kind==='s'?shelfHeights:railHeights)(d,i,j);
    return {value:Math.round(list[k]),range:(kind==='s'?shelfRange:railRange)(d,i,j,k)};
  }
  function write(d,i,id,value) {
    const {kind,j,k}=target(id);
    if(kind==='w')setDivider(d,i,j,value);
    else (kind==='s'?setShelf:setRail)(d,i,j,k,value);
  }
  let tabOn=false,ui=null,suggested='';
  const edit=()=>window.closetEdit18;
  function finish(keep) {
    if(!drag)return;
    const {id,value,start,arm,moved}=drag;
    cancelAnimationFrame(drag.frame);drag=null;
    const {j,kind}=target(id);
    if(keep&&moved&&value!==start)edit().change(d=>write(d,arm,id,value));
    else if(keep&&!moved&&kind!=='w'&&edit().state().bay!==j)edit().select(arm,j);
    else edit().draw();
    document.querySelector(`#cabinet [data-handle="${id}"]`)?.focus({preventScroll:true});
  }
  function connect() {
    const svg=document.getElementById('cabinet'),board=svg.parentElement;
    svg.setAttribute('role','group');
    board.addEventListener('pointerdown',event=>{
      if(drag){event.stopPropagation();return}
      const el=event.target.closest?.('[data-handle]');
      if(!el||event.button)return;
      // The canvas pans from its own pointerdown listener when zoomed in.
      event.stopPropagation();event.preventDefault();
      const {model,arm}=edit().state(),id=el.dataset.handle,now=read(model,arm,id);
      if(!now.range)return;
      svg.setPointerCapture(event.pointerId);
      const matrix=el.getScreenCTM().inverse(),at=new DOMPoint(event.clientX,event.clientY).matrixTransform(matrix);
      drag={id,arm,matrix,at,start:now.value,value:now.value,range:now.range,pointer:event.pointerId,x:event.clientX,y:event.clientY,moved:false,frame:0};
    },true);
    board.addEventListener('pointermove',event=>{
      if(!drag||event.pointerId!==drag.pointer)return;
      event.stopPropagation();
      if(!drag.moved&&Math.hypot(event.clientX-drag.x,event.clientY-drag.y)<3)return;
      const p=new DOMPoint(event.clientX,event.clientY).matrixTransform(drag.matrix);
      const shift=target(drag.id).kind==='w'?p.x-drag.at.x:drag.at.y-p.y;
      drag.moved=true;drag.value=clamp(Math.round(drag.start+shift),...drag.range);
      if(!drag.frame)drag.frame=requestAnimationFrame(()=>{
        if(!drag)return;
        drag.frame=0;
        const {id,arm,value}=drag;
        edit().preview(d=>write(d,arm,id,value));
      });
    },true);
    for(const type of ['pointerup','pointercancel','lostpointercapture'])board.addEventListener(type,event=>{
      if(!drag||event.pointerId!==drag.pointer)return;
      event.stopPropagation();finish(type!=='pointercancel');
    },true);
    document.addEventListener('keydown',event=>{
      if(drag&&event.key==='Escape'){event.preventDefault();event.stopPropagation();finish(false);return}
      const id=event.target.closest?.('#cabinet [data-handle]')?.dataset.handle;
      if(!id||drag||event.ctrlKey||event.metaKey||event.altKey)return;
      const {model,arm}=edit().state(),{value,range}=read(model,arm,id),side=id[0]==='w',step=event.shiftKey?5:1;
      const next={[side?'ArrowRight':'ArrowUp']:value+step,[side?'ArrowLeft':'ArrowDown']:value-step,
        PageUp:value+10,PageDown:value-10,Home:range?.[0],End:range?.[1]}[event.key];
      if(next===undefined)return;
      event.preventDefault();event.stopPropagation();
      const result=clamp(next,...range);
      if(result!==value)edit().change(d=>write(d,arm,id,result),id);
    },true);
    // Choosing a bay while planning capacity keeps this panel open.
    svg.addEventListener('click',event=>{if(tabOn)event.stopPropagation()});
  }

  // Panel ---------------------------------------------------------------------
  const names=()=>({long:t('ملابس طويلة','Long garments'),short:t('ملابس قصيرة','Short garments'),folded:t('رزم مطوية','Folded stacks'),shoes:t('أزواج أحذية','Pairs of shoes'),bags:t('حقائب','Bags')});
  const runName=i=>i<0?t('باب الركن','Corner door'):t('ضلع ','Run ')+(i+1);
  const leafName=(run,k)=>run<0?runName(run):t('ضلفة ','door ')+(k+1)+t(' في ضلع ',' on run ')+(run+1);
  function describe(c) {
    const list=c.items?.map(k=>k+1).join('، ');
    const bay=c.bay===undefined?'':tag(c.run,c.bay,true);
    switch(c.code) {
      case 'leaf-run':return c.run<0
        ?t(`باب الركن يصطدم بواجهة ضلع ${c.other+1} أو مقابضه.`,`The corner door hits the front or pulls of run ${c.other+1}.`)
        :t(`ضلفة ${list} في ضلع ${c.run+1} تصطدم بواجهة ضلع ${c.other+1} أو مقابضه. يلزم فاصل في الركن أو ضلفة أضيق.`,`Door ${list.replaceAll('،',',')} on run ${c.run+1} hits the front or pulls of run ${c.other+1}. Add a corner filler or use a narrower door.`);
      case 'drawer-run':return t(`أدراج ${bay} تصطدم بواجهة ضلع ${c.other+1} أو مقابضه.`,`Drawers in ${bay} hit the front or pulls of run ${c.other+1}.`);
      case 'drawer-hinge':return t(`أدراج ${bay} خلف مفصلة ضلفة ${c.leaf+1}، فلا تخرج كاملة. حرّك فاصل القسم أو انقل الأدراج.`,`Drawers in ${bay} sit behind the hinge of door ${c.leaf+1} and cannot pull out. Move the divider or the drawers.`);
      case 'drawer-slide':return t(`أدراج ${bay} يبقى أمامها جزء من باب سحّاب، فلا تخرج كاملة. انقلها إلى قسم يقابل بابًا واحدًا.`,`A sliding door always covers part of the drawers in ${bay}. Move them to a unit that lines up with one door.`);
      case 'leaf-leaf':return t(`${leafName(c.run,c.leaf)} و${leafName(c.other,c.with)} يتقاطع مسارهما. افتح واحدة في كل مرة.`,`${leafName(c.run,c.leaf).replace(/^d/,'D')} and ${leafName(c.other,c.with).replace(/^C/,'c')} cross. Open one at a time.`);
      case 'wide':return t(`عرض ضلف ضلع ${c.run+1} نحو ${Math.round(c.size)} سم، أكثر من ${WIDE} سم. راجع حمل المفصلات أو زد عدد الضلف.`,`Doors on run ${c.run+1} are about ${Math.round(c.size)} cm wide, over ${WIDE} cm. Check hinge load or add doors.`);
      case 'clear-leaf':return t(`فتح ضلف ضلع ${c.run+1} يحتاج ${c.need} سم، والمتاح ${c.have} سم.`,`Doors on run ${c.run+1} need ${c.need} cm to open. You have ${c.have} cm.`);
      case 'clear-drawer':return t(`سحب أدراج ضلع ${c.run+1} يحتاج ${c.need} سم، والمتاح ${c.have} سم.`,`Drawers on run ${c.run+1} need ${c.need} cm to pull out. You have ${c.have} cm.`);
    }
  }
  const node=(tag,parent,cls,text)=>{
    const el=document.createElement(tag);
    if(cls)el.className=cls;
    if(text!==undefined)el.textContent=text;
    parent?.append(el);
    return el;
  };
  const button=(parent,text,fn)=>{const b=node('button',parent,'',text);b.type='button';b.onclick=fn;return b};
  function number(parent,label,lo,hi,commit) {
    const field=node('label',parent,'',label),input=node('input',field);
    Object.assign(input,{type:'number',inputMode:'numeric',step:1,min:lo,max:hi});
    input.onchange=()=>{
      const n=input.value===''?null:clamp(Math.round(+input.value),+input.min,+input.max);
      commit(n);sync(true);
    };
    input.onkeydown=event=>{if(event.key==='Enter')input.blur()};
    return input;
  }
  const put=(input,value,force)=>{
    if((force||document.activeElement!==input)&&input.value!==String(value??''))input.value=value??'';
  };
  // What a unit keeps when its fittings are replaced.
  const own=bay=>Object.fromEntries(['w18','doors18','slide18'].filter(key=>bay[key]).map(key=>[key,bay[key]]));
  function setNeed(key,value) {
    const now=edit().state().model.needs18?.[key]||LENGTHS[key]?.[0]||0;
    if((value||LENGTHS[key]?.[0]||0)===now)return;
    edit().change(d=>{d.needs18={...d.needs18,[key]:value||undefined}});
  }
  function mount(host) {
    const names18=names();
    ui={host,needs:{},heights:[],signature:''};
    const section=(title,cls='')=>{const el=node('section',host,'part18 '+cls);node('h3',el,'',title);return el};

    const store18=section(t('ماذا ستخزّن؟','What will you store?'));
    for(const use of USES) {
      const row=node('div',store18,'need18');
      const input=number(row,names18[use],0,500,n=>setNeed(use,n));
      const have=node('output',row),bar=node('div',row,'bar18'),fill=node('i',bar);
      bar.setAttribute('aria-hidden','true');
      ui.needs[use]={row,input,have,fill};
    }
    const long=node('div',store18,'pair18');
    for(const [key,ar,en] of [['lenLong','طول الطويلة · سم','Long length · cm'],['lenShort','طول القصيرة · سم','Short length · cm']])
      ui[key]=number(long,t(ar,en),LENGTHS[key][1],LENGTHS[key][2],n=>setNeed(key,n));
    ui.fit=node('p',store18,'state18');ui.fit.setAttribute('role','status');
    ui.suggest=button(store18,t('اقترح توزيعًا','Suggest a layout'),()=>{
      const {model}=edit().state(),result=suggest(model);
      if(!result?.runs)return;
      suggested=JSON.stringify(result.runs);
      // The suggestion sets units and fittings; the door system stays as the customer chose it.
      edit().change(d=>doors().keep(d,()=>{
        const modes=lengths(d).map((_,i)=>doors().mode(d,i));
        d.runs=copy(result.runs);
        modes.forEach((mode,i)=>{if(mode!=='hinge')doors().setMode(d,i,mode)});
      }));
      edit().show(0);
    });
    ui.suggest.className='main18';
    const why=node('details',store18);
    node('summary',why,'',t('كيف حُسبت السعة؟','How is capacity estimated?'));
    ui.why=node('p',why);

    const part=section(t('القسم المختار','Selected bay'));
    ui.bays=node('div',part,'bays18');ui.bays.setAttribute('role','group');ui.bays.setAttribute('aria-label',t('اختر القسم','Choose a bay'));
    const pair=node('div',part,'pair18');
    ui.use=node('select',node('label',pair,'',t('الاستخدام','Use')));
    ui.use.add(new Option(t('غير محدد','Not set'),''));
    for(const use of USES)ui.use.add(new Option(names18[use],use));
    ui.use.onchange=()=>{
      const {arm,bay}=edit().state(),use=ui.use.value;
      edit().change(d=>{
        const old=d.runs[arm][bay];
        if(!use){delete old.use18;return}
        d.runs[arm][bay]={...arrange(d,arm,bay,use),...own(old)};
      });
    };
    ui.width=number(pair,t('العرض · سم','Width · cm'),MIN,MAX,n=>{
      const {arm,bay,model}=edit().state();
      if(n!==null&&n!==widths(model,arm)[bay])edit().change(d=>setWidth(d,arm,bay,n));
    });
    ui.range=node('small',part);
    ui.levels=node('div',part,'levels18');
    const tools=node('div',part,'tools18');
    ui.equal=button(tools,t('تساوي العروض','Equal widths'),()=>{
      const {arm}=edit().state();
      edit().change(d=>d.runs[arm].forEach(b=>delete b.w18));
    });
    ui.even=button(tools,'',()=>{
      const {arm,bay}=edit().state();
      edit().change(d=>{delete d.runs[arm][bay].shelf18;delete d.runs[arm][bay].rail18});
    });
    node('small',part,'',t('اسحب المقابض في رسم الداخل، أو اختر المقبض واستخدم الأسهم.','Drag the handles in the inside view, or focus a handle and use the arrow keys.'));

    const doors=section(t('فتح الضلف والأدراج','Opening doors and drawers'));
    const row=node('div',doors,'tools18');
    ui.open=button(row,'',()=>edit().change(d=>{if(d.open18)delete d.open18;else d.open18=true}));
    ui.plan=button(row,t('اعرض المسقط','Show plan'),()=>{
      if(!edit().state().model.open18)edit().change(d=>{d.open18=true});
      edit().show(2);
    });
    ui.clear=number(doors,t('المساحة الخالية أمام الخزانة · سم','Clear space in front · cm'),10,600,n=>{
      if((n||undefined)!==edit().state().model.clear18)edit().change(d=>{if(n)d.clear18=n;else delete d.clear18});
    });
    ui.clear.placeholder=t('غير محددة','Not set');
    ui.warnings=node('ol',doors,'warn18');
    ui.clean=node('p',doors,'state18');
    ui.swing=node('small',doors);

    if(!connect.done){connect.done=true;connect()}
    const side=host.closest('.inspector17');
    if(side&&!side.watch18) {
      side.watch18=new MutationObserver(()=>{
        const on=side.dataset.tab==='space';
        if(on!==tabOn){tabOn=on;edit().draw()}
      });
      side.watch18.observe(side,{attributes:true,attributeFilter:['data-tab']});
    }
    tabOn=side?.dataset.tab==='space';
  }
  function sync(force) {
    const d=window.ksCloset;
    if(!ui||!ui.host.isConnected||!d?.runs)return;
    const {arm,bay}=d,run=d.runs[arm],piece=run[bay],wide=widths(d,arm),names18=names(),cover=coverage(d);
    for(const {use,need,have,missing} of cover) {
      const row=ui.needs[use];
      put(row.input,need,force);
      row.row.classList.toggle('short18',missing>0);
      row.have.textContent=t('السعة ','Fits ')+have+(missing?t(' · ينقص ',' · short by ')+missing:'');
      row.fill.style.inlineSize=(need?Math.min(1,have/need)*100:have?100:0)+'%';
      row.row.classList.toggle('idle18',!need);
    }
    for(const key of Object.keys(LENGTHS))put(ui[key],d.needs18?.[key]||LENGTHS[key][0],force);
    const asked=cover.filter(r=>r.need),short=asked.filter(r=>r.missing);
    ui.suggest.disabled=!asked.length;
    const best=suggested&&JSON.stringify(d.runs)===suggested;
    ui.fit.textContent=!asked.length?t('أدخل الكميات لمعرفة كفاية السعة أو لاقتراح توزيع.','Enter quantities to check capacity or get a layout.')
      :!short.length?t('التصميم الحالي يتسع لكل ما أدخلته.','This design fits everything you entered.')
      :(best?t('هذا أفضل توزيع وجدناه لهذا المقاس. ','This is the best layout we found for this size. '):'')
        +t('لا يتسع لـ: ','Does not fit: ')+short.map(r=>`${names18[r.use]} (${r.missing})`).join(t('، ',', '))+'. '
        +t('كبّر الخزانة أو قلّل الكمية.','Enlarge the wardrobe or reduce the quantity.');
    ui.fit.classList.toggle('bad18',short.length>0);
    ui.why.textContent=[
      doors().shallow(d,arm)?t(`مجرى الباب السحّاب يأخذ ${doors().TRACK} سم من العمق، فلا تُحسب سعة التعليق خلفه بعمق ${d.depth} سم. اختر 60 سم أو أكثر.`,`The sliding rails take ${doors().TRACK} cm of depth, so hanging behind them is not counted at ${d.depth} cm. Choose 60 cm or more.`):'',
      d.depth<HANG_DEPTH?t(`العمق ${d.depth} سم لا يكفي للتعليق خلف الضلف، لذلك سعة التعليق صفر. اختر ${HANG_DEPTH} سم أو أكثر.`,`Depth ${d.depth} cm is too shallow to hang clothes behind doors, so hanging capacity is zero. Choose ${HANG_DEPTH} cm or more.`):'',
      t(`افتراضات تخطيطية: ${PER.long} سم من العلّاقة لكل قطعة، زوج أحذية كل ${PER.shoes} سم، رزمة أو حقيبة كل ${PER.folded} سم.`,`Planning assumptions: ${PER.long} cm of rail per garment, one pair of shoes per ${PER.shoes} cm, one stack or bag per ${PER.folded} cm.`),
      t(`ارتفاع خالٍ فوق الرف: ${CLEAR.shoes} سم للأحذية، ${CLEAR.folded} سم للرزم، ${CLEAR.bags} سم للحقائب. صف واحد في عمق الرف. الأدراج غير محسوبة.`,`Clear height above a shelf: ${CLEAR.shoes} cm for shoes, ${CLEAR.folded} cm for stacks, ${CLEAR.bags} cm for bags. One row per shelf depth. Drawers are not counted.`),
      t('لكل قسم استخدام واحد. القسم غير المحدد يُحسب حسب تجهيزه.','Each bay has one use. A bay without a set use is counted by its fittings.')
    ].filter(Boolean).join(' ');

    const list=piece.layout===1?shelfHeights(d,arm,bay):railHeights(d,arm,bay);
    const chips=run.map((_,j)=>code(arm,j)).join();
    if(ui.chips!==chips||ui.bays.childElementCount!==run.length) {
      ui.chips=chips;
      ui.bays.replaceChildren(...run.map((_,j)=>{const b=button(null,tag(arm,j).replace(/^\D+ /,''),()=>edit().select(edit().state().arm,j));return b}));
    }
    [...ui.bays.children].forEach((b,j)=>b.setAttribute('aria-pressed',String(j===bay)));
    if(document.activeElement!==ui.use||force!==undefined)ui.use.value=piece.use18||'';
    const [lo,hi]=widthRange(d,arm);
    ui.width.min=lo;ui.width.max=hi;ui.width.disabled=lo>=hi;
    ui.width.step=run.some(b=>b.w18)?1:'any';
    put(ui.width,Math.round(wide[bay]*10)/10,force);
    ui.range.textContent=run.length===1?t('قسم واحد بعرض الضلع. زد عدد الوحدات من التقسيم.','One bay fills the run. Add bays under Layout.')
      :t(`من ${lo} إلى ${hi} سم. مجموع الأقسام ${lengths(d)[arm]} سم.`,`${lo} to ${hi} cm. The bays add up to ${lengths(d)[arm]} cm.`);
    ui.equal.disabled=!run.some(b=>b.w18);
    const signature=[document.documentElement.lang,arm,bay,piece.layout,list.length].join();
    if(ui.signature!==signature) {
      ui.signature=signature;
      const shelf=piece.layout===1;
      ui.even.textContent=shelf?t('توزيع الرفوف بالتساوي','Even shelf spacing'):t('ارتفاع العلّاقة الأصلي','Default rail height');
      ui.levels.replaceChildren();
      node('small',ui.levels,'',shelf?t('ارتفاع الرفوف من الأرض · سم، من الأسفل','Shelf heights from the floor · cm, lowest first'):t('ارتفاع العلّاقة من الأرض · سم','Rail height from the floor · cm'));
      const grid=node('div',ui.levels,'grid18');
      ui.heights=list.map((_,k)=>{
        const input=number(grid,String(k+1),0,340,n=>{
          const now=(shelf?shelfHeights:railHeights)(edit().state().model,arm,bay)[k];
          if(n!==null&&n!==Math.round(now))edit().change(m=>(shelf?setShelf:setRail)(m,arm,bay,k,n));
        });
        input.setAttribute('aria-label',(shelf?t('ارتفاع الرف ','Shelf height '):t('ارتفاع العلّاقة ','Rail height '))+(k+1)+' cm');
        return input;
      });
      ui.tight=node('small',ui.levels,'bad18');
    }
    let tight=false;
    ui.heights.forEach((input,k)=>{
      const range=(piece.layout===1?shelfRange:railRange)(d,arm,bay,k);
      tight=tight||!range;input.disabled=!range;
      if(range)[input.min,input.max]=range;else {input.removeAttribute('min');input.removeAttribute('max')}
      put(input,Math.round(list[k]),force);
    });
    ui.tight.textContent=!tight?'':piece.layout===1?t(`لا تتسع المساحة لهذا العدد بفاصل ${GAP} سم. قلّل الرفوف أو الأدراج.`,`No room for this many shelves ${GAP} cm apart. Remove shelves or drawers.`):t('لا مساحة لتحريك العلّاقة. قلّل الأدراج.','No room to move the rail. Remove drawers.');
    ui.even.disabled=!piece.shelf18&&!piece.rail18;

    ui.open.textContent=d.open18?t('أغلق الضلف','Close doors'):t('افتح الضلف','Open doors');
    ui.open.setAttribute('aria-pressed',String(!!d.open18));
    put(ui.clear,d.clear18,force);
    const found=collisions(d),text=found.map(describe);
    if(ui.found!==text.join('\n')||ui.warnings.childElementCount!==found.length) {
      ui.found=text.join('\n');
      ui.warnings.replaceChildren(...found.map((c,k)=>node('li',null,c.level+'18',text[k])));
    }
    ui.warnings.hidden=!found.length;
    ui.clean.textContent=found.length?'':t('لا يوجد تعارض في الفتح ضمن هذه المقاسات.','No opening conflicts at these dimensions.');
    ui.swing.textContent=t(`افتراضات تخطيطية: ضلف بمفصلات تُفتح ٩٠°، سحب الدرج ${pullOut(d)} سم، وبروز الواجهة والمقبض ${FRONT+(d.handles===2?0:PULL)} سم. ${d.fit18?'':'الضلف مقسومة بالتساوي على الضلع وقد لا تطابق فواصل الأقسام. '}يظهر في المسقط سحب أدراج القسم المختار.`,
      `Planning assumptions: hinged doors open 90°, drawers pull out ${pullOut(d)} cm, fronts and pulls project ${FRONT+(d.handles===2?0:PULL)} cm. ${d.fit18?'':'Doors divide the run equally and may not line up with the bays. '}The plan shows drawers pulled out for the selected bay.`);
  }
  function summary(d,plain) {
    const out=[],net=lengths(d),names18=names(),sep=t('، ',', ');
    if(!d?.runs||net.some(l=>!(l>0)))return out;
    const place=(i,j)=>plain?(net.length>1?t('ضلع ','Run ')+(i+1)+' ':'')+t('قسم ','Bay ')+(j+1)+':':code(i,j);
    const each=read=>net.flatMap((_,i)=>d.runs[i].map((bay,j)=>{const v=read(bay,i,j);return v?`${place(i,j)} ${v}`:''})).filter(Boolean);
    // A code before each number keeps the order readable in both text directions.
    const custom=each((bay,i,j)=>bay.w18&&widths(d,i)[j]);
    if(custom.length)out.push(t('عرض الأقسام · سم','Bay widths · cm')+': '+custom.join(' · '));
    const heights=each((_,i,j)=>shelves(d,i,j)?.join(' / ')),hung=each((_,i,j)=>rails(d,i,j)?.join(' / '));
    if(heights.length)out.push(t('ارتفاع الرفوف من الأرض · سم','Shelf heights from floor · cm')+': '+heights.join(' · '));
    if(hung.length)out.push(t('ارتفاع العلّاقات من الأرض · سم','Rail heights from floor · cm')+': '+hung.join(' · '));
    const uses=each(bay=>bay.use18&&names18[bay.use18]);
    if(uses.length)out.push(t('استخدام الأقسام','Bay use')+': '+uses.join(' · '));
    const cover=coverage(d).filter(r=>r.need||uses.length&&r.have);
    if(cover.length)out.push(t('السعة التقديرية','Estimated capacity')+': '+cover.map(r=>`${names18[r.use]} ${r.have}`+(r.need?t(` من ${r.need} مطلوبة`,` of ${r.need} needed`):'')).join(sep));
    if(d.clear18)out.push(t('المساحة أمام الخزانة','Clear space in front')+`: ${d.clear18} cm`);
    if(d.open18) {
      const hits=collisions(d).filter(c=>c.level!=='note').length;
      if(hits)out.push(t('تعارض الفتح','Opening conflicts')+': '+t(`${hits}، مرقّمة في المسقط`,`${hits}, numbered on the plan`));
    }
    return out;
  }
  return {lengths,share,widths,widthRange,dividerRange,setDivider,setWidth,base,shelves,shelfHeights,shelfRange,setShelf,rails,railHeights,railRange,setRail,
    drops,levels,capacity,coverage,arrange,fitRails,suggest,own,frame,openings,collisions,bounds,sanitize,
    garments,items,notes,openLeaves,planOverlay,handles,active:()=>tabOn,mount,sync,summary};
})();
