"""Wardrobe editor and 3D anchors for a separate front on every door."""


def patch(s, replace, section):
    s = replace(s, "for(const k of ['custom16',", "for(const k of ['front18','custom16',")
    s = replace(s, "window.Closet18?.sanitize(model);", "window.Closet18?.sanitize(model);window.Fronts18?.sanitize(model);")
    s = replace(s, " show(n){if(valid()){mode=n;render()}}",
                " show(n){if(valid()){mode=n;render()}},\n"
                " front(i){if(!valid())return false;if(arm!==i){arm=i;bay=0}step=2;mode=1;render();return true}")

    # The original list still sets every door at once, and names a mix it cannot set.
    s = replace(s, "options('door',[tr('عادية','Solid'),tr('زجاجية','Glass')],model.door,['regular','glass']);",
                "const front18=window.Fronts18?.choice(model)||model.door,extra18={mirror:tr('مرايا','Mirror'),mixed:tr('مختلطة','Mixed')}[front18];\n"
                " options('door',[tr('عادية','Solid'),tr('زجاجية','Glass'),...(extra18?[extra18]:[])],front18,['regular','glass',...(extra18?[front18]:[])]);")
    s = replace(s, "if(id==='door'&&model.custom16)model.custom16.mirror=0;",
                "if(id==='door'){delete model.front18;if(model.custom16)model.custom16.mirror=0}")
    s = replace(s, " model.custom16=data;\n", " model.custom16=data;\n   if(id==='mirror'&&data.mirror===2)window.Fronts18?.release(model);\n")
    s = replace(s, "id==='tint'&&model.door==='glass'", "id==='tint'&&(window.Fronts18?.has(model,2)??model.door==='glass')")

    s = replace(s, "(m.door==='glass'?m.glass+tr(' أبواب زجاجية',' glass doors'):tr('واجهات عادية','Solid fronts'))",
                "(window.Fronts18?.label(m)??(m.door==='glass'?m.glass+tr(' أبواب زجاجية',' glass doors'):tr('واجهات عادية','Solid fronts')))")
    s = replace(s, "door:model.door,glass:model.glass,", "...(window.Fronts18?.handoff(model)||{door:model.door,glass:model.glass}),")

    s = replace(s, "fx.front(m,doors,w,h-toe,c,glass)", "fx.front(m,doors,w,h-toe,c,glass,arm)")
    s = replace(s, " if(mode===0&&!export18&&C18)s+=C18.handles(m,arm,bay,scale);\n",
                " if(mode===0&&!export18&&C18)s+=C18.handles(m,arm,bay,scale);\n"
                " if(mode===1&&!export18&&window.Fronts18)s+=Fronts18.overlay(m,arm,w,h-toe,scale);\n")
    return replace(s, "window.ksRefresh?.();", "window.ksRefresh?.();window.Fronts18?.sync();")


def orbit(s, replace, section):
    s = replace(s, "L=ct/k;for(let $=0;$<k;$++)w(", "L=ct/k,fronts18=window.Fronts18?.list(R,nt);for(let $=0;$<k;$++){let q18=fronts18?.[$]??(options16.mirror===2&&$===Math.floor((k-1)/2)?1:g?2:0);w(")
    return replace(s, 'options16.mirror===2&&$===Math.floor((k-1)/2)?"#c7dee4":g?"#809ca6":z,!g),g&&Tt($*L+.5,2,tt+2,L-1,Q-3,x,2),R.handles<2&&w($*L+($%2?4:L-6),Q*.36,tt+4,2,Q*.2,3,R.handles?x:m)}',
                   'q18===1?"#c7dee4":q18===2?"#809ca6":z,q18===1?!g:q18!==2),(q18===2||g&&q18===1)&&Tt($*L+.5,2,tt+2,L-1,Q-3,x,2),R.handles<2&&w($*L+($%2?4:L-6),Q*.36,tt+4,2,Q*.2,3,R.handles?x:m)}}')
