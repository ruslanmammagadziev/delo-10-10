"""Rebuild the geography from an OSM API map extract and a Skadi height tile.
python tools/kubachi_geo.py full.osm N42E047.hgt.gz
Use the bounds in docs/kubachi-map.md. Only public geometry and street names are exported.
"""
from pathlib import Path
from array import array
import gzip, sys, json, math
import xml.etree.ElementTree as ET

lon, lat = 47.6018977, 42.0868136
phi = math.radians(lat)
n = 1 - .00669437999 * math.sin(phi)**2
dx = math.pi / 180 * 6378137 * math.cos(phi) / math.sqrt(n)
dz = math.pi / 180 * 6378137 * (1-.00669437999) / n**1.5
root = ET.parse(sys.argv[1]).getroot()
nodes = {a.get('id'): [round((float(a.get('lon'))-lon)*dx,1),round((lat-float(a.get('lat')))*dz,1)] for a in root.findall('node')}
houses, roads, areas = [], [], {}
bounds = (-2100,-2100,1300,1100)
for a in root.findall('way'):
    tags = {t.get('k'): t.get('v') for t in a.findall('tag')}
    way = int(a.get('id'))
    path = [nodes[t.get('ref')] for t in a.findall('nd')]
    if 'building' in tags:
        if path[0] == path[-1]: path.pop()
        if len(path) < 3: continue
        houses.append([way, int(tags.get('building:levels',0)),tags['building']=='garage',sum(path,[])])
    elif 'highway' in tags:
        line = []
        for x,z in path+[(-9999,-9999)]:
            if bounds[0]<=x<=bounds[2] and bounds[1]<=z<=bounds[3]:
                if not line or [x,z]!=line[-2:]: line.extend([x,z])
            else:
                if len(line)>=4: roads.append([way,tags['highway'],tags.get('name',''),line])
                line=[]
    elif tags.get('amenity') in ['school','kindergarten'] or tags.get('landuse') in ['cemetery','forest'] or tags.get('natural')=='wood':
        areas[way]=[tags.get('amenity') or tags.get('landuse') or 'wood',sum(path,[])]
assert len(houses)>1400 and len(roads)>160
grid=array('h',gzip.open(sys.argv[2],'rb').read())
if sys.byteorder=='little':grid.byteswap()
assert len(grid)==3601**2
col,row=round((lon-47)*3600),round((43-lat)*3600)
def heights(radius,step):
    return [grid[3601*j+i] for j in range(row-radius,row+radius+1,step) for i in range(col-radius,col+radius+1,step)]
values=heights(110,1)
assert min(values)>0
meta={'lon':lon,'lat':lat,'dx':dx,'dz':dz,'col':col,'row':row,'bounds':bounds}
data=dict(meta,roads=roads,houses=houses,areas=areas,dem=values,horizon=heights(300,5))
out=Path(__file__).resolve().parents[1]/'js/village/geodata.js'
out.write_text('// Geometry © OpenStreetMap contributors, ODbL 1.0. Heights © Mapzen, AWS Terrain Tiles. See docs/kubachi-map.md.\nwindow.KubachiGeoData='+json.dumps(data,ensure_ascii=False,separators=(',',':'))+';\n',encoding='utf8')
print(len(houses),len(roads),len(areas),sum(len(w[3]) for w in roads)//2,meta)
