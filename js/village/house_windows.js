// Both sides of a pane share the same off-axis projection. The clip plane
// lies beyond the casing, while the optical aperture stays at the glass.
function kubachiAperture(view,w,h,d,u,v,cut,far){
  view.near=d+cut;view.far=far;
  const k=view.near/d;
  view.projectionMatrix.makePerspective((-w/2-u)*k,(w/2-u)*k,(h/2-v)*k,(-h/2-v)*k,view.near,view.far);
  view.projectionMatrixInverse.copy(view.projectionMatrix).invert();
  view.updateMatrixWorld();
}
// The playable rooms have their own origin below the village. Project the
// village through each opening, using the real eye (including shoulder offset)
// and an off-axis frustum. Turning on the spot does not move the landscape.
window.KubachiWindows=function(T,root,walls){
  const panes=[],dirty=[],view=new T.PerspectiveCamera(),lastEye=new T.Vector3();
  const clip=new T.Matrix4(),frustum=new T.Frustum(),eye=new T.Vector3();
  const {sin,cos,abs}=Math;
  function add(x,y,z,w,h,bx,by,bz,angle,state){
    const c=cos(angle),s=sin(angle);
    const target=new T.WebGLRenderTarget(Math.round(w*264),Math.round(h*264),{
      depthBuffer:true,stencilBuffer:false,minFilter:T.LinearFilter,magFilter:T.LinearFilter
    });
    // The landscape already contains distance fog. A small grazing sheen
    // lives on the near glass, not on the distant terrain.
    const material=new T.MeshBasicMaterial({map:target.texture,fog:false,toneMapped:false});
    material.onBeforeCompile=shader=>{
      shader.vertexShader='varying vec3 paneEye;\n'+shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\npaneEye=(cameraPosition-modelMatrix[3].xyz)*mat3(modelMatrix)-position;');
      shader.fragmentShader='varying vec3 paneEye;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
        #include <map_fragment>
        float oblique=max(0.,1.-abs(normalize(paneEye).z));
        float glint=.014+.17*pow(oblique,3.);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.52,.57,.62),glint);
      `);
    };
    const mesh=new T.Mesh(new T.PlaneGeometry(w,h),material);
    mesh.position.set(x,y,z);mesh.rotation.y=angle;mesh.visible=false;root.add(mesh);
    const bounds=new T.Box3().setFromCenterAndSize(mesh.position,new T.Vector3(abs(c)*w+.01,h,abs(s)*w+.01));
    const pane={x,y,z,w,h,bx,by,bz,angle,c,s,bounds,mesh,target,state,time:-Infinity};
    // Only reject a window if the same partition hides BOTH its edges.
    // This preserves thin views through open doorways as the camera moves.
    pane.blockers=walls.filter(([a,b,l,r])=>x<a||x>l||z<b||z>r);
    panes.push(pane);
  }
  function hidden(p){
    for(const [a,b,l,r] of p.blockers){
      const vertical=l-a<r-b;
      const start=vertical?eye.x:eye.z,across=vertical?eye.z:eye.x;
      const plane=vertical?(a+l)/2:(b+r)/2;
      const lo=vertical?b:a,hi=vertical?r:l;
      const blocks=edge=>{
        const x=p.x+edge*p.c,z=p.z-edge*p.s;
        const t=(plane-start)/((vertical?x:z)-start);
        const u=across+t*((vertical?z:x)-across);
        return t>0&&t<1&&u>=lo&&u<=hi;
      };
      if(blocks(-p.w/2)&&blocks(p.w/2))return true;
    }
    return false;
  }
  function prepare(camera,now,day,refresh=100){
    camera.updateMatrixWorld();
    eye.copy(camera.position).sub(root.position);
    clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    clip.multiply(root.matrix);
    frustum.setFromProjectionMatrix(clip);
    dirty.length=0;
    const moved=eye.distanceToSquared(lastEye)>.000009;
    for(const p of panes){
      const dx=eye.x-p.x,dz=eye.z-p.z;
      p.d=p.s*dx+p.c*dz;
      const visible=p.state?.y!==1&&p.d>.055&&frustum.intersectsBox(p.bounds)&&!hidden(p);
      if(!visible&&Number.isFinite(p.time)&&now-p.time>3000){
        p.target.dispose();p.time=-Infinity;
      }
      if(visible&&(moved||!p.mesh.visible||now-p.time>=refresh||abs(day-p.day)>.01)){
        // Reserve high resolution for the single pane at arm's length.
        // Hysteresis prevents reallocating when the player sways by the sill.
        const close=p.d<(p.close?1.65:1.29)&&abs(p.c*dx-p.s*dz)<p.w*(p.close?.62:.55);
        if(p.close!==close){
          p.close=close;
          const density=close?Math.min(628,1480/p.w):264;
          p.target.setSize(Math.round(density*p.w),Math.round(density*p.h));
        }
        p.mesh.material.color.setRGB(1.02+day*.125,1.025+day*.139,1.03+day*.148);
        p.u=p.c*dx-p.s*dz;p.v=eye.y-p.y;dirty.push(p);
      }
      p.mesh.visible=visible;
    }
    if(moved)lastEye.copy(eye);
    return dirty.length;
  }
  function draw(plot,now,day,render){
    for(const pane of dirty){
      const {w,h,bx,by,bz,angle,c,s,u,v,d}=pane;
      const [x,z]=plot.world(bx+c*u+s*d,bz-s*u+c*d,0);
      view.position.set(x,plot.y+by+v,z);
      view.rotation.y=angle-plot.a;
      kubachiAperture(view,w,h,d,u,v,.31,25000);
      render(view,pane.target);
      pane.time=now;pane.day=day;
    }
  }
  function release(){
    for(const p of panes){
      p.target.dispose();p.time=-Infinity;p.mesh.visible=false;
    }
    dirty.length=0;
  }
  root.updateMatrix();
  return {add,prepare,draw,release};
};
