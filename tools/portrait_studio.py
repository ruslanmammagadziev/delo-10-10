"""Convert KubachiSquare's authored Visage heads and anatomical hand scans for the phone.
Usage: python tools/portrait_studio.py /path/to/KubachiSquare
UVs use the three colour bytes of the skin mesh only. X forward, Y up, Z to the wearer's right.
"""
import sys,json,gzip,struct
from pathlib import Path
from collections import defaultdict
import numpy as np
from PIL import Image
from mobile_mesh import pack,out

art=Path(sys.argv[1])/'SourceArt'
src=art/'scans'
skin=art/'Facial'
folder=out/'studio'
folder.mkdir(exist_ok=True)
meshes=defaultdict(list)
meta=[]
def unit(v):
    return v/np.maximum(1e-10,np.linalg.norm(v,axis=-1,keepdims=True))
def smooth(a,b,x):
    t=((x-a)/(b-a)).clip(0,1)
    return t*t*(3-2*t)
def normals(p,t):
    n=np.zeros_like(p)
    face=np.cross(p[t[:,1]]-p[t[:,0]],p[t[:,2]]-p[t[:,0]])
    for j in t.T:np.add.at(n,j,face)
    return unit(n)
def refine(p,t,attributes):
    # Vertex-midpoint subdivision and a light relaxation keep the lip edges, knuckles and nails.
    edges=np.vstack((t[:,[0,1]],t[:,[1,2]],t[:,[2,0]]))
    edges,inv=np.unique(np.sort(edges,axis=1),axis=0,return_inverse=True)
    mid=inv.reshape(3,-1)+len(p)
    a,b,c=mid
    p=np.vstack((p,p[edges].mean(1)))
    attributes=np.vstack((attributes,attributes[edges].mean(1)))
    tri=np.array([[t[:,0],a,c],[a,t[:,1],b],[c,b,t[:,2]],[a,b,c]]).transpose(0,2,1).reshape(-1,3)
    return p,tri,attributes
def relax(p,t,amt):
    q=np.zeros_like(p);cnt=np.zeros((len(p),1))
    for i in range(3):
        for other in [(i+1)%3,(i+2)%3]:
            np.add.at(q,t[:,i],p[t[:,other]]);np.add.at(cnt,t[:,i],1)
    return p+amt*(q/np.maximum(cnt,1)-p)
# The two hands use an anatomically separate mesh mirrored about the sagittal plane.
base=[];groups=defaultdict(set);polys=[]
for line in (src/'base.obj').read_text().splitlines():
    if line.startswith('v '):base.append([float(t) for t in line.split()[1:4]])
    if line.startswith('g '):key=line.split()[1]
    if line.startswith('f '):
        face=[int(t.split('/')[0])-1 for t in line.split()[1:]]
        groups[key].update(face)
        if key=='body':
            for j in range(2,len(face)):polys.append([face[0],face[j-1],face[j]])
for index,sex in enumerate(['female','male']):
    points=np.array(base)
    for ln in gzip.open(src/('caucasian-'+sex+'-young.target.gz')):
        k,*v=ln.split();points[int(k)]+=np.array(v,float)
    joint=lambda label:points[list(groups['joint-l-'+label])].mean(0)
    wrist=joint('hand')
    down=unit(joint('finger-3-4')-wrist)
    forward=unit(joint('finger-2-1')-joint('finger-5-1'))
    across=unit(np.cross(down,forward));forward=unit(np.cross(across,down))
    hand=(points-wrist)@np.column_stack((forward,-down,across))
    region=(hand[:,1]<.6)&(hand[:,1]>-2.7)&(abs(hand[:,0])<1)&(abs(hand[:,2])<1)
    sel=np.asarray(polys);sel=sel[region[sel].all(axis=1)]
    keys,inv=np.unique(sel,return_inverse=True);p=hand[keys];t=inv.reshape(-1,3)
    p*=([.176,.198][index]/(-p[:,1].min()))
    # Resting palm faces medially. Curl increases from the index to the little finger.
    thumb=hand[groups['joint-l-finger-1-4'].copy().pop()]
    if thumb[2]>0:p[:,2]*=-1;t=t[:,::-1]
    x,y,z=p.T
    bend=smooth(-.072,-.18,y)
    z-=bend*(.022-.29*x)
    y+=bend**2*(.009-.13*x)
    x+=.004*bend
    p,t,col=refine(p,t,np.ones_like(p))
    for _ in range(2):p=relax(p,t,.31)
    n=normals(p,t)
    if (n[:,2]*p[:,2]).mean()<0:n*=-1;t=t[:,::-1]
    x,y,z=p.T
    c=np.ones_like(p)*[.99,.94,.89]
    c+=smooth(-.1,-.17,y)[:,None]*[.01,-.08,-.065]
    meshes[1+index].append((p,n,255*c,t))
    # Closed running grip. Rotate around the knuckles, then progressively
    # fold the next two phalanges. The thumb rests across the index finger.
    grip=p.copy()
    x,y,z=grip.T
    thumb=smooth(.038,.058,x)*smooth(-.114,-.082,y)
    curl=smooth(-.064,-.14,y)*(1-thumb)
    spread=1-smooth(-.058,-.123,y)*.18
    x*=spread
    z-=.032*curl
    y+=.055*curl**2
    x-=.028*thumb
    z-=.012*thumb
    y-=.006*thumb
    meshes[3+index].append((grip,normals(grip,t),255*c,t))
    print(sex,len(p),p.min(0).round(3),p.max(0).round(3))
