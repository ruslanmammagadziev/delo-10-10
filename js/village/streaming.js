// Use the same survey and geometry code as the fallback, before the inline
// scripts are released. The worker has no player, credentials, DOM or renderer.
window.KubachiStreaming=(()=>{
  const sources=Array.from(document.scripts,s=>s.textContent).filter(s=>s.startsWith('\n/* district-source */'));
  const spans=/* DISTRICT_SPANS */null;
  function workerMain(){
    const mats={4:4},T=THREE,C=KubachiCircleScene;
    function exportMesh([id,g]){
      g.computeBoundingSphere();
      const {center,radius}=g.boundingSphere;
      return [id,Object.entries(g.attributes).map(([name,a])=>[name,a.array,a.itemSize,a.normalized]),
        g.index.array,[center.x,center.y,center.z,radius]];
    }
    // Each exact double-precision face appears in a number of four-metre
    // cells. Transfer once. Only cells actually visited need JS arrays.
    function compress(rows){
      const seen=new Map(),cells=[],refs=[];
      for(const [key,list] of rows){
        cells.push(key,refs.length,list.length);
        for(const f of list){
          if(!seen.has(f))seen.set(f,seen.size);
          refs.push(seen.get(f));
        }
      }
      const data=new Float64Array(seen.size*11);
      for(const [f,i] of seen)data.set(f,i*11);
      return [Int32Array.from(cells),Uint32Array.from(refs),data];
    }
    self.onmessage=({data:{id,key,bytes,compiled,faces,origin}})=>{
      try{
        const transfer=new Set();
        let value;
        if(faces){
          const children=faces.map(([material,position,array,I])=>({isMesh:true,userData:{},position,material,
            geometry:{attributes:{position:{array}},index:{array:I}}}));
          const grid=index({position:origin,children,updateMatrixWorld(){}},true,true);
          const surface=grid.surface;
          value=[compress(grid),compress(grid.tops),surface?.offsets];
          for(const row of [value[0],value[1]])for(const a of row)transfer.add(a.buffer);
          if(surface)transfer.add(surface.offsets.buffer);
        }else{
          const shapes=C.parse(T,C.unpack(bytes)).geometries;
          const [x,z]=key.split('_').map(i=>i*300-2050);
          const g={children:[],position:{x,y:0,z}},plants=[],bake=key==='9_6'?null:[];
          for(const [i,geo] of shapes)g.children.push({material:i,geometry:geo});
          KubachiLantern.strip(g,key,4,compiled);
          if(key==='7_7')joinBazaarEdges(shapes.get(4));
          // The marsh owns a live water shader which cannot leave the renderer.
          if(bake)KubachiLantern.mount(T,g,key,mats,false,(_,i,rows)=>plants.push([i,rows]),bake);
          value={shapes:Array.from(shapes,exportMesh),bake:bake?.map(exportMesh),plants};
          for(const [,attrs,I] of value.shapes.concat(value.bake||[])){
            for(const [,a] of attrs)transfer.add(a.buffer);
            transfer.add(I.buffer);
          }
        }
        self.postMessage({id,value},[...transfer]);
      }catch(e){self.postMessage({id,error:String(e.stack||e)})}
    };
  }
  function mesh(T,[id,attrs,I,sphere]){
    const geo=new T.BufferGeometry();
    for(const [name,array,n,normalized] of attrs)geo.setAttribute(name,new T.BufferAttribute(array,n,normalized));
    geo.setIndex(new T.BufferAttribute(I,1));
    geo.boundingSphere=new T.Sphere(new T.Vector3(...sphere),sphere[3]);
    return [id,geo];
  }
  function cells([keys,refs,data]){
    const offsets=new Map();
    for(let i=0;i<keys.length;i+=3)offsets.set(keys[i],i);
    return {get(key){
      const i=offsets.get(key);
      if(typeof i!=='number')return i;
      const rows=[];
      for(let j=keys[i+1],n=j+keys[i+2];j<n;j++){
        const at=refs[j]*11;rows.push(data.subarray(at,at+11));
      }
      offsets.set(key,rows);return rows;
    }};
  }
  function create(T,C,device,join,index,regular){
    let worker,serial=0,disabled=false;
    const tasks=new Map(),meter=device.meter;
    function stop(){
      worker?.terminate();worker=null;disabled=true;
      for(const {finish} of tasks.values())finish(null);
      tasks.clear();
    }
    function start(){
      if(disabled||worker)return;
      if(!sources.length||typeof Worker!=='function'){disabled=true;return}
      const src=['const window=self,{abs,floor}=Math;\n',...sources,join.toString(),regular.toString(),
        'const mats={4:4};',index.toString(),'('+workerMain.toString()+')();'].join('\n;\n');
      const url=URL.createObjectURL(new Blob([src],{type:'text/javascript'}));
      try{
        worker=new Worker(url,{name:'Kubachi map'});
        worker.onmessage=({data:{id,value,error}})=>{
          if(error)console.warn('District fallback',error);
          tasks.get(id)?.finish(value||null);
        };
        worker.onerror=e=>{e.preventDefault();stop()};
        worker.onmessageerror=stop;
      }catch{stop()}finally{URL.revokeObjectURL(url)}
    }
    function run(input,transfer=[]){
      start();if(!worker)return null;
      return new Promise(resolve=>{
        const id=++serial,timer=setTimeout(stop,15000);
        tasks.set(id,{finish(value){clearTimeout(timer);tasks.delete(id);resolve(value)}});
        try{worker.postMessage({id,...input},transfer)}catch{stop()}
      });
    }
    // Keep at most two/four recent packed districts. Ownership of the
    // decoded buffers moves to the renderer and is never duplicated here.
    const recent=new Map(),limit=device.phone?2:4;
    async function district(key,load){
      let bytes=recent.get(key);
      recent.delete(key);
      if(!bytes)bytes=await load();
      if(bytes.byteLength<=8*1024*1024)recent.set(key,bytes);
      while(recent.size>limit)recent.delete(recent.keys().next().value);
      const data=await run({key,bytes,compiled:spans?.[key]});
      if(!data)return {shapes:C.parse(T,C.unpack(bytes)).geometries};
      return {prepared:true,shapes:new Map(data.shapes.map(a=>mesh(T,a))),
        bake:data.bake?.map(a=>mesh(T,a)),plants:data.plants};
    }
    async function collisions(g,soil){
      if(!worker)return index(g,true,true);
      const faces=[],origin=g.position.toArray();
      let surface;
      for(const m of g.children){
        if(!m.isMesh||m.isInstancedMesh||m.userData.lanternTrim||m.userData.visualOnly||!m.geometry.index)continue;
        const pos=m.geometry.attributes.position.array,I=m.geometry.index.array;
        if(m.material===soil)surface=m;
        faces.push([m.material===soil?4:0,m.position,pos,I]);
      }
      // Structured cloning leaves the live render attributes owned by Three.
      const result=await run({faces,origin:g.position});
      if(!result)return index(g,true,true);
      const grid=cells(result[0]);grid.tops=cells(result[1]);
      if(result[2]){
        const n=Math.sqrt(result[2].length);
        grid.surface={pos:surface.geometry.attributes.position.array,I:surface.geometry.index.array,
          ox:origin[0]+surface.position.x,oy:origin[1]+surface.position.y,oz:origin[2]+surface.position.z,
          n,step:300/n,offsets:result[2]};
      }
      return grid;
    }
    // At most one main-thread assembly stage per task. Painting and pointer
    // input can run between stages, even when several downloads finish at once.
    const queue=[];
    function schedule(){
      const pump=()=>{
        const {fn,resolve,reject}=queue.shift(),start=performance.now();
        try{resolve(fn())}catch(e){reject(e)}
        meter.tile(performance.now()-start);
        if(queue.length)schedule();
      };
      if(window.requestIdleCallback)requestIdleCallback(pump,{timeout:48});
      else setTimeout(pump,5);
    }
    function stage(fn){
      return new Promise((resolve,reject)=>{
        queue.push({fn,resolve,reject});
        if(queue.length===1)schedule();
      });
    }
    return {district,collisions,stage,get background(){return !!worker}};
  }
  return {create,cells};
})();
