// Стилизованный парный танец. Хореография в долях, общий такт с музыкантами.
// HeroAnim восстанавливает базовую позу перед каждым вызовом.
window.KubachiLezginka = (() => {
  const {PI, sin, cos, abs, max, min} = Math;
  const sides=['_L','_R'];
  function smooth(t){
    t=max(0,min(1,t));return t*t*(3-2*t);
  }
  function pose(b,beat,fast,clap=false){
    const p=beat*PI, step=sin(p), lift=abs(step), phrase=sin(p/4);
    const turn=smooth(((beat%8)-5.75)/1.85);
    b.hips.rotation.set(0,clap?0:turn*2*PI*(fast?1:-1),.02*step);
    b.spine.rotation.set(clap?.045:0,.11*phrase,-.025*step);
    b.chest.rotation.set(-.04,.09*phrase,0);
    b.head.rotation.set(-.04+.046*cos(2*p),-.24*phrase,.045*step);
    b.hips.position.y+=clap?.012*lift:fast?.065*lift*lift:.012*lift;
    for(const key of sides){
      const s=key==='_L'?1:-1;
      const up=b['upperarm'+key].rotation, fore=b['forearm'+key].rotation;
      const hand=b['hand'+key].rotation;
      if(clap){
        const spread=.5-.5*cos(p*2);
        up.set(-.88,s*(.34-.45*spread),s*.14);
        fore.set(-1.12,s*(.74-.55*spread),-s*(.46-.23*spread));
        hand.set(.1,s*1.1,0);
        continue;
      }
      const accent=max(0,s*step), fold=smooth(1.85*s*phrase);
      if(fast){
        // Раскрытые плечи, рука к груди, смена опорной ноги.
        up.set(-.26-.58*fold,s*.28*fold,s*(1.61-.92*fold+.12*lift));
        fore.set(-.14-1.17*fold,s*1.15*fold,-s*1.52*fold);
        hand.set(.05,-s*.12,-s*.18);
      }else{
        up.set(-.44-.38*fold,s*.12,s*(1.26-.4*fold+.14*sin(p/2)));
        fore.set(-.25-.44*fold,s*.4*fold,s*.22);
        hand.set(.21+.18*sin(p/2+s),0,-s*(.32+.13*phrase));
      }
      const kick=fast?accent**1.55:0;
      b['thigh'+key].rotation.set(-.06-.68*kick-.13*s*step,s*.07,s*(.045+.12*accent));
      b['shin'+key].rotation.set(.11+kick*(1.06+.52*cos(p))+.08*accent,0,0);
      b['foot'+key].rotation.set(-.05+.46*kick+.1*accent,s*.15,0);
    }
  }
  // Два полукруга со сменой мест и короткими остановками лицом друг к другу.
  function path(beat){
    const a=PI*(smooth((beat%16-2)/4)+smooth((beat%16-10)/4))+.16*sin(beat*PI/2);
    const r=1.09+.16*cos(beat*PI/2);
    return {x:r*cos(a),z:r*sin(a),ry:-PI/2-a};
  }
  return {pose,path};
})();
