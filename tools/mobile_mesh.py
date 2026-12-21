from pathlib import Path
import struct,gzip
import numpy as np
out=Path('site/highland')
out.mkdir(parents=True,exist_ok=True)
def pack(name,parts,extra=b'',raw_color=()):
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
        bytes12[:,9:12]=col if i in raw_color else np.rint(np.sqrt(col.clip(0,255)/255)*255).astype('u1')
        idx=t.astype('<u4' if n>65535 else '<u2')
        idx[1:]-=idx[:-1]
        payload+=struct.pack('<4I',i,n,len(t),scale)+bytes12.T.tobytes()+idx.view('u1').reshape(len(idx),-1).T.tobytes()
    payload+=bytes(16)+extra
    (out/(name+'.kz')).write_bytes(gzip.compress(bytes(payload),compresslevel=5,mtime=0))
