// Stable part codes shared by the drawing balloons and both schedules.
// A/B/C is the run and the number counts from the left, as in the editors.
window.Parts18 = (() => {
  const t=(ar,en)=>document.documentElement.lang==='en'?en:ar;
  const round=n=>Math.round(n*10)/10;
  const run=i=>'ABC'[i];
  const kindOf=d=>d.kind||'closet';
  const net=d=>Corner9.geom(d)?.net||(kindOf(d)==='closet'?d.lengths:d.lengths.map((n,i)=>i?n-d.depth:n));
  const widths=(d,i)=>{
    const length=net(d)[i], custom=window.Closet18?.widths?.(d,i,length);
    return custom||d.runs[i].map(()=>length/d.runs[i].length);
  };
  const toe=d=>[8,10,12,15][d.custom16?.plinthH??(kindOf(d)==='kitchen'?1:0)];
  const pulls=d=>[t('مقبض نحاسي','brass pull'),t('مقبض أسود','black pull'),t('بدون مقبض','handleless')][d.handles];
  // The front view divides the whole run into equal leaves.
  function fronts(d,i) {
    const lengths=net(d),w=lengths[i];
    if(d.door!=='glass')return Math.ceil(w/55);
    const total=lengths.reduce((a,b)=>a+b,0),before=lengths.slice(0,i).reduce((a,b)=>a+b,0);
    const extra=d.glass-lengths.length;
    return 1+Math.floor((before+w)*extra/total)-Math.floor(before*extra/total);
  }
  function paint(hex) {
    const known=StudioFinish.palette.find(([c])=>c===hex);
    return [t('دهان','Paint'),known?t(known[1],known[2]):t('لون مخصص','custom colour'),hex.toUpperCase()].join(' ');
  }
  function finish(d,key='paint') {
    const o=d.custom16||{},k=kindOf(d),lang=Mat6.lang();
    const painted=o[key]||(key==='trim'?o.paint:null);
    if(painted)return paint(painted);
    if(k==='closet')return Mat6.woods.find(row=>row[2]===d.finish)?.[lang]||'';
    if(k==='kitchen')return Mat6.woods[key==='upperPaint'?d.upper:d.tone]?.[lang]||'';
    return Doors.woods[d.tone]?.[lang]||'';
  }
  function doorLeaves(d) {
    if(d.leaves===1)return [d.w];
    const a=d.leaves===2?d.w/2:d.side?d.w*2/3:d.w/3;
    return [a,d.w-a];
  }
  // Mirrors the frame, side light and transom proportions in StudioFinish.door.
  function doorFrame(d) {
    const o=d.custom16||{},outside=d.kind==='exterior-door',f=(outside?8:6)+2*(o.frame||0);
    const side=outside&&o.side?Math.min(d.w*.24,36)+f:0;
    return {f,side,sides:side?(o.side===2?2:1):0,top:outside&&o.top?Math.min(d.h*.18,50):0,arch:o.top===2};
  }
  const count=(n,ar,en)=>`${n} ${t(ar,en)}`;
  function closet(d) {
    const parts=[],names=[t('تعليق','Hanging'),t('رفوف','Shelves'),t('تعليق مزدوج','Double rail')];
    for(const i of d.lengths.keys()) {
      const sizes=widths(d,i);
      for(const [j,bay] of d.runs[i].entries()) {
        const detail=[];
        if(bay.layout===1)detail.push(count(bay.shelves,'رفوف','shelves'));
        else detail.push(count(bay.layout===2?2:1,'علّاقة','hanging rail'));
        if(bay.layout!==2&&bay.drawers)detail.push(count(bay.drawers,'أدراج','drawers'));
        parts.push({code:run(i)+(j+1),run:i,index:j,type:'bay',name:names[bay.layout],size:[sizes[j],d.h,d.depth],finish:finish(d),detail:detail.join(' · ')});
      }
      const n=fronts(d,i),pull=pulls(d),kinds=window.Fronts18.list(d,i);
      for(let j=0;j<n;j++)parts.push({
        code:`${run(i)}F${j+1}`,run:i,index:j,type:'front',front:kinds[j],name:[t('ضلفة','Door'),t('ضلفة مرآة','Mirror door'),t('ضلفة زجاجية','Glass door')][kinds[j]],
        size:[net(d)[i]/n,d.h-toe(d),null],finish:finish(d),detail:kinds[j]?`${window.Fronts18.name(d,kinds[j])} · ${pull}`:pull
      });
    }
    return parts;
  }
  // Worktop pieces, including the corner. A tall cabinet cuts the run in two.
  function tops(d) {
    const corner=Corner9.geom(d);
    return d.lengths.flatMap((n,i)=>{
      const whole=i?n-d.depth:n,units=d.units[i],used=units.reduce((sum,m)=>sum+m.w,0);
      const atStart=corner&&(i===0)!==!!corner.right,rest=corner?whole-used:0;
      const list=Tall18.tops(units,used,atStart?rest:0,atStart?0:rest);
      return list.map(([,length],j)=>({code:'T'+run(i)+(list.length>1?j+1:''),run:i,length}));
    });
  }
  function kitchen(d) {
    const parts=[],bases=t(['أدراج','خزانة سفلية','خزانة حوض','وحدة فرن وموقد','غسالة صحون','رفوف سفلية'],
      ['Drawer base','Base cabinet','Sink base','Oven and hob unit','Dishwasher','Open base']);
    const uppers=t(['خزانة علوية','علوية زجاجية','رفوف علوية',null,'شفاط'],['Wall cabinet','Glass wall cabinet','Open wall shelves',null,'Hood']);
    for(const i of d.lengths.keys())for(const [j,unit] of d.units[i].entries()) {
      const code=run(i)+(j+1);
      if(Tall18.is(unit)) {
        parts.push({code,run:i,index:j,type:'tall',unit,name:Tall18.name(unit),size:[unit.w,d.h-toe(d),d.depth],finish:finish(d,unit.skin?'upperPaint':'paint'),detail:`${Tall18.below(unit)} · ${Tall18.finish(unit)}`});
        continue;
      }
      parts.push({code,run:i,index:j,type:'base',unit,name:unit.b===3&&d.custom16?.oven===0?t('وحدة موقد','Hob unit'):bases[unit.b],size:[unit.w,87-toe(d),d.depth],finish:unit.b===4?'—':finish(d),
        detail:unit.b===0?count(unit.drawers||3,'أدراج','drawers'):''});
      if(unit.u!==3)parts.push({code:code+'U',run:i,index:j,type:'upper',unit,name:uppers[unit.u],size:[unit.w,d.h-148,null],
        finish:unit.u===4&&(d.custom16?.hood??1)<2?'—':finish(d,'upperPaint'),detail:''});
    }
    const stone=Mat6.stones[d.stone][Mat6.lang()],thick=2+(d.custom16?.topThick??2);
    for(const top of tops(d))parts.push({code:top.code,run:top.run,type:'top',name:t('سطح عمل','Worktop'),size:[top.length,thick,d.depth],finish:stone,detail:''});
    if(d.island)parts.push({code:'TI',type:'island',name:t('سطح الجزيرة','Island worktop'),size:[d.il,thick,d.iw],finish:stone,detail:''});
    return parts;
  }
  function door(d) {
    const o=d.custom16||{},frame=doorFrame(d),parts=[];
    const metal=[t('نحاسي','Brass'),t('أسود','Black'),t('فضي','Silver')][d.metal];
    const plain=d.look===8;
    for(const [i,w] of doorLeaves(d).entries()) {
      parts.push({code:'D'+(i+1),index:i,type:'leaf',name:t('ضلفة','Leaf'),size:[w,d.h,null],finish:finish(d),
        detail:plain?t('سادة','Plain'):Doors.patterns[d.look]?.split('|')[Mat6.lang()]||''});
      if(o.glass)parts.push({code:'G'+(i+1),index:i,type:'glass',name:t('زجاج الضلفة','Leaf glass'),
        size:[w*(o.glass===1?.21:.65),d.h*(o.glass===1?.8:.41),null],finish:t('زجاج','Glass'),detail:''});
    }
    parts.push({code:'F1',type:'frame',name:t('حلق الباب','Door frame'),size:[d.w+2*frame.f,d.h+frame.f,null],finish:finish(d,'trim'),detail:t('عرض الوجه ','Face ')+frame.f+' cm'});
    for(let i=0;i<frame.sides;i++)parts.push({code:'S'+(i+1),index:i,type:'side',name:t('لوح جانبي زجاجي','Side light'),size:[frame.side-frame.f,d.h-frame.f,null],finish:t('زجاج','Glass'),detail:''});
    if(frame.top)parts.push({code:'T1',type:'transom',name:frame.arch?t('عقد علوي','Arched transom'):t('لوح علوي','Transom'),size:[d.w+2*frame.f+frame.side*frame.sides,frame.top,null],finish:t('زجاج','Glass'),detail:''});
    parts.push({code:'H1',type:'handle',name:t('المقبض والقفل','Handle and lock'),size:[null,null,null],finish:metal,detail:''});
    return parts;
  }
  const list=d=>({closet,kitchen}[kindOf(d)]||door)(d);
  const size=part=>part.size.filter(n=>n!==null).map(round).join(' × ');

  // Hidden rectangles tie a code to the geometry that was actually drawn.
  const mark=(code,x,y,w,h)=>`<rect data-piece="${code}" x="${x}" y="${y}" width="${w}" height="${h}" fill="none"/>`;
  const front=StudioFinish.front;
  StudioFinish.front=(...args)=>{
    const [,n,w,h]=args;
    return front(...args)+Array.from({length:n},(_,i)=>mark('F'+(i+1),i*w/n,0,w/n,h)).join('');
  };
  const drawDoor=StudioFinish.door;
  StudioFinish.door=(...args)=>{
    const s=drawDoor(...args),[d,leaves]=args,model={...d,leaves},frame=doorFrame(model),o=d.custom16||{};
    let at=0,marks='';
    const seen=(code,i,x,y,w,h)=>{const [a,b]=window.Doors18?.span?.(model,i,x,w)||[x,w];return mark(code,a,y,b,h)};
    for(const [i,w] of doorLeaves(model).entries()) {
      marks+=seen('D'+(i+1),i,at,d.h*.66,w,d.h*.18);
      if(o.glass)marks+=seen('G'+(i+1),i,at,d.h*.1,w,d.h*.16);
      at+=w;
    }
    marks+=mark('F1',-frame.f,d.h*.3,frame.f,20);
    const outer=leaves===1,x=outer?(d.side?d.w-10:10):doorLeaves(model)[0]+(d.side?-9:9);
    marks+=seen('H1',outer||d.side?0:1,x+(outer===!!d.side?-30:10),d.h-88,20,14);
    if(frame.sides)marks+=mark('S1',d.w+frame.f,d.h*.3,frame.side-frame.f,40);
    if(frame.sides===2)marks+=mark('S2',-frame.side,d.h*.3,frame.side-frame.f,40);
    if(frame.top)marks+=mark('T1',0,-frame.f-frame.top,d.w,frame.top);
    return s.replace(/<\/g>$/,marks+'</g>');
  };
  // Customers get the drawing without part codes or installation figures. Mirror and glass doors keep their
  // tag, because the drawing alone does not tell them apart.
  function annotate(svg,d,plain=false) {
    if(plain)svg.querySelectorAll('[data-workshop]').forEach(el=>el.remove());
    const root=svg.getScreenCTM().inverse(),k=kindOf(d);
    const targets=[];
    const point=(el,fy=.5)=>{
      const b=el.getBBox(),m=root.multiply(el.getScreenCTM());
      return new DOMPoint(b.x+b.width/2,b.y+b.height*fy).matrixTransform(m);
    };
    const all=s=>svg.querySelectorAll(s);
    if(k==='closet') {
      const i=+svg.dataset.run||0;
      for(const el of all('[data-bay]'))targets.push([run(i)+(+el.dataset.bay+1),point(el,.93)]);
      for(const el of all('[data-zone][data-part]'))targets.push([run(+el.dataset.zone)+(+el.dataset.part+1),point(el)]);
      for(const el of all('[data-piece]')){
        const kind=window.Fronts18.list(d,i)[el.dataset.piece.slice(1)-1];
        targets.push([run(i)+el.dataset.piece,point(el,.8),kind?window.Fronts18.kinds()[kind]:'']);
      }
    } else if(k==='kitchen') {
      const seen=new Set();
      for(const el of all('[data-unit]')) {
        const i=+el.dataset.run,j=+el.dataset.unit,code=run(i)+(j+1),h=el.getBBox().height;
        if(seen.has(code))continue;
        seen.add(code);
        const elevation=h>d.depth+1;
        targets.push([code,point(el,elevation?1-45/h:.5)]);
        if(elevation&&d.units[i][j].u!==3)targets.push([code+'U',point(el,Math.max(20,(h-148)*.45)/h)]);
      }
    } else for(const el of all('[data-piece]'))targets.push([el.dataset.piece,point(el)]);
    const ns='http://www.w3.org/2000/svg',layer=document.createElementNS(ns,'g');
    layer.setAttribute('class','balloons18');
    for(const [code,p,tag] of targets) {
      if(plain&&!tag)continue;
      const wide=code.length*6.2+7;
      layer.insertAdjacentHTML('beforeend',(plain?'':`<rect x="${p.x-wide/2}" y="${p.y-8}" width="${wide}" height="16" rx="8" fill="#fffdf7" stroke="#342218" stroke-width="1"/><text x="${p.x}" y="${p.y+3.6}" text-anchor="middle" direction="ltr" font-family="Arial" font-weight="bold" font-size="10" fill="#342218">${code}</text>`)
        +(tag?`<rect x="${p.x-17}" y="${p.y+9.5}" width="34" height="14" rx="3" fill="#342218"/><text x="${p.x}" y="${p.y+20}" text-anchor="middle" font-family="Arial" font-weight="bold" font-size="9.5" fill="#fffdf7">${tag}</text>`:''));
    }
    svg.append(layer);
    all('[data-piece]').forEach(el=>el.remove());
    return targets.map(([code])=>code);
  }
  // SVG measurement needs a rendered element, so host the detached copy briefly.
  function measured(svg,fn) {
    const old=svg.getAttribute('style');
    svg.setAttribute('viewBox','0 0 640 434');
    svg.style.cssText='position:fixed;visibility:hidden;width:640px;height:434px';
    document.body.append(svg);
    try {return fn(svg)} finally {
      svg.remove();
      if(old===null)svg.removeAttribute('style');else svg.setAttribute('style',old);
    }
  }
  function legend(d) {
    if(kindOf(d).endsWith('door'))return '';
    const names=kindOf(d)==='kitchen'?i=>Editor8.name(i):i=>t('ضلع ','Run ')+(i+1);
    return t('رموز القطع: ','Part codes: ')+d.lengths.map((_,i)=>`${run(i)} = ${names(i)}`).join(' · ');
  }
  // The corner allowance and the net run are for the workshop, not for the customer.
  const tidy=text=>text.replace(/ · (?:حجز لكل ضلع|Reserved per run) [^\n]*? · (?:الصافي|Net) [\d. +]+ cm(?: · (?:عرض الواجهة النظري|Nominal front) [\d.]+ cm)?/g,'');
  const rows=d=>list(d).map(p=>[p.code,p.name,size(p),p.finish,p.detail||'—']);
  return {rows,tops,tidy,list,size,annotate,measured,legend,net,widths,fronts,pulls,toe,finish,doorLeaves,doorFrame,run,round};
})();
