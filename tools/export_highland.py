"""Bake the playable KubachiSquare project into independent mobile GPU buffers.
python tools/export_highland.py /path/to/KubachiSquare  (numpy, Pillow)
All world coordinates are metres east, up, south. See circle_scene.js for decoder.
"""
from pathlib import Path
import sys,struct,json,zlib,gzip,math
import numpy as np
from highland_skin import complexion
from PIL import Image
from collections import defaultdict, Counter

root=Path(sys.argv[1])
src=root/'Content/Highland'
art=root/'SourceArt'
out=Path('site/highland')
out.mkdir(parents=True,exist_ok=True)
def read(f):
    return json.loads(f.read_bytes())
def dump(obj):
    return json.dumps(obj,separators=(',',':')).encode()
def pack(name,parts,extra=b''):
    payload=bytearray()
    for i,entries in parts.items():
        pts=[];norm=[];colors=[];indices=[];n=0
        for p,no,c,t in entries:
            pts.append(p);norm.append(no);colors.append(c);indices.append(t.reshape(-1)+n);n+=len(p)
        p,no,col,t=map(np.concatenate,(pts,norm,colors,indices))
        scale=min(10000,int(32750/max(.01,float(abs(p).max()))))
        assert scale>0 and n<600000 and len(t)<2000000 and t.max()<n
        bytes12=np.empty((n,12),'u1')
        coords=np.rint(p*scale).astype('<i2',order='C')
        coords[1:]-=coords[:-1]
        bytes12[:,:6]=coords.view('u1').reshape(-1,6)
        bytes12[:,6:9]=np.rint(no*127).clip(-127,127).astype('i1')
        bytes12[:,9:12]=np.rint(np.sqrt(col.clip(0,255)/255)*255).astype('u1')
        idx=t.astype('<u4' if n>65535 else '<u2')
        idx[1:]-=idx[:-1]
        payload+=struct.pack('<4I',i,n,len(t),scale)+bytes12.T.tobytes()+idx.view('u1').reshape(len(idx),-1).T.tobytes()
    payload+=bytes(16)+extra
    (out/(name+'.kz')).write_bytes(gzip.compress(bytes(payload),compresslevel=5,mtime=0))
def glb(file,keys):
    buf=(art/(file+'.glb')).read_bytes()
    end=20+struct.unpack_from('<I',buf,12)[0]
    g=json.loads(buf[20:end])
    def arr(k):
        a=g['accessors'][k];b=g['bufferViews'][a['bufferView']]
        width={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}[a['type']]
        return np.frombuffer(buf,{5126:'<f4',5125:'<u4',5123:'<u2',5121:'u1'}[a['componentType']],a['count']*width,
            end+8+b.get('byteOffset',0)+a.get('byteOffset',0)).reshape(-1,width)
    for obj in g['nodes']:
        if obj['name'] not in keys:continue
        for pm in g['meshes'][obj['mesh']]['primitives']:
            a=pm['attributes']
            p=arr(a['POSITION'])
            col=arr(a['COLOR_0'])[:,:3] if 'COLOR_0' in a else np.ones_like(p)*.4
            if col.dtype==np.uint16:col=col/65535
            if file=='Visage':col=complexion(art,g,pm,arr,col)
            col=np.minimum(col*255.,255.)
            # UE's car shader uses channel masks for brake/indicator bulbs and headlights.
            if file in ('Tour','Polish'):
                green=(col[:,1]>24)&(col[:,0]<2)&(col[:,2]<2)
                blue=(col[:,2]>125)&(col[:,1]<2)&(col[:,0]<2)
                red=(col[:,0]>42)&(col[:,1]<2)&(col[:,2]<2)&(p[:,0]>1)
                col[green]=[148,4,4];col[blue]=[199,65,4];col[red]=[190,199,172]
            yield obj['name'],(p,arr(a['NORMAL']),col,arr(pm['indices']).astype('i4'))
def models(group,files):
    objects=defaultdict(list)
    for f,keys in files:
        for key,part in glb(f,keys):objects[keys[key]].append(part)
        for k,i in keys.items():assert i in objects,k
    pack(group,objects)
garage=read(art/'garage.json')
for i,(car,*_) in enumerate(garage):
    models('auto'+str(i),[('Polish' if i in (1,2,4,6) else 'Tour',{car:1}),('Tour',{car+'Rim':2}),('Linings',{car+'Liner':1})])
