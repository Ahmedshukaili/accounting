// Wardrobe doors: each one is wood, mirror or glass.
// A design stores only the doors the customer changed, so older designs keep their look.
window.Fronts18=(()=>{
  const t=(ar,en)=>document.documentElement.lang==='en'?en:ar;
  const MOST=20;
  const count=(d,i)=>window.Leaves18.list(d,i).length;
  const runs=d=>window.Closet18.lengths(d);
  const middle=n=>Math.floor((n-1)/2);
  // 0 wood, 1 mirror, 2 glass, from the left as in the drawing.
  function list(d,i) {
    const n=count(d,i),own=d.front18?.[i],base=d.door==='glass'?2:0;
    if(!(n>0))return [];
    return Array.from({length:n},(_,j)=>own?.[j]??(d.custom16?.mirror===2&&j===middle(n)?1:base));
  }
  const all=d=>runs(d).map((_,i)=>list(d,i));
  const has=(d,kind)=>all(d).some(run=>run.includes(kind));
  function choice(d) {
    const kinds=new Set(all(d).flat());
    return kinds.size>1?'mixed':['regular','mirror','glass'][[...kinds][0]??0];
  }
  function put(d,i,j,kind) {
    const next=[0,1,2].map(k=>Array.from({length:MOST},(_,n)=>d.front18?.[k]?.[n]??null));
    next[i][j]=kind;
    d.front18=next;
  }
  // The older "mirror on door" option has no fixed door; pin it before single doors change.
  function pin(d) {
    if(d.custom16?.mirror!==2)return;
    runs(d).forEach((_,i)=>{const j=middle(count(d,i));if(d.front18?.[i]?.[j]==null)put(d,i,j,1)});
    d.custom16={...d.custom16,mirror:0};
  }
  function set(d,i,j,kind) {pin(d);put(d,i,j,kind)}
  function setAll(d,kind) {
    if(d.custom16?.mirror===2)d.custom16={...d.custom16,mirror:0};
    if(kind===(d.door==='glass'?2:0))delete d.front18;
    else d.front18=[0,1,2].map(()=>Array(MOST).fill(kind));
  }
  // The front of every door at once, run by run.
  function fill(d,kinds) {
    if(d.custom16?.mirror===2)d.custom16={...d.custom16,mirror:0};
    const base=d.door==='glass'?2:0;
    if(kinds.flat().every(kind=>kind===base)){delete d.front18;return}
    d.front18=[0,1,2].map(i=>Array.from({length:MOST},(_,j)=>kinds[i]?.[j]??null));
  }
  // Choosing "mirror on door" again must win over earlier choices for that door.
  function release(d) {
    if(d.front18)runs(d).forEach((_,i)=>{if(d.front18[i])d.front18[i][middle(count(d,i))]=null});
  }
  function sanitize(d) {
    const from=Array.isArray(d.front18)?d.front18:[];
    const next=[0,1,2].map(i=>Array.from({length:MOST},(_,j)=>[0,1,2].includes(from[i]?.[j])?from[i][j]:null));
    if(next.flat().some(v=>v!==null))d.front18=next;else delete d.front18;
    // The calculator reads this to see whether its number of glass doors still stands.
    if(d.fit18&&runs(d).every(l=>l>0))d.pane18=all(d).flat().filter(k=>k===2).length;
    return d;
  }

  const kinds=()=>[t('خشب','Wood'),t('مرآة','Mirror'),t('زجاج','Glass')];
  const tint=d=>[t('شفاف','clear'),t('مصنفر','frosted'),t('برونزي','bronze')][d.custom16?.tint||0];
  const name=(d,kind)=>kind===2?`${kinds()[2]} ${tint(d)}`:kinds()[kind];
  const code=(i,j)=>`${'ABC'[i]}F${j+1}`;
  // Part codes belong to management; a customer sees the door's number.
  const manager=()=>document.querySelector('#room11')?.dataset.mode==='admin';
  const coded=(i,j)=>manager()?` · ${code(i,j)}`:'';
  function label(d) {
    const now=choice(d),n=all(d).flat().length;
    if(now==='regular')return t('واجهات عادية','Solid fronts');
    if(now==='glass')return n+t(' أبواب زجاجية',' glass doors');
    if(now==='mirror')return n+t(' أبواب مرايا',' mirror doors');
    const each=all(d).flat();
    return t('أبواب مختلطة: ','Mixed doors: ')+[0,1,2].filter(k=>each.includes(k)).map(k=>`${name(d,k)} ${each.filter(v=>v===k).length}`).join(t('، ',', '));
  }
  const place=(d,i,j)=>(runs(d).length>1?t('ضلع ','Run ')+(i+1)+' ':'')+t('باب ','Door ')+(j+1)+':';
  const summary=(d,plain)=>choice(d)==='mixed'||d.front18
    ?[t('واجهات الأبواب','Door fronts')+': '+all(d).flatMap((run,i)=>run.map((k,j)=>`${plain?place(d,i,j):code(i,j)} ${name(d,k)}`)).join(' · ')]:[];
  // The calculator prices glass doors by their number and knows no other door type.
  const handoff=d=>{
    const n=all(d).flat().filter(k=>k===2).length;
    return {door:n?'glass':'regular',glass:n||d.glass};
  };

  // Drawing overlay, revealed by CSS on the live canvas only --------------------
  let picked=null,ui=null;
  const edit=()=>window.closetEdit18;
  const paintTab=()=>document.querySelector('.panelks')?.closest('.inspector17')?.dataset.tab==='paint';
  const current=d=>picked&&picked.j<(list(d,picked.i)?.length||0)&&picked.i<runs(d).length?picked:null;
  function overlay(d,i,h,scale) {
    const now=current(d),run=list(d,i),leaves=window.Leaves18.list(d,i),names=kinds(),tags=paintTab();
    const pixel=document.getElementById('cabinet')?.getScreenCTM()?.a||1,big=Math.min(1.7,Math.max(1,1/pixel))/scale;
    return run.map((kind,j)=>{
      const {x,w:z}=leaves[j],on=now?.i===i&&now.j===j,mid=x+z/2,size=Math.min(12*big,z/3.1),high=size*1.75,wide=Math.min(z-3,size*3.2);
      const tag=tags||on?`<rect x="${mid-wide/2}" y="${7}" width="${wide}" height="${high}" rx="${high/2}" fill="${on?'#342218':'#fffaf0'}" stroke="#342218" stroke-width="${.8/scale}"/>`
        +`<text direction="ltr" text-anchor="middle" x="${mid}" y="${7+high*.7}" font-size="${size}" font-weight="700" font-family="Arial" fill="${on?'#ffe3b4':'#342218'}">${manager()?code(i,j):j+1}</text>`:'';
      const frame=on?`<rect x="${x+1.5}" y="1.5" width="${z-3}" height="${h-2}" fill="none" stroke="#342218" stroke-width="${6/scale}"/><rect x="${x+1.5}" y="1.5" width="${z-3}" height="${h-2}" fill="none" stroke="#ffc65c" stroke-width="${3.4/scale}"/>`:'';
      return `<g data-door="${j}" display="none" role="button" tabindex="0" aria-pressed="${on}" aria-label="${t('باب ','Door ')}${j+1}${coded(i,j)} · ${names[kind]}">`
        +`<rect class="hit18" x="${x}" y="0" width="${z}" height="${h}" fill="transparent"/>${frame}${tag}</g>`;
    }).join('');
  }
  function select(i,j) {
    const before=picked;picked={i,j};
    if(!edit().front(i)){picked=before;return}
    document.querySelector('.panelks').scrollTop=0;
    // The marker is on the flat elevation, so leave the 3D and room views.
    if(document.querySelector('#atelier').classList.contains('orbitOn')) {
      if(document.querySelector('#room11')?.getAttribute('aria-pressed')==='true')document.querySelector('#live15 button')?.click();
      else document.querySelector('#flat5').click();
    }
  }
  function connect(svg) {
    const hit=event=>event.target.closest?.('[data-door]');
    svg.addEventListener('click',event=>{const el=hit(event);if(el)select(edit().state().arm,+el.dataset.door)});
    svg.addEventListener('keydown',event=>{
      const el=hit(event);
      if(!el||!['Enter',' '].includes(event.key))return;
      event.preventDefault();
      el.dispatchEvent(new MouseEvent('click',{bubbles:true,composed:true}));
      svg.querySelector(`[data-door="${el.dataset.door}"]`)?.focus({preventScroll:true});
    });
  }

  // Panel ---------------------------------------------------------------------
  const node=(tag,parent,cls,text)=>{
    const el=document.createElement(tag);
    if(cls)el.className=cls;
    if(text!==undefined)el.textContent=text;
    parent?.append(el);
    return el;
  };
  function mount() {
    const host=document.querySelector('.panelks'),lang=document.documentElement.lang;
    if(ui?.lang===lang&&ui.box.isConnected) {
      if(!host.contains(ui.box))host.prepend(ui.box);
      return;
    }
    if(!ui)connect(document.getElementById('cabinet'));
    ui?.box.remove();
    const box=node('section',null,'fronts18'),names=kinds();
    node('h3',box,'',t('واجهة كل باب','Front of each door'));
    node('p',box,'',t('اضغط الباب في الرسم أو من القائمة، ثم اختر واجهته.','Tap a door in the drawing or in the list, then choose its front.'));
    const doors=node('div',box,'doors18');
    const now=node('p',box,'now18');now.setAttribute('role','status');
    const choices=node('div',box,'kinds18');
    choices.setAttribute('role','group');choices.setAttribute('aria-label',t('واجهة الباب المختار','Front of the selected door'));
    const buttons=names.map((text,kind)=>{
      const b=node('button',choices);b.type='button';b.dataset.kind=kind;
      node('i',b);node('span',b,'',text);
      b.onclick=()=>{
        const at=current(edit().state().model);
        if(at&&list(edit().state().model,at.i)[at.j]!==kind)edit().change(d=>set(d,at.i,at.j,kind));
      };
      return b;
    });
    const every=node('button',box,'every18');every.type='button';
    every.onclick=()=>{
      const d=edit().state().model,at=current(d);
      if(at){const kind=list(d,at.i)[at.j];edit().change(m=>setAll(m,kind))}
    };
    const hint=node('small',box);hint.dir='auto';
    host.prepend(box);
    ui={lang,box,doors,now,buttons,every,hint};
  }
  function sync() {
    const d=window.ksCloset;
    if(!d?.runs||!window.closetEdit18)return;
    mount();window.Leaves18.sync();
    const now=current(d),names=kinds(),every=all(d);
    ui.doors.replaceChildren(...every.map((run,i)=>{
      const group=node('div');
      if(every.length>1)node('span',group,'run18',t('ضلع ','Run ')+(i+1));
      const row=node('div',group,'row18');row.dir='ltr';
      run.forEach((kind,j)=>{
        const b=node('button',row),on=now?.i===i&&now.j===j;
        b.type='button';b.dataset.pick=code(i,j);b.dataset.kind=kind;
        b.setAttribute('aria-pressed',String(on));
        b.setAttribute('aria-label',`${t('باب ','Door ')}${j+1}${coded(i,j)} · ${names[kind]}`);
        node('i',b);node('b',b,'',String(j+1));node('span',b,'',names[kind]).dir='auto';
        b.onclick=()=>{select(i,j);ui.doors.querySelector(`[data-pick="${code(i,j)}"]`)?.focus({preventScroll:true})};
      });
      return group;
    }));
    const kind=now?every[now.i][now.j]:null;
    const wide=now&&Math.round(window.Leaves18.list(d,now.i)[now.j].w*10)/10;
    ui.now.textContent=now?`${t('الباب المختار: ','Selected: door ')}${now.j+1}${every.length>1?t(' في ضلع ',' on run ')+(now.i+1):''}${coded(now.i,now.j)} · ${t('العرض ','width ')}${wide} ${t('سم','cm')}`
      :t('لم تختر بابًا بعد.','No door selected yet.');
    ui.box.classList.toggle('idle18',!now);
    ui.buttons.forEach((b,k)=>{b.disabled=!now;b.setAttribute('aria-pressed',String(k===kind))});
    ui.every.disabled=!now||every.flat().every(k=>k===kind);
    ui.every.textContent=now?t(`طبّق «${names[kind]}» على كل الأبواب`,`Apply ${names[kind].toLowerCase()} to all doors`):t('طبّق على كل الأبواب','Apply to all doors');
    ui.hint.textContent=has(d,2)?t('لون الزجاج واحد لكل الأبواب الزجاجية، ويُختار من التجهيزات.','All glass doors share one glass tint, chosen under Fittings.'):'';
    // This native field counts every door once the customer mixes the fronts.
    const total=document.getElementById('glass')?.parentElement;
    if(total) {
      if(window.Leaves18.any(d))total.hidden=true;
      const mixed=has(d,0)||has(d,1);
      total.querySelector('[lang=ar]').textContent=mixed?'إجمالي الأبواب':'إجمالي الأبواب الزجاجية';
      total.querySelector('[lang=en]').textContent=mixed?'Total doors':'Total glass doors';
    }
  }
  return {list,all,has,choice,set,setAll,fill,release,sanitize,kinds,name,code,label,summary,handoff,overlay,select,sync};
})();
