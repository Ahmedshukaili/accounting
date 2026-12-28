// Wardrobe door system: hinged doors that match the units, sliding doors, or both in one run.
// One list per run, from the left, feeds every drawing, schedule and price. request_pdf.php mirrors the counts.
// A design without fit18 keeps the older equal doors, so a request already sent never changes by itself.
window.Leaves18=(()=>{
  const t=(ar,en)=>document.documentElement.lang==='en'?en:ar;
  // Centimetres. LAP is how far two sliding panels overlap; TRACK is the inside depth the two rails take.
  const LEAF=60,PAIR=45,GROUP=120,MIXED=160,PANEL=[60,120],EVEN=25,NARROW=30,LAP=4,TRACK=10,HANG=50,EPS=1e-6;
  const C=()=>window.Closet18;
  const sum=list=>list.reduce((a,b)=>a+b,0);
  const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v));
  const runs=d=>C().lengths(d);

  // Geometry ------------------------------------------------------------------
  const natural=w=>Math.max(1,Math.ceil(w/LEAF-EPS));
  const choices=w=>w>LEAF+EPS?[natural(w)]:w>=PAIR-EPS?[1,2]:[1];
  const doorsOf=(bay,w)=>{const list=choices(w);return list.includes(bay.doors18)?bay.doors18:list[0]};
  // Neighbouring sliding units share one pair of rails.
  function groups(d,i) {
    const wide=C().widths(d,i),out=[];let x=0;
    d.runs[i].forEach((bay,j)=>{
      const slide=!!d.fit18&&bay.slide18===1,last=out.at(-1);
      if(last&&last.slide===slide){last.bays.push(j);last.w+=wide[j]}
      else out.push({slide,bays:[j],x,w:wide[j]});
      x+=wide[j];
    });
    for(const g of out)if(g.slide&&g.w<GROUP-EPS)g.slide=false;
    return out;
  }
  // One panel per unit when the units suit it, else equal panels whose joints meet the dividers if possible.
  function panels(wide) {
    const total=sum(wide),least=Math.min(...wide),most=Math.max(...wide);
    if(wide.length>1&&least>=PANEL[0]-EPS&&most<=PANEL[1]+EPS&&most-least<=EVEN+EPS)return [...wide];
    const edges=wide.map((_,k)=>sum(wide.slice(0,k+1)));
    const from=Math.max(2,Math.ceil(total/PANEL[1]-EPS)),to=Math.max(from,Math.floor(total/PANEL[0]+EPS));
    let best=from,price=Infinity;
    for(let k=from;k<=to;k++) {
      let miss=0;
      for(let n=1;n<k;n++)if(!edges.some(edge=>Math.abs(edge-n*total/k)<.6))miss++;
      const cost=miss/(k-1)+Math.abs(total/k-90)/60;
      if(cost<price-EPS){best=k;price=cost}
    }
    return Array(best).fill(total/best);
  }
  // The older rule: equal doors over the whole run, whatever the units are.
  function equal(d,i) {
    const lengths=runs(d),w=lengths[i];
    let n=Math.ceil(w/55);
    if(d.door==='glass') {
      const total=sum(lengths),before=sum(lengths.slice(0,i)),extra=d.glass-lengths.length;
      n=1+Math.floor((before+w)*extra/total)-Math.floor(before*extra/total);
    }
    if(!(n>0))return [];
    return Array.from({length:n},(_,k)=>({x:k*w/n,w:w/n,type:'hinge',left:k%2===0,hinge:k%2?(k+1)*w/n:k*w/n}));
  }
  /** The doors of one run. `left` is the hinge side of a hinged door, or the pull side of a sliding one. */
  function list(d,i) {
    if(!d.fit18)return equal(d,i);
    const wide=C().widths(d,i),out=[];let single=0;
    for(const g of groups(d,i)) {
      let x=g.x;
      if(g.slide) {
        single=0;
        const sizes=panels(g.bays.map(j=>wide[j]));
        sizes.forEach((w,k)=>{out.push({x,w,type:'slide',track:k%2,left:k<sizes.length-1,hinge:x,from:g.x,span:g.w,of:sizes.length});x+=w});
        continue;
      }
      for(const j of g.bays) {
        const n=doorsOf(d.runs[i][j],wide[j]),w=wide[j]/n;
        for(let k=0;k<n;k++,x+=w) {
          // Two doors in a unit meet in the middle; single doors open in pairs along the run.
          const left=n>1?k%2===0:single%2===0;
          out.push({x,w,type:'hinge',left,hinge:left?x:x+w,bay:j});
        }
        if(n===1)single++;else single=0;
      }
    }
    return out;
  }
  const total=d=>sum(runs(d).map((_,i)=>list(d,i).length));
  const slides=(d,i)=>list(d,i).some(leaf=>leaf.type==='slide');
  const any=d=>!!d.fit18&&runs(d).some((_,i)=>slides(d,i));
  const mode=(d,i)=>{
    const kinds=new Set(list(d,i).map(leaf=>leaf.type));
    return kinds.size>1?'mix':[...kinds][0]||'hinge';
  };
  const slid=(d,i,j)=>groups(d,i).some(g=>g.slide&&g.bays.includes(j));
  const depth=(d,i,j)=>d.depth-(slid(d,i,j)?TRACK:0);
  // Sliding rails inside the cabinet leave too little room to hang clothes.
  const shallow=(d,i)=>d.depth-TRACK<HANG&&d.depth>=HANG&&d.runs[i].some((bay,j)=>bay.layout!==1&&slid(d,i,j));
  // A drawer comes out only if both rails can clear their panels from the whole unit.
  function blocked(d,i) {
    const wide=C().widths(d,i),all=list(d,i);
    return d.runs[i].flatMap((bay,j)=>{
      if(bay.layout===2||!bay.drawers||!slid(d,i,j))return [];
      const a=sum(wide.slice(0,j)),b=a+wide[j],group=all.filter(l=>l.type==='slide'&&l.from<=a+.1&&l.from+l.span>=b-.1);
      const {from,span,w}=group[0],size=Math.max(...group.map(l=>l.w),w);
      const free=[0,1].every(track=>Math.floor((a-from)/size+.02)+Math.floor((from+span-b)/size+.02)>=group.filter(l=>l.track===track).length);
      return free?[]:[j];
    });
  }
  // Panels as they stand when the customer opens the wardrobe: each front panel over its neighbour.
  const opened=(d,i)=>{
    const all=list(d,i);
    return all.map((leaf,k)=>leaf.type==='slide'&&leaf.track?{...leaf,x:all[k-1].x+6}:leaf);
  };

  // Changes -------------------------------------------------------------------
  // Fronts chosen door by door follow their place on the wall when the doors change.
  function keep(d,fn) {
    const F=window.Fronts18,own=F&&(d.front18||d.custom16?.mirror===2);
    const length=runs(d),before=own&&length.map((_,i)=>{const kinds=F.list(d,i);return list(d,i).map((leaf,k)=>({end:(leaf.x+leaf.w)/length[i],kind:kinds[k]}))});
    fn();
    if(!own)return;
    const now=runs(d);
    F.fill(d,now.map((l,i)=>list(d,i).map(leaf=>{
      const at=(leaf.x+leaf.w/2)/l;
      return (before[i]?.find(old=>at<old.end-EPS)||before[i]?.at(-1))?.kind??0;
    })));
  }
  const bare=({w18,doors18,slide18,...rest})=>rest;
  // New unit widths, with what each part of the wall already held.
  function rebuild(d,i,sizes) {
    const l=runs(d)[i],old=d.runs[i],wide=C().widths(d,i),ends=wide.map((_,k)=>sum(wide.slice(0,k+1)));
    let x=0;
    d.runs[i]=sizes.map((w,k)=>{
      const at=x+w/2;x+=w;
      const from=sizes.length===old.length?k:Math.max(0,ends.findIndex(end=>at<end));
      return JSON.parse(JSON.stringify(bare(old[from]||old.at(-1))));
    });
    if(Math.max(...sizes)-Math.min(...sizes)>EPS)C().share(sizes,l).forEach((w,k)=>{d.runs[i][k].w18=w});
  }
  function range(d) {
    const each=runs(d).map(l=>{const lo=Math.ceil(l/LEAF-EPS);return [lo,Math.max(lo,Math.floor(l/NARROW+EPS))]});
    return {each,lo:sum(each.map(r=>r[0])),hi:sum(each.map(r=>r[1]))};
  }
  // Give one run exactly n hinged doors: first through its own units, then with new units.
  function adjust(d,i,n) {
    d.runs[i].forEach(bay=>{delete bay.slide18});
    const wide=C().widths(d,i),offers=wide.map(choices);
    if(n>=sum(offers.map(o=>o[0]))&&n<=sum(offers.map(o=>o.at(-1)))) {
      let more=n-sum(offers.map(o=>o[0]));
      d.runs[i].forEach(bay=>{delete bay.doors18});
      for(const j of wide.map((_,k)=>k).sort((a,b)=>wide[b]-wide[a]||a-b))if(more&&offers[j].length>1){d.runs[i][j].doors18=2;more--}
      return;
    }
    const l=runs(d)[i],leaf=l/n;
    if(leaf>=50-EPS||n===1)return rebuild(d,i,Array(n).fill(leaf));
    const pairs=Math.floor(n/2),odd=n%2?Math.max(40,leaf):0,pair=(l-odd)/pairs;
    rebuild(d,i,[...Array(pairs).fill(pair),...(odd?[odd]:[])]);
    const now=C().widths(d,i);
    d.runs[i].forEach((bay,j)=>{const two=j<pairs?2:1;if(doorsOf(bay,now[j])!==two)bay.doors18=two});
  }
  function target(d,count) {
    const lengths=runs(d),{each,lo,hi}=range(d),n=clamp(Math.round(count),lo,hi),whole=sum(lengths);
    const goal=lengths.map(l=>n*l/whole),out=goal.map((g,i)=>clamp(Math.round(g),...each[i]));
    for(let rest=n-sum(out);rest;rest=n-sum(out)) {
      const step=Math.sign(rest);let pick=-1;
      out.forEach((v,i)=>{if(v+step>=each[i][0]&&v+step<=each[i][1]&&(pick<0||(goal[i]-v)*step>(goal[pick]-out[pick])*step))pick=i});
      out[pick]+=step;
    }
    keep(d,()=>out.forEach((v,i)=>{if(list(d,i).length!==v||slides(d,i))adjust(d,i,v)}));
    if(d.door==='glass')d.glass=total(d);
  }
  // The calculator asks for a number of glass doors; the doors that remain stay wood.
  function receive(d) {
    const n=d.take18;delete d.take18;
    if(d.door!=='glass')return;
    const {lo}=range(d),sliding=any(d);
    if(!(sliding&&n<=total(d)||n<lo)){target(d,n);return}
    let left=n;
    window.Fronts18?.fill(d,runs(d).map((_,i)=>{
      const count=list(d,i).length,kinds=Array(count).fill(0),glass=Math.min(left,count),at=Math.floor((count-glass)/2);
      left-=glass;
      return kinds.map((_,k)=>k>=at&&k<at+glass?2:0);
    }));
  }
  function upgrade(d) {
    keep(d,()=>{
      const had=runs(d).map((_,i)=>equal(d,i).length);
      d.fit18=1;
      if(d.door==='glass')had.forEach((n,i)=>{
        const offers=C().widths(d,i).map(choices);
        if(n>=sum(offers.map(o=>o[0]))&&n<=sum(offers.map(o=>o.at(-1))))adjust(d,i,n);
      });
    });
    if(d.door==='glass')d.glass=total(d);
  }
  function sanitize(d) {
    if(!runs(d).every(l=>l>0))return d;
    d.runs.forEach(run=>run.forEach(bay=>{
      if(![1,2].includes(bay.doors18))delete bay.doors18;
      if(bay.slide18!==1)delete bay.slide18;
    }));
    if(d.fit18!==0&&d.fit18!==1)upgrade(d);
    if(!d.fit18){delete d.take18;return d}
    if(d.take18)receive(d);
    if(d.door==='glass')d.glass=total(d);
    return d;
  }
  const can=(d,i,to)=>{
    const need={slide:GROUP,mix:MIXED}[to]||0,l=runs(d)[i];
    return l>=need-EPS?'':to==='mix'?t(`الجمع بينهما يحتاج ضلعًا بطول ${MIXED} سم أو أكثر.`,`Using both needs a run of ${MIXED} cm or more.`)
      :t(`الباب السحّاب يحتاج ضلعًا بطول ${GROUP} سم أو أكثر.`,`Sliding doors need a run of ${GROUP} cm or more.`);
  };
  function setMode(d,i,to) {
    if(can(d,i,to)||to!=='hinge'&&mode(d,i)===to&&d.fit18)return;
    keep(d,()=>{
      d.fit18=1;
      const mark=(a,b)=>d.runs[i].forEach((bay,j)=>{if(j>=a&&j<b)bay.slide18=1;else delete bay.slide18});
      if(to!=='mix'){mark(0,to==='slide'?99:0);return}
      const wide=C().widths(d,i),n=wide.length,l=runs(d)[i],fits=(a,b)=>b>a&&sum(wide.slice(a,b))>=GROUP-EPS;
      // Sliding in the middle between hinged ends, else sliding first and one hinged unit after it.
      if(fits(1,n-1)){mark(1,n-1);return}
      if(fits(0,n-1)){mark(0,n-1);return}
      const side=clamp(Math.round(l/3),40,Math.min(LEAF,l-GROUP));
      rebuild(d,i,[(l-side)/2,(l-side)/2,side]);mark(0,2);
    });
    if(d.door==='glass')d.glass=total(d);
  }
  const setSlide=(d,i,j,on)=>keep(d,()=>{const bay=d.runs[i][j];if(on)bay.slide18=1;else delete bay.slide18});
  const setDoors=(d,i,j,n)=>keep(d,()=>{const bay=d.runs[i][j];if(choices(C().widths(d,i)[j])[0]===n)delete bay.doors18;else bay.doors18=n});

  // Words ---------------------------------------------------------------------
  const round=n=>Math.round(n*10)/10;
  function counted(n,slide) {
    if(document.documentElement.lang==='en')return `${n} ${slide?'sliding':'hinged'} door${n===1?'':'s'}`;
    const by=slide?['سحّاب','سحّابان','سحّابة','سحّابًا']:Array(4).fill('بمفصلات');
    return n===1?`باب ${by[0]}`:n===2?`بابان ${by[1]}`:n<11?`${n} أبواب ${by[2]}`:`${n} بابًا ${by[3]}`;
  }
  function describe(d,i) {
    return ['slide','hinge'].map(type=>{
      const some=list(d,i).filter(leaf=>leaf.type===type);
      if(!some.length)return '';
      const sizes=[...new Set(some.map(leaf=>round(leaf.w)))].sort((a,b)=>b-a);
      return counted(some.length,type==='slide')+t(' بعرض ',', ')+sizes.join(' / ')+t(' سم',' cm wide');
    }).filter(Boolean).join(t('، و','; '));
  }
  const label=d=>!any(d)?'':runs(d).every((_,i)=>mode(d,i)==='slide')?t('أبواب سحّابة','Sliding doors'):t('أبواب سحّابة وعادية','Sliding and hinged doors');
  const summary=d=>d.fit18&&runs(d).every(l=>l>0)
    ?[t('نظام الأبواب','Door system')+': '+runs(d).map((_,i)=>(runs(d).length>1?t('ضلع ','Run ')+(i+1)+' ':'')+describe(d,i)).join(' · ')]:[];

  // Plan ----------------------------------------------------------------------
  const TINT=['#8a5f3c','#a9ccd4','#6f9aa6'];
  /** Rails and panels at the front of each sliding group, drawn whenever the plan is. */
  function plan(d,open) {
    if(!any(d))return '';
    const poly=(at,x,w,a,b,fill,line)=>`<path d="M${[at(x,a),at(x+w,a),at(x+w,b),at(x,b)].map(p=>p.map(v=>v.toFixed(2)).join(' ')).join('L')}Z" fill="${fill}" stroke="${line}" stroke-width=".5"/>`;
    return '<g pointer-events="none" class="rails18">'+runs(d).map((_,i)=>{
      const at=C().frame(d,i),kinds=window.Fronts18?.list(d,i)||[],now=open?opened(d,i):list(d,i),seen=new Set();
      return now.map((leaf,k)=>{
        if(leaf.type!=='slide')return '';
        let s='';
        if(!seen.has(leaf.from)){seen.add(leaf.from);s=poly(at,leaf.from,leaf.span,d.depth-TRACK+1,d.depth,'#f3ecdf','#594739')}
        const a=d.depth-(leaf.track?4:8),lap=LAP/2;
        const x=Math.max(leaf.from,leaf.x-lap),end=Math.min(leaf.from+leaf.span,leaf.x+leaf.w+lap);
        return s+poly(at,x,end-x,a,a+3,TINT[kinds[k]||0],'#2b211a');
      }).join('');
    }).join('')+'</g>';
  }

  // Panel ---------------------------------------------------------------------
  let ui=null;
  const edit=()=>window.closetEdit18;
  const node=(tag,parent,cls,text)=>{
    const el=document.createElement(tag);
    if(cls)el.className=cls;
    if(text!==undefined)el.textContent=text;
    parent?.append(el);
    return el;
  };
  const icon={
    hinge:'<path d="M5 6h34v32H5ZM16 6v32M27.5 6v32M13.5 20v5M18.5 20v5M36 20v5"/>',
    slide:'<path d="M3 5h38M3 39h38M5 8h18v28H5ZM20 8h19v28H20M9 22h8m-2-2 2 2-2 2M35 22h-8m2-2-2 2 2 2"/>',
    mix:'<path d="M3 5h27M3 39h27M5 8h12v28H5ZM15 8h13v28H15M31 6h9v32h-9ZM34 20v5M8 22h5m-2-2 2 2-2 2M25 22h-5m2-2-2 2 2 2"/>'
  };
  const names=()=>({hinge:t('عادية بمفصلات','Hinged'),slide:t('سحّابة','Sliding'),mix:t('الاثنان معًا','Both')});
  // Show the change on the closed fronts, without leaving the 3D or room view.
  function change(fn) {
    edit().change(fn);edit().show(1);
  }
  function mount() {
    const lang=document.documentElement.lang,host=document.querySelector('.panelks');
    if(ui?.lang!==lang||!ui.box.isConnected) {
      ui?.box.remove();
      const box=node('section',null,'leaves18');
      const title=node('h3',box),arms=node('div',box,'arms18');
      const modes=node('div',box,'modes18');modes.setAttribute('role','group');modes.setAttribute('aria-label',t('نظام الأبواب','Door system'));
      const buttons=['hinge','slide','mix'].map(key=>{
        const b=node('button',modes);b.type='button';b.dataset.mode=key;
        b.innerHTML=`<svg viewBox="0 0 44 44" aria-hidden="true">${icon[key]}</svg>`;
        node('span',b,'',names()[key]);
        b.onclick=()=>{const {arm,model}=edit().state();if(mode(model,arm)!==key||!model.fit18||key==='hinge'&&model.runs[arm].some(b=>b.slide18))change(d=>setMode(d,arm,key))};
        return b;
      });
      const why=node('small',box),now=node('p',box,'now18');now.setAttribute('role','status');
      const units=node('div',box,'units18');
      const deep=node('div',box,'deep18'),fit=node('div',box,'deep18');
      node('p',deep,'',t('مجرى الباب السحّاب يأخذ نحو 10 سم من عمق الخزانة، فلا يبقى عمق كافٍ لتعليق الملابس.','The sliding rails take about 10 cm of depth, which leaves too little to hang clothes.'));
      const deeper=node('button',deep,'',t('اجعل العمق 60 سم','Set the depth to 60 cm'));deeper.type='button';deeper.onclick=()=>change(d=>{d.depth=60});
      node('p',fit,'',t('أبواب هذا التصميم موزّعة بالتساوي ولا تطابق الوحدات.','The doors of this design are equal and do not match the units.'));
      const match=node('button',fit,'',t('وازن الأبواب مع الوحدات','Match doors to the units'));match.type='button';match.onclick=()=>change(d=>upgrade(d));
      const every=node('button',box,'every18',t('طبّق على كل الأضلاع','Apply to all runs'));every.type='button';
      every.onclick=()=>{const {arm,model}=edit().state(),to=mode(model,arm);change(d=>runs(d).forEach((_,i)=>setMode(d,i,to)))};
      ui={lang,box,title,arms,buttons,why,now,units,deep,fit,every};
    }
    const fronts=document.querySelector('.fronts18');
    if(fronts?ui.box.nextElementSibling!==fronts:host.firstElementChild!==ui.box)fronts?fronts.before(ui.box):host.prepend(ui.box);
  }
  function segment(parent,label,options,value,pick) {
    const row=node('div',parent,'unit18');
    node('span',row,'',label);
    const group=node('div',row);group.setAttribute('role','group');group.setAttribute('aria-label',label);
    for(const [key,text] of options) {
      const b=node('button',group,'',text);b.type='button';b.setAttribute('aria-pressed',String(key===value));
      b.onclick=()=>{
        if(key===value)return;
        const at=[...ui.units.querySelectorAll('button')].indexOf(b);
        pick(key);ui.units.querySelectorAll('button')[at]?.focus({preventScroll:true});
      };
    }
  }
  function sync() {
    const d=window.ksCloset;
    if(!d?.runs||!edit())return;
    mount();
    const i=d.arm,length=runs(d),now=mode(d,i),wide=C().widths(d,i);
    ui.title.textContent=t('نظام الأبواب','Door system')+(length.length>1?t(' · ضلع ',' · Run ')+(i+1):'');
    ui.arms.hidden=length.length<2;
    ui.arms.replaceChildren(...length.map((_,k)=>{
      const b=node('button',null,'',t('ضلع ','Run ')+(k+1));b.type='button';b.setAttribute('aria-pressed',String(k===i));
      b.onclick=()=>{edit().select(k,0);ui.arms.children[k]?.focus({preventScroll:true})};
      return b;
    }));
    const reasons=ui.buttons.map(b=>can(d,i,b.dataset.mode));
    ui.buttons.forEach((b,k)=>{b.disabled=!!reasons[k];b.setAttribute('aria-pressed',String(!!d.fit18&&b.dataset.mode===now))});
    ui.why.textContent=reasons.find(Boolean)||'';
    ui.now.textContent=describe(d,i)+t('.','.');
    ui.fit.hidden=!!d.fit18;ui.deep.hidden=!shallow(d,i);
    ui.units.replaceChildren();
    if(d.fit18) {
      const wanted=d.runs[i].some(bay=>bay.slide18);
      d.runs[i].forEach((bay,j)=>{
        const name=t('القسم ','Unit ')+(j+1)+' · '+round(wide[j])+t(' سم',' cm'),slide=bay.slide18===1;
        if(wanted&&now!=='slide')segment(ui.units,name,[['hinge',t('مفصلات','Hinged')],['slide',t('سحّاب','Sliding')]],slide?'slide':'hinge',to=>change(m=>setSlide(m,i,j,to==='slide')));
        if(slid(d,i,j)||choices(wide[j]).length<2)return;
        segment(ui.units,wanted?t('أبواب القسم ','Doors of unit ')+(j+1):name,[[1,t('باب','One')],[2,t('بابان','Two')]],doorsOf(bay,wide[j]),n=>change(m=>setDoors(m,i,j,n)));
      });
      if(wanted&&groups(d,i).some(g=>!g.slide&&g.bays.some(j=>d.runs[i][j].slide18)))
        node('small',ui.units,'',t(`السحّاب يحتاج أقسامًا متجاورة مجموعها ${GROUP} سم أو أكثر. ما دون ذلك يُرسم بمفصلات.`,`Sliding needs neighbouring units of ${GROUP} cm or more together. Smaller groups are drawn hinged.`));
      else if(now==='hinge')node('small',ui.units,'',t(`لكل قسم حتى ${LEAF} سم باب، والأعرض بابان متقابلان.`,`Units up to ${LEAF} cm get one door; wider units get two that meet in the middle.`));
    }
    ui.every.hidden=length.length<2||length.every((_,k)=>mode(d,k)===now||can(d,k,now));
  }
  return {list,total,groups,panels,choices,mode,any,slides,slid,depth,shallow,blocked,opened,range,target,receive,upgrade,sanitize,can,setMode,setSlide,setDoors,keep,
    describe,label,summary,plan,sync,LAP,TRACK};
})();
