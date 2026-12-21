"""Bake one continuous camera-independent head shell for each distant wedding guest.
The cylindrical parameterization preserves the profile and can share an instanced draw.
"""
import numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt,gaussian_filter,map_coordinates

def bake(meshes,folder,meta,index):
    W,H=512,224
    rgb=np.zeros((H,W,3))
    depth=np.zeros((H,W))
    lo=-.119
    hi=np.quantile(meshes[110+index][0][0][:,1],.999)
    for part in (100,120,110):
        p,n,c,t=meshes[part+index][0]
        if part==100:
            uv=np.column_stack((c[:,0]*16+np.floor(c[:,2]/16),c[:,1]*16+c[:,2]%16))/4095
            photo=np.array(Image.open(folder/(meta[index]+'.webp')).convert('RGB'))
            colors=photo[(uv[:,1]*(photo.shape[0]-1)).astype(int),(uv[:,0]*(photo.shape[1]-1)).astype(int)].astype(float)
            x,y,z=p.T
            cheek=np.clip((-y-.022- np.maximum(.065-np.abs(z),0)*.67)/.026,0,1)
            beard=cheek*np.clip((x+.009)/.07,0,1)*np.clip((np.abs(z)-.008)/.023,0,1)
            colors*=1-beard[:,None]*[0,0,.38,0,.56,.06][index]
            colors*=1-.16*np.clip((y-.035)/.047,0,1)[:,None]
            colors*=1-.11*np.exp(-((abs(z)-.03)/.021)**2-((y-.005)/.011)**2)[:,None]
        elif part==110:
            colors=np.clip(c,0,255)*.91
        else:
            dist=np.linalg.norm((c[:,:2]/255-.5)*4.73,axis=1)
            colors=np.array([68,42,27])+np.array([143,152,144])*np.clip((dist-.8)/.3,0,1)[:,None]
        # Sample the outermost surfaces of the high-resolution head. The
        # scalp, eyelids and eyebrow ribbons are baked together at this LOD.
        for s in range(6):
            for q in range(6-s):
                w=np.array([s,q,5-s-q])*.2
                P=np.einsum('ijk,j->ik',p[t],w)
                col=np.einsum('ijk,j->ik',colors[t],w)
                x,y,z=P.T
                a=np.arctan2(z,x+.008)
                u=np.rint((a/(2*np.pi)+.5)*W).astype(int)%W
                v=np.rint((y-lo)*(H-1)/(hi-lo)).astype(int)
                r=np.hypot(x+.008,z)
                k=(v>=0)&(v<H)
                u,v,r,col=u[k],v[k],r[k],col[k]
                np.maximum.at(depth,(v,u),r)
                win=r>=depth[v,u]
                rgb[v[win],u[win]]=col[win]
    missing=depth==0
    nearest=distance_transform_edt(missing,return_distances=False,return_indices=True)
    depth=depth[tuple(nearest)];rgb=rgb[tuple(nearest)]
    depth=gaussian_filter(depth,2.3,mode=('nearest','wrap'))
    rgb=gaussian_filter(rgb,(.78,.78,0),mode=('nearest','wrap','nearest'))
    rgb*=1-.25*np.clip((np.arange(H)[:,None,None]-198)/26,0,1)
    Image.fromarray(np.clip(np.rint(rgb),0,255).astype('uint8')).save(folder/('Crowd%d.webp'%index),quality=90)
    # The cap closes at the crown. The lower edge remains inside the collar.
    M,N=30,24
    U,V=np.meshgrid(np.linspace(0,1,M+1),np.linspace(0,1,N+1))
    A=(U-.5)*2*np.pi
    X=map_coordinates(depth,[V*(H-1),U*(W-1)],order=1)
    # Close on a rounded scalp even where individual locks leave a sparse
    # patch of valid radial samples near the top of the cranium.
    apex=np.clip((V-.77)/.23,0,1)
    dome=.079*np.sqrt(np.maximum(0,1-apex**2))
    X=X*(1-apex)+dome*apex
    X[-1]=0
    X*=.72+.28*np.minimum(1,V*8)
    X[:,-1]=X[:,0]
    p=np.stack([X*np.cos(A)-.008,lo+(hi-lo)*V,X*np.sin(A)],axis=2)
    tangent=np.roll(p[:,:M],-1,axis=1)-np.roll(p[:,:M],1,axis=1)
    n=np.cross(np.gradient(p,axis=0),np.concatenate([tangent,tangent[:,:1]],axis=1))
    n[-1]=[0,1,0]
    n/=np.maximum(np.linalg.norm(n,axis=-1,keepdims=True),1e-10)
    a=(np.arange(N)[:,None]*(M+1)+np.arange(M)).ravel()
    b,c,d=a+1,a+M+1,a+M+2
    tri=np.column_stack([a,c,b,b,c,d]).reshape(-1,3)
    uv=np.rint(np.stack([U,V,np.zeros_like(U)],axis=2).reshape(-1,3)*255)
    meshes[130+index].append((p.reshape(-1,3),n.reshape(-1,3),uv,tri))
