// installStudio is called with the site's bilingual options catalog.
function installStudio(catalogs) {
  const q=s=>document.querySelector(s);
  const en=()=>document.documentElement.lang==='en';
  const t=(a,b)=>en()?b:a;
  const kind=()=>q('#custom4').hidden?'closet':window.ksOther?.kind;
  const current=()=>kind()==='closet'?window.ksCloset:window.ksOther;
  const {valid,palette}=StudioFinish;
  const row=(key,ar,english,labels,other)=>[key,ar,english,labels.split('|'),other.split('|')];
  const light=row('ledTone','لون الإضاءة','Light colour','دافئ|محايد|بارد','Warm|Neutral|Cool');
  const glass=row('tint','لون الزجاج','Glass tint','شفاف|مصنفر|برونزي','Clear|Frosted|Bronze');
  const extra={
    closet:[
      row('front','تفصيل الضلف','Door detail','سادة|بإطار|مخددة|خطوط ذهبية','Plain|Shaker|Fluted|Gold bands'),
      row('pullShape','شكل المقابض','Handle shape','قضيب|دائري|طولي','Bar|Knob|Long pull'),
      row('strip','توزيع الإضاءة','LED placement','علوي|علوي وجانبي','Top|Top and sides'),light,glass
    ],
    kitchen:[row('tile','نمط الكسوة الخلفية','Tile pattern','لوح متصل|طوب عريض|طوب رفيع','Slab|Wide brick|Slim brick'),light,glass],
    'interior-door':[glass], 'exterior-door':[]
  };
  const fridges=()=>current().units.slice(0,current().shape+1).flat().filter(m=>Tall18.cold(m));
  const cooking=new Set(['hob','oven','hood']);
  const specs=new Set(['soft','bin','cutlery','fridge','runner','thick','arch']);
  // The host's catalogue ends at four hoods. A saved number past the list would be dropped.
  const options=k=>[...extra[k],...catalogs[k].filter(([id])=>id!=='ledTone'&&!(id==='handle'&&k==='closet'))
    .map(item=>k==='kitchen'&&item[0]==='hood'?[...item.slice(0,3),...[0,1].map(i=>Cook18.hoods.map(name=>name[i]))]:item)];
  const defaults={kitchen:{plinthH:1,oven:1,hood:1,topThick:2},closet:{interior:1,rail:1}};
  const paintKeys=k=>k==='kitchen'
    ? [['paint','السفليات','Base'],['upperPaint','العلويات','Upper'],['wall','الجدار','Wall']]
    : k==='closet'?[['paint','الخزانة','Wardrobe']]:[['paint','الباب','Door'],['trim','الحلق','Frame']];
  const safe=(k,data={})=>{
    const result={...defaults[k]};
    for(const [id,,,list] of options(k)) {
      const n=Number(data?.[id]);
      if(Number.isInteger(n)&&n>=0&&n<list.length) result[id]=n;
    }
    for(const [id] of paintKeys(k)) if(valid(data?.[id])) result[id]=data[id].toLowerCase();
    const decor=value=>{
      if(!value||typeof value!=='object') return;
      const source=value.source, code=value.code, texture=value.texture;
      if(!['egger','edc26','medad','hijazi'].includes(source)) return;
      if(typeof code!=='string'||!/^[A-Za-z0-9._-]{1,12}$/.test(code)) return;
      if(typeof texture!=='string'||!/^[A-Za-z0-9 ._\/&-]{0,20}$/.test(texture)) return;
      const saved={source,code,texture};
      if(valid(value.color)) saved.color=value.color.toLowerCase();
      return saved;
    };
    if(k==='closet'||k==='kitchen') {
      if(result.paint&&decor(data?.decor)) result.decor=decor(data.decor);
      if(k==='kitchen'&&result.upperPaint&&decor(data?.upperDecor)) result.upperDecor=decor(data.upperDecor);
      if(k==='kitchen'&&decor(data?.worktopDecor)) result.worktopDecor=decor(data.worktopDecor);
    }
    const doorCode=(value,prefix)=>typeof value==='string'&&value.startsWith(prefix)&&/^[A-Z0-9-]{3,32}$/.test(value)?value:'';
    if(k==='interior-door'||k==='exterior-door') {
      const wood=doorCode(data?.doorWood,'DOOR-');
      if(wood) result.doorWood=wood;
      if(k==='interior-door') {
        const core=doorCode(data?.doorCore,'CORE-');
        if(core) result.doorCore=core;
      }
    }
    for(const [id,max] of [['project',60],['room',40],['note',240]])
      if(typeof data?.[id]==='string') result[id]=data[id].slice(0,max);
    return result;
  };
  StudioFinish.initial=(k,d)=>{
    let data=d.custom16;
    if(!data) {
      try {data=JSON.parse(localStorage.getItem('sindian-options16-'+k));}catch{}
    }
    d.custom16=safe(k,data);
    if('led' in d) d.custom16.light=d.led?(d.custom16.light||1):0;
    if(k==='interior-door' && d.type) d.custom16.handleType??=2;
  };
  const panel=document.createElement('section');
  panel.id='opts16';
  const node=(tag,parent,text)=>{
    const e=document.createElement(tag);
    if(text!==undefined)e.textContent=text;
    parent.append(e);
    return e;
  };
  function button(parent,title,fn) {
    const b=node('button',parent,title);
    b.type='button';b.onclick=fn;
    return b;
  }
  function fold(title,id,opened=false) {
    const el=node('details',panel);el.className='fold16';el.open=opened;el.dataset.fold=id;
    node('summary',el,title);
    const box=node('div',el);box.className='grid16';return box;
  }
  let part='paint', product, language, syncPaint;
  const selected=()=>current()?.custom16||{};
  function needsGlass(k) {
    if(k==='closet') return !window.Fronts18.has(current(),2) && selected().mirror!==1;
    if(k==='kitchen') return !current()?.units?.[Editor8.arm]?.some(unit=>unit.u===1);
    return false;
  }
  // Keep inactive choices in the draft for switching back, not on the quote.
  function activeOptions(k) {
    const data={...selected()};
    const model=current();
    const glass=k==='kitchen'
      ? model?.units?.slice(0,model.shape+1).some(run=>run.some(m=>m.u===1))
      : k==='closet'?!needsGlass(k):data.glass;
    if(!glass)delete data.tint;
    if(!data.side && !data.top)delete data.glassType;
    if(!data.splash)delete data.tile;
    if(!data.light){delete data.ledTone;delete data.strip;}
    return data;
  }
  const name=c=>{
    const item=palette.find(([hex])=>hex===c);
    return item?t(item[1],item[2]):t('لون مخصص','Custom');
  };
  function lines(plain) {
    const k=kind(), d=activeOptions(k), list=[];
    if(!catalogs[k]) return list;
    for(const [id,a,b] of paintKeys(k)) if(valid(d[id])) {
      if(id==='paint'&&(d.doorWood||d.doorCore)) continue;
      const chosen=id==='paint'?d.decor:id==='upperPaint'?d.upperDecor:null;
      list.push(chosen&&window.Decor18
        ? Decor18.line(t(a,b),{...chosen,finish_texture:chosen.texture,name:Decor18.find(chosen)?.name||''})
        : `${t(a,b)} · ${t('دهان سادة','Solid paint')}: ${name(d[id])} ${d[id].toUpperCase()}`);
    }
    if(k==='kitchen'&&d.worktopDecor&&window.Decor18)
      list.push(Decor18.line(t('سطح العمل','Worktop'),{...d.worktopDecor,finish_texture:d.worktopDecor.texture,name:Decor18.find(d.worktopDecor)?.name||''}));
    if((k==='interior-door'||k==='exterior-door')&&d.doorWood&&window.DoorPick18) {
      const wood=DoorPick18.find(d.doorWood);
      if(wood) list.push(DoorPick18.line(t('نوع الخشب','Wood type'),wood));
    }
    if(k==='interior-door'&&d.doorCore&&window.DoorPick18) {
      const core=DoorPick18.find(d.doorCore);
      if(core) list.push(DoorPick18.line(t('الحشوة / اللوح','Core / board'),core));
    }
    if(k==='closet') list.push(...window.Leaves18.summary(current()),...window.Fronts18.summary(current(),plain));
    if(d.project) list.push(t('المشروع: ','Project: ')+d.project);
    if(d.room) list.push(t('المكان: ','Room: ')+d.room);
    if(k==='kitchen')list.push(...Cook18.lines(current(),d,options(k)));
    for(const [id,a,b,ar,english] of options(k)) {
      if(k==='kitchen'&&cooking.has(id))continue;
      if(k==='kitchen'&&id==='fridge'&&fridges().length) {
        for(const m of fridges())list.push(`${t('التبريد','Cooling')}: ${Tall18.kitName(m)} · ${Tall18.detail(m)}`);
        continue;
      }
      if(['tint','glassType','tile','ledTone','strip'].includes(id) && !(id in d))continue;
      // Mirror doors are listed by number above, so "none" would contradict them.
      if(id==='mirror'&&k==='closet'&&!d.mirror&&window.Fronts18.has(current(),1))continue;
      list.push(t(a,b)+': '+t(ar,english)[d[id]||0]);
    }
    if(d.note) list.push(t('ملاحظة: ','Note: ')+d.note);
    return list.concat(window.studio18Planning(current(),plain));
  }
  // plain: a customer's document, so no part codes and no workshop notes.
  window.studio18Planning=(d,plain=false)=>({closet:window.Closet18,kitchen:window.Kitchen18}[d?.kind||'closet']||window.Doors18)?.summary(d,plain)||[];
  function summary() {
    const spec=q('#spec15');
    if(!spec) return;
    let box=q('#sum16');
    if(!box) {box=node('div',spec);box.id='sum16';}
    const text=window.studio16Summary();
    if(box.textContent!==text) box.textContent=text;
  }
  function set(id,value,preview=true,record=true) {
    const k=kind(), d=current();
    if(!d||k!==product) return;
    const data=safe(k,{...selected(),...(id==='scheme'?value:{[id]:value})});
    // A solid colour replaces the decor on that part. A decor pick sends both together.
    if(id==='paint'||(id==='scheme'&&value&&'paint' in value&&!('decor' in value)&&!('doorWood' in value)&&!('doorCore' in value))) delete data.decor;
    if((k==='interior-door'||k==='exterior-door')&&(id==='paint'||(id==='scheme'&&value&&'paint' in value&&!('doorWood' in value)&&!('doorCore' in value)))) delete data.doorWood;
    if(id==='upperPaint'||(id==='scheme'&&value&&'upperPaint' in value&&!('upperDecor' in value))) delete data.upperDecor;
    if(id==='tile' && value && !data.splash) data.splash=2;
    if((id==='ledTone'||id==='strip')&&!data.light) data.light=1;
    if(id==='glassType'&&!data.side) data.side=1;
    if(id==='tint'&&k==='interior-door'&&!data.glass) data.glass=1;
    if(k==='closet') window.styleCloset16(data,id,record);
    else window.styleOther16(data,id,record);
    // A decor or wood pick changes the preview itself, so the room and 3D views stay open and redraw.
    const previewPick=id==='scheme'&&value&&['decor','upperDecor','worktopDecor','doorWood','doorCore','paint','upperPaint'].some(key=>key in value);
    // Sketch-only changes reveal the relevant elevation, not a stale orbit view.
    if(preview && !previewPick && !paintKeys(k).some(([key])=>key===id) && q('#atelier').classList.contains('orbitOn')) {
      if(q('#room11')?.getAttribute('aria-pressed')==='true') q('#live15 button')?.click();
      else q('#flat5').click();
    }
    sync();
  }
  function paintBox(box,k) {
    const keys=paintKeys(k), tabs=node('div',box);
    tabs.className='parts16';
    const buttons=keys.map(([key,a,b])=>button(tabs,t(a,b),()=>{part=key;syncPaint();}));
    if(keys.length===1)tabs.hidden=true;
    const grid=node('div',box);grid.className='paints16';
    const swatches=palette.map(([c,a,b])=>{
      const btn=button(grid,'',()=>set(part,c));
      btn.style.backgroundColor=c;btn.dataset.color=c;
      btn.title=`${t(a,b)} · ${c.toUpperCase()}`;btn.setAttribute('aria-label',btn.title);
      return btn;
    });
    const picker=node('div',box);picker.className='picker16';
    const input=node('input',picker);input.type='color';
    input.setAttribute('aria-label',t('اختيار لون سادة مخصص','Custom solid paint'));
    let recording=true;
    input.oninput=()=>{set(part,input.value,true,recording);recording=false;};
    input.onchange=()=>{if(selected()[part]!==input.value)set(part,input.value);recording=true;};
    input.onblur=()=>recording=true;
    const caption=node('output',picker);caption.setAttribute('aria-live','polite');
    const clear=button(picker,'',()=>set(part,null));
    const hint=node('small',box,t('الدهان يغيّر المظهر فقط. اختر نوع الخشب من الخامات.','Paint changes appearance only. Choose the underlying wood in finishes.'));
    hint.className='hint16';
    const schemes=[];
    if(keys.length>1) {
      node('strong',box,t('تنسيقات جاهزة','Colour combinations'));
      const collection=node('div',box);collection.className='schemes17';
      for(const [ar,en,first,second] of [
        ['واحة','Oasis','#21493e','#f4eddd'],['ساحل','Coast','#253852','#aec4d0'],
        ['صحراء','Desert','#72554c','#e4d4b9'],['غيم','Mist','#35393b','#d8dcda']
      ]) {
        const pair={paint:first,[keys[1][0]]:second};
        const b=button(collection,t(ar,en),()=>set('scheme',pair,false));
        b.style.setProperty('--one',first);
        b.style.setProperty('--two',second);
        b.title=keys.slice(0,2).map(([id,a,b])=>t(a,b)+': '+name(pair[id])).join(' · ');
        schemes.push([b,pair]);
      }
    }
    let decorPart='paint', decorUi, decorButtons, decorKeys, markDecorParts;
    if((k==='closet'||k==='kitchen')&&window.Decor18) {
      node('strong',box,t('اختر الخامة / اللون','Choose the decor'));
      const decorTabs=node('div',box);decorTabs.className='parts16';
      decorKeys=k==='kitchen'?[['paint','السفليات','Base'],['upperPaint','العلويات','Upper'],['worktop','سطح العمل','Worktop']]:[['paint','الخزانة','Wardrobe']];
      decorButtons=decorKeys.map(([key,a,b])=>button(decorTabs,t(a,b),()=>{decorPart=key;syncPaint();}));
      const decorSaved=key=>key==='worktop'?selected().worktopDecor:key==='upperPaint'?selected().upperDecor:selected().decor;
      markDecorParts=()=>decorButtons?.forEach((b,i)=>{
        const [key,a,en]=decorKeys[i], saved=decorSaved(key), picked=Decor18.shortChoice(saved);
        b.replaceChildren();
        const name=document.createElement('strong');name.textContent=t(a,en);
        const detail=document.createElement('small');detail.textContent=picked||t('لم تُختر عينة','No sample yet');
        b.append(name,detail);
        b.setAttribute('aria-pressed',decorPart===key);
        b.setAttribute('aria-label',t(a,en)+(picked?' · '+picked:''));
      });
      if(decorKeys.length===1)decorTabs.hidden=true;
      const decorHost=node('div',box);
      decorUi=Decor18.mount(decorHost,k,()=>{
        const saved=decorPart==='worktop'?selected().worktopDecor:decorPart==='upperPaint'?selected().upperDecor:selected().decor;
        return saved||null;
      },item=>{
        const saved={source:item.source,code:item.code,texture:item.finish_texture,color:item.color};
        if(decorPart==='worktop') set('scheme',{...selected(),worktopDecor:saved},false);
        else if(decorPart==='upperPaint') set('scheme',{upperPaint:item.color,upperDecor:saved});
        else set('scheme',{paint:item.color,decor:saved});
        if(k==='closet') document.querySelector('#mode1')?.click();
      });
      const clearDecor=button(box,t('أزل العينة','Remove the decor'),()=>{
        if(decorPart==='worktop'){const next={...selected()};delete next.worktopDecor;set('scheme',next,false);}
        else if(decorPart==='upperPaint') set('upperPaint',null);
        else set('paint',null);
      });
      clearDecor.className='decorClear18';
    }
    let doorUi;
    if((k==='interior-door'||k==='exterior-door')&&window.DoorPick18) {
      const doorHost=node('div',box);
      doorUi=DoorPick18.mount(doorHost,k,()=>({wood:selected().doorWood||'',core:selected().doorCore||''}),item=>{
        if(item.kind==='core') set('scheme',{...selected(),doorCore:item.code,paint:selected().doorWood?selected().paint:item.color});
        else set('scheme',{paint:item.color,doorWood:item.code,doorCore:selected().doorCore});
      });
      button(box,t('أزل عينة الباب','Remove the door sample'),()=>{
        const next={...selected()};
        delete next.doorWood;delete next.doorCore;
        set('scheme',next);
        set('paint',null);
      });
    }
    syncPaint=()=>{
      const c=selected()[part];
      schemes.forEach(([b,pair])=>b.setAttribute('aria-pressed',Object.keys(pair).every(key=>selected()[key]===pair[key])));
      buttons.forEach((b,i)=>b.setAttribute('aria-pressed',part===keys[i][0]));
      swatches.forEach(b=>b.setAttribute('aria-pressed',c===b.dataset.color&&!(part==='paint'?selected().decor:part==='upperPaint'?selected().upperDecor:null)));
      input.value=c||'#cfaf90';
      caption.textContent=c?name(c)+' · '+c.toUpperCase():t('لون مخصص','Custom colour');
      clear.textContent=['trim','wall'].includes(part)?t('افتراضي','Reset'):t('خشبي','Wood');
      clear.setAttribute('aria-pressed',!c);
      markDecorParts?.();
      decorUi?.refresh();
      doorUi?.refresh();
    };
  }
  function render(k) {
    product=k;language=en();part='paint';
    panel.replaceChildren();
    paintBox(fold(t('ألوان سادة','Solid colours'),'paint',true),k);
    const cook=k==='kitchen'&&fold(t('الموقد والفرن والشفاط','Hob, oven and hood'),'cook',true);
    if(cook)node('div',cook).id='cookFit18';
    const visual=fold(t('تفاصيل المعاينة','Preview details'),'fittings',true);
    const production=fold(t('مواصفات التنفيذ','Production details'),'production');
    const info=node('small',visual,t('تظهر التفاصيل في الرسم حسب نوع الوحدة. القطع المخفية لا تظهر في الواجهة.','Visible fittings appear on compatible units. Concealed hardware is not shown.'));
    info.className='hint16';
    for(const [id,a,b,ar,english] of options(k)) {
      // The hood has its own picker, and each unit says whether it has an oven.
      if(k==='kitchen'&&id==='hood')continue;
      const field=node('label',cooking.has(id)&&cook||(specs.has(id)?production:visual),t(id==='hob'?'نوع الموقد':id==='oven'?'نوع الفرن تحت السطح':a,id==='hob'?'Hob type':id==='oven'?'Oven type under the worktop':b));
      const select=node('select',field);
      select.dataset.opt=id;
      t(ar,english).forEach((text,i)=>{if(id!=='oven'||i)select.add(new Option(text,i))});
      if(id==='tint' && k!=='interior-door') {
        node('small',field,k==='closet'
          ? t('اجعل بابًا واحدًا على الأقل زجاجيًا من الخامات أولًا.','Make at least one door glass under Finish first.')
          : t('اختر وحدة علوية زجاجية أولًا في هذا الضلع.','Add a glass upper on this run first.')).className='hint16';
      }
      select.oninput=()=>set(id,+select.value,!specs.has(id));
      select.onchange=()=>{if(+select.value!==(selected()[id]||0))select.oninput();};
    }
    const notes=fold(t('المشروع والملاحظات','Project and notes'),'project');
    for(const [id,a,b,max] of [['project','المشروع','Project',60],['room','المكان','Room',40],['note','ملاحظات','Notes',240]]) {
      const field=node(id==='note'?'textarea':'input',node('label',notes,t(a,b)));
      field.maxLength=max;field.dataset.opt=id;
      field.oninput=()=>set(id,field.value,false,false);
    }
  }
  function sync() {
    const k=kind();
    if(!catalogs[k]) return;
    const host=q(k==='closet'?'.panelks':'#controls4');
    if(panel.parentElement!==host)host.prepend(panel);
    if(k!==product || language!==en())render(k);
    const d=selected();
    if(d.decor&&!d.paint) delete d.decor;
    if(d.upperDecor&&!d.upperPaint) delete d.upperDecor;
    for(const field of panel.querySelectorAll('[data-opt]')) {
      if(field.dataset.opt==='tint' && field.nextElementSibling) {
        field.disabled=needsGlass(k);
        field.nextElementSibling.hidden=!field.disabled;
      }
      const value=String(d[field.dataset.opt]??(field.tagName==='SELECT'?0:''));
      if(field.value!==value) field.value=value;
    }
    if(k==='kitchen') {
      Cook18.fittings(q('#cookFit18'));
      for(const id of ['hob','oven'])panel.querySelector(`[data-opt=${id}]`).parentElement.hidden=!Cook18.uses(current(),id);
      // A fridge is now a tall cabinet. The old choice stays only where a saved design uses it.
      panel.querySelector('[data-opt=fridge]').parentElement.hidden=!d.fridge||fridges().length>0;
    }
    syncPaint();summary();
    if(k==='closet'||k==='kitchen') Decor18?.apply(current(),k);
    if(k==='interior-door'||k==='exterior-door') DoorPick18?.apply(current(),k);
  }
  window.studio16Summary=(plain=false)=>[t('خيارات التخصيص','Custom options'),...lines(plain)].join('\n');
  const quote=window.ksQuote;
  window.ksQuote=(product,data,views)=>{
    const design=current();
    // The customer receives this quote. It keeps a limited length, so optional planning details go last.
    const planning=window.studio18Planning(design,true),options=lines(true).filter(line=>!planning.includes(line));
    const text=[...options,Parts18.tidy(data.summary||''),...planning].filter(Boolean).join('\n');
    for(const [i,[,svg]] of views.entries()) {
      if(product==='closet')svg.dataset.run=Math.floor(i/2);
      svg.querySelectorAll('[data-handle],[data-door]').forEach(el=>el.remove());
      Parts18.measured(svg,el=>Parts18.annotate(el,design,true));
      Decor18?.apply(design,product,svg);
      DoorPick18?.apply(design,product,svg);
    }
    const encoder=new TextEncoder();
    let length=0,summary='';
    for(const ch of text) {
      length+=encoder.encode(ch).length;
      if(length>5900)break;
      summary+=ch;
    }
    return quote(product,{...data,summary,options16:activeOptions(product),extras:window.Extras18.count(design)},views);
  };
  const spec=q('#spec15');
  if(spec)new MutationObserver(summary).observe(spec,{childList:true});
  const observer=new MutationObserver(sync);
  for(const id of ['#cabinet','#sk4','#products']) observer.observe(q(id),{childList:true});
  const picture=window.ksImage;
  if(picture) window.ksImage=async svg=>{await Decor18?.inline(svg);return picture(svg);};
  Decor18?.load();
  DoorPick18?.load().then(()=>sync()).catch(()=>{});
  window.styleCloset16?.();
  if(kind()!=='closet')window.styleOther16?.();
  sync();
}
