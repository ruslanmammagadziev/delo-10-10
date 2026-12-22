// World-space triangles against the full oriented hull. Three box axes,
// the face normal and the nine edge cross products are separating axes.
window.KubachiSolids=(()=>{
  const {abs,min,max,cos,sin,hypot,floor}=Math;
  function outside(a,b,c,r){return min(a,b,c)>r||max(a,b,c)<-r}
  function faceHit(f,X,Y,Z,c,s,l,h,w){
    const dx=f[0]-X,dz=f[1]-Z;
    const x=dx*c+dz*s,y=f[2]-Y,z=dz*c-dx*s;
    const u=f[3]*c+f[4]*s,v=f[7],q=f[4]*c-f[3]*s;
    const a=f[5]*c+f[6]*s,b=f[8],d=f[6]*c-f[5]*s;
    if(outside(x,x+u,x+a,l)||outside(y,y+v,y+b,h)||outside(z,z+q,z+d,w))return false;
    const A=v*d-q*b,B=q*a-u*d,C=u*b-v*a;
    if(abs(A*x+B*y+C*z)>abs(A)*l+abs(B)*h+abs(C)*w+1e-6)return false;
    // Each edge projects to one point on the cross-product axis.
    for(let i=0;i<3;i++){
      const ex=i===0?u:i===1?a:a-u,ey=i===0?v:i===1?b:b-v,ez=i===0?q:i===1?d:d-q;
      const ph=i===0?1:-1;
      const p=y*ez-z*ey,t=z*ex-x*ez,r=x*ey-y*ex;
      if(outside(p,p-A*ph,p-A*ph,h*abs(ez)+w*abs(ey))||
         outside(t,t-B*ph,t-B*ph,w*abs(ex)+l*abs(ez))||
         outside(r,r-C*ph,r-C*ph,l*abs(ey)+h*abs(ex)))return false;
    }
    return true;
  }
  function check(records,x,z,low,high,a,l,w,roofLow=null){
    const r=hypot(l,w),c=cos(a),s=sin(a);
    for(const g of records){
      if(!g.grid||!g.g.visible)continue;
      for(let i=floor((x-r)/4);i<=floor((x+r)/4);i++)
      for(let j=floor((z-r)/4);j<=floor((z+r)/4);j++){
        const key=i*4096+j,faces=g.grid.get(key);
        if(faces)for(const f of faces){
          if(!f[10]||f[2]+max(f[7],f[8],0)<low||f[2]+min(f[7],f[8],0)>high)continue;
          if(faceHit(f,x,(low+high)*.5,z,c,s,l,(high-low)*.5,w))return true;
        }
        // A roof or a walkway can be a floor to a pedestrian above and
        // an obstacle to a shoulder/bumper passing under its edge.
        if(roofLow==null)continue;
        const lids=g.grid.tops?.get(key);
        if(lids)for(const f of lids){
          if(f[2]+max(f[7],f[8],0)<roofLow||f[2]+min(f[7],f[8],0)>high)continue;
          if(faceHit(f,x,(roofLow+high)*.5,z,c,s,l,(high-roofLow)*.5,w))return true;
        }
      }
    }
    return false;
  }
  return {check,faceHit};
})();