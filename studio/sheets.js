(() => {
  const q=s=>document.querySelector(s);
  const t=(ar,en)=>document.documentElement.lang==='en'?en:ar;
  const dialog=q('#sheet15');
  // One A4 page holds this many two-line rows with its heading and footer.
  const ROWS=22;
  const n=(tag,parent,cls,text)=>{
    const el=document.createElement(tag);
    if(cls)el.className=cls;
    if(text!=null)el.textContent=text;
    parent.append(el);
    return el;
  };
  // The SVGs in a set start with identical gradient and texture IDs. Namespace
  // each sheet so it renders independently of the canvas zoom and other pages.
  // The admin studio prints the full set. A customer's copy shows the design, its
  // sizes and the chosen options, and leaves out what only the workshop needs.
  const plain=()=>q('#room11').dataset.mode!=='admin';
  function prepare(svg,index,design,simple=false) {
    svg.removeAttribute('id');
    svg.removeAttribute('class');
    svg.setAttribute('viewBox','0 0 640 434');
    svg.setAttribute('preserveAspectRatio','xMidYMid meet');
    svg.querySelectorAll('[data-handle],[data-door]').forEach(el=>el.remove());
    Parts18.measured(svg,el=>Parts18.annotate(el,design,simple));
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
  function context() {
    const closet=q('#custom4').hidden;
    const design=closet?window.ksCloset:window.ksOther;
    if(!design||q(closet?'#price':'#studioQuote').disabled)return;
    const views=closet?window.closetViews17():window.otherViews17();
    if(!views?.length)return;
    if(closet)for(const [i,[,svg]] of views.entries())svg.dataset.run=Math.floor(i/2);
    const k=design.kind||'closet', settings=design.custom16||{};
    const product=q('#products [aria-pressed=true]').textContent;
    return {closet,design,views,k,settings,product,title:settings.project||product,
      size:[design.w,design.h,...(k.endsWith('door')?[]:[design.depth])].join(' × ')+' cm'};
  }
  function newBook({title,product,settings,size},total,name) {
    const date=new Date().toLocaleDateString(t('ar-OM','en-GB'),{timeZone:'Asia/Muscat'});
    const book=document.createElement('div');
    book.className='book17';
    let number=0;
    function page(label) {
      const paper=n('article',book,'paper17');
      const heading=n('header',paper);
      n('b',heading,null,t('خشب سنديان','Khashab Sindian')+(name?'  ·  '+name:''));
      n('bdi',heading,null,`STUDIO     /     ${String(++number).padStart(2,'0')}   ·   ${String(total).padStart(2,'0')}`).dir='ltr';
      window.Mark18?.page(paper,heading);
      const info=n('div',paper,'heading17');
      n('h2',info,null,title);
      n('b',info,null,label);
      const meta=n('div',paper,'meta17');
      n('span',meta,null,[product,settings.room].filter(Boolean).join('  /  '));
      n('bdi',meta,null,size).dir='ltr';
      n('span',meta,null,date);
      return paper;
    }
    return {book,page};
  }
  function table(parent,head,rows,cls='') {
    const el=n('table',parent,'table18 '+cls);
    const top=n('tr',n('thead',el));
    head.forEach(text=>n('th',top,null,text));
    const body=n('tbody',el);
    for(const row of rows) {
      const line=n('tr',body);
      row.forEach(value=>{
        const cell=n('td',line,null,value??'—');
        if(/^[A-Z0-9 ×.+\-/]+(cm|mm)?$/.test(String(value)))cell.dir='ltr';
      });
    }
    return el;
  }
  const chunks=(rows,size)=>Array.from({length:Math.ceil(rows.length/size)},(_,i)=>rows.slice(i*size,(i+1)*size));
  // A short list stays with the specification; a long one gets pages of its own.
  function planningPages(design,simple) {
    const lines=window.studio18Planning(design,simple);
    if(lines.join('').length<220)return [];
    const pages=[];let room=0;
    for(const line of lines) {
      const at=line.indexOf(': '),name=at<0?'':line.slice(0,at);
      for(const [i,value] of line.slice(at<0?0:at+2).split(' | ').entries()) {
        const height=Math.max(1,Math.ceil(value.length/75));
        if(!pages.length||room<height){pages.push([]);room=28}
        pages.at(-1).push([i?'':name,value]);room-=height;
      }
    }
    return pages;
  }
  function build() {
    const data=context();
    if(!data)return;
    const {closet,design,views,k,settings,product}=data,simple=plain();
    const text=q(closet?'#printspec':'#detail4').textContent,details=simple?Parts18.tidy(text):text;
    const parts=simple?[]:chunks(Parts18.rows(design),ROWS);
    const planning=planningPages(design,simple);
    const {book,page}=newBook(data,views.length+parts.length+planning.length+1);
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
      const paper=page(label);
      svg.setAttribute('aria-label',`${product} · ${label}`);
      paper.append(prepare(svg,i,design,simple));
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
      if(closet&&i%2&&i<2*design.lengths.length) {
        const run=(i-1)/2,kinds=window.Fronts18.list(design,run),leaves=Parts18.fronts(design,run);
        if(kinds.some(Boolean)||window.Leaves18.slides(design,run)) {
          const doors=n('div',paper,'unitStrip17');
          for(const [j,kind] of kinds.entries()) {
            const item=n('div',doors);
            n('bdi',item,null,simple?j+1:window.Fronts18.code(run,j)).dir='ltr';
            n('span',item,null,window.Fronts18.name(design,kind)+(leaves[j].type==='slide'?t(' · سحّاب',' · sliding'):''));
            n('bdi',item,null,`${Parts18.round(leaves[j].w)} cm`).dir='ltr';
          }
        }
      }
      if(k==='kitchen') {
        const stone=Mat6.stones[design.stone];
        chip(t('سطح العمل','Worktop'),stone[2],stone[Mat6.lang()]);
        if(i<=design.shape) {
          const units=n('div',paper,'unitStrip17');
          for(const [j,unit] of design.units[i].entries()) {
            const item=n('div',units);
            n('bdi',item,null,simple?j+1:Parts18.run(i)+(j+1)).dir='ltr';
            n('span',item,null,Tall18.is(unit)?Tall18.name(unit):Cook18.is(unit)?Cook18.name(design,unit):t(['أدراج','ضلفة','حوض','موقد','غسالة','رفوف'],
              ['Drawers','Cabinet','Sink','Hob','Dishwasher','Shelves'])[unit.b]);
            n('bdi',item,null,`${unit.w} cm`).dir='ltr';
          }
        }
      }
      footer(paper);
    }
    for(const rows of parts) {
      const paper=page(t('جدول القطع','Parts schedule'));
      table(paper,[t('الرمز','Code'),t('القطعة','Part'),t('المقاس · سم','Size · cm'),t('التشطيب','Finish'),t('التجهيز','Fittings')],
        rows);
      n('p',paper,'note18',[Parts18.legend(design),t('المقاس: العرض × الارتفاع × العمق. الأرقام مطابقة للرموز على الرسومات.','Size: width × height × depth. Codes match the drawings.')].filter(Boolean).join(' — '));
      footer(paper);
    }
    for(const rows of planning) {
      const paper=page(k==='kitchen'?t('الغرفة والخدمات','Room and services'):k==='closet'?t('السعة والتوزيع','Capacity and layout'):t('الفتح والحركة','Swing and clearance'));
      table(paper,[t('البند','Item'),t('التفصيل','Detail')],rows,'plan18');
      footer(paper);
    }
    const inline=planning.length?window.studio18Planning(design,simple):[];
    const spec=page(t('جدول المواصفات','Specification schedule'));
    const list=n('dl',spec,'schedule17');
    for(const line of window.studio16Summary(simple).split('\n').slice(1)) {
      const pos=line.indexOf(': ');
      if(pos<0||inline.includes(line))continue;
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
  function show(book,label,actionsList=[]) {
    dialog.replaceChildren();
    dialog.classList.add('sheets17');
    const actions=n('div',dialog,'actions17');
    n('strong',actions,null,label);
    action(actions,t('طباعة / PDF','Print / PDF'),()=>window.print());
    for(const [text,fn] of actionsList)action(actions,text,fn);
    action(actions,t('إغلاق','Close'),()=>dialog.close());
    dialog.append(book);
    if(!dialog.open)dialog.showModal();
    dialog.scrollTop=0;
  }
  window.openSheets17=()=>{
    const book=build();
    if(book)show(book,t('لوحات التصميم','Drawing set'));
  };
  window.Sheets18={context,newBook,prepare,table,show,chunks,node:n};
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
