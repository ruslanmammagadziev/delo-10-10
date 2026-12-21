"""Build the player's joint-direction tracks from CC0 Quaternius/KinemIQ clips.
python tools/gait.py /path/to/KubachiSquare/SourceArt/LocomotionCC0.zip
Source archive https://github.com/Kinemiq/free-game-animations/releases/download/v1.0/KinemIQ_Free_Animations_CC0_GLB.zip
"""
import math,json,struct,sys,zipfile
from pathlib import Path
import numpy as np
from scipy.spatial.transform import Rotation,Slerp
from scipy.interpolate import CubicSpline
source=zipfile.ZipFile(sys.argv[1])
def sample(name):
    buf=source.read('GLB/'+name+'.glb')
    start=20+struct.unpack_from('<I',buf,12)[0]
    model=json.loads(buf[20:start])
    def data(idx):
        a=model['accessors'][idx];b=model['bufferViews'][a['bufferView']]
        size={'VEC4':4,'VEC3':3,'SCALAR':1}[a['type']]
        assert a['componentType']==5126
        return np.frombuffer(buf,dtype='<f4',count=a['count']*size,offset=start+8+a.get('byteOffset',0)+b.get('byteOffset',0)).reshape(-1,size)
    motion=model['animations'][0]
    tracks={}
    duration=0
    for channel in motion['channels']:
        target=channel['target']
        link=motion['samplers'][channel['sampler']]
        t=data(link['input']).ravel();v=data(link['output'])
        duration=max(duration,t[-1])
        tracks[(target['node'],target['path'])]=(t,v)
    num=int(round(30*duration))+1;time=np.linspace(0,duration,num)
    world={}
    def descend(k,parent,orientation):
        node=model['nodes'][k]
        def read(attr,default):
            if (k,attr) not in tracks:return np.tile(node.get(attr,default),(num,1))
            times,values=tracks[k,attr]
            if len(values)==1:return np.tile(values,(num,1))
            ts=time.clip(times[0],times[-1])
            if attr=='rotation':return Slerp(times,Rotation.from_quat(values))(ts).as_quat()
            return CubicSpline(times,values)(ts)
        rotation=orientation*Rotation.from_quat(read('rotation',[0,0,0,1]))
        vector=parent+orientation.apply(read('translation',[0,0,0]))
        world[node['name']]=vector
        for j in node.get('children',[]):descend(j,vector,rotation)
    for idx in model['scenes'][0]['nodes']:descend(idx,np.zeros((num,3)),Rotation.identity(num))
    return world,time

# Use a pelvis-centred frame with X forward, Y up and Z to the right.
# Preserve real differences between the two contact phases.
def loop(key):
    world,t=sample(key)
    P=world['pelvis']
    def unit(v):return v/np.maximum(np.linalg.norm(v,axis=1)[:,None],1e-7)
    side=unit(world['upperarm_l']-world['upperarm_r'])
    torso=unit(world['neck_01']-P)
    forward=np.arctan2(torso[:,2],torso[:,1])
    tracks=[P[:,1]-np.median(P[:,1]),P[:,0]-np.linspace(P[0,0],P[-1,0],len(P)),
        forward, np.arctan2(side[:,2],side[:,0]), np.arctan2(side[:,1],side[:,0])]
    for k in ['_l','_r']:
        def limb(a,b):
            d=unit(world[b+k]-world[a+k])
            return np.arctan2(d[:,2],-d[:,1]),np.arcsin(d[:,0].clip(-.95,.95))
        az,ax=limb('upperarm','lowerarm');bz,bx=limb('lowerarm','hand')
        toe=world['ball'+k]-world['foot'+k]
        sole=np.arctan2(toe[:,1],toe[:,2])
        foot=world['foot'+k]
        tracks.extend([az,ax,bz,bx,(foot-P)[:,2],foot[:,1]-.1,sole+.445,(foot-P)[:,0]])
    tracks=np.unwrap(np.array(tracks),axis=1)
    # Consistent endpoints, including clips with root travel.
    tracks[:,-1]=tracks[:,0]
    return CubicSpline(t/t[-1],tracks.T,bc_type='periodic')(np.arange(48)/48)
walk=loop('Walk_forwards')
jog=loop('Run_jog_forwards')
sprint=loop('Run_sprint')
fast=.22*jog+.78*sprint
out=Path('js/village/gait.js')
with out.open('w',encoding='utf8') as f:
    f.write('// Derived from the CC0 Quaternius/KinemIQ cycles. Rebuild with tools/gait.py.\n')
    f.write('window.KubachiGait=[\n')
    for clip in [walk,fast]:
        assert np.all(np.isfinite(clip))
        print('range',clip.min(axis=0).round(2),clip.max(axis=0).round(2))
        f.write('  [\n')
        for row in clip:f.write('    '+json.dumps(np.rint(row*10000).astype(int).tolist(),separators=(',',':'))+',\n')
        f.write('  ],\n')
    f.write('];\n')
