"""Distant silhouettes from the same District data as the playable tiles.
Usage: python tools/export_skyline.py <path to KubachiSquare>
"""
from pathlib import Path
from collections import defaultdict
import numpy as np
import gzip, math, sys, struct, json, zlib
src=Path(sys.argv[1])/'Content/Highland'
data=zlib.decompress((src/'District.kb').read_bytes()[8:])
# Downsample the actual streets, not the backdrop buried below them.
# Vertices in the district files are sorted in x-major order.
from scipy.interpolate import RegularGridInterpolator
from scipy.spatial import cKDTree
grid=np.full((241,241),np.nan)
corner=np.mgrid[:21,:21].reshape(2,-1).T*15-150
p=0
while p<len(data):
    m,c,n,t,x,z=struct.unpack_from('<6i',data,p);p+=24
    v=np.frombuffer(data,'<f4',n*9,p).reshape(n,9)[:,:3].copy()*.01
    p+=n*36+4*t
    if m!=4:continue
    X,Z=(x+2050)//300,(z+2050)//300
    if X not in range(12) or Z not in range(12):continue
    coords=corner+[x,z]
    dist,ids=cKDTree(v[:,:2]).query(coords,k=4)
    weights=1/(dist**2+.0001)
    cell_height=((weights*v[ids,2]).sum(axis=1)/weights.sum(axis=1)).reshape(21,21)
    grid[X*20:X*20+21,Z*20:Z*20+21]=cell_height
if np.isnan(grid).any():
    from scipy.ndimage import distance_transform_edt
    grid=grid[tuple(distance_transform_edt(np.isnan(grid),return_distances=False,return_indices=True))]
surface_fn=RegularGridInterpolator((np.arange(241)*15-2200,)*2,grid,bounds_error=False,fill_value=None)
def surface(x,z):return surface_fn((x,z))
groups=defaultdict(list)
p=0
while p<len(data):
    m,c,n,t,x,y=struct.unpack_from('<6i',data,p);p+=24
    v=np.frombuffer(data,'<f4',n*9,p).reshape(n,9)
    rgb=np.frombuffer(data,'u1',n*36,p).reshape(n,36)[:,[34,33,32]];p+=n*36
    ix=np.frombuffer(data,'<i4',t,p).reshape(-1,3);p+=4*t
    if m==4 or not t:continue
    pts=v[:,[0,2,1]]*.01
    tri=pts[ix]
    a,b,d=tri.transpose(1,0,2)
    cross=np.cross(b-a,d-a);area=np.linalg.norm(cross,axis=1)*.5
    # Match the ownership of the near mesh in export_highland.py.
    if np.ptp(pts,axis=0).max()<230:
        keys=np.broadcast_to(pts[:,[0,2]].mean(0),(t//3,2))
    else:keys=a[:,[0,2]]
    tile=np.floor((keys+2200)/300).clip(0,11).astype('i')@[12,1]
    # Roofs, facades, masonry, windows and landmark silhouettes. Omit
    # individual drainpipes, frames, bolts and trim.
    keep=area>({0:3.,1:.8,2:1.8,3:.35,15:3.,16:5.,17:2.2,18:2.4}.get(m,.25))
    if m==2:keep|=(abs(cross[:,1])>area)&(area>.21)
    temple=(abs(a[:,0]+281)<15)&(abs(a[:,2]+915)<12)&(a[:,1]>-75)
    keep|=temple&(area>.002)
    if not keep.any():continue
    for k in np.unique(tile[keep]):
        ids=np.where(keep&(tile==k))[0]
        colour=rgb[ix[ids,0]].copy()
        if m==3:colour[:]=[50,68,75]
        # Delta encode positions around the cell centre (4 cm units).
        base=[(k//12)*300-2050,0,(k%12)*300-2050]
        block=tri[ids].copy()
        original=block[:,:,1].copy()
        if m in (0,1,17,18):
            # Extend the foundation where a hillside falls away beneath a
            # corner, never the upper eaves or the sloping sheets.
            lo=original.min(axis=1)[:,None]
            bottom=(original<=lo+.09)&(original.max(axis=1)[:,None]-lo>1.91)&(np.abs(cross[ids,1:2])<.12)
            bed=surface(block[:,:,0],block[:,:,2])-.43
            block[:,:,1]=np.where(bottom,np.minimum(bed,original),original)
            podium=(colour.max(axis=1)<131)&(np.ptp(original,axis=1)>1.4)
            colour[podium]=colour[podium]*.76+45
        dome=temple[ids]&(abs(cross[ids,1])>area[ids]*1.2)&(original.mean(axis=1)<-72)
        colour[dome]=[39,128,87]
        pos=np.rint((block-base)*25).astype('<i2')
        pos[:,1:]-=pos[:,:1]
        block=np.column_stack([pos.reshape(-1,9).view('u1'),colour])
        groups[k].append(block)
out=bytearray(b'KSL2')
out.extend(np.rint(grid*16).astype('<i2').tobytes())
for k,chunks in sorted(groups.items()):
    cells=np.concatenate(chunks)
    out.extend(struct.pack('<II',int(k),len(cells)))
    out.extend(cells.T.tobytes())
out.extend(struct.pack('<II',0,0))
lots=json.loads((src/'Lots.json').read_bytes())
for key,x,z,y,yaw,s,*_ in lots['decor']:
    if key!='Pear':continue
    out.extend(struct.pack('<hhhH',round(x*10),round(float(surface(x,z))*10),round(z*10),round(s*100)))
# Place distant orchard silhouettes on the terrain just beyond the stone walls.
lots=json.loads((src/'Footprints.json').read_bytes())
import random
rng=random.Random(68)
trees=[]
for row in lots['buildings']:
    if not row.get('eaves') or row.get('model')!='дом':continue
    points=np.array(row['p'])
    x,z=points.mean(0)
    if x>-145 and z>42:continue
    y=row['eaves']-(row.get('floors') or 1)*2.75
    for _ in range(rng.randrange(2,6)):
        a,b=rng.choice(points)
        tx=x+(a-x)*1.18+rng.uniform(-2,2)
        tz=z+(b-z)*1.18+rng.uniform(-2,2)
        trees.append([round(tx,1),round(y-.72,1),round(tz,1),round(rng.uniform(.95,1.84),2)])
for x,y,z,r in trees:
    out.extend(struct.pack('<hhhH',round(x*10),round(float(surface(x,z))*10),round(z*10),32768+round(r*100)))
b=gzip.compress(out,compresslevel=8,mtime=0)
Path('site/highland/skyline.kz').write_bytes(b)
print(grid.min(),grid.max(),surface(-290,-911))
print(len(groups),'sectors',len(out),'raw bytes',len(b),'compressed')
