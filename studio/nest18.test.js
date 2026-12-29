// Run with node --test studio/nest18.test.js. No host export required.
const {test}=require('node:test');
const assert=require('node:assert/strict');
global.window=global;
require('./nest18');
const o={sheetL:2440,sheetW:1220,kerf:4,trim:10};
const part=(code,qty,l,w,more={})=>({code,name:'x',qty,l,w,thick:18,material:'board',edge:'—',grain:null,sheet:true,split:false,...more});

// Same-board parts stay inside the trimmed board and a saw cut apart.
function verify(plan,opts=o) {
  for(const group of plan.groups)for(const sheet of group.sheets) {
    const L=opts.sheetL-2*opts.trim,W=opts.sheetW-2*opts.trim;
    for(const [i,p] of sheet.parts.entries()) {
      const [x,y]=p.at,[a,b]=p.size;
      assert.ok(x>=0&&y>=0&&x+a<=L&&y+b<=W,`${p.code} leaves the board`);
      assert.deepEqual([a,b].sort(),[p.x,p.y].sort());
      if(!p.turn)assert.deepEqual([a,b],[p.x,p.y],`${p.code} turned against the grain`);
      for(const q of sheet.parts.slice(i+1)) {
        const [u,v]=q.at,[c,d]=q.size,k=opts.kerf;
        assert.ok(x+a+k<=u||u+c+k<=x||y+b+k<=v||v+d+k<=y,`${p.code} and ${q.code} overlap`);
      }
    }
    assert.ok(cuttable(sheet.parts.map(p=>[...p.at,p.at[0]+p.size[0],p.at[1]+p.size[1]])),'needs a stopped cut');
  }
  const counted=plan.groups.reduce((sum,g)=>sum+g.left.length+g.sheets.reduce((s,x)=>s+x.parts.length,0),0);
  assert.equal(counted,plan.pieces.filter(p=>p.sheet).length);
}
// A layout suits a panel saw when straight cuts can separate every part.
function cuttable(rects) {
  if(rects.length<2)return true;
  for(const axis of [0,1])for(const edge of rects.map(r=>r[axis+2])) {
    const first=rects.filter(r=>r[axis+2]<=edge),rest=rects.filter(r=>r[axis]>=edge);
    if(rest.length&&first.length+rest.length===rects.length)return cuttable(first)&&cuttable(rest);
  }
  return false;
}

test('parts are placed once, apart, on the board and in straight cuts',()=>{
  const plan=Nest18.plan([part('A',2,2320,576),part('B',6,764,576),part('C',9,764,556),part('D',8,550,110),part('E',5,2317,477,{material:'oak',grain:'l'})],o);
  verify(plan);
  assert.equal(plan.groups.length,2);
  assert.deepEqual(plan.groups.flatMap(g=>g.sheets.map(s=>s.no)),Array.from({length:plan.total},(_,i)=>i+1));
});

test('simple cases use the fewest boards',()=>{
  assert.equal(Nest18.plan([part('A',4,1208,598)],o).total,1);
  assert.equal(Nest18.plan([part('A',5,1208,598)],o).total,2);
  // Two doors 477 wide per board; a third would need 1439 mm.
  assert.equal(Nest18.plan([part('A',5,2317,477,{grain:'l'})],o).total,3);
});

test('wood grain is never turned, and a front may run across its length',()=>{
  const wide=Nest18.plan([part('A',1,700,1500,{grain:'l'})],o);
  assert.equal(wide.total,0);assert.equal(wide.groups[0].left.length,1);
  assert.equal(Nest18.plan([part('A',1,700,1500)],o).total,1);
  const front=Nest18.plan([part('A',3,797,147,{grain:'w'})],o);
  verify(front);
  assert.deepEqual(front.groups[0].sheets[0].parts[0].size,[147,797]);
});

test('a long plinth is cut in sections, other oversize parts are reported',()=>{
  const plan=Nest18.plan([part('P',1,4500,80,{split:true,grain:'l'}),part('X',1,2600,300)],o);
  const plinth=plan.pieces.filter(p=>p.code==='P');
  assert.deepEqual(plinth.map(p=>[p.l,p.no,p.of]),[[2250,1,2],[2250,2,2]]);
  assert.deepEqual(plan.groups[0].left.map(p=>p.code),['X']);
  verify(plan);
});

test('glass and stone keep their labels but use no boards',()=>{
  const plan=Nest18.plan([part('G',2,2000,400,{thick:'—',sheet:false})],o);
  assert.equal(plan.total,0);assert.equal(plan.pieces.length,2);
});

test('many random lists stay valid and close to the least possible count',()=>{
  let seed=7;const next=()=>(seed=(seed*16807)%2147483647)/2147483647;
  for(let run=0;run<60;run++) {
    const opts={sheetL:run%2?2440:2800,sheetW:run%2?1220:2070,kerf:run%5,trim:run%3*10};
    const cuts=Array.from({length:12},(_,i)=>part('R'+i,1+Math.floor(next()*5),Math.round(80+next()*2200),Math.round(60+next()*600),{grain:[null,'l','w'][Math.floor(next()*3)]}));
    const plan=Nest18.plan(cuts,opts);
    verify(plan,opts);
    for(const g of plan.groups)assert.ok(g.sheets.length>=g.least);
  }
});
