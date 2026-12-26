// Manufacturing documents, served through the admin include. No costs here.
(() => {
  const {t}=window.Studio18,{newBook,context,prepare,table,show,chunks,node:n}=window.Sheets18;
  const {round,run}=Parts18;
  const storage='sindian-workshop18';
  const settings=[
    ['board',18,12,25,'سماكة اللوح','Board thickness'],['back',6,3,18,'سماكة الظهر','Back thickness'],
    ['front',18,16,30,'سماكة الواجهات','Front thickness'],['gap',3,1,6,'فراغ الواجهات','Front gap'],
    ['wallDepth',350,250,450,'عمق العلويات','Wall cabinet depth'],['overhang',20,0,60,'بروز السطح','Worktop overhang'],
    ['wall',120,70,400,'سماكة جدار الباب','Door wall thickness'],['leaf',45,35,70,'سماكة الضلفة','Door leaf thickness'],
    ['edge',40,0,120,'الحافة حول الزجاج أو المرآة','Edge around glass or mirror']
  ];
  function options(d) {
    let saved={};
    try{saved=JSON.parse(localStorage.getItem(storage))||{}}catch{}
    const result={};
    for(const [id,start,min,max] of settings){
      const v=Number(saved[id]);
      result[id]=Number.isFinite(v)&&v>=min&&v<=max?v:start;
    }
    const wall=Number(d.swing18?.wall);
    if(wall>0)result.wall=Math.round(wall*10);
    return result;
  }
  const mm=cm=>Math.round(cm*10);
  const slide=depth=>[550,500,450,400,350,300,250].find(l=>l<=depth);
  const hinges=h=>h<=900?2:h<=1600?3:h<=2000?4:h<=2400?5:6;

  function produce(d) {
    const o=options(d),c=d.custom16||{},k=d.kind||'closet';
    const cuts=[],hardware=[],checks=[];
    const board=t('لوح','Board'),back=t('ظهر','Back panel');
    const counters={};
    const cut=(code,name,qty,l,w,thick,material,edge='—')=>{
      if(!(l>0&&w>0)){checks.push(`${code}: ${name} — ${t('المقاس لا يسمح بهذه القطعة. راجع التقسيم.','No room for this part. Review the layout.')}`);return}
      counters[code]=(counters[code]||0)+1;
      cuts.push([`${code}-${String(counters[code]).padStart(2,'0')}`,name,qty,Math.round(l),Math.round(w),thick,material,edge]);
    };
    const fit=(code,name,qty,note='')=>{if(qty>0)hardware.push([code,name,qty,note||'—'])};
    const one=t('الحافة الأمامية','Front edge'),all=t('الحواف الأربع','All four edges');
    const side=t('جانب','Side'),shelf=t('رف متحرك','Adjustable shelf'),fixed=t('رف ثابت','Fixed shelf');
    const slideName=t('مجرى درج','Drawer slide pair')+' · '+(k==='closet'?['',t('هادئ','soft close')][c.runner||0]||'':c.soft?t('هادئ','soft close'):'');
    function drawers(code,count,w,faceH,depth,outer) {
      const length=slide(depth-10);
      if(!length){checks.push(`${code}: ${t('العمق لا يتسع لمجرى درج قياسي.','Depth does not fit a standard drawer slide.')}`);return}
      const boxW=w-2*o.board-26,boxH=Math.max(70,Math.min(faceH-40,200));
      cut(code,t('وجه درج','Drawer front'),count,(outer?w:w-2*o.board)-o.gap,faceH-o.gap,o.front,Parts18.finish(d),all);
      cut(code,t('جانب درج','Drawer side'),2*count,length,boxH,o.board,board,t('الحافة العلوية','Top edge'));
      cut(code,t('مقدمة وظهر درج','Drawer box front and back'),2*count,boxW-2*o.board,boxH,o.board,board,t('الحافة العلوية','Top edge'));
      cut(code,t('قاع درج','Drawer bottom'),count,boxW,length,o.back,back);
      fit(code,slideName.replace(/ · $/,''),count,`${length} mm`);
    }
    function carcass(code,w,h,depth,{top=true}={}) {
      const inner=w-2*o.board,inside=depth-o.back;
      cut(code,side,2,h,inside,o.board,board,one);
      if(top)cut(code,t('سقف وقاع','Top and bottom'),2,inner,inside,o.board,board,one);
      else {
        cut(code,t('قاع','Bottom'),1,inner,inside,o.board,board,one);
        cut(code,t('عارضة تثبيت','Stretcher'),2,inner,100,o.board,board,one);
      }
      cut(code,back,1,h,w,o.back,back);
      return {inner,inside};
    }
    // Heights are from the floor, as in the editor.
    const above=list=>list.length?` · ${t('الارتفاع من الأرض','Height from floor')} ${list.map(mm).join(' / ')} mm`:'';
    if(k==='closet') {
      const toe=mm(Parts18.toe(d)),h=mm(d.h)-toe,depth=mm(d.depth)-o.front,lengths=Parts18.net(d);
      for(const i of d.lengths.keys()) {
        const sizes=Parts18.widths(d,i),edges=[];let at=0;
        for(const [j,bay] of d.runs[i].entries()) {
          const code=run(i)+(j+1),w=mm(sizes[j]);
          at+=sizes[j];edges.push(at);
          const {inner,inside}=carcass(code,w,h,depth);
          if(bay.layout===1)cut(code,shelf,bay.shelves,inner-2,inside-20,o.board,board,one);
          else {
            const rails=bay.layout===2?2:1,heights=window.Closet18?.railHeights?.(d,i,j),placed=window.Closet18?.rails?.(d,i,j);
            // Placed rails share one fixed shelf above the top rail, as drawn.
            cut(code,fixed,placed?1:rails,inner,inside-20,o.board,board,one);
            fit(code,t('علّاقة ملابس','Hanging rail'),rails,`${inner-4} mm${heights?.length?above(heights):''}`);
            fit(code,t('حامل علّاقة','Rail bracket'),rails*2);
          }
          if(bay.layout===1)fit(code,t('مسند رف','Shelf pin'),bay.shelves*4,above(window.Closet18?.shelfHeights?.(d,i,j)||[]).replace(' · ',''));
          if(bay.layout!==2&&bay.drawers)drawers(code,bay.drawers,w,150,inside,false);
          fit(code,t('قدم قابلة للضبط','Adjustable leg'),w>900?6:4,`${toe} mm`);
          if(d.led)fit(code,t('شريط إضاءة','LED strip'),1,`${c.strip?inner+2*(h-100):inner} mm`);
        }
        cut(run(i),t('وزرة','Plinth'),1,mm(lengths[i]),toe,o.board,Parts18.finish(d),one);
        const count=Parts18.fronts(d,i),leaf=lengths[i]/count,kinds=window.Fronts18.list(d,i);
        for(let j=0;j<count;j++) {
          const code=`${run(i)}F${j+1}`,height=h-o.gap;
          cut(code,[t('ضلفة','Door'),t('ضلفة لتركيب مرآة','Door for a mirror'),t('ضلفة بإطار زجاجي','Glass-framed door')][kinds[j]],1,height,mm(leaf)-o.gap,o.front,Parts18.finish(d),all);
          if(kinds[j])cut(code,kinds[j]===1?t('لوح مرآة','Mirror panel'):t('لوح زجاج','Glass panel'),1,height-2*o.edge,mm(leaf)-o.gap-2*o.edge,'—',
            kinds[j]===1?t('مرآة','Mirror'):`${t('زجاج أمان','Safety glass')} · ${window.Fronts18.name(d,2)}`);
          fit(code,t('مفصلة مخفية','Concealed hinge'),hinges(height));
          if(d.handles<2)fit(code,t('مقبض','Handle'),1,Parts18.pulls(d));
          if(j&&!edges.some(edge=>Math.abs(edge-j*leaf)<.6))checks.push(`${code}: ${t('فاصل الضلفة لا يقع على جانب الصندوق. اضبط الأقسام أو عدد الضلف قبل القص.','The door joint does not meet a cabinet side. Adjust the bays or door count before cutting.')}`);
        }
        if(leaf>60)checks.push(`${run(i)}: ${t('عرض الضلفة أكبر من ٦٠ سم. راجع حمل المفصلات.','Door is wider than 60 cm. Check hinge load.')}`);
      }
      const clashes=window.Closet18?.collisions?.(d)?.filter(x=>x.level!=='note').length;
      if(clashes)checks.push(`${t('تعارضات فتح الضلف والأدراج','Door and drawer opening conflicts')}: ${clashes}. ${t('راجعها مرقّمة في المسقط.','See the numbered plan.')}`);
      if(window.Fronts18.has(d,1)||window.Fronts18.has(d,2))checks.push(t('ألواح المرآة والزجاج: خذ المقاس النهائي من الضلفة بعد تجميعها.','Mirror and glass panels: take the final size from the assembled door.'));
      if(c.mirror===1)checks.push(t('المرآة الداخلية: خذ مقاسها من الصندوق بعد التجميع.','Internal mirror: take its size from the assembled cabinet.'));
      if(c.shoes||c.trouser||c.accessory)checks.push(t('ملحقات الأحذية والبناطيل والإكسسوارات: القطع الجاهزة تُطلب حسب العرض الداخلي.','Shoe, trouser and accessory inserts: order to the inner width.'));
    } else if(k==='kitchen') {
      const toe=mm(Parts18.toe(d)),h=870-toe,depth=mm(d.depth)-o.overhang-o.front,wallH=mm(d.h)-1480;
      const thick=mm(2+(c.topThick??2)),stone=Mat6.stones[d.stone][Mat6.lang()],lengths=Parts18.net(d);
      const door=(code,w,height,finish,glass)=>{
        const leaves=w>600?2:1;
        cut(code,glass?t('ضلفة بإطار زجاجي','Glass-framed door'):t('ضلفة','Door'),leaves,height-o.gap,w/leaves-o.gap,o.front,finish,all);
        fit(code,t('مفصلة مخفية','Concealed hinge')+(c.soft?' · '+t('هادئة','soft close'):''),leaves*hinges(height));
        if(d.pull!==3&&c.handle!==3)fit(code,t('مقبض','Handle'),leaves);
      };
      for(const i of d.lengths.keys()) {
        for(const [j,unit] of d.units[i].entries()) {
          const code=run(i)+(j+1),w=mm(unit.w),finish=Parts18.finish(d);
          if(unit.b===4)fit(code,t('غسالة صحون','Dishwasher'),1,`${w} mm ${t('فتحة','opening')}`);
          else {
            const {inner,inside}=carcass(code,w,h,depth,{top:false});
            fit(code,t('قدم قابلة للضبط','Adjustable leg'),w>900?6:4,`${toe} mm`);
            if(unit.b===0) {
              const count=unit.drawers||3;
              drawers(code,count,w,h/count,inside,true);
              if(d.pull!==3&&c.handle!==3)fit(code,t('مقبض','Handle'),count);
            } else if(unit.b===3&&c.oven!==0)fit(code,t('فرن وموقد','Oven and hob'),1,t('فتحة حسب كتيّب الجهاز','Cut-out per appliance manual'));
            else if(unit.b===5) {
              cut(code,shelf,2,inner-2,inside-20,o.board,board,one);fit(code,t('مسند رف','Shelf pin'),8);
            } else {
              if(unit.b===1){cut(code,shelf,1,inner-2,inside-20,o.board,board,one);fit(code,t('مسند رف','Shelf pin'),4)}
              if(unit.b===2)fit(code,t('حوض وخلاط','Sink and tap'),c.sink===2?0:1,t('فتحة حسب كتيّب الحوض','Cut-out per sink manual'));
              door(code,w,h,finish);
            }
            if([2,3].includes(unit.b)&&w<600)checks.push(`${code}: ${t('عرض الوحدة أقل من ٦٠ سم. راجع الجهاز المختار.','Unit is under 60 cm. Check the chosen appliance.')}`);
          }
          const top=code+'U',upper=Parts18.finish(d,'upperPaint');
          if(unit.u===4)fit(top,t('شفاط','Hood'),1,`${w} mm`);
          else if(unit.u!==3) {
            const {inner,inside}=carcass(top,w,wallH,o.wallDepth-o.front),shelves=unit.u===0?Math.max(1,Math.ceil(wallH/350)-1):3;
            cut(top,shelf,shelves,inner-2,inside-20,o.board,board,one);
            fit(top,t('مسند رف','Shelf pin'),shelves*4);fit(top,t('علّاقة جدارية','Wall hanger'),2);
            if(unit.u<2)door(top,w,wallH,upper,unit.u===1);
            if(d.led)fit(top,t('شريط إضاءة','LED strip'),1,`${w} mm`);
          }
        }
        cut(run(i),t('وزرة','Plinth'),1,mm(lengths[i]),toe,o.board,d.plinth===2?t('ألمنيوم','Aluminium'):d.plinth===1?Parts18.finish(d):t('داكن','Dark'),one);
        const length=mm(i?d.lengths[i]-d.depth:d.lengths[i]);
        cut('T'+run(i),t('سطح عمل','Worktop'),1,length,mm(d.depth),thick,stone,t('الحافة الظاهرة','Exposed edge'));
        if(c.splash)cut(run(i),t('كسوة خلفية','Splashback'),1,length,c.splash===1?100:570,'—',stone);
      }
      const corner=Corner9.geom(d);
      if(corner) {
        cut('C1',t('لوح إغلاق الركن','Corner filler'),2,h,mm(corner.gap),o.front,Parts18.finish(d),all);
        checks.push(`C1: ${corner.name} — ${t('تُرسم قطع الركن الداخلية بعد اعتماد نوع التجهيز.','Detail the internal corner parts after choosing its hardware.')}`);
      } else if(d.shape===2)checks.push(t('ركنا المطبخ: حدّد نوع التجهيز ولوحات الإغلاق قبل القص.','Kitchen corners: choose hardware and fillers before cutting.'));
      if(d.room18?.on)for(const issue of window.Kitchen18?.conflicts?.(d)||[])checks.push(issue.text);
      if(d.island) {
        cut('TI',t('سطح الجزيرة','Island worktop'),1,mm(d.il),mm(d.iw),thick,stone,all);
        checks.push(t('TI: خزائن الجزيرة غير مقسمة في التصميم. أضف تقسيمها قبل القص.','TI: island cabinets are not divided in the design. Detail them before cutting.'));
      }
    } else {
      const frame=Parts18.doorFrame(d),f=mm(frame.f),h=mm(d.h),pivot=k==='exterior-door'&&c.hinge===2;
      const finish=Parts18.finish(d),trim=Parts18.finish(d,'trim'),swing=window.Doors18?.sanitize?.(d.swing18)||{};
      for(const [i,w] of Parts18.doorLeaves(d).entries()) {
        const code='D'+(i+1);
        cut(code,t('ضلفة','Leaf'),1,h-o.gap-8,mm(w)-2*o.gap,o.leaf,finish,all);
        if(c.glass)cut('G'+(i+1),t('زجاج الضلفة','Leaf glass'),1,h*(c.glass===1?.8:.41),mm(w)*(c.glass===1?.21:.65),'—',t('زجاج أمان','Safety glass'));
        if(d.type)fit(code,t('عربة سحّاب','Sliding carriage'),2);
        else if(pivot)fit(code,t('محور أرضي وعلوي','Floor and top pivot'),1);
        else fit(code,t('مفصلة','Hinge')+(c.hinge===1?' · '+t('مخفية','concealed'):''),Math.max(3,h>2300?4:3));
      }
      cut('F1',t('قائم الحلق','Frame jamb'),2,h+f,o.wall,f,trim,t('الوجه الظاهر','Exposed face'));
      cut('F1',t('رأس الحلق','Frame head'),1,mm(d.w),o.wall,f,trim,t('الوجه الظاهر','Exposed face'));
      if(frame.sides)cut('S1',t('زجاج جانبي','Side light glass'),frame.sides,mm(d.h-frame.f),mm(frame.side-frame.f),'—',t('زجاج أمان','Safety glass'));
      if(frame.top) {
        cut('T1',t('زجاج علوي','Transom glass'),1,mm(d.w+frame.side*frame.sides),mm(frame.top-frame.f),'—',t('زجاج أمان','Safety glass'));
        if(frame.arch)checks.push(t('T1: العقد مقوّس. اعمل قالبًا بالحجم الطبيعي قبل قص الزجاج والإطار.','T1: arched transom. Make a full-size template before cutting glass and frame.'));
      }
      if(d.type)fit('F1',t('سكة سحّاب','Sliding track'),1,`${mm(d.w)*2} mm`);
      fit('H1',t('طقم مقبض','Handle set'),1,Parts18.list(d).find(p=>p.type==='handle').finish);
      fit('H1',t('قفل','Lock'),k==='interior-door'&&c.lock===2?0:1);
      if(c.closer)fit('D1',t('غالق باب','Door closer'),1);
      if(c.seal)fit('F1',t('شريط عزل','Seal'),1,`${2*h+mm(d.w)*(c.seal===2?2:1)} mm`);
      if(c.viewer)fit('D1',t('عين سحرية','Door viewer'),1);
      if(k==='exterior-door'&&c.threshold!==2)fit('F1',t('عتبة','Threshold'),1,`${mm(d.w)} mm`);
      if(swing.gw&&d.look!==8) {
        checks.push(`D1: ${t('الأخدود: عرض × عمق','Groove: width × depth')} ${swing.gw} × ${swing.gd} mm${swing.gs?` · ${t('تباعد','spacing')} ${swing.gs} mm`:''}`);
        if(swing.gd>o.leaf/5)checks.push(t('D1: عمق الأخدود أكبر من خُمس سماكة الضلفة. راجعه قبل القص.','D1: groove depth exceeds one fifth of the leaf. Review before cutting.'));
      }
      if(window.Doors18?.collisions?.(d)?.length)checks.push(t('حركة الباب تصطدم بعائق في المسقط. راجعها قبل التركيب.','The door hits an obstacle in the plan. Review before fitting.'));
    }
    return {cuts,hardware,checks:[...new Set(checks)],options:o};
  }
  const cutHead=()=>[t('الرمز','Code'),t('القطعة','Part'),t('العدد','Qty'),t('الطول','Length'),t('العرض','Width'),t('السماكة','Thick'),t('الخامة','Material'),t('الشريط','Edging')];
  const fitHead=()=>[t('الرمز','Code'),t('الصنف','Item'),t('العدد','Qty'),t('المواصفة','Specification')];
  function build(data) {
    const {design,views}=data,result=produce(design),spec=window.studio16Summary().split('\n').slice(1),parts=chunks(Parts18.list(design),22),cuts=chunks(result.cuts,26),fits=chunks(result.hardware,30);
    const {book,page}=newBook(data,views.length+parts.length+cuts.length+fits.length+1+(spec.length?1:0),t('ملف التصنيع','Workshop file'));
    const footer=paper=>n('footer',paper,null,t('للاستخدام الداخلي. مقاسات القص بالمليمتر وتُراجع بعد الرفع من الموقع.','Internal use. Cutting sizes in mm. Recheck after the site survey.'));
    for(const [i,[label,svg]] of views.entries()) {
      const paper=page(label);paper.append(prepare(svg,'w'+i,design));
      n('p',paper,'note18',Parts18.legend(design));footer(paper);
    }
    for(const rows of parts) {
      const paper=page(t('جدول الوحدات · سم','Unit schedule · cm'));
      table(paper,[t('الرمز','Code'),t('القطعة','Part'),t('المقاس','Size'),t('التشطيب','Finish'),t('التجهيز','Fittings')],rows.map(p=>[p.code,p.name,Parts18.size(p),p.finish,p.detail||'—']));footer(paper);
    }
    for(const rows of cuts){const paper=page(t('قائمة القص · مم','Cutting list · mm'));table(paper,cutHead(),rows,'cuts18');footer(paper)}
    for(const rows of fits){const paper=page(t('جدول الحديد والإكسسوارات','Hardware schedule'));table(paper,fitHead(),rows);footer(paper)}
    const paper=page(t('الافتراضات والمراجعة','Assumptions and checks'));
    table(paper,[t('الافتراض','Assumption'),t('مم','mm')],settings.filter(([id])=>used(design).includes(id)).map(([id,,,,ar,en])=>[t(ar,en),result.options[id]]));
    n('h3',paper,null,t('نقاط المراجعة قبل القص','Check before cutting'));
    const list=n('ul',paper,'checks18');
    for(const text of [...result.checks,t('راجع عدد المفصلات بحسب وزن الواجهة وكتيّب المورّد.','Confirm hinge count from the front weight and supplier guide.'),
      t('مقاسات القص لا تشمل سماكة شريط الحواف.','Cutting sizes exclude edging thickness.')])n('li',list,null,text);
    footer(paper);
    if(spec.length) {
      const sheet=page(t('المواصفات المختارة','Selected specification')),list=n('ul',sheet,'checks18');
      for(const line of spec)n('li',list,null,line);
      footer(sheet);
    }
    return {book,result};
  }
  const used=d=>(d.kind||'').endsWith('door')?['leaf','wall','gap']:(d.kind==='kitchen')?['board','back','front','gap','wallDepth','overhang']:['board','back','front','gap',...(window.Fronts18.has(d,1)||window.Fronts18.has(d,2)?['edge']:[])];
  // Spreadsheet programs run cells that start with these characters.
  const cell=v=>{const s=String(v);return `"${(/^[=+\-@\t\r]/.test(s)?"'":'')+s.replace(/"/g,'""')}"`};
  const csv=result=>'\ufeff'+[cutHead(),...result.cuts,[],fitHead(),...result.hardware].map(row=>row.map(cell).join(',')).join('\r\n');
  function open() {
    const data=context();
    if(!data)return;
    const {book,result}=build(data);
    show(book,t('ملف التصنيع','Workshop file'),[[t('قائمة القص CSV','Cutting list CSV'),()=>{
      const link=document.createElement('a'),url=URL.createObjectURL(new Blob([csv(result)],{type:'text/csv;charset=utf-8'}));
      link.href=url;link.download=`Sindian-${data.k}-workshop.csv`;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
    }]]);
    const dialog=document.querySelector('#sheet15');
    const form=document.createElement('div');form.className='workshop18';
    const box=n('fieldset',form);
    n('legend',box,null,t('افتراضات القص · مم','Cutting assumptions · mm'));
    for(const [id,,min,max,ar,en] of settings.filter(([id])=>used(data.design).includes(id))) {
      const input=n('input',n('label',box,null,t(ar,en)));
      Object.assign(input,{type:'number',min,max,value:result.options[id],required:true});
      input.onchange=()=>{
        if(!input.reportValidity())return;
        const next={...result.options,[id]:+input.value};
        try{localStorage.setItem(storage,JSON.stringify(next))}catch{}
        open();
      };
    }
    book.before(form);
  }
  window.Workshop18={produce,csv};
  window.openWorkshop18=open;
})();
