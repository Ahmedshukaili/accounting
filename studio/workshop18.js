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
    ['edge',40,0,120,'الحافة حول الزجاج أو المرآة','Edge around glass or mirror'],
    ['sheetL',2440,1800,3700,'طول اللوح الخام','Full board length'],['sheetW',1220,900,2200,'عرض اللوح الخام','Full board width'],
    ['kerf',4,0,10,'سماكة قطع المنشار','Saw cut width'],['trim',10,0,30,'تنظيف حواف اللوح','Board edge trim']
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
  // Height the two sliding rails take, in millimetres.
  const RAILS=45;
  const slide=depth=>[550,500,450,400,350,300,250].find(l=>l<=depth);
  const hinges=h=>h<=900?2:h<=1600?3:h<=2000?4:h<=2400?5:6;

  function produce(d) {
    const o=options(d),c=d.custom16||{},k=d.kind||'closet';
    const cuts=[],pieces=[],hardware=[],checks=[];
    const board=t('لوح','Board'),back=t('ظهر','Back panel');
    const counters={};
    // Boards with a visible wood grain keep it along the length; paint has none.
    const paint=t('دهان','Paint')+' ',veined=k==='closet'&&c.interior>0;
    const inside18=k==='closet'?['ميلامين فاتح','ميلامين خشبي','قشرة خشب'].map((ar,i)=>t(ar,['Light melamine','Wood melamine','Wood veneer'][i]))[c.interior||0]:'';
    const cut=(code,name,qty,l,w,thick,material,edge='—',extra={})=>{
      if(!(l>0&&w>0)){checks.push(`${code}: ${name} — ${t('المقاس لا يسمح بهذه القطعة. راجع التقسيم.','No room for this part. Review the layout.')}`);return}
      counters[code]=(counters[code]||0)+1;
      const row=[`${code}-${String(counters[code]).padStart(2,'0')}`,name,qty,Math.round(l),Math.round(w),thick,material,edge];
      cuts.push(row);
      const grain=material===back?null:material===board?(veined?'l':null):material.startsWith(paint)?null:extra.grain||'l';
      pieces.push({code:row[0],name,qty,l:row[3],w:row[4],thick,edge,grain,split:!!extra.split,sheet:!k.endsWith('door')&&thick!=='—'&&extra.sheet!==false,
        material:material===board&&inside18?`${board} · ${inside18}`:material});
    };
    const fit=(code,name,qty,note='')=>{if(qty>0)hardware.push([code,name,qty,note||'—'])};
    const one=t('الحافة الأمامية','Front edge'),all=t('الحواف الأربع','All four edges');
    const side=t('جانب','Side'),shelf=t('رف متحرك','Adjustable shelf'),fixed=t('رف ثابت','Fixed shelf');
    const slideName=t('مجرى درج','Drawer slide pair')+' · '+(k==='closet'?['',t('هادئ','soft close')][c.runner||0]||'':c.soft?t('هادئ','soft close'):'');
    function drawers(code,count,w,faceH,depth,outer,front=Parts18.finish(d)) {
      const length=slide(depth-10);
      if(!length){checks.push(`${code}: ${t('العمق لا يتسع لمجرى درج قياسي.','Depth does not fit a standard drawer slide.')}`);return}
      const boxW=w-2*o.board-26,boxH=Math.max(70,Math.min(faceH-40,200));
      cut(code,t('وجه درج','Drawer front'),count,(outer?w:w-2*o.board)-o.gap,faceH-o.gap,o.front,front,all,{grain:'w'});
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
          const box=carcass(code,w,h,depth),{inner}=box;
          // Sliding rails sit inside the cabinet, so shelves and drawers stop behind them.
          const inside=box.inside-(window.Leaves18.slid(d,i,j)?mm(window.Leaves18.TRACK):0);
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
        cut(run(i),t('وزرة','Plinth'),1,mm(lengths[i]),toe,o.board,Parts18.finish(d),one,{split:true});
        const kinds=window.Fronts18.list(d,i),leaves=Parts18.fronts(d,i);
        for(const group of new Set(leaves.filter(l=>l.type==='slide').map(l=>l.from))) {
          const {span,of}=leaves.find(l=>l.type==='slide'&&l.from===group);
          fit(run(i),t('مجرى علوي وسفلي لبابين متداخلين','Top and bottom double rail'),1,`${mm(span)-2*o.board} mm`);
          fit(run(i),t('طقم عجلات باب سحّاب','Sliding door roller set'),of);
          fit(run(i),t('فرملة إغلاق هادئ للسحّاب','Sliding soft-close damper'),of);
        }
        for(const [j,{x,w:leaf,type,of}] of leaves.entries()) {
          const code=`${run(i)}F${j+1}`;
          if(type==='slide') {
            // Panels share the overlap, so the joints stay where the drawing shows them.
            const wide=mm(leaf)+Math.round(mm(window.Leaves18.LAP)*(of-1)/of),height=h-RAILS;
            cut(code,[t('باب سحّاب','Sliding door'),t('باب سحّاب لتركيب مرآة','Sliding door for a mirror'),t('باب سحّاب بإطار زجاجي','Glass-framed sliding door')][kinds[j]],1,height,wide,o.front,Parts18.finish(d),all);
            if(kinds[j])cut(code,kinds[j]===1?t('لوح مرآة','Mirror panel'):t('لوح زجاج','Glass panel'),1,height-2*o.edge,wide-2*o.edge,'—',
              kinds[j]===1?`${t('مرآة','Mirror')} · ${t('بغشاء أمان','safety backed')}`:`${t('زجاج أمان','Safety glass')} · ${window.Fronts18.name(d,2)}`);
            if(d.handles<2)fit(code,t('مقبض غاطس','Recessed pull'),1,Parts18.pulls(d));
            continue;
          }
          const height=h-o.gap;
          cut(code,[t('ضلفة','Door'),t('ضلفة لتركيب مرآة','Door for a mirror'),t('ضلفة بإطار زجاجي','Glass-framed door')][kinds[j]],1,height,mm(leaf)-o.gap,o.front,Parts18.finish(d),all);
          if(kinds[j])cut(code,kinds[j]===1?t('لوح مرآة','Mirror panel'):t('لوح زجاج','Glass panel'),1,height-2*o.edge,mm(leaf)-o.gap-2*o.edge,'—',
            kinds[j]===1?t('مرآة','Mirror'):`${t('زجاج أمان','Safety glass')} · ${window.Fronts18.name(d,2)}`);
          fit(code,t('مفصلة مخفية','Concealed hinge'),hinges(height));
          if(d.handles<2)fit(code,t('مقبض','Handle'),1,Parts18.pulls(d));
          if(!d.fit18&&j&&!edges.some(edge=>Math.abs(edge-x)<.6))checks.push(`${code}: ${t('فاصل الضلفة لا يقع على جانب الصندوق. اضبط الأقسام أو عدد الضلف قبل القص.','The door joint does not meet a cabinet side. Adjust the bays or door count before cutting.')}`);
        }
        if(leaves.some(l=>l.type==='hinge'&&l.w>60.01))checks.push(`${run(i)}: ${t('عرض الضلفة أكبر من ٦٠ سم. راجع حمل المفصلات.','Door is wider than 60 cm. Check hinge load.')}`);
      }
      if(window.Leaves18.any(d))checks.push(t('الأبواب السحّابة: التداخل 40 مم وخلوص المجرى 45 مم افتراضان. اعتمد مقاس اللوح ووزنه من كتيّب نظام السحب قبل القص.','Sliding doors: the 40 mm overlap and 45 mm rail allowance are assumptions. Take the panel size and weight limit from the sliding system guide before cutting.'));
      const clashes=window.Closet18?.collisions?.(d)?.filter(x=>x.level!=='note').length;
      if(clashes)checks.push(`${t('تعارضات فتح الضلف والأدراج','Door and drawer opening conflicts')}: ${clashes}. ${t('راجعها مرقّمة في المسقط.','See the numbered plan.')}`);
      if(window.Fronts18.has(d,1)||window.Fronts18.has(d,2))checks.push(t('ألواح المرآة والزجاج: خذ المقاس النهائي من الضلفة بعد تجميعها.','Mirror and glass panels: take the final size from the assembled door.'));
      if(c.mirror===1)checks.push(t('المرآة الداخلية: خذ مقاسها من الصندوق بعد التجميع.','Internal mirror: take its size from the assembled cabinet.'));
      if(c.shoes||c.trouser||c.accessory)checks.push(t('ملحقات الأحذية والبناطيل والإكسسوارات: القطع الجاهزة تُطلب حسب العرض الداخلي.','Shoe, trouser and accessory inserts: order to the inner width.'));
    } else if(k==='kitchen') {
      const toe=mm(Parts18.toe(d)),h=870-toe,depth=mm(d.depth)-o.overhang-o.front,wallH=mm(d.h)-1480;
      const thick=mm(2+(c.topThick??2)),stone=Mat6.stones[d.stone][Mat6.lang()],lengths=Parts18.net(d);
      const door=(code,w,height,finish,glass,push)=>{
        const leaves=w>600?2:1;
        cut(code,glass?t('ضلفة بإطار زجاجي','Glass-framed door'):t('ضلفة','Door'),leaves,height-o.gap,w/leaves-o.gap,o.front,finish,all);
        fit(code,t('مفصلة مخفية','Concealed hinge')+(c.soft?' · '+t('هادئة','soft close'):''),leaves*hinges(height));
        if(push)fit(code,t('فتح بالضغط','Push-to-open latch'),leaves);
        else if(d.pull!==3&&c.handle!==3)fit(code,t('مقبض','Handle'),leaves);
      };
      // The appliance fills its niche, so the cabinet is a lower part and a separate box above it.
      const cold=(code,unit,w,front)=>{
        const niche=mm(Cold18.TOP),rest=mm(d.h)-niche,inside=depth-o.back,inner=w-2*o.board,name=Tall18.kitName(unit);
        // The box above closes the opening. Without one, longer sides hold a shelf over it.
        const high=niche+(rest>=250?0:o.board);
        if(unit.show) {
          cut(code,t('جانب من الأرض','Side, from the floor'),2,high,inside,o.front,front,one);
          fit(code,`${name} · ${t('جهاز ظاهر','standing appliance')}`,1,`${Tall18.finish(unit)} · ${t('الفتحة','opening')} ${w-2*o.front} × ${niche} mm`);
          checks.push(`${code}: ${t('الجهاز يقف على الأرض: أوقف الوزرة عند جانبيه، وخذ مقاسه مع فراغ التهوية من الكتيّب.','The appliance stands on the floor: stop the plinth at its sides, and take its size with ventilation gaps from the manual.')}`);
        } else {
          cut(code,side,2,high-toe,inside,o.board,board,one);cut(code,t('قاع','Bottom'),1,inner,inside,o.board,board,one);
          for(const a of Cold18.doors(unit,Parts18.toe(d))) {
            cut(code,a.role==='freezer'?t('ضلفة الفريزر','Freezer front'):t('ضلفة الثلاجة','Fridge front'),1,mm(a.to-a.from)-o.gap,mm(a.w)-o.gap,o.front,front,all);
            if(d.pull!==3&&c.handle!==3)fit(code,t('مقبض','Handle'),1);
          }
          fit(code,`${name} · ${t('جهاز مدمج','built-in appliance')}`,1,`${t('الفتحة','opening')} ${inner} × ${niche-toe-o.board} mm`);
          fit(code,t('طقم ربط الضلفة بباب الجهاز','Door-to-appliance mounting set'),Cold18.doors(unit).length);
          fit(code,t('شبكة تهوية في الوزرة','Plinth ventilation grille'),1);
          fit(code,t('قدم قابلة للضبط','Adjustable leg'),w>900?6:4,`${toe} mm`);
          checks.push(`${code}: ${t('اعتمد مقاس الفتحة وتقسيم الضلف من كتيّب الجهاز المدمج قبل القص، واترك الظهر مفتوحًا للتهوية.','Take the opening and door split from the built-in appliance manual before cutting, and leave the back open for ventilation.')}`);
          if(w>600)checks.push(`${code}: ${t('الدولاب أعرض من ٦٠ سم. تأكد من وجود جهاز مدمج بهذا العرض أو استخدم جهازين متجاورين.','The cabinet is wider than 60 cm. Confirm a built-in appliance of this width, or use two side by side.')}`);
        }
        if(rest>=250) {
          const box=carcass(code,w,rest,depth),shelves=Math.max(1,Math.ceil(rest/350)-1);
          cut(code,shelf,shelves,box.inner-2,box.inside-20,o.board,board,one);fit(code,t('مسند رف','Shelf pin'),shelves*4);
          door(code,w,rest,front);
        } else {
          cut(code,fixed,1,inner,inside,o.board,board,one);
          cut(code,t('لوح إغلاق علوي','Top cover panel'),1,rest,w,o.front,front,all);
        }
        fit(code,t('تثبيت بالجدار ضد الانقلاب','Wall fixing against tipping'),2);
        checks.push(`${code}: ${t('جهّز للجهاز نقطة كهرباء مستقلة يمكن الوصول إليها.','Provide a separate electrical point that stays within reach.')}`);
      };
      // A side longer than the board becomes two boxes, joined at the underside of the wall cabinets.
      const tall=(code,unit,w)=>{
        const front=Parts18.finish(d,unit.skin?'upperPaint':'paint'),whole=mm(d.h)-toe,lower=1480-toe;
        if(Tall18.cold(unit)){cold(code,unit,w,front);return}
        const boxes=whole>o.sheetL-2*o.trim?[lower,mm(d.h)-1480]:[whole],zones=Tall18.zones(d,unit,Parts18.toe(d));
        let inner,inside;
        for(const height of boxes)({inner,inside}=carcass(code,w,height,depth));
        const levels=zones.slice(1).filter(z=>(z.type!=='drawer')&&!(z.type==='upper'&&boxes.length>1)||z.from===87).map(z=>z.from);
        cut(code,fixed,levels.length,inner,inside,o.board,board,one);
        fit(code,t('رف ثابت عند الارتفاع','Fixed shelf at height'),levels.length,levels.map(n=>mm(n)).join(' / ')+' mm');
        for(const z of zones) {
          const height=mm(z.to-z.from);
          if(z.type==='drawer') {
            drawers(code,1,w,height,inside,true,front);
            if(d.pull!==3&&c.handle!==3)fit(code,t('مقبض','Handle'),1);
          } else if(z.type==='door'||z.type==='upper')door(code,w,height,front);
          else {
            fit(code,z.type==='oven'?t('فرن مدمج','Built-in oven'):t('ميكروويف مدمج','Built-in microwave'),1,
              `${Tall18.finish(unit)} · ${t('الفتحة الداخلية','clear opening')} ${600-2*o.board} × ${height-o.board} mm · ${t('من ارتفاع','from height')} ${mm(z.from)} mm`);
            if(w>600) {
              cut(code,t('لوح جانب الجهاز','Panel beside the appliance'),2,height,(w-600)/2,o.front,front,one);
              cut(code,t('جانب داخلي للجهاز','Inner side for the appliance'),2,height-o.board,inside,o.board,board,one);
            }
          }
        }
        const shelves=Math.max(1,Math.ceil(wallH/350)-1);
        cut(code,shelf,shelves,inner-2,inside-20,o.board,board,one);fit(code,t('مسند رف','Shelf pin'),shelves*4);
        fit(code,t('قدم قابلة للضبط','Adjustable leg'),w>900?6:4,`${toe} mm`);
        fit(code,t('تثبيت بالجدار ضد الانقلاب','Wall fixing against tipping'),2);
        checks.push(`${code}: ${t('راجع كتيّب الجهاز لمقاس الفتحة والتهوية خلفه، وجهّز له نقطة كهرباء مستقلة.','Check the appliance manual for the opening size and rear ventilation, and provide a separate electrical point.')}`);
        if(w<600)checks.push(`${code}: ${t('عرض الوحدة أقل من ٦٠ سم. راجع الجهاز المختار.','Unit is under 60 cm. Check the chosen appliance.')}`);
      };
      for(const i of d.lengths.keys()) {
        for(const [j,unit] of d.units[i].entries()) {
          const code=run(i)+(j+1),w=mm(unit.w),finish=Parts18.finish(d);
          if(Tall18.is(unit)){tall(code,unit,w);continue}
          if(unit.b===4)fit(code,t('غسالة صحون','Dishwasher'),1,`${w} mm ${t('فتحة','opening')}`);
          else {
            const {inner,inside}=carcass(code,w,h,depth,{top:false});
            fit(code,t('قدم قابلة للضبط','Adjustable leg'),w>900?6:4,`${toe} mm`);
            if(unit.b===0||Cook18.drawers(d,unit)) {
              const count=unit.b?2:unit.drawers||3;
              drawers(code,count,w,h/count,inside,true);
              if(d.pull!==3&&c.handle!==3)fit(code,t('مقبض','Handle'),count);
            } else if(Cook18.kind(d,unit)===0)fit(code,t('فرن وموقد','Oven and hob'),1,t('فتحة حسب كتيّب الجهاز','Cut-out per appliance manual'));
            else if(Cook18.kind(d,unit)===2)fit(code,t('فرن مدمج تحت سطح العمل','Built-under oven'),1,t('فتحة حسب كتيّب الجهاز','Cut-out per appliance manual'));
            else if(unit.b===5) {
              cut(code,shelf,2,inner-2,inside-20,o.board,board,one);fit(code,t('مسند رف','Shelf pin'),8);
            } else {
              if(unit.b===1){cut(code,shelf,1,inner-2,inside-20,o.board,board,one);fit(code,t('مسند رف','Shelf pin'),4)}
              if(unit.b===2)fit(code,t('حوض وخلاط','Sink and tap'),c.sink===2?0:1,t('فتحة حسب كتيّب الحوض','Cut-out per sink manual'));
              door(code,w,h,finish);
            }
            if([2,3].includes(unit.b)&&w<600)checks.push(`${code}: ${t('عرض الوحدة أقل من ٦٠ سم. راجع الجهاز المختار.','Unit is under 60 cm. Check the chosen appliance.')}`);
          }
          if(Cook18.kind(d,unit)===1) {
            fit(code,t('موقد سطحي','Hob'),1,t('فتحة في السطح حسب كتيّب الجهاز','Worktop cut-out per appliance manual'));
            if(unit.under)checks.push(`${code}: ${t('راجع عمق الموقد وتهويته في الكتيّب قبل قص الدرج العلوي أسفله.','Check the hob depth and ventilation in its manual before cutting the top drawer below it.')}`);
          }
          if(Cook18.kind(d,unit)===2)checks.push(`${code}: ${t('جهّز للفرن نقطة كهرباء مستقلة وراجع التهوية خلفه.','Provide a separate electrical point for the oven and check the ventilation behind it.')}`);
          if(Cook18.hob(d,unit)&&Cook18.down(d)) {
            fit(code,t('شفاط مدمج في سطح الموقد','Downdraft hood in the hob'),1,t('مع مجرى خلف الوحدة أو فلتر تدوير','With a duct behind the unit or a recirculation filter'));
            checks.push(`${code}: ${t('راجع كتيّب الشفاط السطحي لمساحة المحرك والمجرى أسفل الموقد قبل القص.','Check the downdraft manual for the motor and duct space below the hob before cutting.')}`);
          }
          const top=code+'U',upper=Parts18.finish(d,'upperPaint');
          if(unit.u===4) {
            fit(top,Cook18.hoodPart(d),1,`${w} mm`);
            if(Cook18.boxed(d)) {
              carcass(top,w,wallH,o.wallDepth-o.front);fit(top,t('علّاقة جدارية','Wall hanger'),2);
              // Drawn without a handle, so it reads as one plain front.
              door(top,w,wallH-(Cook18.hood(d)===4?60:0),upper,false,true);
              checks.push(`${top}: ${t('افتح قاع الخزانة وظهرها لجسم الشفاط ومجراه حسب الكتيّب.','Cut the cabinet bottom and back for the hood body and duct per its manual.')}`);
            } else if(Cook18.hood(d)===7)checks.push(`${top}: ${t('كسوة الشفاط الخشبية تحتاج رسمًا تفصيليًا. قطعها غير محسوبة في هذه القائمة.','The wood canopy needs its own detail drawing. Its pieces are not in this list.')}`);
          }
          else if(unit.u!==3) {
            const {inner,inside}=carcass(top,w,wallH,o.wallDepth-o.front),shelves=unit.u===0?Math.max(1,Math.ceil(wallH/350)-1):3;
            cut(top,shelf,shelves,inner-2,inside-20,o.board,board,one);
            fit(top,t('مسند رف','Shelf pin'),shelves*4);fit(top,t('علّاقة جدارية','Wall hanger'),2);
            if(unit.u<2)door(top,w,wallH,upper,unit.u===1);
            if(d.led)fit(top,t('شريط إضاءة','LED strip'),1,`${w} mm`);
          }
        }
        cut(run(i),t('وزرة','Plinth'),1,mm(lengths[i]),toe,o.board,d.plinth===2?t('ألمنيوم','Aluminium'):d.plinth===1?Parts18.finish(d):t('داكن','Dark'),one,{split:true,sheet:d.plinth!==2});
        for(const top of Parts18.tops(d).filter(top=>top.run===i)) {
          cut(top.code,t('سطح عمل','Worktop'),1,mm(top.length),mm(d.depth),thick,stone,t('الحافة الظاهرة','Exposed edge'),{sheet:false});
          if(c.splash)cut(run(i),t('كسوة خلفية','Splashback'),1,mm(top.length),c.splash===1?100:570,'—',stone);
        }
      }
      const corner=Corner9.geom(d);
      if(corner) {
        cut('C1',t('لوح إغلاق الركن','Corner filler'),2,h,mm(corner.gap),o.front,Parts18.finish(d),all);
        checks.push(`C1: ${corner.name} — ${t('تُرسم قطع الركن الداخلية بعد اعتماد نوع التجهيز.','Detail the internal corner parts after choosing its hardware.')}`);
      } else if(d.shape===2)checks.push(t('ركنا المطبخ: حدّد نوع التجهيز ولوحات الإغلاق قبل القص.','Kitchen corners: choose hardware and fillers before cutting.'));
      if(d.room18?.on)for(const issue of window.Kitchen18?.conflicts?.(d)||[])checks.push(issue.text);
      if(d.island) {
        cut('TI',t('سطح الجزيرة','Island worktop'),1,mm(d.il),mm(d.iw),thick,stone,all,{sheet:false});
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
    const nest=window.Nest18.plan(pieces,o);
    for(const p of nest.pieces)if(p.split&&p.no===1)checks.push(`${p.code}: ${t('أطول من اللوح الخام، فتُقطع على أجزاء. العدد:','Longer than a full board, so it is cut in sections. Count:')} ${p.of}.`);
    for(const p of nest.groups.flatMap(g=>g.left))checks.push(`${p.code}: ${t('أكبر من اللوح الخام، ولم تُحسب في عدد الألواح. اختر لوحًا أكبر أو قسّم القطعة.','Larger than a full board and left out of the board count. Choose a larger board or divide the part.')}`);
    return {cuts,hardware,nest,checks:[...new Set(checks)],options:o};
  }
  const cutHead=()=>[t('الرمز','Code'),t('القطعة','Part'),t('العدد','Qty'),t('الطول','Length'),t('العرض','Width'),t('السماكة','Thick'),t('الخامة','Material'),t('الشريط','Edging')];
  const fitHead=()=>[t('الرمز','Code'),t('الصنف','Item'),t('العدد','Qty'),t('المواصفة','Specification')];
  // A board drawn to scale. Thin parts get one line, very small ones the code only.
  function board18(sheet,o) {
    const L=o.sheetL,W=o.sheetW,e=o.trim,esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;');
    const parts=sheet.parts.map(p=>{
      const [x,y]=p.at,[a,b]=p.size,name=p.of>1?`${p.code} ${p.no}/${p.of}`:p.code,size=`${a}×${b}`,tall=b>a*1.4&&b>260;
      const [run,room]=tall?[b,a]:[a,b],unit=L/2440,wide=(text,font)=>text.length*font*.58;
      let font=Math.min(46*unit,room*.62);
      const lines=room>=font*2.7?[name,size]:[`${name} · ${size}`];
      const longest=Math.max(...lines.map(text=>wide(text,font)));
      if(longest>run*.94)font*=run*.94/longest;
      if(font<20*unit){lines.splice(0,2,name);font=Math.min(30*unit,room*.7,run*.94/(name.length*.58))}
      const cx=e+x+a/2,cy=e+y+b/2,step=font*1.18;
      return `<rect x="${e+x}" y="${e+y}" width="${a}" height="${b}" fill="${p.turn?'#f4ead6':'#efe8dc'}" stroke="#342218" stroke-width="${4*unit}"/>`
        +`<g ${tall?`transform="rotate(-90 ${cx} ${cy})"`:''} text-anchor="middle" font-family="Arial" fill="#342218">${lines.map((text,i)=>`<text x="${cx}" y="${cy+font*.36+(i-(lines.length-1)/2)*step}" font-size="${font}" font-weight="${i?400:700}">${esc(text)}</text>`).join('')}</g>`;
    }).join('');
    const holder=document.createElement('div');
    holder.innerHTML=`<svg viewBox="0 0 ${L} ${W}" role="img" aria-label="${t('لوح','Board')} ${sheet.no}"><defs><pattern id="waste18-${sheet.no}" width="40" height="40" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="40" height="40" fill="#fff"/><path d="M0 0V40" stroke="#c3ccc8" stroke-width="7"/></pattern></defs>`
      +`<rect x="3" y="3" width="${L-6}" height="${W-6}" fill="url(#waste18-${sheet.no})" stroke="#52665f" stroke-width="6"/>${parts}</svg>`;
    return holder.firstChild;
  }
  // Keep sizes left to right inside Arabic text.
  const ltr=text=>`\u2066${text}\u2069`;
  function boardPages(page,footer,result) {
    const {nest,options:o}=result,percent=v=>Math.round(v*100)+'%';
    const paper=page(t('عدد الألواح المطلوبة','Boards needed'));
    n('p',paper,'total18',`${t('إجمالي الألواح','Total boards')}: ${nest.total}`);
    table(paper,[t('الخامة','Material'),t('السماكة','Thick'),t('القطع','Parts'),t('الألواح','Boards'),t('أرقام الألواح','Board numbers'),t('المستغل','Used')],
      nest.groups.map(g=>[g.material,g.thick,g.count-g.left.length,g.sheets.length,g.sheets.length?[...new Set([g.sheets[0].no,g.sheets.at(-1).no])].join(' - '):'—',
        g.sheets.length?percent(g.sheets.reduce((sum,s)=>sum+s.used,0)/g.sheets.length):'—']));
    const list=n('ul',paper,'checks18');
    for(const text of [
      `${t('مقاس اللوح الخام','Full board size')}: ${ltr(`${o.sheetL} × ${o.sheetW} mm`)}. ${t('سماكة قطع المنشار','Saw cut')}: ${ltr(o.kerf+' mm')}. ${t('تنظيف كل حافة','Trim per edge')}: ${ltr(o.trim+' mm')}.`,
      t('كل توزيع يُقطع بقطعات مستقيمة على منشار الألواح.','Every layout can be cut with straight cuts on a panel saw.'),
      t('القطع ذات العروق الخشبية لا تُدار. العروق بطول اللوح.','Parts with wood grain are not turned. The grain runs along the board.'),
      t('على الرسم: القطع الخضراء ثابتة الاتجاه، والقطع البيج يمكن تدويرها.','On the layouts, green parts keep their direction and beige parts can be turned.'),
      t('العدد لا يشمل لوحًا احتياطيًا للأخطاء، ولا الزجاج والمرايا وسطح العمل والألمنيوم.','The count has no spare board for mistakes, and leaves out glass, mirrors, worktops and aluminium.'),
      t('الضلفة ذات الإطار الزجاجي محسوبة كلوح كامل.','A glass-framed door is counted as a full panel.')
    ])n('li',list,null,text);
    footer(paper);
    const sheets=nest.groups.flatMap(g=>g.sheets.map(s=>[g,s]));
    for(const rows of chunks(sheets,perPage(o))) {
      const paper=page(t('توزيع القطع على الألواح','Board layout'));
      for(const [g,s] of rows) {
        const figure=n('figure',paper,'board18'),caption=n('figcaption',figure);
        n('b',caption,null,`${t('لوح','Board')} ${s.no}`);
        n('span',caption,null,`${g.material} · ${ltr(g.thick+' mm')}`);
        n('span',caption,null,`${t('المستغل','Used')} ${percent(s.used)}`);
        figure.append(board18(s,o));
        if(s.spare.length)n('small',figure,null,`${t('بواقٍ تصلح للاستخدام','Offcuts worth keeping')}: ${s.spare.slice(0,4).map(([a,b])=>ltr(`${a} × ${b} mm`)).join(t('، ',', '))}`);
      }
      footer(paper);
    }
  }
  const perPage=o=>o.sheetW/o.sheetL<=.52?2:1;
  const boardCount=result=>result.nest.total?1+Math.ceil(result.nest.total/perPage(result.options)):0;

  // Printed on A4 label paper: labels, columns, then sizes and margins in mm.
  const papers={24:{cols:3,rows:8,w:70,h:37.125,x:0,y:0,gap:0},21:{cols:3,rows:7,w:63.5,h:38.1,x:7.25,y:15.15,gap:2.5}};
  const paperKey='sindian-labels18';
  function customer(data) {
    try {
      const request=JSON.parse(sessionStorage.getItem('ks-request18'));
      if(request?.name&&request.kind===data.k)return request.name;
    } catch {}
    return '';
  }
  function openLabels() {
    const data=context();
    if(!data)return;
    let kind=24;
    try{if(localStorage.getItem(paperKey)==='21')kind=21}catch{}
    const result=produce(data.design),paper=papers[kind];
    const where=new Map(result.nest.groups.flatMap(g=>g.sheets.flatMap(s=>s.parts.map(p=>[p.code+'/'+p.no,s.no]))));
    // Board order first, so each label is at hand when its part comes off the saw.
    const rows=result.nest.pieces.map(p=>({...p,board:where.get(p.code+'/'+p.no)})).sort((a,b)=>(a.board||1e6)-(b.board||1e6));
    const owner=[customer(data),data.settings.project||(customer(data)?'':data.product)].filter(Boolean).join(' · ');
    const book=document.createElement('div');
    book.className='book17 labels18';
    for(const list of chunks(rows,paper.cols*paper.rows)) {
      const sheet=n('article',book,'labelPage18');
      sheet.style.cssText=`--cols:${paper.cols};--w:${paper.w}mm;--h:${paper.h}mm;--x:${paper.x}mm;--y:${paper.y}mm;--gap:${paper.gap}mm`;
      for(const p of list) {
        const label=n('div',sheet,'label18'),top=n('div',label,'top18');
        n('bdi',top,'code18',p.code).dir='ltr';
        if(p.of>1)n('bdi',top,null,`${p.no} / ${p.of}`).dir='ltr';
        if(p.board)n('span',top,null,`${t('لوح','Board')} ${p.board}`);
        n('b',label,null,p.name);
        n('bdi',label,'size18',[p.l,p.w,p.thick].filter(v=>v!=='—').join(' × ')+' mm').dir='ltr';
        n('span',label,null,[p.material,p.edge!=='—'?`${t('شريط','Edging')}: ${p.edge}`:''].filter(Boolean).join(' · '));
        n('small',label,null,owner);
      }
    }
    show(book,`${t('ملصقات القطع','Part labels')} (${rows.length})`,[[t('ملف التصنيع','Workshop file'),open]]);
    const form=document.createElement('div');form.className='workshop18';
    const box=n('fieldset',form),select=n('select',n('label',box,null,t('ورق الملصقات A4','A4 label paper')));
    select.add(new Option(t('24 ملصقًا · 70 × 37 مم','24 labels · 70 × 37 mm'),24));
    select.add(new Option(t('21 ملصقًا · 63.5 × 38.1 مم','21 labels · 63.5 × 38.1 mm'),21));
    select.value=kind;
    select.onchange=()=>{try{localStorage.setItem(paperKey,select.value)}catch{}openLabels()};
    n('p',box,null,t('عند الطباعة اختر المقياس 100% وبلا هوامش، وجرّب ورقة عادية أولًا. الملصقات مرتبة حسب رقم اللوح.','Print at 100% scale without margins, and try plain paper first. Labels follow the board order.'));
    book.before(form);
  }
  function build(data) {
    const {design,views}=data,result=produce(design),spec=window.studio16Summary().split('\n').slice(1),parts=chunks(Parts18.list(design),22),cuts=chunks(result.cuts,26),fits=chunks(result.hardware,30);
    const {book,page}=newBook(data,views.length+parts.length+cuts.length+boardCount(result)+fits.length+1+(spec.length?1:0),t('ملف التصنيع','Workshop file'));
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
    if(result.nest.total)boardPages(page,footer,result);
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
  const used=d=>(d.kind||'').endsWith('door')?['leaf','wall','gap']:[...(d.kind==='kitchen')?['board','back','front','gap','wallDepth','overhang']:['board','back','front','gap',...(window.Fronts18.has(d,1)||window.Fronts18.has(d,2)?['edge']:[])],'sheetL','sheetW','kerf','trim'];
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
    }],[t('ملصقات القطع','Part labels'),openLabels]]);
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
