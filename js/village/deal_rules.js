// The same rules run locally for solo games and on the trip server for a group.
// A player only supplies a named verb. The room owns time, poses, roles and rewards.
globalThis.KubachiDealRules=(()=>{
  const games=[globalThis.KubachiBigCases,globalThis.KubachiErrands,globalThis.KubachiRescue,globalThis.KubachiFestival,globalThis.KubachiServiceDeal,globalThis.KubachiClanStories,globalThis.KubachiTrail].filter(Boolean);
  const items=games.flatMap(m=>m.items);
  const item=k=>items.find(x=>x.key===k);
  const game=g=>games.find(m=>m.items.some(x=>x.key===g.key));
  const live=g=>g?.status==='live',open=g=>live(g)||g?.status==='invite';
  const player=(u,pid,away=false)=>({pid,x:u?.x??0,z:u?.z??0,a:u?.a??0,ride:u?.ride||'',car:u?.car??-1,inside:u?.inside||0,
    speed:u?.speed??u?.velocity?.[0]??0,away:away||!u});
  function offer(key,pid,id,now,rev=0){
    if(!item(key))return;
    const seed=Array.from(id).reduce((a,c)=>(Math.imul(a,31)+c.charCodeAt(0))>>>0,17);
    return {id,key,seed,lead:pid,members:[pid],status:'invite',phase:0,at:now,rev};
  }
  function start(g,now){
    g.status='live';g.at=g.started=now;
    game(g).start(g,now);
    const empty=g.members.map(pid=>player(null,pid));
    g.starts=g.members.map((_,i)=>{
      const v=game(g).view(g,i,empty,now);
      return v.spawn||[v.x,v.z,0];
    });
    return g;
  }
  function advance(g,players,stamp,i=-1,action=''){
    if(!live(g))return;
    const now=Math.max(g.at,stamp),dt=Math.min(.55,(now-g.at)*.001);
    if(i<0&&dt<.05)return;
    game(g).step(g,{players,i,action,now,dt});
    g.at=now;
    if(g.end){
      g.status='done';
      g.end.reward=Math.max(0,Math.min(5000,Math.round(g.end.reward)||0));
    }
    return g;
  }
  return {games,items,game,item,live,open,offer,start,advance,player};
})();
