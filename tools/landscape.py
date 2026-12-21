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
def mountain_survey():
    """Keep the original survey at the village and concentrate decimation far out."""
    from scipy.interpolate import RectBivariateSpline
    data=(world/'Mountains.kb').read_bytes()
    chunks=[]
    i=0
    while i<len(data):
        _,_,n,t,_,_=struct.unpack_from('<6i',data,i)
        v=np.frombuffer(data,'<f4',n*9,i+24).reshape(n,9)
        chunks.append(v[:,:3]*.01)
        i+=24+n*36+t*4
    points=np.concatenate(chunks)
    x,y=np.rint(points[:,:2]).astype('i').T
    ticks=np.unique(x)
    assert np.array_equal(ticks,np.unique(y))
    heights=np.full((len(ticks),len(ticks)),np.nan)
    heights[np.searchsorted(ticks,y),np.searchsorted(ticks,x)]=points[:,2]
    assert np.isfinite(heights).all()
    radial=np.abs(ticks)
    stride=np.where(radial<2190,1,np.where(radial<4800,3,np.where(radial<9100,5,8)))
    knots=ticks[(np.arange(len(ticks))%stride==0)|(radial==radial.max())]
    terrain=RectBivariateSpline(ticks,ticks,heights)
    z=terrain(knots,knots)
    # Independent, regular 3D grid, 1/16 metre elevation. The X and Z
    # ordinates are identical. A height only costs two bytes per vertex.
    (out/'ridge.bin').write_bytes(b'KE01'+struct.pack('<I',len(knots))+
        knots.astype('<i2').tobytes()+np.rint(z*16).astype('<i2').tobytes())
    # Surface aspect and sky visibility. The channel packing is deliberately
    # independent of the time of day so that slopes take the game's sunlight.
    grid=np.linspace(-8192,8192,768)
    h=terrain(grid,grid)
    near=gaussian_filter(h,1.8)
    far=gaussian_filter(h,7.9)
    gy,gx=np.gradient(h,grid[1]-grid[0])
    norm=np.sqrt(1+gx*gx+gy*gy)
    bowl=(h-near)*.018+(near-far)*.0047
    save('catchment',np.dstack((.5-.55*gx/norm,.5-.55*gy/norm,.5+bowl)),95)
    # Transport a fine sediment field along the downhill vector. The resulting
    # narrow channels follow the same slope as the DEM even at grazing angles.
    from scipy.ndimage import map_coordinates
    grid=np.linspace(-2656,2656,640)
    spacing=grid[1]-grid[0]
    h=terrain(grid,grid)
    gy,gx=np.gradient(h,spacing)
    grade=np.hypot(gx,gy)
    rng=np.random.default_rng(287139)
    seed=rng.standard_normal(h.shape).astype('f')
    grit=gaussian_filter(seed,.84)
    micro=gaussian_filter(seed,2.13)
    slope=grade+.029
    y,x=np.indices(h.shape,dtype='f')
    path=np.array([y+gy/slope+micro*.37,x+gx/slope+grit*.123],dtype='f')
    deposit=grit
    for _ in range(12):
        deposit=grit*.22+map_coordinates(deposit,path,order=1,mode='nearest')*.78
    # Eroded bank, watershed, and small-scale slope variation.
    fold=(gaussian_filter(h,1.04)-gaussian_filter(h,4.36))*.047
    run=np.clip((deposit-.034)*1.795+.145-fold*.81,0,1)
    edge=np.gradient(run)[0]*.72+np.gradient(run)[1]*.496
    save('rills',.56+edge*.69+.407*fold-.284*run+.072*micro,83)
mountain_survey()
if '--ridge-only' in sys.argv:sys.exit(0)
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
    if name!='lichen':
        save(name+'-detail',np.dstack((n[:,:,:2],ao)),80)
