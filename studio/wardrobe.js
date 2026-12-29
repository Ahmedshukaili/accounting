(() => {
  const {rect,path,circle,pane} = StudioFinish;
  const ink='#332d28';
  function storage(m, i, u, z, bottom) {
    const o=m.custom16||{}, x=u+z/2;
    let s='';
    // Reserve actual shelf space before laying out clothes and shelves.
    if (!i && o.shoes) {
      bottom-=18;
      s+=rect(u,bottom,z,2,'#c8b29b',ink,.5);
      const n=Math.floor(z/16);
      for(let j=0;j<n;j++) {
        const at=u+(j+.5)*z/n-6;
        s+=path(`M${at} ${bottom+14}v-7q4 5 9 4l3 3Z`,ink,1,j%2?'#b68960':'#ded7c7');
      }
      if(o.shoes===2) s+=rect(u+1,bottom+10,z-2,6,'#dedede33','#d4d5d2',1.4);
    }
    if(!i && o.trouser) {
      bottom-=27;
      for(let j=0;j<4;j++) s+=rect(u+4+j*(z-7)/4,bottom+4,(z-9)/4-1,21-j%2*4,['#646e75','#a69274','#424144','#706760'][j]);
      s+=rect(u,bottom,z,3,'#bfbdb9',ink,.5);
    }
    if(!i && o.accessory && bottom>=52) {
      bottom-=26;
      if(o.accessory===2) s+=rect(x-16,bottom+1,32,24,'#48484b',ink,1,2)+rect(x-13,bottom+4,26,18,'#686767',ink)
        +circle(x-5,bottom+13,4,'#b4b5b4')+rect(x+3,bottom+9,7,6,'#232525');
      else {
        s+=rect(u,bottom,z,2,'#c5c6c7');
        for(let j=-2;j<=2;j++) s+=path(`M${x+6*j} ${bottom+2}l2 18 -2 3 -2 -3Z`,ink,.5,['#a8614b','#ede0c5','#566675','#363739','#bc9a69'][j+2]);
      }
    }
    const light=['#fff1b3','#fffaf1','#d6f2ff'][o.ledTone||0];
    if(m.led) {
      s+=rect(u+1,3,z-2,2,light)+rect(u+1,5,z-2,12,light+'40');
      if(o.strip) for(const at of [u+1,u+z-2.6]) s+=rect(at,4,1.6,bottom-4,light);
      if(o.light===2) s+=circle(x,6,2,'#555');
    }
    return {s,bottom};
  }
  function mirror(u,z,h,o) {
    if(o.mirror!==1) return '';
    const w=Math.min(z*.65,45);
    return pane(u+(z-w)/2,9,w,h-16,o.tint===2?3:o.tint);
  }
  // One door: its surface, its front and its pull. A sliding door adds a slim frame and side recesses.
  function door(m, {x:u,w:z,type,left}, kind, h, c, glass) {
    const o=m.custom16||{},pull=['#eac47a','#201f1e'][m.handles],slide=type==='slide';
    let s=rect(u+1,1,z-2,h-1,kind===2||kind===1&&glass?['#92b4be88','#e4ecebd9','#625449b8'][o.tint||0]:c,ink,1.3);
    if(kind===1) s+=pane(u+4,5,z-8,h-10,0);
    else if(o.front===1) {
      for(const y of [6,h/2+3]) s+=rect(u+5,y,z-10,h/2-9,'none','#35271f94',1.5)+rect(u+6,y+1,z-12,h/2-11,'none','#ffffff70',.8);
    } else if(o.front===2) {
      for(let j=4;j<z-3;j+=4) s+=rect(u+j,3,1.5,h-5,'#0004')+rect(u+j+1.5,3,.7,h-5,'#fff5');
    } else if(o.front===3) {
      for(const f of [.2,.8]) s+=rect(u+1,h*f,z-2,1.8,'#dbb578',ink,.4);
    }
    if(slide) {
      if(kind)s+=rect(u+2.4,2.4,z-4.8,h-3.8,'none',pull||'#c9cbca',2.6)+rect(u+1,1,z-2,h-1,'none',ink,.7);
      // Arrows tell a sliding door from a fixed panel in print.
      const at=u+z/2,y=h*.9,dark=kind?ink:'#fff';
      s+=path(`M${at-9} ${y}h18M${at-5} ${y-4}l-4 4 4 4M${at+5} ${y-4}l4 4-4 4`,'none',kind?'#fffb':'#0007',3.2)+path(`M${at-9} ${y}h18M${at-5} ${y-4}l-4 4 4 4M${at+5} ${y-4}l4 4-4 4`,'none',dark,1.3);
    }
    if(pull) {
      const x=slide?(left?u+6:u+z-6):left?u+z-5:u+5;
      const len=slide||o.pullShape===2?h*.58:h*.2;
      s+=!slide&&o.pullShape===1?circle(x,h*.56,2.6,pull):rect(x-1.3,h*.56-len/2,2.6,len,pull,ink,.4,1);
    }
    return s;
  }
  // Sliding panels ride on two rails: the front ones overlap their neighbours.
  function slides(m, run, h, c, leaves) {
    const kinds=window.Fronts18?.list(m,run)||[],all=leaves.map((leaf,i)=>({leaf,i})).filter(({leaf})=>leaf.type==='slide');
    if(!all.length)return '';
    const spans=new Map(all.map(({leaf})=>[leaf.from,leaf.span])),lap=window.Leaves18.LAP/2;
    let s='';
    for(const track of [0,1])for(const {leaf,i} of all)if(leaf.track===track) {
      const x=track?Math.max(leaf.from,leaf.x-lap):leaf.x,end=track?Math.min(leaf.from+leaf.span,leaf.x+leaf.w+lap):leaf.x+leaf.w;
      if(track)s+=rect(x-1.8,2,1.8,h-2,'#0003')+rect(end,2,1.8,h-2,'#0003');
      s+=door(m,{...leaf,x,w:end-x},kinds[i]??(m.door==='glass'?2:0),h,c,m.door==='glass');
    }
    for(const [x,w] of spans)for(const y of [0,h-2.4])s+=rect(x,y,w,2.6,'#8d8f90',ink,.5)+rect(x,y+1.1,w,.6,'#4b4d4e');
    return s;
  }
  function front(m, leaves, w, h, c, glass, run=0) {
    const o=m.custom16||{},kinds=window.Fronts18?.list(m,run),middle=Math.floor((leaves.length-1)/2);
    return slides(m,run,h,c,leaves)+leaves.map((leaf,i)=>leaf.type==='slide'?'':
      door(m,leaf,kinds?.[i]??(o.mirror===2&&i===middle?1:glass?2:0),h,c,glass)).join('');
  }
  Object.assign(StudioFinish,{storage,mirror,front,slides});
})();
