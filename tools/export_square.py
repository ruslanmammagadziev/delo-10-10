"""Convert the KubachiSquare authoring files to lazy, gzip packed WebGL districts.
Usage: python tools/export_square.py /path/to/KubachiSquare (numpy, Pillow).
Positions are local signed millimetres or submillimetres. XYZ → XZY.
"""
import sys, json, struct, gzip, math
from pathlib import Path
import numpy as np
from highland_skin import complexion
root=Path(sys.argv[1])
party_only="--party" in sys.argv
out=Path('site/circle')
out.mkdir(parents=True,exist_ok=True)
src=root/'Content/Highland'
art=root/'SourceArt'
frames={'square':[-13.5,23.3,.419],'tower':[108,111.6,-9],'road':[52,46,-4],'circle':[-62,34,6.44],**{f'shop{i}':[0,0,-550] for i in range(3)}}
groups={k:{} for k in frames}
def put(zone,i,p,n,c,t):
    groups[zone].setdefault(i,[]).append((p,n,c,t.reshape(-1,3)))
def read(name):
    data=(src/(name+'.kb')).read_bytes();p=4
    for j in range(struct.unpack_from('<i',data)[0]):
        m,_,n,t,x,y=struct.unpack_from('<6i',data,p);p+=24
        v=np.frombuffer(data,'<f4',n*9,p).reshape(n,9)
        color=v[:,8:].copy().view('u1')[:,[2,1,0]];p+=36*n
        ix=np.frombuffer(data,'<i4',t,p);p+=4*t
        if name=='Square':
            zone={-14:'square',108:'tower',52:'road',-62:'circle'}.get(x,'shop'+str(x))
            i=100
        else:
            if x in (50,51,52,53,58):continue
            zone='circle';i=100 if x>=56 else x
        origin=frames[zone] if i==100 else 0
        points=(v[:,:3]/100-origin)[:,[0,2,1]]
        put(zone,i,points,v[:,[3,5,4]],color,ix)
    assert p==len(data)
read('Square');read('Festival')
buf=(art/'Visage.glb').read_bytes()
end=20+struct.unpack_from('<I',buf,12)[0]
g=json.loads(buf[20:end])
def arr(k):
    a=g['accessors'][k];b=g['bufferViews'][a['bufferView']]
    width={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}[a['type']]
    return np.frombuffer(buf,{5126:'<f4',5125:'<u4',5123:'<u2',5121:'u1'}[a['componentType']],a['count']*width,
        end+8+b.get('byteOffset',0)+a.get('byteOffset',0)).reshape(-1,width)
for k in g['nodes']:
    if not k['name'].startswith('Citizen'):continue
    face=int(k['name'][7:9])
    for prim in g['meshes'][k['mesh']]['primitives']:
        a=prim['attributes']
        col=complexion(art,g,prim,arr,arr(a['COLOR_0'])[:,:3])
        put('circle',120+face,arr(a['POSITION']),arr(a['NORMAL']),np.clip(col*255,0,255).astype('u1'),arr(prim['indices']))
def combine(parts,cell):
    ps=[];ns=[];cs=[];ts=[];v=0
    for p,n,c,t in parts:
        ts.append(t.astype('i4')+v);ps.append(p);ns.append(n);cs.append(c);v+=len(p)
    p,n,c,t=map(np.concatenate,[ps,ns,cs,ts])
    if cell:
        coords=np.round(p/cell).astype('i4')
        code=((coords[:,0].astype('i8')*1048576+coords[:,1])*1048576+coords[:,2])
        _,idx,remap=np.unique(code,return_index=True,return_inverse=True)
        t=remap[t]
        t=t[(t[:,0]!=t[:,1])&(t[:,1]!=t[:,2])&(t[:,2]!=t[:,0])]
        if cell>.002:
            _,u=np.unique(np.sort(t,axis=1),axis=0,return_index=True);t=t[u]
        p=p[idx];n=n[idx];c=c[idx]
    return p,n,c,t
# Low resolution guest heads are instanced. The dancing pair gets a finer mesh.
for face in (8,9):groups['circle'][200+face]=groups['circle'][120+face]
poses=np.fromfile(art/'Choreography.kb','<f4').reshape(720,56,7)[::2]
poses=poses[:,:,[0,2,1,4,6,5,3]].copy()
poses[:,:,2]*=-1;poses[:,:,5]*=-1
poses[:,:,:3]-=np.array(frames['circle'])[[0,2,1]]
poses[:,:,:3]*=2000;poses[:,:,3:]*=32767
assert np.max(abs(poses))<=32768
for zone,entries in groups.items():
    if party_only and zone!="circle":continue
    payload=bytearray()
    center=frames[zone]
    for i,parts in entries.items():
        cell=.005 if i>=200 else .012 if i>=120 else .016 if zone=='circle' and i==100 else .0032 if i in (1,15) else None
        if 120<=i<200:
            # Keep skin, hair, eyes and veil in separate clusters. Sampling
            # across a fringe used to spread dark hair over the eyes and jaw.
            layers=[]
            for part in parts:
                a,b,r,d=combine([part],cell if len(part[0])>5000 else .0085)
                if len(d):layers.append((a,b,r,d))
            p,n,c,t=combine(layers,None)
        else:p,n,c,t=combine(parts,cell)
        if not len(t):continue
        scale=min(8000,int(32750/max(.01,abs(p).max())))
        a=np.zeros((len(p),12),'u1')
        a[:,:6]=(p*scale).round().astype('<i2',order='C').view('u1').reshape(-1,6)
        a[:,6:9]=(n*127).round().clip(-127,127).astype('i1')
        a[:,9:12]=np.round(np.sqrt(c/255)*255).astype('u1')
        if len(a)>65535 and zone!='circle':print(zone,'large mesh')
        payload+=struct.pack('<4I',i,len(a),t.size,scale)
        payload+=a.tobytes()+t.astype('<u4' if len(a)>65535 else '<u2').tobytes()
    payload+=bytes(16)
    if zone=='circle':payload+=np.clip(np.rint(poses),-32767,32767).astype('<i2').tobytes()
    compressed=gzip.compress(bytes(payload),compresslevel=6,mtime=0)
    (out/(zone+'.k12')).write_bytes(compressed)
    print(zone,len(payload),len(compressed),flush=True)
if party_only:sys.exit(0)
terrain=np.load(art/'Beds.npz')['core']
grids={}
for k in ['square','tower','road','circle']:
    x,y,z=frames[k]
    grids[k]=[int(x)-x,int(y)-y,[round((float(v)-z)*100) for v in terrain[np.ix_(np.clip(np.arange(89)+int(x)+56,0,terrain.shape[0]-1),np.clip(np.arange(89)+int(y)+56,0,terrain.shape[1]-1))].flat]]
meta={'grids':grids,'heads':json.loads((src/'Party.json').read_text()),'shots':json.loads((src/'Sights.json').read_text()),'frames':frames}
Path('art/kubachi/square.json').write_text(json.dumps(meta,separators=(',',':')),encoding='utf8')
