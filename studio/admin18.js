// Served only through the authenticated admin include, never as a public asset.
// Costs stay in memory: no storage, export, print or quote payload uses them.
(() => {
  const {t,kind,valid,design,views,button,icon,onSync}=window.Studio18;
  const endpoint='/acounting/woodwork/studio_estimate.php';
  const n=window.Sheets18.node;
  const fields={
    closet:['shape','w','w2','w3','h','depth','lengths','door','glass','tone','corner','gap','returnSide'],
    kitchen:['shape','w','b','c','h','depth','lengths','tone','stone','island','il','iw','corner','gap','returnSide'],
    door:['w','h','type','look','tone','leaves','side']
  };
  const inputs=d=>({...Object.fromEntries((fields[d.kind||'closet']||fields.door).filter(id=>d[id]!==undefined).map(id=>[id,d[id]])),
    ...(d.kind?{}:{fronts:window.Fronts18.all(d),tint:d.custom16?.tint||0}),
    ...(d.kind==='exterior-door'?{thick:d.custom16?.thick||0}:{}),
    custom16:d.custom16||{},extras:window.Extras18.count(d)});
  const payload=d=>JSON.stringify({kind:d.kind||'closet',design:inputs(d)});
  const money=v=>v.toFixed(3)+t(' ر.ع.',' OMR');
  const unpriced=row=>row.key.endsWith('_not_priced');
  const amount=result=>money(result.total)+(result.lines.some(unpriced)?t(' · توجد بنود بلا سعر',' · some items have no rate'):'');
  const problem=code=>{
    if(code==='forbidden')return t('توقفت جلسة الإدارة في هذه الصفحة.','The admin session stopped on this page.');
    if(code==='invalid_design')return t('مقاسات أو خيارات خارج حدود الحاسبة.','Sizes or options are outside the calculator limits.');
    if(code?.startsWith('missing_rate'))return t('سعر ناقص في إعدادات الحاسبة','A calculator rate is missing')+' ('+code.split(':')[1]+')';
    if(code==='missing_settings')return t('لم تُحفظ أسعار الحاسبة بعد.','No calculator rates have been saved.');
    return t('تعذّر حساب التكلفة.','Cost unavailable.');
  };
  const cache=new Map();
  async function price(d) {
    const body=payload(d);
    if(cache.has(body))return cache.get(body);
    let result;
    try {
      const reply=await fetch(endpoint,{method:'POST',credentials:'same-origin',cache:'no-store',redirect:'error',
        headers:{'Content-Type':'application/json','X-Sindian-Studio':'1'},body});
      const data=await reply.json();
      if(!data.success||!Number.isFinite(data.total)||!Array.isArray(data.lines))return {code:data.code||'unavailable'};
      result=data;
    } catch {return {code:'unavailable'}}
    if(cache.size>60)cache.clear();
    cache.set(body,result);
    return result;
  }

  icon('split','M9 4H3v16h6M15 4h6v16h-6M12 2v20');
  icon('cost','M4 3h16v18H4ZM8 8h8M8 12h8M8 16h4');
  icon('factory','M3 21V9l6 4V9l6 4V4h6v17ZM7 17h2m3 0h2m3 0h2');
  const panels=[...document.querySelectorAll('.bottom17')].map(host=>{
    const box=document.createElement('details');box.className='admin18';
    const head=n('summary',box),label=n('span',head),total=n('b',head);
    total.dir='auto';head.setAttribute('role','status');
    const again=n('p',box,'again18'),list=n('dl',box);
    again.hidden=true;
    host.prepend(box);
    return {box,label,total,again,list};
  });
  let timer,asked='',serial=0,lost=false;
  function showCost(result) {
    lost=!!result&&!result.success&&['forbidden','unavailable'].includes(result.code);
    for(const {box,label,total,again,list} of panels) {
      label.textContent=t('التكلفة · للإدارة','Cost · admin only');
      list.replaceChildren();again.replaceChildren();again.hidden=!lost;
      if(lost) {
        box.open=true;
        if(result.code==='forbidden') {
          n('span',again,null,t('تصميمك باقٍ هنا. سجّل الدخول في النافذة الجديدة ثم ارجع، وتُحسب التكلفة تلقائياً.','Your design is still here. Sign in in the new tab, then come back and the cost is worked out.'));
          const link=n('a',again,null,t('سجّل الدخول','Sign in'));link.href='/acounting/login.php';link.target='_blank';
        }
        action(again,t('أعد المحاولة','Try again'),ask);
      }
      if(!result){total.textContent=t('يُحسب…','Calculating…');continue}
      total.textContent=result.success?amount(result):problem(result.code);
      for(const row of result.lines||[]) {
        const part=row.key==='fittings_included',open=unpriced(row),line=n('div',list,open?'open18':null);
        n('dt',line,null,[t(row.ar,row.en),t(row.details,row.detailsEn||row.details)].filter(Boolean).join(' · '));
        n('dd',line,null,part?t('ضمن السعر','Included'):open?t('بلا سعر','No rate'):money(row.amount)).dir='auto';
      }
      if(result.lines?.some(unpriced)) {
        const link=n('a',n('p',list,'again18'),null,t('أضف الأسعار الناقصة في إعدادات الحاسبات','Add the missing rates in the calculator settings'));
        link.href='/acounting/woodwork/design_settings.php#'+kind();link.target='_blank';
      }
    }
  }
  const pinned=new Map();
  const compareButton=button('split','مقارنة','Compare',()=>openCompare());
  const workshopButton=button('factory','التصنيع','Workshop',()=>window.openWorkshop18());
  icon('inbox','M3 13 6 4h12l3 9v7H3ZM3 13h5l2 3h4l2-3h5');
  const inbox=button('inbox','الطلبات','Requests',()=>location.assign('/acounting/woodwork/studio_requests.php'));
  // Set by the request list; this tab then prepares that customer's quote.
  let request=null;
  try {request=JSON.parse(sessionStorage.getItem('ks-request18'))} catch {}
  const quoteButtons=request?.name?panels.map(({box})=>{
    const own=box.parentElement.querySelector('.primary17'),b=n('button',box.parentElement,'primary17 quote18');
    b.type='button';b.onclick=prepareQuote;own.before(b);
    return {b,own};
  }):[];
  let preparing=false;
  async function prepareQuote() {
    if(!valid()||preparing)return;
    preparing=true;syncQuote();
    const failed=code=>alert(code==='forbidden'?problem(code):code==='request'
      ?t('هذا التصميم لا يطابق طلب العميل. افتح الطلب من جديد.','This design does not match the request. Open the request again.')
      :t('تعذّر تجهيز عرض السعر. تصميمك باقٍ هنا، حاول مرة أخرى.','The quote could not be prepared. Your design is still here. Try again.'));
    try {
      const d=JSON.parse(JSON.stringify(design()));
      const reply=await fetch('/acounting/woodwork/studio_quote.php',{method:'POST',credentials:'same-origin',cache:'no-store',redirect:'error',
        headers:{'Content-Type':'application/json','X-Sindian-Studio':'1'},
        body:JSON.stringify({...await window.studioPayload18(),request:request.id,design:inputs(d)})});
      const data=await reply.json();
      if(data.success)return location.assign('/acounting/woodwork/studio_quote.php?id='+data.id);
      failed(data.code);
    } catch {failed()}
    preparing=false;syncQuote();
  }
  function syncQuote() {
    const match=request?.kind===kind();
    for(const {b,own} of quoteButtons) {
      b.hidden=!match;own.hidden=match;b.disabled=preparing||!valid();
      b.textContent=preparing?t('نجهّز العرض…','Preparing…'):t('جهّز عرض السعر: ','Prepare quote: ')+request.name;
    }
  }
  for(const b of [compareButton,workshopButton,inbox])b.classList.add('admin18');
  fetch('/acounting/woodwork/studio_requests.php?count=1',{credentials:'same-origin',cache:'no-store',redirect:'error'})
    .then(reply=>reply.json()).then(data=>{if(data.new>0)n('b',inbox,'count18',String(data.new))}).catch(()=>{});
  onSync(()=>{
    const d=design(),ok=valid();
    compareButton.disabled=workshopButton.disabled=!ok;
    syncQuote();
    panels.forEach(({box})=>box.hidden=!ok);
    if(!ok){asked='';return}
    const key=payload(d)+document.documentElement.lang;
    if(key===asked)return;
    asked=key;ask();
  });
  function ask() {
    showCost();clearTimeout(timer);
    const ticket=++serial,d=design();
    timer=setTimeout(async()=>{const result=await price(d);if(ticket===serial)showCost(result)},250);
  }
  // Drawing never reaches the server, so a long design would outlive the session without this.
  let used=Date.now();
  for(const type of ['pointerdown','keydown'])addEventListener(type,()=>{used=Date.now()},{capture:true,passive:true});
  setInterval(()=>{
    if(document.visibilityState==='visible'&&Date.now()-used<3600000)
      fetch('/acounting/woodwork/studio_requests.php?count=1',{credentials:'same-origin',cache:'no-store',redirect:'error'}).catch(()=>{});
  },240000);
  // Coming back from the sign-in tab, or from adding a rate in the settings tab.
  function back() {
    if(document.visibilityState!=='visible'||!valid()||!asked)return;
    cache.clear();ask();
  }
  document.addEventListener('visibilitychange',back);
  addEventListener('focus',()=>{if(lost)back()});

  const dialog=document.createElement('dialog');dialog.id='compare18';
  dialog.setAttribute('aria-label','Compare');document.body.append(dialog);
  function capture() {
    if(!valid())return null;
    const d=JSON.parse(JSON.stringify(design())),list=views();
    if(!list?.length)return null;
    if(!d.kind)for(const [i,[,svg]] of list.entries())svg.dataset.run=Math.floor(i/2);
    return {design:d,kind:kind(),specs:specs(d),cost:price(d),
      drawings:list.map(([label,svg])=>[label,window.Sheets18.prepare(svg,'c'+(++capture.id),d)])};
  }
  capture.id=0;
  function specs(d) {
    const rows=[[t('المقاس','Size'),[d.w,d.h,d.kind?.endsWith('door')?null:d.depth].filter(Boolean).join(' × ')+' cm']];
    if(d.lengths)rows.push([t('أطوال الأضلاع','Runs'),d.lengths.join(' + ')+' cm']);
    const parts=Parts18.list(d);
    rows.push([t('عدد القطع المرقّمة','Numbered parts'),String(parts.length)]);
    for(const line of window.studio16Summary().split('\n').slice(1)) {
      const at=line.indexOf(': ');
      if(at>0)rows.push([line.slice(0,at),line.slice(at+2)]);
    }
    for(const part of parts.filter(p=>['bay','base','upper','top'].includes(p.type)))
      rows.push([part.code,[part.name,Parts18.size(part),part.finish,part.detail].filter(Boolean).join(' · ')]);
    return new Map(rows);
  }
  function action(parent,text,fn) {const b=n('button',parent,null,text);b.type='button';b.onclick=fn;return b}
  function openCompare() {
    const now=capture();
    if(!now)return;
    const a=pinned.get(kind());
    dialog.replaceChildren();
    dialog.dir=document.documentElement.dir;
    const bar=n('div',dialog,'actions17');
    n('strong',bar,null,t('مقارنة تصميمين · للإدارة فقط','Compare two designs · admin only'));
    action(bar,a?t('استبدل «أ» بالحالي','Replace A with current'):t('ثبّت الحالي كتصميم «أ»','Set current as A'),()=>{
      pinned.set(kind(),now);openCompare();
    });
    action(bar,t('إغلاق','Close'),()=>dialog.close());
    if(!a) {
      n('p',dialog,'hint18',t('ثبّت التصميم الحالي، ثم عدّله أو افتح نسخة محفوظة وارجع إلى المقارنة.','Set the current design, then change it or open a saved copy and return here.'));
    } else {
      const grid=n('div',dialog,'pair18'),sides=[a,now],totals=[];
      for(const [i,side] of sides.entries()) {
        const box=n('section',grid);
        n('h2',box,null,i?t('ب · الحالي','B · Current'):t('أ · المثبّت','A · Pinned'));
        totals.push(n('output',box,null,t('يُحسب…','Calculating…')));
        const figure=n('div',box,'figure18');
        const choice=n('select',box);choice.setAttribute('aria-label',t('الرسم','Drawing'));
        side.drawings.forEach(([label],j)=>choice.add(new Option(label,j)));
        const draw=()=>figure.replaceChildren(side.drawings[choice.value][1]);
        choice.onchange=draw;draw();
      }
      const gap=n('p',dialog,'gap18');
      const token=dialog.token={};
      Promise.all(sides.map(side=>side.cost)).then(costs=>{
        if(dialog.token!==token)return;
        costs.forEach((c,i)=>totals[i].textContent=c.success?amount(c):problem(c.code));
        if(costs.every(c=>c.success)) {
          const diff=costs[1].total-costs[0].total;
          gap.textContent=t('الفرق (ب − أ): ','Difference (B − A): ')+(diff>0?'+':'')+money(diff);
        }
      });
      const keys=[...new Set(sides.flatMap(side=>[...side.specs.keys()]))];
      const table=window.Sheets18.table(dialog,[t('البند','Item'),t('أ','A'),t('ب','B')],keys.map(key=>[key,...sides.map(side=>side.specs.get(key)||'—')]));
      keys.forEach((key,i)=>{if(a.specs.get(key)!==now.specs.get(key))table.tBodies[0].rows[i].classList.add('changed18')});
      n('p',dialog,'hint18',t('الصفوف المظللة مختلفة. تُمسح المقارنة عند تحديث الصفحة ولا تُطبع أو تُصدّر.','Shaded rows differ. The comparison clears on reload and is never printed or exported.'));
    }
    if(!dialog.open)dialog.showModal();
    dialog.scrollTop=0;
  }
  dialog.addEventListener('close',()=>dialog.replaceChildren());
  // A page restored from the back-forward cache may outlive the admin session.
  window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
})();
