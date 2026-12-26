// A common shell for the two native editors. The original inputs still own
// validation, history, project persistence and calculator transfers.
(() => {
  const q=s=>document.querySelector(s);
  const all=s=>Array.from(document.querySelectorAll(s));
  const t=(ar,en)=>document.documentElement.lang==='en'?en:ar;
  const stage=q('#atelier'), top=q('#top7');
  const kind=()=>q('#custom4').hidden?'closet':window.ksOther?.kind;
  const model=()=>kind()==='closet'?window.ksCloset:window.ksOther;
  const board=()=>q(kind()==='closet'?'.drawingboard':'#drawing4');
  const drawing=()=>q(kind()==='closet'?'#cabinet':'#sk4');
  const host=()=>q(kind()==='closet'?'.panelks':'#controls4');
  const icons={
    size:'M3 16 16 3l5 5L8 21ZM7 13l2 2m1-5 3 3m0-6 2 2',
    layout:'M3 3h18v18H3ZM12 3v18M3 9h9m0 6h9',
    paint:'M12 3C7 3 3 7 3 12s4 9 9 9c5 0-1-6 4-6 8 0 6-12-4-12ZM7 12h.5M10 8h.5M15 8h.5',
    tune:'M4 6h4m4 0h8M4 12h9m4 0h3M4 18h2m4 0h10M8 4v4m9 2v4M6 16v4',
    folder:'M2 5h8l3 3h9v12H2ZM2 10h20',
    sheet:'M5 2h10l4 4v16H5ZM14 2v6h5M9 12h6M9 16h6',
    calculator:'M5 2h14v20H5ZM8 6h8M9 11h.5m5 0h.5M9 15h.5m5 0h.5M9 18h.5m5 0h.5',
    cube:'M12 2 3 7v10l9 5 9-5V7ZM3 7l9 5 9-5M12 12v10',
    room:'M2 10 12 2l10 8M5 8v13h14V8M10 21v-8h4v8',
    flat:'M3 4h18v16H3ZM8 4v16m0-9h13',
    undo:'M8 4 3 9l5 5M3 9h11a6 6 0 0 1 0 12h-3',
    redo:'M16 4l5 5-5 5m5-5H10a6 6 0 0 0 0 12h3',
    focus:'M9 3H3v6M15 3h6v6M9 21H3v-6m12 6h6v-6',
    more:'M5 12h.4m6.4 0h.4m6.4 0h.4',
    plus:'M4 12h16M12 4v16',minus:'M4 12h16',
    grid:'M8 3v18M16 3v18M3 8h18M3 16h18',
    dims:'M3 5v14M21 5v14M3 12h18M7 9l-4 3 4 3m10-6 4 3-4 3',
    space:'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5M8 12h8M12 8v8',
    template:'M3 3h7v7H3ZM14 3h7v7h-7ZM3 14h7v7H3Zm11 0h7v7h-7Z',
    closet:'M3 2h18v20H3ZM12 2v20M9 10v4m6-4v4',
    kitchen:'M2 3h20v6H2ZM2 14h20v7H2ZM9 3v6m6-6v6M9 14v7m6-7v7',
    'interior-door':'M3 21h18M5 21V3h14v18M15 12h.4',
    'exterior-door':'M2 21h20M4 21V9a8 7 0 0 1 16 0v12M4 9h16m-8 0v12M9 14v2m6-2v2'
  };
  function node(tag,parent,cls) {
    const el=document.createElement(tag);
    if(cls)el.className=cls;
    parent.append(el);
    return el;
  }
  function icon(key) {
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('viewBox','0 0 24 24');
    svg.setAttribute('aria-hidden','true');
    svg.classList.add('icon17');
    const path=document.createElementNS(svg.namespaceURI,'path');
    path.setAttribute('d',icons[key]);
    if(key==='more')path.setAttribute('stroke-width',4);
    svg.append(path);
    return svg;
  }
  function button(parent,key,ar,en,fn,compact=false) {
    const b=node('button',parent,'control17');
    b.type='button';
    if(key)b.append(icon(key));
    b.dataset.ar=ar;b.dataset.en=en;
    if(!compact)node('span',b);
    b.onclick=fn;
    return b;
  }
  const press=(button,on)=>button.setAttribute('aria-pressed',String(!!on));
  const click=selector=>()=>q(selector)?.click();
  const quote=()=>q(kind()==='closet'?'#price':'#studioQuote');
  const workspaces=[q('.panelks').closest('.ks-work'),q('#custom4')];
  const panes=workspaces.map(el=>{
    const side=node('aside',el,'inspector17');
    const fields=el.querySelector('.panelks,#controls4');
    const tabs=node('nav',side,'tabs17');
    side.append(fields);
    const bottom=node('div',side,'bottom17');
    const notice=node('div',bottom,'notice17');
    notice.setAttribute('role','status');
    // For a customer this also sends the drawings to management (request18.js), so say so.
    const own=q('#room11').dataset.mode!=='admin';
    const sheets=button(bottom,'sheet',own?'اطلب اللوحات':'اللوحات',own?'Request drawings':'Sheets',()=>window.openSheets17());
    const calc=button(bottom,'calculator','اطلب عرض سعر','Request a quote',()=>quote().click());
    calc.classList.add('primary17');
    return {side,tabs,fields,notice,sheets,calc};
  });
  const pane=()=>panes[kind()==='closet'?0:1];
  const tabs=[
    ['size','المقاسات','Size'],['layout','التقسيم','Layout'],
    ['space','الغرفة','Room'],['paint','الخامات','Finish'],['tune','التجهيزات','Fittings'],['sheet','المشروع','Project']
  ];
  const selected=new Map();
  const active=()=>selected.get(kind())||'size';
  const isDoor=()=>kind().endsWith('door');
  const feature=()=>({closet:window.Closet18,kitchen:window.Kitchen18}[kind()]||window.Doors18);
  const spaceLabel=()=>kind()==='closet'?['السعة','Capacity']:isDoor()?['الفتح','Swing']:['الغرفة','Room'];
  // Native forms are rebuilt after structural edits, so the host is replaced with them.
  function mountFeature(fields) {
    let host=fields.querySelector(':scope > .tool18');
    const key=kind()+document.documentElement.lang;
    if(host?.dataset.key===key){feature().sync();return}
    if(!host)host=node('section',fields,'tool18');
    host.dataset.key=key;host.replaceChildren();
    feature().mount(host);feature().sync();
  }
  function applyTab(id,activate=true) {
    const {side,tabs,fields}=pane();
    if(activate && !valid()) {
      fields.querySelector('input:invalid')?.reportValidity();
      return;
    }
    selected.set(kind(),id);
    side.dataset.tab=id;
    for(const b of tabs.children) {
      b.hidden=b.dataset.id==='layout' && isDoor();
      if(b.dataset.id==='space') {
        [b.dataset.ar,b.dataset.en]=spaceLabel();
        b.querySelector('span').textContent=t(...spaceLabel());
        b.title=t(...spaceLabel());b.setAttribute('aria-label',b.title);
      }
      press(b,id===b.dataset.id);
    }
    fields.scrollTop=0;
    if(!activate)return;
    if(kind()==='closet') {
      const target={size:0,layout:1,paint:2}[id];
      if(target!==undefined)q('#step'+target).click();
    } else if(kind()==='kitchen') {
      const target={size:0,layout:2,paint:3}[id];
      if(target!==undefined)q('#tabs9')?.children[target]?.click();
    }
    if(id==='sheet') q('#opts16 [data-fold=project]').open=true;
    if(id==='tune') q('#opts16 [data-fold=fittings]').open=true;
    if(id==='paint') q('#opts16 [data-fold=paint]').open=true;
  }
  function valid() {
    return !!model()&&!quote().disabled&&!host().querySelector('input:invalid');
  }
  for(const {tabs:nav} of panes)for(const [key,ar,en] of tabs) {
    const b=button(nav,key,ar,en,()=>applyTab(key));
    b.dataset.id=key;
  }

  const products=q('#products');
  top.querySelector('#room11').before(products);
  const saved=button(top,'folder','تصاميمي','My designs',click('#open8'));
  top.insertBefore(saved,q('#full10'));
  const toolbar=node('div',stage,'bar17');
  stage.prepend(toolbar);
  const views=node('div',toolbar,'view17');
  const viewBtns=[
    button(views,'flat','رسم ثنائي','Sketch',()=>q(q('#live15')?.hidden?'#flat5':'#live15 button').click()),
    button(views,'cube','مجسّم','3D',click('#solid5')),
    button(views,'room','غرفة','Room',click('#room11'))
  ];
  const history=node('div',toolbar,'history17');
  const travel=i=>kind()==='closet'?q(i?'#redo8':'#undo'):q('.actions8')?.children[i];
  const undo=button(history,'undo','تراجع','Undo',()=>travel(0)?.click(),true);
  const redo=button(history,'redo','إعادة','Redo',()=>travel(1)?.click(),true);
  const title=node('div',toolbar,'title17');
  const project=node('strong',title), dimensions=node('bdi',title);
  dimensions.dir='ltr';
  const dropdown=node('details',toolbar,'menu17');
  const trigger=node('summary',dropdown);trigger.append(icon('more'));
  const menu=node('div',dropdown);
  const layout=button(toolbar,'template','قوالب','Templates',click('#orbitBar button:last-child'));
  const focus=button(toolbar,'focus','إخفاء الأدوات','Focus mode',()=>toggleFocus(),true);
  toolbar.append(dropdown);
  function action(ar,en,fn) {
    return button(menu,null,ar,en,()=>{dropdown.open=false;fn()});
  }
  action('لوحة العرض · PNG','Presentation · PNG',click('#show14'));
  action('حفظ الرسم · JPG','Save sketch · JPG',()=>q(kind()==='closet'?'#wardSave8':'#save7').click());
  action('مخطط يدوي مستقل','Separate manual plan',click('#manual15'));
  action('تبديل الخلفية','Switch background',()=>q('#tools10').children[2].click());
  const preset=action('قوالب جاهزة','Layout templates',()=>layout.click());
  const reset=action('إعادة ضبط الخزانة','Reset wardrobe',()=>{
    if(confirm(t('استبدال التصميم الحالي بالخزانة الافتراضية؟','Replace this design with the default wardrobe?'))) {
      q('#reset').click();applyTab('size');
    }
  });
  document.addEventListener('click',event=>{if(!dropdown.contains(event.target))dropdown.open=false});
  document.addEventListener('keydown',event=>{
    if(event.key==='Escape' && !q('dialog[open]')) {
      if(dropdown.open) dropdown.open=false;
      else if(stage.classList.contains('focus17'))toggleFocus();
    }
  });
  function toggleFocus(){
    const on=stage.classList.toggle('focus17');
    press(focus,on);
    focus.title=on?t('إظهار الأدوات','Show tools'):t('إخفاء الأدوات','Focus mode');
    focus.setAttribute('aria-label',focus.title);
    window.dispatchEvent(new Event('resize'));
  }
  const rail=node('div',board(),'rail17');
  const modes=node('div',rail,'modes17');
  const modeButtons=[
    button(modes,null,'الداخل','Inside',click('#mode0')),
    button(modes,null,'الواجهة','Front',()=>{if(kind()==='closet')q('#mode1').click();else if(model()?.plan)q('#view4').click()}),
    button(modes,null,'المسقط','Plan',()=>{if(kind()==='closet')q('#mode2').click();else if(!model()?.plan)q('#view4').click()})
  ];
  const tools=q('#tools10').children;
  const toolsBar=node('div',rail,'canvasTools17');
  const grid=button(toolsBar,'grid','شبكة','Grid',()=>tools[0].click(),true);
  const dims=button(toolsBar,'dims','الأبعاد','Dimensions',()=>tools[1].click(),true);
  const zoom=node('div',toolsBar,'zoom17');
  button(zoom,'minus','تصغير','Zoom out',()=>tools[4].click(),true);
  const fit=button(zoom,null,'ملاءمة الرسم','Fit drawing',()=>tools[5].click());
  button(zoom,'plus','تكبير','Zoom in',()=>tools[3].click(),true);
  const foot=node('div',board(),'foot17');
  const note=node('span',foot),readout=node('bdi',foot);
  readout.dir='ltr';
  function labels() {
    for(const b of all('.control17')) {
      const caption=t(b.dataset.ar,b.dataset.en);
      b.title=caption;b.setAttribute('aria-label',caption);
      const text=b.querySelector('span');
      if(text)text.textContent=caption;
    }
    trigger.title=t('المزيد','More tools');trigger.setAttribute('aria-label',trigger.title);
    for(const {tabs} of panes)tabs.setAttribute('aria-label',t('خصائص التصميم','Design properties'));
    q('#brand14').textContent='STUDIO / 18';
  }
  const listeners=[];
  window.Studio18={
    t,kind,valid:()=>valid(),design:()=>model(),
    views:()=>kind()==='closet'?window.closetViews17():window.otherViews17(),
    button:(key,ar,en,fn)=>{const b=button(toolbar,key,ar,en,fn);toolbar.insertBefore(b,focus);labels();return b},
    icon:(key,path)=>{icons[key]=path},
    onSync:fn=>{listeners.push(fn);fn()}
  };
  function updateView() {
    const orbit=stage.classList.contains('orbitOn'), room=q('#room11').getAttribute('aria-pressed')==='true';
    viewBtns.forEach((b,i)=>press(b,i===(room?2:orbit?1:0)));
    rail.hidden=orbit;
    press(grid,stage.classList.contains('grid10'));
    press(dims,!stage.classList.contains('hideDims10'));
    fit.querySelector('span').textContent=tools[5].textContent;
    const d=model(),k=kind(),closet=k==='closet';
    modeButtons[0].hidden=!closet;
    modeButtons.forEach((b,i)=>press(b,i===(closet?d?.mode:d?.plan?2:1)));
    note.textContent=orbit?q('#orbitBar small').textContent:
      !valid()?t('تحقّق من المقاسات','Check dimensions'):
      drawing().viewBox.baseVal.width<640?t('اسحب لتحريك الرسم','Drag to pan'):
      k==='kitchen'?t('اختر وحدة من الرسم لتعديلها','Select a cabinet to edit'):
      closet&&d.mode===0?t('اختر قسمًا من الرسم لتعديله','Select a bay to edit'):
      closet&&d.mode===1?t('اضغط بابًا لتختار واجهته','Tap a door to choose its front'):
      t('المقاسات بالسنتيمتر','Dimensions in centimetres');
    if(!orbit&&q('#orbitBar small').textContent.includes('WebGL'))note.textContent=q('#orbitBar small').textContent;
  }
  function sync() {
    const k=kind(),d=model(),closet=k==='closet',kitchen=k==='kitchen';
    if(!k)return;
    const {side,fields,notice,calc,sheets}=pane();
    // Native product switches can rebuild the board without changing the selected fields.
    if(rail.parentElement!==board()) {
      board().prepend(rail);board().append(foot);
    }
    const marker=isDoor()?fields.elements.w:fields.firstElementChild;
    if(side.dataset.kind!==k || marker!==side.firstField) {
      side.dataset.kind=k;
      side.firstField=marker;
      if(isDoor())for(const el of fields.children) {
        const name=el.querySelector(':scope > [name]')?.name;
        if(['w','h','side','type'].includes(name))el.dataset.group='size';
        else if(name||el.matches('.matGallery,.carveCards'))el.dataset.group='paint';
      }
      applyTab(active(),false);
    }
    if(d)mountFeature(fields);
    if(kitchen) {
      const native=Array.from(q('#tabs9').children).findIndex(el=>el.getAttribute('aria-pressed')==='true');
      if(['size','layout','paint'].includes(active()) && native!==({size:0,layout:2,paint:3})[active()] && !(active()==='size'&&native===1)) {
        q('#tabs9').children[({size:0,layout:2,paint:3})[active()]].click();
      }
    }
    const category=q('#products [aria-pressed=true]')?.textContent;
    project.textContent=d?.custom16?.project||category;
    dimensions.textContent=d?[d.w,d.h,...(isDoor()?[]:[d.depth])].join(' × ')+' cm':'—';
    const count=kitchen?d?.units[Editor8.arm].length:0;
    readout.textContent=closet?q('.readout').textContent:kitchen&&count?`${Editor8.pos+1} / ${count}   ·   ${d.units[Editor8.arm][Editor8.pos].w} cm`:dimensions.textContent;
    undo.disabled=!!travel(0)?.disabled;redo.disabled=!!travel(1)?.disabled;
    history.hidden=isDoor();
    reset.hidden=!closet;
    layout.hidden=preset.hidden=isDoor();
    const disabled=!valid();
    calc.disabled=sheets.disabled=disabled;
    const msg=disabled?(closet?q('#warning').textContent:q('#detail4').textContent):'';
    notice.hidden=!msg;
    if(notice.textContent!==msg)notice.textContent=msg;
    updateView();
    listeners.forEach(fn=>fn());
  }
  function productIcons(){
    [...products.children].forEach((b,i)=>{
      if(!b.querySelector('svg'))b.prepend(icon(['closet','kitchen','interior-door','exterior-door'][i]));
    });
  }
  // Native editors redraw synchronously. Capture the hit before they replace
  // it, but let a pan cancel the click before changing the active editor.
  stage.addEventListener('click',e=>{
    if(valid()&&e.composedPath().some(el=>el.matches?.('[data-door]'))) {
      applyTab('paint',false);
      if(stage.classList.contains('focus17'))toggleFocus();
      return;
    }
    if(!e.composedPath().some(el=>el.matches?.('[data-bay],[data-unit],[data-zone],#runs8 button'))||!valid())return;
    applyTab('layout',false);
    if(stage.classList.contains('focus17'))toggleFocus();
  });
  window.addEventListener('layout9',()=>applyTab('size',false));
  const changes=new MutationObserver(sync);
  for(const id of ['#cabinet','#sk4','#spec15','#pro14','#orbitBar small'])changes.observe(q(id),{childList:true});
  stage.addEventListener('input',e=>{if(e.target.type==='number')sync()});
  new MutationObserver(()=>{productIcons();sync()}).observe(products,{childList:true});
  new MutationObserver(()=>{labels();sync()}).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  new MutationObserver(updateView).observe(stage,{attributes:true,attributeFilter:['class']});
  new MutationObserver(updateView).observe(tools[5],{childList:true});
  for(const svg of [q('#cabinet'),q('#sk4')]) {
    let origin,dragged=false;
    svg.addEventListener('pointerdown',e=>{
      const v=svg.viewBox.baseVal;
      if(v.width>=640||e.button!==0)return;
      origin={x:e.clientX,y:e.clientY,left:v.x,top:v.y};
      dragged=false;
    });
    svg.addEventListener('pointermove',e=>{
      if(!origin||!e.buttons)return;
      const dx=e.clientX-origin.x,dy=e.clientY-origin.y;
      if(!dragged&&Math.hypot(dx,dy)<4)return;
      svg.setPointerCapture(e.pointerId);
      dragged=true;
      const v=svg.viewBox.baseVal,scale=svg.getScreenCTM().a;
      v.x=Math.max(0,Math.min(640-v.width,origin.left-dx/scale));
      v.y=Math.max(0,Math.min(434-v.height,origin.top-dy/scale));
    });
    for(const type of ['pointerup','pointercancel','lostpointercapture'])svg.addEventListener(type,()=>{origin=null});
    svg.addEventListener('click',e=>{if(dragged){e.stopImmediatePropagation();dragged=false}},true);
    new MutationObserver(()=>svg.classList.toggle('zoomed17',svg.viewBox.baseVal.width<640))
      .observe(svg,{attributes:true,attributeFilter:['viewBox']});
  }
  productIcons();labels();sync();
  stage.classList.add('studio17');
  top.classList.add('studio17');
})();
