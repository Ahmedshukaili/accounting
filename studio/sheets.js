(() => {
  const q=s=>document.querySelector(s);
  const t=(ar,en)=>document.documentElement.lang==='en'?en:ar;
  const dialog=q('#sheet15');
  const n=(tag,parent,cls,text)=>{
    const el=document.createElement(tag);
    if(cls)el.className=cls;
    if(text!=null)el.textContent=text;
    parent.append(el);
    return el;
  };
  // The SVGs in a set start with identical gradient and texture IDs. Namespace
  // each sheet so it renders independently of the canvas zoom and other pages.
  function prepare(svg,index) {
    svg.removeAttribute('id');
    svg.removeAttribute('class');
    svg.setAttribute('viewBox','0 0 640 434');
    svg.setAttribute('preserveAspectRatio','xMidYMid meet');
    svg.querySelectorAll('[data-unit],[data-bay],[data-zone][fill="transparent"]').forEach(el=>el.remove());
    const ids=new Map();
    for(const el of svg.querySelectorAll('[id]')) {
      const id=`page${index}-${el.id}`;
      ids.set(el.id,id);el.id=id;
    }
    for(const el of svg.querySelectorAll('[fill^="url("]')) {
      const id=el.getAttribute('fill').slice(5,-1);
      if(ids.has(id))el.setAttribute('fill',`url(#${ids.get(id)})`);
    }
    // Measure only the detached output copy. Preserve breathing room around
    // dimension labels without carrying the editor's wide pan margins to A4.
    svg.style.cssText='position:fixed;visibility:hidden;width:640px;height:434px';
    document.body.append(svg);
    try {
      const {x,y,width,height}=svg.getBBox();
      if(width>0&&height>0&&width<=640&&height<=434)
        svg.setAttribute('viewBox',[x-12,y-12,width+24,height+24].join(' '));
    } finally {
      svg.remove();svg.removeAttribute('style');
    }
    return svg;
  }
  function build() {
    const closet=q('#custom4').hidden;
    const design=closet?window.ksCloset:window.ksOther;
    if(!design||q(closet?'#price':'#studioQuote').disabled)return;
    const views=closet?window.closetViews17():window.otherViews17();
    if(!views?.length)return;
    const k=design.kind||'closet', settings=design.custom16||{};
    const product=q('#products [aria-pressed=true]').textContent;
    const title=settings.project||product;
    const date=new Date().toLocaleDateString(t('ar-OM','en-GB'),{timeZone:'Asia/Muscat'});
    const details=q(closet?'#printspec':'#detail4').textContent;
    const size=[design.w,design.h,...(k.endsWith('door')?[]:[design.depth])].join(' × ')+' cm';
    const book=document.createElement('div');
    book.className='book17';
    function page(label,i) {
      const paper=n('article',book,'paper17');
      const heading=n('header',paper);
      n('b',heading,null,t('خشب سنديان','Khashab Sindian'));
      n('bdi',heading,null,`STUDIO     /     ${String(i+1).padStart(2,'0')}   ·   ${String(views.length+1).padStart(2,'0')}`).dir='ltr';
      const info=n('div',paper,'heading17');
      n('h2',info,null,title);
      n('b',info,null,label);
      const meta=n('div',paper,'meta17');
      n('span',meta,null,[product,settings.room].filter(Boolean).join('  /  '));
      n('bdi',meta,null,size).dir='ltr';
      n('span',meta,null,date);
      return paper;
    }
    function footer(paper) {
      n('footer',paper,null,t('الأبعاد بالسنتيمتر · رسم توضيحي غير مقياسي. تُراجع المقاسات وعيّنات التشطيب قبل التنفيذ.',
        'Dimensions in cm · Not to scale. Verify site dimensions and finish samples before production.'));
    }
    const finishKeys=k==='kitchen'
      ? [['paint',t('السفليات','Base')],['upperPaint',t('العلويات','Upper')],['wall',t('الجدار','Wall')]]
      : closet?[['paint',product]]:[['paint',t('الضلفة','Leaf')],['trim',t('الحلق','Frame')]];
    const tones=k.endsWith('door')?Doors.woods:Mat6.woods;
    const wood=closet?tones.find(row=>row[2]===design.finish):tones[design.tone];
    for(const [i,[label,svg]] of views.entries()) {
      const paper=page(label,i);
      svg.setAttribute('aria-label',`${product} · ${label}`);
      paper.append(prepare(svg,i));
      const chips=n('div',paper,'chips17');
      const chip=(label,color,value)=>{
        const item=n('div',chips);
        n('i',item).style.backgroundColor=color;
        n('span',item,null,label);
        n('bdi',item,null,value);
      };
      for(const [key,label] of finishKeys) {
        const tone=key==='upperPaint'?Mat6.woods[design.upper]:wood;
        const paint=settings[key]||(key==='trim'?settings.paint:null);
        if(paint) {
          const entry=StudioFinish.palette.find(([hex])=>hex===paint);
          chip(label,paint,[entry?.[1+Mat6.lang()],paint.toUpperCase()].filter(Boolean).join(' · '));
        }
        else if(key!=='wall'&&tone)chip(label,tone[2],tone[Mat6.lang()]);
      }
      if(k==='kitchen') {
        const stone=Mat6.stones[design.stone];
        chip(t('سطح العمل','Worktop'),stone[2],stone[Mat6.lang()]);
        if(i<=design.shape) {
          const units=n('div',paper,'unitStrip17');
          for(const [j,unit] of design.units[i].entries()) {
            const item=n('div',units);
            n('bdi',item,null,`${j+1}`).dir='ltr';
            n('span',item,null,t(['أدراج','ضلفة','حوض','موقد','غسالة','رفوف'],
              ['Drawers','Cabinet','Sink','Hob','Dishwasher','Shelves'])[unit.b]);
            n('bdi',item,null,`${unit.w} cm`).dir='ltr';
          }
        }
      }
      footer(paper);
    }
    const spec=page(t('جدول المواصفات','Specification schedule'),views.length);
    const list=n('dl',spec,'schedule17');
    for(const line of window.studio16Summary().split('\n').slice(1)) {
      const pos=line.indexOf(': ');
      if(pos<0)continue;
      const pair=n('div',list);
      n('dt',pair,null,line.slice(0,pos));
      n('dd',pair,null,line.slice(pos+2));
    }
    n('h3',spec,null,t('التكوين والمقاسات','Configuration and dimensions'));
    const config=n('div',spec,'configuration17');
    for(const line of details.split('\n').filter(Boolean)) {
      const row=n('div',config);
      for(const part of line.split(/\s+·\s+|\s+\|\s+/)) {
        const item=n('span',row,null,part);
        item.dir='auto';
      }
    }
    footer(spec);
    return book;
  }
  function action(parent,label,fn) {
    const b=n('button',parent,null,label);
    b.type='button';b.onclick=fn;
  }
  window.openSheets17=()=>{
    const book=build();
    if(!book)return;
    dialog.replaceChildren();
    dialog.classList.add('sheets17');
    const actions=n('div',dialog,'actions17');
    n('strong',actions,null,t('لوحات التصميم','Drawing set'));
    action(actions,t('طباعة / PDF','Print / PDF'),()=>window.print());
    action(actions,t('إغلاق','Close'),()=>dialog.close());
    dialog.append(book);
    dialog.showModal();dialog.scrollTop=0;
  };
  // Native printing of a modal may clip to the first viewport. For the print
  // lifecycle only, put the same pages in normal flow, then restore the dialog.
  let printed,fromDialog;
  window.addEventListener('beforeprint',()=>{
    if(printed||q('dialog[open]:not(#sheet15)'))return;
    fromDialog=dialog.open;
    printed=fromDialog?dialog.querySelector('.book17'):build();
    if(printed) {
      printed.id='print17';
      document.body.append(printed);
    }
  });
  window.addEventListener('afterprint',()=>{
    if(!printed)return;
    printed.removeAttribute('id');
    if(fromDialog)dialog.append(printed);else printed.remove();
    printed=null;
  });
})();
