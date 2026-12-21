"""Prepare UE district textures, alpha foliage UVs and verge masks for the Telegram renderer.
Run from repository root with Python 3, numpy, Pillow and scipy installed.
python tools/landscape.py /path/to/KubachiSquare
"""
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter, distance_transform_edt
import struct, json, sys

root = Path(sys.argv[1])
art = root/'SourceArt'
src = art/'Survey'
world = root/'Content/Highland'
out = Path('site/highland/scape')
out.mkdir(exist_ok=True,parents=True)
def tex(k,s=768):
    with Image.open(src/(k+'.jpg')) as image:
        return np.array(image.convert('RGB').resize((s,s),Image.Resampling.LANCZOS),np.float32)/255
def save(k,pixels,q=83):
    img=Image.fromarray(np.rint(pixels*255).clip(0,255).astype('u1'))
    img.save(out/(k+'.webp'),quality=q,method=5)
def layer(name,k,strength=1,s=768):
    # Work in the same roughly gamma-encoded space as highland vertex colors.
    c=tex(k+'_D',s)
    ao=tex(k+'_O',s)[:,:,0]
    n=tex(k+'_N',s)
    # Preserve the local roughness variations and reject the color cast of the scan.
    c=c/np.maximum(.12,c.mean((0,1),keepdims=True))
    c=c*(.44+.56*ao[:,:,None])
    c=c/c.mean()
    save(name,.50*(1+(c-1)*strength),85)
    # Pack OpenGL XY normals and cavity depth into a single block-compressible texture.
    # R and G intentionally remain at 1/2 on flat areas.
    save(name+'-detail',np.dstack((n[:,:,:2],ao)),80)
layer('slate','DryStone',1.05,896)
layer('limestone','Blocks',.97,896)
layer('grit','Gravel',1.52,1024)
layer('bank','Bank',1.34,768)
layer('timber','Oak',1,512)
# Broad non-repeating hue and grade variation, fine gravel breakup, wind.
rng=np.random.default_rng(5244)
def field(s):
    a=gaussian_filter(rng.normal(size=(256,256)).astype('f'),s,mode='wrap')
    return a/a.std()
save('patch',.50+np.dstack((field(17)*.16+field(6)*.065,field(1.8)*.15+field(.72)*.05,field(.43)*.17)),92)
# Restore the original GLTF cards with cutout foliage, rather than opaque quads.
buf=(art/'Artisans.glb').read_bytes()
end=20+struct.unpack_from('<I',buf,12)[0]
g=json.loads(buf[20:end])
for idn,k in enumerate(['Grove','Scrub','Tuft','Willowherb'],1):
    if k=='Scrub':continue # Replaced at mobile resolution by branching leaf sprays.
    obj=next(o for o in g['nodes'] if o['name']==k)
    uv=[]
    for p in g['meshes'][obj['mesh']]['primitives']:
        a=g['accessors'][p['attributes']['TEXCOORD_0']]
        view=g['bufferViews'][a['bufferView']]
        off=end+8+view.get('byteOffset',0)+a.get('byteOffset',0)
        x=np.frombuffer(buf,dtype='<f4',count=a['count']*2,offset=off).reshape(-1,2).copy()
        name=g['materials'][p['material']]['name']
        if name=='Grain':x[:]=-1
        if name=='Leaf':x[:,0]*=.438
        uv.append(np.rint(x*31000).astype('<i2'))
    np.concatenate(uv).tofile(out/('p%d.bin'%idn))
for k,size in [('Leaf',768),('Blade',512),('Weed',384)]:
    c=tex(k+'_D',size)
    alpha=tex(k+'_A',size)[:,:,0]
    # Give the texture border the color of the leaf so filtered mip edges stay clean.
    nearest=distance_transform_edt(alpha<.42,return_distances=False,return_indices=True)
    c=np.where((alpha>.41)[:,:,None],c,c[tuple(nearest)])
    a=np.clip((alpha-.22)*1.85,0,1)
    save(k,np.dstack((c,a)),85)
save('bark',tex('Grain_D',384),78)
# Exact road shoulder / tyre wash and contact darkening for the oldest quarter.
N=1536
extent=N/3
def canvas():return Image.new('L',(N,N))
def project(x,z):return (round((x-50+extent/2)*3),round((z-50+extent/2)*3))
walls=canvas();roads=canvas();wheel=canvas();grove=canvas()
wall=ImageDraw.Draw(walls);path=ImageDraw.Draw(roads);track=ImageDraw.Draw(wheel);leaf=ImageDraw.Draw(grove)
foot=json.loads((world/'Footprints.json').read_bytes())
for row in foot['buildings']:
    ring=[project(*v) for v in row['p']]
    if len(ring)>=3:wall.polygon(ring,255)
for _,w,nodes,_ in json.loads((world/'Roads.json').read_bytes())[::2]:
    pts=np.array(nodes)[:,:2]
    if len(pts)<2:continue
    path.line([project(*v) for v in pts],255,width=max(4,round(w*3)),joint='curve')
    slope=np.gradient(pts,axis=0)
    tangent=slope/np.maximum(.01,np.linalg.norm(slope,axis=1)[:,None])
    for side in [-1,1]:
        for lane in ([-1,1] if w>6 else [0]):
            points=pts+(lane*1.4+side*.735)*tangent[:,::-1]*[-1,1]
            track.line([project(*v) for v in points],255,width=1,joint='curve')
for name,x,z,h,a,s,*_ in json.loads((world/'Lots.json').read_bytes())['decor']:
    if name=='Pear':
        u,v=project(x,z);r=max(1,round(4.4*s))
        leaf.ellipse((u-r,v-r,u+r,v+r),185)
def col(x):return np.asarray(x,dtype='f')/255
contact=np.exp(-distance_transform_edt(col(walls)<.80)/4.55)
contact=np.maximum(contact,(gaussian_filter(col(grove),3)*.77))
driven=np.minimum(1.,gaussian_filter(col(wheel),.72)*1.6)
lane=gaussian_filter(col(roads),1.84)
save('quarter',np.dstack((driven,contact,lane)),95)
print('Compressed scape',sum(f.stat().st_size for f in out.iterdir()),'bytes')
