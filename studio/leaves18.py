"""Wardrobe editor and 3D anchors for doors that match the units, and for sliding doors."""


def patch(s, replace, section):
    s = replace(s, "led:1,runs:[3,2,2]", "led:1,fit18:1,runs:[3,2,2]")
    s = replace(s, "if(window.requested18?.())m.fit18=0", "if(asked18())m.fit18=0")
    # An older request keeps the doors its customer saw until management matches them.
    s = replace(s, "const clean18=old=>{", "const asked18=()=>{try{return JSON.parse(sessionStorage.getItem('ks-request18'))?.kind==='closet'}catch{return false}};\nconst clean18=old=>{")
    s = replace(s, "const doorCounts=nums(10).filter(n=>n>=lengths().length);model.glass=Math.max(lengths().length,model.glass);",
                "const span18=model.fit18&&window.Leaves18?.range(model);if(!span18)model.glass=Math.max(lengths().length,model.glass);\n"
                " const doorCounts=span18?[...new Set([...nums(span18.hi-span18.lo+1,span18.lo),model.glass])].sort((a,b)=>a-b):nums(10).filter(n=>n>=lengths().length);")
    s = replace(s, " else model[id]=v;\n", " else if(id==='glass'&&model.fit18&&window.Leaves18)Leaves18.target(model,v);\n else model[id]=v;\n")
    s = replace(s, "+' / '+handles()[m.handles]+", "+(window.Leaves18?.label(m)?' / '+Leaves18.label(m):'')+' / '+handles()[m.handles]+")
    s = replace(s, "fx.front(m,doors,w,h-toe,c,glass,arm)", "fx.front(m,window.Leaves18.list(m,arm),w,h-toe,c,glass,arm)")
    return s


def orbit(s, replace, section):
    s = replace(s, "fronts18=window.Fronts18?.list(R,nt);for(let $=0;$<k;$++){",
                "fronts18=window.Fronts18?.list(R,nt),leaves18=window.Leaves18?.list(R,nt)||Array.from({length:k},(_,$)=>({x:$*L,w:L,left:$%2===0})),rails18=new Set();"
                "for(let $=0;$<leaves18.length;$++){const l18=leaves18[$],s18=l18.type===\"slide\",lap18=s18&&l18.track?2:0,x18=Math.max(s18?l18.from:0,l18.x-lap18),w18=(s18?Math.min(l18.from+l18.span,l18.x+l18.w+lap18):l18.x+l18.w)-x18,z18=tt+(lap18?4:0);"
                "if(s18&&!rails18.has(l18.from)){rails18.add(l18.from);w(l18.from,Q-3,tt,l18.span,3,7,\"#9a9c9d\");w(l18.from,0,tt,l18.span,2,7,\"#9a9c9d\")}")
    s = replace(s, "w($*L+.5,2,tt,L-1,Q-3,2,q18", "w(x18+.5,2,z18,w18-1,Q-3-(s18?2:0),2,q18")
    s = replace(s, "(q18===2||g&&q18===1)&&Tt($*L+.5,2,tt+2,L-1,Q-3,x,2)", "(q18===2||q18===1&&(g||s18))&&Tt(x18+.5,2,z18+2,w18-1,Q-3-(s18?2:0),s18&&R.handles===0?m:x,2)")
    return replace(s, "R.handles<2&&w($*L+($%2?4:L-6),Q*.36,tt+4,2,Q*.2,3,R.handles?x:m)",
                   "R.handles<2&&(s18?w(x18+(l18.left?4:w18-6),Q*.2,z18+2,2,Q*.6,1.5,R.handles?x:m):w(x18+(l18.left?w18-6:4),Q*.36,tt+4,2,Q*.2,3,R.handles?x:m))")