wardrobe={k+str(i):j+i for j,k in [(20,'Tailor'),(30,'UpperSleeve'),(40,'LowerSleeve')] for i in [0,1,4,5]}
wardrobe.update({'Citizen%02d'%i:60+i for i in [0,1,8,9,12,16]})
models('walk',[('Visage',wardrobe),('Village',{'Denim':1,'Shin':2,'Sneaker':3})])
rooms=['Home','HomeNew','Atelier','Mart','Class','Museum','Neighbour','Lodge','Prayer','Coffee','TowerRoom','Cow','Patch','Shop','Loft','Arcade']
models('rooms',[('Workshop',{k:i+1 for i,k in enumerate(rooms)}),('Extension',{'Upper':20,'Well':21})])
prop={'Pear':1,'Scrub':2,'Tuft':3,'Willowherb':4,'Azure':5,'Walnut':6,'Drying':7,'Oriel':8,'Zinc':9,'Lintel':10,'Smoke':11,'Drain':12,'Cooler':13}
models('detail',[('Artisans',{'Grove':1,'Scrub':2,'Tuft':3,'Willowherb':4}),('Workshop',{k:i for k,i in prop.items() if i>4})])
for key in ['Gravel','DryStone','Blocks','Moss','Oak']:
    pic=Image.open(art/'Survey'/(key+'_D.jpg'))
    pic.thumbnail((768,768),Image.Resampling.LANCZOS)
    pic.save(out/(key+'.webp'),quality=83)
print('models ready',flush=True)
lots=read(src/'Lots.json')
print(Counter(e[0] for e in lots['decor']),flush=True)
cells=defaultdict(lambda:defaultdict(list))
def tile(x,y):
    return (max(0,min(11,math.floor((x+2200)/300))), max(0,min(11,math.floor((y+2200)/300))))
def center(x,y):
    return np.array([x*300-2050,0,y*300-2050],dtype='f')
raw=(src/'District.kb').read_bytes()
data=zlib.decompress(raw[8:])
p=0
while p<len(data):
    m,c,n,t,x,y=struct.unpack_from('<6i',data,p);p+=24
    v=np.frombuffer(data,'<f4',n*9,p).reshape(n,9)
    col=np.frombuffer(data,'u1',n*36,p).reshape(n,36)[:,[34,33,32]];p+=n*36
    ix=np.frombuffer(data,'<i4',t,p);p+=4*t
    # Partition by actual vertex positions. Landmark groups can span several cells.
    vv=v[:,[0,2,1]]*.01
    ids=(np.floor((vv[:,[0,2]]+2200)/300).clip(0,11).astype('i4')@[12,1])
    main=tile(x,y)
    kind=4 if m==4 else 1 if m in (1,8,9,17) else 2 if m==16 else 3 if m in (0,18,15) else 5
    normal=v[:,[3,5,4]]
    if m==4 or np.ptp(vv,axis=0).max()<230:
        if m!=4:main=tile(*vv[:,[0,2]].mean(0))
        cells[main][kind].append((vv-center(*main),normal,col,ix))
    else:
        tri=ix.reshape(-1,3);groups=ids[tri[:,0]]
        for k in np.unique(groups):
            key=divmod(int(k),12);u,inv=np.unique(tri[groups==k],return_inverse=True)
            cells[key][kind].append((vv[u]-center(*key),normal[u],col[u],inv))
details=defaultdict(list)
for key,x,y,h,yaw,*scale in lots['decor']:
    if key in prop:details[tile(x,y)].append([prop[key],x,h,y,yaw,*scale])
for (x,y),entries in cells.items():
    pack('d%d_%d'%(x,y),entries)
print(len(cells),'tiles',flush=True)
for key,rows in details.items():
    (out/('p%d_%d.kz'%key)).write_bytes(gzip.compress(dump(rows),mtime=0))
foot=read(src/'Footprints.json')
# Directed lanes from the traffic simulation. Skip short links and foot alleys.
routes=[[[round(x,2),round(z,2)] for x,z,*_ in path[::2]] for _,width,path,_ in read(src/'Roads.json') if width>=4.8 and len(path)>=38]
meta={'routes':routes,'garage':garage,'spots':lots['spots'],'roads':lots['roads'],'buildings':[b['p'] for b in foot['buildings']],'props':[list(k) for k in details]}
(out/'atlas.kz').write_bytes(gzip.compress(dump(meta),mtime=0))
print('done',flush=True)
# Distant ridges from the same Unreal survey. Use one in four grid samples.
data=(src/'Mountains.kb').read_bytes()
peaks=defaultdict(list);p=0
while p<len(data):
    m,_,n,t,x,y=struct.unpack_from('<6i',data,p);p+=24
    v=np.frombuffer(data,'<f4',n*9,p).reshape(n,9)
    col=np.frombuffer(data,'u1',n*36,p).reshape(n,36)[:,[34,33,32]];p+=n*36
    ix=np.frombuffer(data,'<i4',t,p);p+=4*t
    width=math.isqrt(n)
    if width*width==n and (width-1)%3==0:
        u=np.arange(n).reshape(width,width)[::3,::3]
        v=v[u.ravel()];col=col[u.ravel()]
        j=np.arange(u.size).reshape(u.shape)[:-1,:-1].ravel();a=u.shape[0]
        ix=(j[:,None]+[0,a,1,a,a+1,1]).ravel()
    peaks[1].append((v[:,[0,2,1]]*.01,v[:,[3,5,4]],col,ix))
pack('ridge',peaks)
