import {readDistrict} from './shared_street.mjs';
const number=(n,max=1)=>Number.isFinite(n)?Math.min(max,Math.max(0,n)):0;
function condition(p){
  const scars=Array.isArray(p?.scars)?p.scars.slice(0,6).filter(a=>Array.isArray(a)&&a.length===3&&
    ['front','rear','left','right','landing'].includes(a[0])&&a[1]>=0&&a[1]<=100&&Number.isFinite(a[1])&&Number.isInteger(a[2])&&a[2]>=0&&a[2]<=1000):[];
  return {scars,flatMask:number(p?.flatMask,15)|0,disabled:!!p?.disabled};
}
export function localScene(p,now){
  if(p.inside||p.away)return {};
  const out={},d=readDistrict(p,{x:p.x,z:p.z,ride:p.riding},now);
  if(d){
    out.district=d;
    if(Array.isArray(p.people))d.people=p.people.slice(0,10).filter(r=>Array.isArray(r)&&r.every(Number.isFinite)&&
      (r.length===7||r.length===10&&r[7]>=0&&r[7]<=3.35&&Math.abs(r[8])===1&&(r[9]===0||r[9]===1))&&
      Math.hypot(r[1]-p.x,r[2]-p.z)<46&&Math.abs(r[3])<=7&&Math.abs(r[4])<13&&[r[0],r[5],r[6]].every(n=>Number.isInteger(n)&&n>=0)&&r[5]<6&&r[6]<6);
  }
  if(p.car>=0&&(p.scars||p.flatMask||p.disabled))Object.assign(out,condition(p));
  if(p.car===-1&&!p.riding&&Array.isArray(p.fall)&&p.fall.length===3&&p.fall.every(Number.isFinite)){
    out.fall=[number(p.fall[0],3.35),p.fall[1]<0?-1:1,p.fall[2]===1?1:0];
  }
  if(p.instrument){
    const c=p.instrument;
    out.instrument={switches:number(c.switches,255)|0,stance:number(c.stance,2)|0};
    if(c.fm&&typeof c.fm.id==='string'&&/^[a-z0-9]{1,14}$/.test(c.fm.id)&&c.fm.on)
      out.instrument.fm={id:c.fm.id,ms:number(c.fm.ms,7200000),at:now};
  }
  const car=p.park;
  if(p.car<0&&car&&Number.isInteger(car.car)&&car.car>=0&&car.car<12&&[car.x,car.z,car.a].every(Number.isFinite)&&Math.hypot(car.x-p.x,car.z-p.z)<74)
    out.park={x:car.x,z:car.z,a:car.a,car:car.car,kit:Math.floor(number(car.kit,2**48-1)),paint:number(car.paint,6)|0,livery:number(car.livery,3)|0,
      hood:!!car.hood,parked:true,inside:0,speed:0,...condition(car)};
  if(['wave','hug','hand','five','photo','bonnet','dance'].includes(p.emote))out.emote=p.emote;
  if(p.sos==='bog'||p.sos==='police')out.sos=p.sos;
  return out;
}