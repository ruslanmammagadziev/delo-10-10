"""Face shape recipes for KubachiSquare's MakeHuman mesh.

MakeHuman target assets (CC0): github.com/makehumancommunity/mpfb2,
LICENSE.ASSETS.md. Keep the target deltas with the other MakeHuman sources.
To populate the asset directory, run python tools/face_profiles.py /path/to/KubachiSquare.
"""
import gzip
import sys
from pathlib import Path
from collections import defaultdict
import numpy as np
from scipy.spatial import cKDTree

# Values blend a named shape into a neutral rest pose, before subdivision.
profiles = (
    {'head-oval':.39, 'cheek-bones-incr':.33, 'cheek-volume-incr':.23,
     'nose-scale-depth-decr':.24, 'nose-point-up':.17, 'nose-curve-concave':.21,
     'mouth-upperlip-volume-incr':.32, 'mouth-cupidsbow-incr':.28, 'mouth-dimples-in':.28,
     'chin-width-decr':.19,'eye-corner2-up':.15},
    {'head-round':.305,'head-fat-incr':.06, 'cheek-volume-incr':.245,
     'chin-height-decr':.26,'nose-base-down':.23,'nose-nostrils-width-incr':.25,
     'mouth-laugh-lines-in':.27,'mouth-scale-horiz-incr':.22,'mouth-upperlip-height-incr':.19,
     'eye-bag-incr':.19,'eye-corner2-down':.12},
    {'head-rectangular':.47, 'chin-width-incr':.37, 'chin-prominent-incr':.22,
     'nose-curve-convex':.29, 'nose-hump-incr':.26, 'cheek-bones-incr':.37,
     'mouth-lowerlip-volume-incr':.12,'mouth-scale-horiz-incr':.21, 'eye-eyefold-down':.22},
    {'head-diamond':.38, 'cheek-bones-incr':.51, 'cheek-trans-up':.26, 'chin-bones-decr':.27,
     'nose-point-width-decr':.21, 'nose-base-up':.15,'nose-curve-convex':.15,
     'mouth-cupidsbow-incr':.3, 'mouth-lowerlip-volume-incr':.31,'eye-eyefold-up':.3},
    {'head-square':.31,'head-fat-incr':.099,'cheek-volume-incr':.212,'chin-width-incr':.23,
     'nose-nostrils-width-incr':.42,'nose-point-down':.27,'mouth-laugh-lines-in':.52,
     'mouth-angles-down':.115,'eye-bag-incr':.28},
    {'head-triangular':.36,'cheek-bones-decr':.25,'cheek-volume-decr':.15,
     'chin-height-incr':.31,'nose-nostrils-width-decr':.25,'nose-point-up':.13,
     'mouth-upperlip-volume-incr':.28,'mouth-scale-horiz-decr':.14,'eye-corner2-down':.14},
)

def files(name):
    prefix=name.split('-')[0]
    if prefix in ('cheek','eye'):
        for side in ['l','r']:
            yield ('eyes' if prefix=='eye' else prefix,side+'-'+name+'.target.gz')
    else:yield (prefix,name+'.target.gz')

def apply(points,path,strength):
    with gzip.open(path) as f:
        a=np.loadtxt(f,dtype=float)
    points[a[:,0].astype(int)]+=strength*a[:,1:]

def reference(src):
    base=[];members=defaultdict(set)
    for line in (src/'base.obj').read_text().splitlines():
        if line.startswith('v '):base.append([float(x) for x in line.split()[1:4]])
        if line.startswith('g '):group=line.split()[1]
        if line.startswith('f '):members[group].update(int(x.split('/')[0])-1 for x in line.split()[1:])
    neutral=np.array(base)
    def transform(index,number):
        pts=neutral.copy()
        female=index in (0,1,3)
        sex='female' if female else 'male'
        old=[.055,.19,.19,.31,.46,.32][index]
        for age,amount in [('young',1-old),('old',old)]:
            apply(pts,src/f'caucasian-{sex}-{age}.target.gz',amount)
        eye=pts[list(members['joint-l-eye'])].mean(0)
        ids=np.asarray(sorted(members['body']))
        ids=ids[pts[ids,1]>eye[1]-1.65]
        scale=np.array([1,1+.043*np.cos(17*number),1.016+.036*np.sin(number*3.79)])*.106
        xyz=(pts[ids][:,[2,1,0]]-np.array([eye[2]-.598,eye[1],0]))*scale
        delta=np.zeros_like(pts)
        for name,strength in profiles[index].items():
            for _,filename in files(name):apply(delta,src/'portrait'/filename,strength)
        shift=delta[ids][:,[2,1,0]]*scale
        # Keep the lower neck and crown attachment fixed when the face changes.
        shift*=np.clip((xyz[:,1:2]+.15)/.062,0,1)*np.clip((.093-xyz[:,1:2])/.052,0,1)
        tree=cKDTree(xyz)
        def deform(p):
            d,j=tree.query(p,k=6)
            w=1/(d*d+.000002)
            w/=w.sum(axis=1,keepdims=True)
            taper=np.clip((.028-d[:,0])/.017,0,1)
            p+=np.sum(shift[j]*w[:,:,None],axis=1)*taper[:,None]
        return deform
    return transform

if __name__=='__main__':
    import urllib.request
    art=Path(sys.argv[1])/'SourceArt'/'scans'/'portrait'
    art.mkdir(exist_ok=True)
    base='https://raw.githubusercontent.com/makehumancommunity/mpfb2/master/src/mpfb/data/targets/'
    for group in profiles:
        for key in group:
            for folder,filename in files(key):
                if not (art/filename).exists():
                    raw=urllib.request.urlopen(base+folder+'/'+filename,timeout=25).read()
                    gzip.decompress(raw)
                    (art/filename).write_bytes(raw)
