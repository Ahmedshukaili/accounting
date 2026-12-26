// Lays the cutting list on boards. Every layout can be cut on a panel saw,
// because each placed part splits the rest of its area with one straight cut.
(() => {
  // One entry per physical part. x runs along the board, which is the grain.
  function pieces(cuts,o) {
    const length=o.sheetL-2*o.trim,result=[];
    for(const {code,name,qty,l,w,thick,material,edge,grain,sheet,split} of cuts) {
      const parts=sheet&&split&&l>length?Math.ceil(l/length):1;
      for(let i=0;i<qty*parts;i++)result.push({
        code,name,thick,material,edge,sheet,l:Math.floor(l/parts),w,
        no:i+1,of:qty*parts,split:parts>1,turn:!grain,
        x:grain==='w'?w:Math.floor(l/parts),y:grain==='w'?Math.floor(l/parts):w
      });
    }
    return result;
  }
  function random(seed) {
    return ()=>{seed=(seed*1103515245+12345)&0x7fffffff;return seed/0x7fffffff};
  }
  function lay(list,L,W,kerf,fit,split) {
    const sheets=[];
    for(const piece of list) {
      let best=null;
      const turns=piece.turn&&piece.x!==piece.y?[[piece.x,piece.y],[piece.y,piece.x]]:[[piece.x,piece.y]];
      const consider=(sheet,rect)=>{
        for(const [a,b] of turns) {
          const p=a+kerf,q=b+kerf;
          if(p>rect.w||q>rect.h)continue;
          const score=fit?Math.min(rect.w-p,rect.h-q):rect.w*rect.h-p*q;
          if(!best||score<best.score)best={score,sheet,rect,a,b,p,q};
        }
      };
      // Fill open boards first; start a new one only when nothing fits.
      for(const sheet of sheets)for(const rect of sheet.free)consider(sheet,rect);
      if(!best) {
        const sheet={parts:[],free:[{x:0,y:0,w:L+kerf,h:W+kerf}]};
        sheets.push(sheet);consider(sheet,sheet.free[0]);
      }
      const {sheet,rect,a,b,p,q}=best,right=rect.w-p,below=rect.h-q;
      sheet.parts.push({...piece,at:[rect.x,rect.y],size:[a,b],turned:a!==piece.x});
      sheet.free.splice(sheet.free.indexOf(rect),1);
      const across=split===0?right<below:split===1?right>=below:p*below>q*right;
      if(right>0)sheet.free.push({x:rect.x+p,y:rect.y,w:right,h:across?q:rect.h});
      if(below>0)sheet.free.push({x:rect.x,y:rect.y+q,w:across?rect.w:p,h:below});
    }
    return sheets;
  }
  const area=list=>list.reduce((sum,p)=>sum+p.x*p.y,0);
  function pack(list,o) {
    const L=o.sheetL-2*o.trim,W=o.sheetW-2*o.trim;
    const fits=p=>p.x<=L&&p.y<=W||p.turn&&p.y<=L&&p.x<=W;
    const placed=list.filter(fits),left=list.filter(p=>!fits(p));
    if(!placed.length)return {sheets:[],left,least:0};
    const least=Math.ceil(area(placed)/(L*W));
    const orders=[(p,q)=>q.x*q.y-p.x*p.y,(p,q)=>q.y-p.y||q.x-p.x,(p,q)=>q.x-p.x||q.y-p.y,(p,q)=>Math.max(q.x,q.y)-Math.max(p.x,p.y)||q.x*q.y-p.x*p.y];
    let best=null;
    const attempt=order=>{
      for(const fit of [0,1])for(const split of [0,1,2]) {
        const sheets=lay(order,L,W,o.kerf,fit,split);
        // With the same board count, the emptiest board leaves the best offcut.
        const last=Math.min(...sheets.map(s=>area(s.parts)));
        if(!best||sheets.length<best.sheets.length||sheets.length===best.sheets.length&&last<best.last)best={sheets,last};
      }
    };
    for(const order of orders)attempt([...placed].sort(order));
    const next=random(18),base=[...placed].sort(orders[0]);
    for(let i=0;i<30&&best.sheets.length>least;i++) {
      const weight=new Map(base.map(p=>[p,p.x*p.y*(.7+.6*next())]));
      attempt([...base].sort((p,q)=>weight.get(q)-weight.get(p)));
    }
    best.sheets.sort((a,b)=>area(b.parts)-area(a.parts));
    return {least,left,sheets:best.sheets.map(({parts,free})=>({
      parts,used:area(parts)/(o.sheetL*o.sheetW),
      // Pieces worth keeping, without the saw line beside them.
      spare:free.map(r=>[r.w-o.kerf,r.h-o.kerf]).filter(([w,h])=>Math.min(w,h)>=200&&Math.max(w,h)>=400).sort((a,b)=>b[0]*b[1]-a[0]*a[1])
    }))};
  }
  function plan(cuts,o) {
    const all=pieces(cuts,o),groups=new Map();
    for(const piece of all.filter(p=>p.sheet)) {
      const key=piece.material+'|'+piece.thick;
      groups.set(key,[...(groups.get(key)||[]),piece]);
    }
    let number=0;
    const result=[...groups.values()].map(list=>({material:list[0].material,thick:list[0].thick,count:list.length,...pack(list,o)}));
    for(const group of result)for(const sheet of group.sheets)sheet.no=++number;
    return {pieces:all,groups:result,total:number};
  }
  window.Nest18={plan};
})();
