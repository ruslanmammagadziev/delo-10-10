// Shared by the patrol in the browser and the officer on an RP shift.
// The wire index stays fixed. Only the pool of unused takes is shuffled.
(function(){
  function draw(deck,n,{freshFrom=0,avoid,random=Math.random}={}){
    if(!Number.isInteger(n)||n<1)return;
    const valid=i=>Number.isInteger(i)&&i>=0&&i<n;
    const list=a=>Array.isArray(a)&&a.length<=n&&a.every(valid)&&new Set(a).size===a.length;
    if(deck.n!==n||!list(deck.left)){
      deck.n=n;deck.left=[];deck.recent=[];
    }
    const guard=Math.min(n-1,6);
    if(!list(deck.recent))deck.recent=valid(deck.last)?[deck.last]:[];
    if(!deck.left.length)deck.left=Array.from({length:n},(_,i)=>i);
    // Draw anew even on reload. Remember the end of the previous cycle so
    // that refilling the pool can't immediately repeat the same take.
    const pool=deck.left.filter(i=>!deck.recent.includes(i));
    let choices=pool.length?pool:deck.left;
    if(freshFrom>0&&deck.left.length>n-2){
      const fresh=choices.filter(i=>i>=freshFrom);
      if(fresh.length)choices=fresh;
    }
    if(avoid){
      const different=choices.filter(i=>!avoid(i));
      if(different.length)choices=different;
    }
    const index=choices[Math.floor(random()*choices.length)];
    deck.left.splice(deck.left.indexOf(index),1);
    deck.recent=[index,...deck.recent].slice(0,guard);
    return index;
  }
  if(typeof module!=='undefined'&&module.exports)module.exports=draw;
  else window.KubachiPatrolDraw=draw;
})();