# Botanical atlas built from radial shoots. The height of a shoot controls its
# bend, tint, leaf width and optical density. Keeping cutouts on one atlas means
# a single mobile draw for all meadow species, including flowers and seed heads.
def flora_atlas():
    import random, math
    rand=random.Random(39619)
    unit=256
    scale=3
    def rgb(base,level=1):
        return tuple(max(1,min(252,int(c*level))) for c in base)+(255,)
    sheet=Image.new('RGBA',(4*unit,4*unit))
    for kind in range(16):
        canvas=Image.new('RGBA',(unit*scale,unit*scale))
        draw=ImageDraw.Draw(canvas)
        rr=rand.uniform
        def coords(pts):return [(round(x*scale),round(y*scale)) for x,y in pts]
        def poly(pts,c):
            draw.polygon(coords(pts),fill=c)
        def stroke(pts,c,w=1):
            draw.line(coords(pts),fill=c,width=max(1,int(w*scale)),joint='curve')
        def dot(x,y,r,c):
            draw.ellipse(coords([(x-r,y-r),(x+r,y+r)]),fill=c)
        def lens(x,y,dx,dy,w,c):
            d=(dx**2+dy**2)**.5
            if d<.001:return
            nx=-dy*w/d;ny=dx*w/d
            if kind>=8:
                # Asymmetric lamina, curved midrib and veins. Adjacent leaves
                # get different folds yet the branch remains deterministic.
                roll=math.sin(x*8.791+y*5.013)
                def edge(t,side):
                    span=max(0.,math.sin(math.pi*t))**.715*(1.29-.693*t)
                    serration=1.-.048*math.cos(t*math.pi*13.)
                    h=.257*roll*math.sin(math.pi*t)+side*span*serration
                    return (x+dx*t+nx*h,y+dy*t+ny*h)
                mid=[edge(j/8,0.) for j in range(9)]
                for sign in (-1,1):
                    outer=[edge(i/15,sign) for i in range(16)]
                    glow=1.+.109*sign*roll
                    poly(outer+mid[::-1],rgb(c,glow))
                    for t in (.19,.39,.55,.69):
                        stroke([edge(t,0),edge(t+.141,sign*.582),edge(t+.236,sign*.832)],rgb(c,glow*1.198),.3)
                    stroke(outer[3:15],rgb(c,glow*1.113),.4)
                stroke(mid[:-1],rgb(c,1.302),.514)
                return
            p=[(x,y)]
            for f,b in [(.21,.83),(.48,1.),(.83,.47),(1.,0.),(.73,-.7),(.45,-1.1),(.13,-.63)]:
                p.append((x+dx*f+nx*b,y+dy*f+ny*b))
            poly(p,rgb(c));poly([p[0],p[1],p[2],p[3],p[4]],rgb(c,1.17))
            if d>24:stroke([(x,y),(x+dx*.77,y+dy*.77)],rgb(c,1.39),.56)
        if kind<8:
            rich=[(93,122,54),(133,141,69),(167,155,90),(114,137,49),(113,132,74),(119,141,62),(117,132,50),(157,144,76)][kind]
            flower=[(214,205,139),(238,229,199),(144,120,193),(231,178,55),(213,203,162)][max(0,kind-3)]
            count=[119,164,126,97,76,70,77,72][kind]
            for i in range(count):
                start=rr(38,218)
                side=(start-128)/115
                height=rr(43,231)*(1.-abs(side)*.39)
                if kind>=4:height*=.6
                if kind==2:height*=.91
                width=rr(1.35,3.99)*(1.23 if kind in (3,4) else 1.)
                bend=rr(-43,43)+29*side
                curve=rr(.23,1.8)
                base=rr(229,252)
                level=rr(.72,1.31)
                c=tuple(v*level for v in rich)
                pts=[]
                for j in range(7):
                    t=j/6
                    px=max(3,min(252,start+bend*(t*.22+t*t*.70)))
                    py=base-height*(t+.134*curve*math.sin(t*math.pi))
                    pts.append((px,max(3,py)))
                for j in range(6):
                    x0,y0=pts[j];x1,y1=pts[j+1];w0=width*(1.-(j/6)**1.6)
                    w1=width*(1.-((j+1)/6)**1.6)
                    shade=rgb(c,.56+.49*j/5)
                    poly([(x0-w0*.5,y0),(x0+w0*.5,y0),(x1+w1*.5,y1),(x1-w1*.5,y1)],shade)
                if kind in (0,1,3) and rr(0,1)<.22:
                    stroke(pts,rgb(c,1.2),.59)
            if kind>=4:
                for i in range(13 if kind==7 else 8):
                    x=rr(52,204);basex=128+(x-128)*.5;yt=rr(22,128);s=rr(-8,8)
                    line=[(basex+(x-basex)*q+s*math.sin(math.pi*q),240-(240-yt)*q) for q in np.linspace(0,1,7)]
                    stroke(line,rgb(rich,rr(.84,1.16)),rr(1.49,2.28))
                    for px,py in line[1:-1]:
                        dir=rand.choice([-1,1])
                        lens(px,py,dir*rr(6,24),-rr(9,38),rr(1.3,5.),rich)
                    if kind==7:
                        for k in range(8):lens(x+(x-basex)*k*.013,yt+k*3,rr(-4,4),-rr(5,14),rr(1.6,2.5),flower)
                    elif kind==4:
                        for k in range(6):
                            px=x+rr(-9,9);py=yt+rr(-7,4);stroke([(x,yt+12),(px,py)],rgb(rich),.8)
                            for j in range(4):dot(px+rr(-2.6,2.6),py+rr(-2.1,2.1),rr(1.2,2.8),rgb(flower,rr(.91,1.08)))
                    else:
                        for k in range(8):
                            a=k*math.pi*.25
                            lens(x,yt,8.4*math.sin(a),6.7*math.cos(a),2.7,flower)
                        dot(x,yt,2.8,(220,166,37,255))
        else:
            color=[(94,114,50),(111,136,60),(124,140,75),(133,146,71),
                   (72,100,47),(94,127,53),(103,130,54),(107,130,65)][kind-8]
            for i in range(7 if kind<12 else 4):
                x0=rr(97,154);x=28+i*(199/6 if kind<12 else 61)+rr(-12,12)
                y=rr(39,102)+.27*abs(x-128);turn=rr(-27,27)
                branch=[(x0+(x-x0)*t+turn*math.sin(math.pi*t),241-(241-y)*t) for t in np.linspace(0,1,8)]
                stroke(branch,(80,75,35,255),1.66)
                for j,(px,py) in enumerate(branch[1:]):
                    for sign in (-1,1):
                        ang=(.56+rr(-.62,.43))*sign
                        w=rr(3.83,7.32)*(1.18 if kind in (13,15) else 1.)
                        d=rr(14,32)
                        dx=max(4-px,min(252-px,d*math.sin(ang)))
                        dy=max(4-py,-d*math.cos(ang))
                        c=rgb(color,rr(.71,1.29)*(.811+j*.036))[:3]
                        lens(px,py,dx,dy,w,c)
                        if kind==15 and rr(0,1)<.12:dot(px,py,rr(1.9,3.1),(159,111,50,255))
        tile=canvas.resize((unit,unit),Image.Resampling.LANCZOS)
        sheet.paste(tile,((kind%4)*unit,(kind//4)*unit))
    sheet.save(out/'herbarium.webp',quality=94,method=5,exact=True)

def highland_soil():
    # Pack real relief into RG, cavity into B. Tonal matching makes adjacent
    # moss, gravel and exposed shale sample from a single colour space.
    for source,name,strength in [('Rubble','talus',1.22),('Moss','lichen',1.04)]:
        layer(name,source,strength,640)
def meadow_floor():
    """Top-down cut grass, seeded tufts with folded blades and dried undergrowth."""
    import random, math
    r=random.Random(847201)
    size=1152
    tile=Image.new('RGB',(size,size),(63,69,41))
    draw=ImageDraw.Draw(tile)
    for layer in range(3):
        for i in range(1640):
            x,y=r.randrange(size),r.randrange(size)
            yaw=r.uniform(-2.1,2.1)+.77*math.sin(6*math.pi*y/size)
            scale=r.uniform(.52,1.34)
            s=r.uniform(.67,1.15)*(.892+.207*layer)
            dry=r.random()<.19
            for j in range(18):
                a=yaw+r.uniform(-2.,2.)
                length=r.uniform(9,49)*scale
                b=r.uniform(-.41,.45)
                u0=x+r.uniform(-12,12)
                v0=y+r.uniform(-12,12)
                u1=u0+length*math.cos(a)
                v1=v0+length*math.sin(a)
                u2=u0+length*.52*math.cos(a+b)
                v2=v0+length*.52*math.sin(a+b)
                width=scale*r.uniform(.61,2.1)
                du=math.sin(a)*width;dv=-math.cos(a)*width
                light=s*r.uniform(.7,1.53)
                tint=(144,137,77) if dry else (102,125,57)
                c=tuple(min(248,int(q*light)) for q in tint)
                dark=tuple(int(q*.62) for q in c)
                for dx in ([0,size] if x<84 else [0,-size] if x>size-84 else [0]):
                    for dy in ([0,size] if y<84 else [0,-size] if y>size-84 else [0]):
                        base=(u0+dx,v0+dy);bend=(u2+dx,v2+dy);tip=(u1+dx,v1+dy)
                        draw.polygon([base,(bend[0]-du,bend[1]-dv),tip,bend],fill=dark)
                        draw.polygon([base,bend,tip,(bend[0]+du,bend[1]+dv)],fill=c)
    tile.resize((576,576),Image.Resampling.LANCZOS).save(out/'sward.webp',quality=86,method=5)
meadow_floor()
if '--sward-only' in sys.argv:
    sys.exit(0)
flora_atlas()
highland_soil()
if '--flora-only' in sys.argv:
    print('Botanical atlas and slope relief ready')
    sys.exit(0)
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