buf=(art/'Visage.glb').read_bytes()
end=20+struct.unpack_from('<I',buf,12)[0]
g=json.loads(buf[20:end])
def arr(k):
    a=g['accessors'][k];b=g['bufferViews'][a['bufferView']]
    width={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}[a['type']]
    return np.frombuffer(buf,{5126:'<f4',5125:'<u4',5123:'<u2',5121:'u1'}[a['componentType']],a['count']*width,
        end+8+b.get('byteOffset',0)+a.get('byteOffset',0)).reshape(-1,width).copy()
heads=[16,15,8,1,12,0]
raw=[]
for i,number in enumerate(heads):
    female=i in (0,1,3)
    obj=next(n for n in g['nodes'] if n['name']=='Citizen%02d'%number)
    for primitive in g['meshes'][obj['mesh']]['primitives']:
        mat=g['materials'][primitive['material']]['name']
        a=primitive['attributes'];p=arr(a['POSITION']);n=arr(a['NORMAL'])
        t=arr(primitive['indices']).reshape(-1,3).astype('i4')
        c=arr(a['COLOR_0'])[:,:3].astype(float)
        if c.max()>3:c/=65535
        c*=255.
        x,y,z=p.T
        if mat.startswith('Complexion'):
            # Preserve original UV seams, never stretch a flat photograph over the face.
            uv=arr(a['TEXCOORD_0'])
            if i==1:mat='ComplexionMatureFemale'
            tex=Image.open(skin/(mat+'.png')).convert('RGB')
            tex.thumbnail((960,960),Image.Resampling.LANCZOS)
            tex.save(folder/(mat+'.webp'),quality=93)
            meta.append(mat)
            if female:
                jaw=smooth(-.022,-.096,y)*smooth(.0,.065,x)
                z*=1-[.177,.126,0,.192][i]*jaw
                x-=jaw*.007
                nose=smooth(.089,.117,x)*np.exp(-((y+.031)/.036)**2)
                x-=nose*[.010,.006,.0,.009][i]
                lips=np.exp(-((y+.068)/.011)**2)*np.exp(-(z/.022)**2)
                x+=.004*lips*smooth(.056,.08,x)
                y+=smooth(.053,.075,x)*smooth(.007,.026,abs(z))*.0034*np.exp(-((y+.067)/.017)**2)
                x+=np.exp(-((abs(z)-.044)/.017)**2-((y+.027)/.022)**2)*.004
            else:
                z*=1+smooth(-.035,-.085,y)*smooth(.004,.06,x)*[0,0,.05,0,.02,.035][i]
            # Blend the open neck seam into the moving collar. Leave the jaw free.
            throat=smooth(-.072,-.118,y)*smooth(.071,.012,x)
            z*=1-.72*throat
            x-=(x+.014)*.77*throat
            crown=smooth(.047,.08,y)
            x-=.007*crown
            z*=1-.075*crown
            y-=.014*smooth(.064,.115,y)
            # Relax broad planes while retaining the carved eyelids and mouth contour.
            weight=(1-smooth(.054,.069,x)*np.exp(-((y+.001)/.009)**2))[:,None]*.29
            p=relax(p,t,weight)
            p,t,uv=refine(p,t,uv)
            p=relax(p,t,.31)
            n=normals(p,t)
            # Combine normal information across UV splits.
            code=np.round(p*1800).astype('i4')
            _,key=np.unique(code,axis=0,return_inverse=True);key=key.ravel()
            N=np.zeros_like(n);np.add.at(N,key,n);n=unit(N[key])
            U,V=np.rint(uv*4095).clip(0,4095).astype('u4').T
            c=np.column_stack((U>>4,V>>4,(U&15)*16+(V&15)))
            k=100+i;raw.append(k)
        elif mat=='Strands':
            # No stubble ribbons protruding through the lip contour or eyelashes.
            keep=((y>-.032)|(x<.02))&(x<.099)
            t=t[keep[t].all(1)]
            scalp=smooth(.027,.097,y)
            y+=scalp*(.012+(.013 if not female else .001)*smooth(.07,-.025,x))
            x-=scalp*.004
            z*=1+.052*scalp
            if female:
                brow=smooth(.006,.014,y)*smooth(.032,.021,y)*smooth(.06,.073,x)
                y+=brow*(.0015+.002*np.exp(-((abs(z)-.04)/.012)**2))
                x+=.001*brow
            brow=smooth(.006,.012,y)*smooth(.041,.025,y)*smooth(.048,.073,x)
            c=c*.89+brow[:,None]*np.array([19,13,9])
            x-=.00072*brow
            if i==4:c+=np.array([4,4,6])
            k=110+i
        elif mat in ('Porcelain','Chrome','Lights'):
            k=120+i
            if mat=='Lights':c[:]=[255,253,249]
            elif mat=='Porcelain':c=c*1.18+np.array([6,4,3])
        else:continue
        # Apply the same anatomical variation to skin, cornea, brow and hair.
        # Keeping these transforms in sync prevents exposed eye rims.
        x,y,z=p.T
        u=np.abs(z)
        area=np.exp(-((u-.030)/.022)**4)*smooth(.034,.061,x)
        lid=area*np.exp(-((y+.0007)/.011)**2)
        y+=lid*(y+.0007)*[.355,.21,.175,.29,.088,.184][i]
        y+=area*np.exp(-(y/.021)**2)*[.002,.0004,0,.0011,-.001,.0004][i]*(u-.031)/.014
        z+=area*np.sign(z)*np.exp(-(y/.024)**2)*[.0007,-.0005,.0002,.0016,.0014,-.0008][i]
        z*= [1.018,1.063,.99,.964,1.067,.977][i]
        y*= [1.,.974,1.,1.036,1.008,1.014][i]
        if female:
            # Different lip widths, cheek fullness and brow heights.
            mouth=smooth(.047,.074,x)*np.exp(-((y+.066)/.019)**2)
            z*=1+[.048,-.021,0,.11][i]*mouth
            x+=smooth(.019,.049,x)*np.exp(-((u-.038)/.02)**2-((y+.035)/.022)**2)*[0,.004,0,-.003][i]
            y+=area*np.exp(-((y-.019)/.008)**2)*[.0012,-.0003,0,.0015][i]
        else:
            squash=smooth(.036,.115,y)
            y-=squash*[0,0,.011,0,.024,.004][i]
        # Change the resting mouth and philtrum, keeping a continuous
        # vermilion border when the real-time expression moves the corners.
        lip_mask=smooth(.049,.074,x)*np.exp(-((y+.067)/.016)**2)
        corner=smooth(.002,.022,u)
        y-=lip_mask*corner*[.0044,.0022,.0036,.0058,.0014,.0021][i]
        y+=(y+.067)*lip_mask*[.168,.081,-.118,.077,-.082,.04][i]
        z*=1+lip_mask*[.068,.115,-.043,-.072,.026,-.069][i]
        x+=.0015*lip_mask*(1-corner)
        # Individual profiles and hairlines. Blend adjustments back into
        # the temples before meeting the ear and the neck.
        plane=smooth(.029,.075,x)
        jaw=smooth(-.025,-.086,y)*smooth(-.133,-.103,y)
        z*=1+jaw*[.045,.094,.049,.048,.039,-.05][i]
        chin=np.exp(-((y+.098)/.015)**2)*plane
        x+=chin*[-.003,.002,.005,-.002,.002,-.002][i]
        y+=chin*[.002,-.002,.004,-.001,.002,.004][i]
        nose=np.exp(-((y+.035)/.026)**2-(z/.018)**2)*smooth(.081,.105,x)
        x+=nose*[-.003,.002,.006,.005,-.005,-.001][i]
        z*=1+nose*[-.032,.104,-.045,-.085,.16,.068][i]
        y+=nose*[.0015,-.002,-.002,.001,0,.001][i]
        brow=area*np.exp(-((y-.018)/.007)**2)
        y+=brow*[.0005,-.0012,-.001,.0015,.001,-.0014][i]*(u-.036)/.012
        if mat=='Strands':
            hair=smooth(.027,.068,y)
            x+=.004*hair*np.sin(31*z)*[.7,.5,1,.3,.1,-.9][i]
            y+=hair*np.sin(32*z)*[.003,-.004,-.002,.005,.0,.004][i]
            if i==1:
                c=c*[1.15,1.12,1.065]
                y-=hair*.005
            if i==3:
                c=c*[.7,.73,.74]
                x+=.004*hair
            if i==5:
                c=c*[.72,.74,.76]
                y-=.008*hair
        meshes[k].append((p,n,c,t))
print(meta)
pack('people',meshes,raw_color=raw)
