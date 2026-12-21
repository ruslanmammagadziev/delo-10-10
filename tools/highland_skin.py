"""Bake UE's separate complexion texture into the tint on mobile meshes."""
import numpy as np
from PIL import Image
from functools import lru_cache
@lru_cache(4)
def load(path):
    with Image.open(path) as img:
        return np.asarray(img.convert('RGB'),dtype='f')/255
def complexion(art,g,primitive,arr,color):
    material=g['materials'][primitive['material']]['name']
    if not material.startswith('Complexion'):return color
    tex=load(art/'Facial'/(material+'.png'))
    h,w=tex.shape[:2]
    uv=arr(primitive['attributes']['TEXCOORD_0'])
    diffuse=tex[(uv[:,1]*h).astype(int).clip(0,h-1),(uv[:,0]*w).astype(int).clip(0,w-1)]
    return color*np.maximum(.038,diffuse**2.05)
