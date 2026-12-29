// How many of each fitting the current design has: key => quantity, for the server to work with.
// The keys are the ones in designExtras() in calculators/options.php; extras18.test.js compares the two.
// Metres are the length on the drawing. Nothing here knows an amount, because customers receive this file.
window.Extras18=(()=>{
  const pick=(list,i)=>list[i]||'';
  const metres=cm=>cm/100;
  const sum=list=>list.reduce((a,b)=>a+b,0);

  function kitchen(d,add) {
    const o=d.custom16||{},run=d.lengths.map((_,i)=>d.units[i]),units=run.flat();
    const hob=pick(['hob_gas','hob_electric','hob_induction'],o.hob||0),oven=o.oven===2?'oven_free':'oven';
    // One pull for each front, with a pair of doors on any cabinet wider than 60 cm.
    const pull=d.pull===3||o.handle===3?'handleless':pick(['handle_bar','handle_knob','handle_channel'],o.handle||0);
    const doors=m=>m.w>60?2:1;
    let crown=0,under=0;
    for(const m of units) {
      if(m.b===0){add('base_drawer',m.drawers||3);add(pull,m.drawers||3)}
      if(m.b===1){add('base_cabinet');add(pull,doors(m))}
      if(m.b===2) {
        add('sink_unit');add(pull,doors(m));
        if(o.sink!==2){add(o.sink===1?'sink_double':'sink_single');add(pick(['tap_chrome','tap_black','tap_brass','tap_gold'],o.tap||0))}
      }
      if(m.b===3) {
        add('cook_unit');
        if(Cook18.hob(d,m)){add(hob);if(Cook18.down(d))add('hood_8')}
        if(Cook18.oven(d,m))add(oven);
        else if(Cook18.drawers(d,m)){add('base_drawer',2);add(pull,2)}
        else add(pull,doors(m));
      }
      if(m.b===4)add('dishwasher');
      if(m.b===5)add('base_shelf');
      if(Tall18.is(m)) {
        add('tall_cabinet');
        for(const {type} of Tall18.zones(d,m,Parts18.toe(d))) {
          if(type==='drawer'){add('base_drawer');add(pull)}
          if(type==='door'||type==='upper')add(pull,doors(m));
          if(type==='oven')add('oven');
          if(type==='micro')add('microwave');
        }
        if(Tall18.cold(m)) {
          add(pick(['fridge','freezer','fridge_freezer'],m.kit-3));
          if(!m.show){add('cold_hidden');add(pull,Cold18.doors(m).length)}
        }
        crown+=m.w;
        continue;
      }
      if(m.u===0){add('wall_cabinet');add(pull,doors(m))}
      if(m.u===1) {
        add('wall_glass');add(pull);
        if(o.tint)add(pick(['','glass_frosted','glass_bronze'],o.tint));
      }
      if(m.u===2)add('wall_shelf');
      if(m.u===4&&Cook18.hood(d)&&!Cook18.down(d))add('hood_'+Cook18.hood(d));
      if(m.u<3){crown+=m.w;under+=m.w;if(d.led&&o.light===2&&m.u)add('light_glass')}
      if(m.u===4&&Cook18.boxed(d))crown+=m.w;
    }
    // Saved designs from before the tall fridge name it as one choice for the whole kitchen.
    if(o.fridge&&!units.some(m=>Tall18.cold(m))){add('fridge');if(o.fridge===1)add('cold_hidden')}
    const front=pick(['','front_framed','front_fluted'],d.look);
    if(front)add(front,metres(sum(units.map(m=>m.w))));
    const wall=metres(sum(Parts18.tops(d).map(t=>t.length))),island=d.island?metres(d.il):0;
    if(o.edge)add(pick(['','edge_round','edge_bevel'],o.edge),wall+island);
    if(o.splash) {
      add(o.splash===1?'splash_low':'splash_high',wall);
      if(o.tile)add(pick(['','tile_wide','tile_slim'],o.tile),wall);
    }
    if(o.cornice)add(pick(['','cornice_plain','cornice_classic'],o.cornice),metres(crown));
    if(d.led)add('light_under',metres(under));
    if(o.soft)add('soft_close');
    if(o.bin)add('bin');
    if(o.cutlery)add(pick(['','cutlery_tray','cutlery_wood'],o.cutlery));
    corner(d,add,['','corner_shelves','corner_carousel','corner_door']);
  }

  // Only an L layout has a corner fitting; the corner of a U layout stays closed.
  function corner(d,add,keys) {
    const g=Corner9.geom(d),key=g&&pick(keys,g.i);
    if(key)add(key);
  }

  function closet(d,add) {
    const o=d.custom16||{};
    d.lengths.forEach((_,i)=>{
      const bays=d.runs[i];
      for(const bay of bays) {
        const drawers=bay.layout!==2&&bay.drawers||0;
        if(bay.layout===1)add('shelf',bay.shelves);else add('rail',bay.layout===2?2:1);
        add('drawer',drawers);
        if(o.runner)add(pick(['','runner_soft','runner_full'],o.runner),drawers);
      }
      if(d.led)add(o.light===2?'light_sensor':'light_inside',bays.length);
      if(d.led&&o.strip)add('light_sides',bays.length);
      if(o.interior===2)add('inside_veneer',bays.length);
      // The drawing puts these once in each run.
      if(o.mirror===1)add('mirror_inside');
      if(o.shoes)add(pick(['','shoe_shelf','shoe_pullout'],o.shoes));
      if(o.trouser)add('trouser_rack');
      if(o.accessory)add(pick(['','tie_rack','safe'],o.accessory));
      const kinds=Fronts18.list(d,i);
      Leaves18.list(d,i).forEach((leaf,j)=>{
        const slide=leaf.type==='slide',kind=kinds[j];
        if(slide)add('slide_panel');
        if(kind===0)add('door_wood');
        if(kind===1)add('mirror_door');
        if(kind!==1&&o.front)add(pick(['','front_framed','front_fluted','front_gold'],o.front));
        add(d.handles===2?'handleless':slide?'handle_bar':pick(['handle_bar','handle_knob','handle_long'],o.pullShape||0));
      });
    });
    corner(d,add,['','corner_shelves','corner_rail','corner_door']);
  }

  function door(d,add) {
    const o=d.custom16||{},outside=d.kind==='exterior-door',leaves=Parts18.doorLeaves(d).length;
    if(o.frame)add(pick(['','frame_1','frame_2'],o.frame));
    if(outside) {
      const {sides}=Parts18.doorFrame(d),panes=sides+(o.top?1:0);
      add('side_light',sides);
      if(o.top)add(pick(['','fan_flat','fan_arch'],o.top));
      if(o.glassType)add(pick(['','glass_frosted','glass_pattern'],o.glassType),panes);
      add(pick(['lock','lock_multi','lock_smart'],o.lock||0));
      add(pick(['hinge','hinge_hidden','hinge_pivot'],o.hinge||0),leaves);
      add(pick(['handle_pull','handle_lever','handle_long'],o.handleType||0));
      if(o.threshold!==2)add(pick(['threshold_wood','threshold_metal'],o.threshold||0));
      if(o.viewer)add(pick(['','viewer','viewer_digital'],o.viewer));
      if(o.mail)add('mail');
      if(o.seal)add('seal_double');
      return;
    }
    if(o.thick)add('leaf_thick',leaves);
    if(o.glass) {
      add(pick(['','glass_strip','glass_upper'],o.glass),leaves);
      if(o.tint)add(pick(['','glass_frosted','glass_bronze'],o.tint),leaves);
    }
    add(pick(['lock','lock_magnetic','lock_hidden'],o.lock||0));
    if(!d.type)add(pick(['hinge','hinge_hidden','hinge_soft'],o.hinge||0),leaves);
    if(o.closer)add(pick(['','closer_top','closer_hidden'],o.closer));
    if(o.seal)add(pick(['','seal_side','seal_full'],o.seal));
    if(o.arch)add('arch_both');
    add(pick(['handle_lever','handle_knob','handle_pull'],o.handleType??(d.type?2:0)));
  }

  function count(d) {
    const list={};
    const add=(key,n=1)=>{if(n>0)list[key]=Math.round(((list[key]||0)+n)*100)/100};
    ({kitchen,closet}[d.kind||'closet']||door)(d,add);
    return list;
  }
  return {count};
})();
