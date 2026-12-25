"""Rebuild the material spans and animated instrument meshes in coachwork.js.
Usage from work/game: python tools/coachwork.py <path-to-KubachiSquare>.
The static auto packs retain their original vertex ordering; use exactly
the same GLBs as export_highland.py. Requires NumPy.
"""
from pathlib import Path
import sys,struct,json,base64,zlib
import numpy as np

art=Path(sys.argv[1])/'SourceArt'
mat=['Enamel','Charcoal','Chrome','Mirror','GlassLamp','Tinted','Coachwork','Dials','Optics','Filaments','Rubber']
layout={}
def parse(f):
    data=(art/(f+'.glb')).read_bytes()
    end=20+struct.unpack_from('<I',data,12)[0]
    g=json.loads(data[20:end])
    def arr(i):
        a=g['accessors'][i];v=g['bufferViews'][a['bufferView']]
        n=a['count'];w=dict(SCALAR=1,VEC3=3,VEC4=4)[a['type']]
        return np.frombuffer(data,{5126:'<f4',5125:'<u4',5123:'<u2',5121:'u1'}[a['componentType']],n*w,
             end+8+v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(n,w)
    for node in g['nodes']:
        key=node['name'];spans=[];details=[]
        for p in g['meshes'][node['mesh']]['primitives']:
            a=p['attributes'];v=arr(a['POSITION']);ix=arr(p['indices']).reshape(-1)
            m=mat.index(g['materials'][p['material']]['name'])
            spans.extend([m,len(v),len(ix)])
            if key.endswith('Steer') or key=='DialPin':
                c=arr(a['COLOR_0'])[:,:3].astype('f')
                if c.max()>255:c/=65535
                details.append((m,v,arr(a['NORMAL']),c,ix))
        layout[key]=(spans,details)
parse('Tour');parse('Polish');parse('Linings')
garage=json.loads((art/'garage.json').read_bytes())
table=[]
for name,*_ in garage:
    table.append([layout[name][0]+layout[name+'Liner'][0],layout[name+'Rim'][0]])
# All ten authentic steering wheel meshes, compressed as one small stream
# because many individual parts share the same geometry.
stream=bytearray()
unique={};shared=[]
for key in [row[0]+'Steer' for row in garage]+['DialPin']:
    start=len(stream)
    parts=layout[key][1];n=sum(len(p) for _,p,*_ in parts);length=sum(len(t) for *_,t in parts)
    stream+=struct.pack('<HH',n,length)
    vertices=np.empty((n,13),'u1')
    tris=[];a=0
    for m,v,normal,c,t in parts:
        b=a+len(v);dst=vertices[a:b]
        dst[:,:6]=np.rint(v*1e5).astype('<i2').view('u1').reshape(-1,6)
        dst[:,6:9]=np.rint(normal*127).astype('i1')
        dst[:,9:12]=np.rint(np.sqrt(c.clip(0,1))*255).astype('u1')
        dst[:,12]=m;tris.append(t.astype('<u2')+a);a=b
    idx=np.concatenate(tris).astype('<u2')
    idx[1:]-=idx[:-1]
    stream+=vertices.T.tobytes()+idx.view('u1').reshape(-1,2).T.tobytes()
    chunk=bytes(stream[start:])
    if chunk in unique:del stream[start:]
    shared.append(unique.setdefault(chunk,len(unique)))
payload=base64.b64encode(zlib.compress(stream,9)[2:-4]).decode()
source=Path('js/village/coachwork.js')
s=source.read_text(encoding='utf8')
# tools/uaz469.cjs owns the soft top, wheels, patrol body and steering mesh.
table[7]=json.loads(s.split('const spans=',1)[1].split(';',1)[0])[7]
s=s[:s.index('  // GENERATED')]+('  // GENERATED from Tour, Polish, Linings. See tools/coachwork.py.\n'
  +'  const spans='+json.dumps(table,separators=(',',':'))+';\n'
  +'  const dashboardIndex='+json.dumps(shared,separators=(',',':'))+';\n'
  +"  const instruments='"+payload+"';\n")+s[s.index('  // END GENERATED'):]
source.write_text(s,encoding='utf8')
print('instrument stream',len(payload),'JS bytes')
