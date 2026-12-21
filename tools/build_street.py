"""Blender 5.x -b --factory-startup --python tools/build_street.py -- OUTPUT_DIR
Regenerates art/kubachi/street.bin and an editable object library in OUTPUT_DIR.
Design coordinates are (right, towards the street, up), in metres.
"""
import bpy
from mathutils import Vector
from math import sin, cos, pi, tau
from pathlib import Path
import sys, random, struct

if not bpy.app.background:
    raise RuntimeError("Run this script in a separate Blender background process.")
out = Path(sys.argv[sys.argv.index('--')+1]).resolve()
out.mkdir(parents=True, exist_ok=True)
random.seed(811)
pick = random.choice
rand = random.uniform
bpy.ops.wm.read_factory_settings(use_empty=True)
mat = bpy.data.materials.new("Pigments · Kubachi")
mat.use_nodes = True
paint = mat.node_tree.nodes.new("ShaderNodeVertexColor")
paint.layer_name = "Pigment"
surface = mat.node_tree.nodes.get("Principled BSDF")
surface.inputs["Roughness"].default_value = .77
mat.node_tree.links.new(paint.outputs["Color"],surface.inputs["Base Color"])
ink,brass,wood,honey = 0x323438,0xc38d49,0x573728,0xb9753f
cream,red,teal,leaf = 0xffe3ac,0xb33b25,0x287b78,0x668039
models = []

class Form:
    def __init__(self,name,place):
        self.name=name
        self.place=place
        self.verts=[]
        self.faces=[]
        self.colors=[]
        self.rounded=[]
    def v(self,p,c):
        x,y,h=p
        self.verts.append((x,-y,h))
        self.colors.append(c)
        return len(self.verts)-1
    def face(self,vs,smooth=False):
        self.faces.append(tuple(reversed(vs)))
        self.rounded.append(smooth)
    def rings(self,loops,shade,smooth=False,cap=True):
        ids=[[self.v(p,shade) for p in ring] for ring in loops]
        if cap:self.face(ids[0][::-1])
        for a,b in zip(ids,ids[1:]):
            for i in range(len(a)):
                self.face((a[i-1],a[i],b[i],b[i-1]),smooth)
        if cap:self.face(ids[-1])
    def box(self,x,y,z,w,d,h,c,bevel=0,angle=0):
        X,Y=w/2,d/2
        b=min(bevel,X*.65,Y*.65)
        ring=[(-X,-Y),(X,-Y),(X,Y),(-X,Y)] if not b else [
            (-X+b,-Y),(X-b,-Y),(X,-Y+b),(X,Y-b),(X-b,Y),(-X+b,Y),(-X,Y-b),(-X,-Y+b)]
        self.rings([[(x+u*cos(angle)-v*sin(angle),y+u*sin(angle)+v*cos(angle),Z)
                     for u,v in ring] for Z in (z-h/2,z+h/2)],c)
    def turn(self,x,y,profile,c,n=12,smooth=True):
        self.rings([[(x+cos(tau*i/n)*r,y+sin(tau*i/n)*r,h) for i in range(n)]
                    for h,r in profile],c,smooth)
    def rod(self,a,b,r,c,r2=None,n=7):
        a,b=Vector(a),Vector(b)
        k=(b-a).normalized()
        u=k.orthogonal().normalized()
        v=k.cross(u)
        self.rings([[p+R*(u*cos(i*tau/n)+v*sin(i*tau/n)) for i in range(n)]
                    for p,R in [(a,r),(b,r2 or r)]],c,True)
    def ball(self,x,y,z,r,c,n=7,h=1):
        self.turn(x,y,[(z+h*r*H,r*R) for H,R in [(-.88,.43),(-.32,.96),(.44,.91),(.89,.41)]],c,n)
    def curve(self,path,r,c):
        for a,b in zip(path,path[1:]):self.rod(a,b,r,c,n=6)
    def finish(self):
        mesh=bpy.data.meshes.new(self.name)
        mesh.from_pydata(self.verts,[],self.faces)
        if mesh.validate():raise ValueError('Invalid '+self.name)
        mesh.update()
        attr=mesh.color_attributes.new(name='Pigment',type='BYTE_COLOR',domain='POINT')
        for i,c in enumerate(self.colors):
            attr.data[i].color_srgb=(*(float((c>>s)&255)/255 for s in (16,8,0)),1)
        for p,s in zip(mesh.polygons,self.rounded):p.use_smooth=s
        mesh.materials.append(mat)
        obj=bpy.data.objects.new(self.name,mesh)
        bpy.context.collection.objects.link(obj)
        obj.location=self.place
        models.append((obj,self.colors))

def flowers(f,x,y,z,r):
    f.turn(x,y,[(z,r*.52),(z+.07,r*.65),(z+r*1.15,r),(z+r*1.32,r*.93)],0xad542e)
    f.turn(x,y,[(z+r*1.14,r*1.06),(z+r*1.33,r*1.06)],0xe59a55)
    f.turn(x,y,[(z+r*1.34,r*.85),(z+r*1.37,r*.86)],wood)
    for i in range(27):
        a=i*2.4
        w=rand(.66,1.65)*r
        h=z+rand(1.6,3.25)*r
        stem=(x+cos(a)*w,y+sin(a)*w,h)
        f.rod((x,y,z+1.25*r),stem,r*.19,pick([leaf,0x395835,0x77872d,0x93a63b]),.008,4)
        if i%2==0:f.ball(*stem,r*.244,pick([0xff7064,0xe44035,0xc62241,cream]),5,.8)

# Striped, curved canvas. A separate valance follows every scallop.
def canvas(f,w,back,front,top,drop,n):
    for s in range(n):
        def point(i,j):
            t=j/6
            return ((s+i/4-n/2)*w/n,back+(front-back)*t,
                    top-drop*t-.109*sin(t*pi)-.036*sin(pi*i/4))
        c=teal if s%2==0 else cream
        grid=[[f.v(point(i,j),c) for i in range(5)] for j in range(7)]
        for a,b in zip(grid,grid[1:]):
            for i in range(4):f.face((a[i],a[i+1],b[i+1],b[i]),True)
        prev=grid[-1]
        for shift,col in [(.16,c),(.19,brass)]:
            row=[]
            for i in range(5):
                x,y,h=point(i,6)
                row.append(f.v((x,y,h-shift-.072*sin(pi*i/4)),col))
            for i in range(4):f.face((prev[i],prev[i+1],row[i+1],row[i]))
            prev=row

def bazaar():
    f=Form('Bazaar',(0,0,0))
    for x in (-1.85,1.85):
        for y in (-.91,.92):
            h=2.77 if y<0 else 2.43
            f.box(x,y,h*.5-.16,.094,.094,h+.34,wood,.013)
            for z in (.12,.96,h-.17):f.box(x,y,z,.112,.112,.045,brass)
            f.rod((x,y,h-.48),(x-.39*(1 if x>0 else -1),y,h-.02),.046,honey,n=5)
        f.rod((x,-1.16,2.80),(x,1.21,2.35),.052,wood)
    for y,z in [(-.96,2.73),(.92,2.41)]:f.box(0,y,z,3.94,.095,.105,wood)
    canvas(f,4.26,-1.19,1.24,2.93,.48,15)
    f.box(0,.31,.42,3.69,1.12,.90,wood,.035)
    for i in range(26):
        f.box((i-12.5)*.14,.883,.47,.134,.055,.73,pick([0x94613a,0x79442a,0x9d6237,0x6e422c]))
    for z in (.081,.83):f.box(0,.923,z,3.78,.09,.108,honey)
    f.box(0,.32,.92,3.84,1.34,.108,0xb07543,.045)
    for i in range(4):
        x=(i-1.5)*.90
        f.box(x,.412,1.01,.868,.91,.082,wood)
        for side in [-1,1]:
            for h in (1.05,1.148):
                f.box(x,.41+side*.43,h,.85,.033,.078,0xcb904d)
                f.box(x+side*.419,.41,h,.041,.88,.078,0xa46a39)
        for j in range(2):
            f.box(x+(-.39 if j==0 else .39),.869,1.09,.051,.043,.245,wood)
    for i in range(10):
        x=(i-4.5)*.34
        y=-.81
        z=2.22+.11*cos(2*i)
        f.rod((x,y,2.73),(x,y,z),.008,wood,n=4)
        for t in range(7):
            f.rod((x+rand(-.061,.061),y,z-.058*t),(x+rand(-.08,.08),y+.07,z-.058*t-.123),
                  .047,pick([red,0xdd5925,0x952a1d,0xeaa12b]),.009,5)
    f.finish()
    f=Form('Fruit',(2.98,0,0))
    for j in range(5):
        for i in range(5):
            x,y=(i-2)*.151+rand(-.014,.014),(j-2)*.149+rand(-.01,.01)
            z=.16-.036*(abs(i-2)+abs(j-2)) +rand(-.011,.013)
            f.ball(x,y,z,.089,pick([0xd53c1e,0xf15727,0xc0331b,0xef4425]),6)
            if (i+j)%2:
                f.rod((x,y,z+.070),(x+.017,y+.019,z+.114),.008,wood,n=4)
                f.rod((x,y,z+.086),(x+.066,y+.008,z+.103),.022,leaf,.004,4)
    f.finish()

def lamp():
    f=Form('Lantern',(-3,0,0))
    f.turn(0,0,[(-.33,.14),(.12,.14),(.16,.107),(.34,.09),(.46,.067),(2.89,.047),
        (2.94,.11),(3.04,.066),(3.12,.212)],ink,12)
    for z,r in [(.16,.117),(.46,.079),(2.77,.064),(3.07,.12)]:
        f.turn(0,0,[(z,r),(z+.043,r)],brass)
    f.turn(0,0,[(3.13,.184),(3.66,.286)],0xffdf93,6,False)
    for i in range(6):
        a=tau*i/6
        f.rod((.19*cos(a),.19*sin(a),3.1),(.30*cos(a),.30*sin(a),3.68),.023,ink,n=5)
    f.turn(0,0,[(3.09,.209),(3.148,.217)],ink,6,False)
    f.turn(0,0,[(3.643,.302),(3.71,.337),(3.87,.13),(3.95,.052)],ink,6,False)
    f.turn(0,0,[(3.7,.342),(3.73,.32)],brass,6,False)
    f.ball(0,0,3.987,.060,brass)
    f.finish()


def cafe():
    f=Form('Canopy',(0,-4,0))
    canvas(f,4.47,0,1.48,2.81,.32,17)
    for x in [-2.14,2.14]:
        f.rod((x,0,2.0),(x,1.4,2.41),.026,ink)
        f.rod((x,.03,2.72),(x,1.4,2.41),.026,ink)
        f.rod((x,0,2.0),(x,0,2.81),.031,brass)
    f.rod((-2.2,1.42,2.43),(2.2,1.42,2.43),.036,ink)
    for x in [-1.48,-.37,.74,1.65]:
        f.rod((x,.66,2.55),(x,.66,2.35),.008,ink)
        f.turn(x,.66,[(2.25,.13),(2.32,.087),(2.37,.028)],0x986035)
        f.ball(x,.66,2.235,.065,0xffdf93)
    f.finish()
    f=Form('Bistro',(3,-4,0))
    f.turn(0,0,[(-.045,.28),(.052,.28),(.099,.106),(.17,.055),(.605,.05),(.70,.18)],ink)
    f.turn(0,0,[(.695,.41),(.722,.45),(.772,.45)],honey,24)
    f.turn(0,0,[(.72,.454),(.74,.454)],brass,24)
    for side in [-1,1]:
        u=side*.716
        for i in [-1,1]:
            for j in [-1,1]: f.rod((u+.18*i,j*.18,-.038),(u+.13*i,j*.13,.47),.023,ink)
            f.rod((u+side*.161,i*.183,.37),(u+side*.238,i*.183,.832),.019,ink)
        f.turn(u,0,[(.437,.207),(.481,.22)],wood,16)
        f.turn(u,0,[(.48,.208),(.512,.192)],teal,16)
        for z in [.734,.813]:
            f.curve([(u+side*(.226+.062*cos(i*pi/8-pi/2)),(i-4)*.051,z) for i in range(9)],.032,honey)
        x,y=side*.275,side*.12
        f.turn(x,y,[(.774,.074),(.793,.092)],cream)
        f.turn(x,y,[(.793,.046),(.892,.065)],0xfff6df)
        f.turn(x,y,[(.892,.055),(.894,.056)],wood)
        f.curve([(x+side*.052,y,.809),(x+side*.093,y,.819),
                 (x+side*.094,y,.868),(x+side*.054,y,.872)],.008,cream)
    f.turn(0,0,[(.77,.059),(.88,.089),(.961,.036),(1.01,.05)],0x377478)
    for i in range(6):
        a=tau*i/6
        p=(cos(a)*.112,sin(a)*.112,rand(1.09,1.22))
        f.rod((0,0,.96),p,.006,leaf,n=4)
        f.ball(*p,.051,pick([cream,red,0xff971c]),5)
    f.finish()
    f=Form('Geranium',(4,-4,0))
    flowers(f,0,0,0,.32)
    f.finish()
    f=Form('Bench',(-3,-4,0))
    for side in [-.686,.686]:
        for y in [-.18,.18]:
            f.rod((side,y*1.3,-.116),(side,y,.45),.044,ink,n=6)
        f.rod((side,-.28,.414),(side,.28,.414),.045,ink)
        f.rod((side,-.217,.415),(side,-.326,.97),.033,ink)
        f.curve([(side,.168,.42),(side,.17,.57),(side,.092,.693),(side,-.273,.693)],.026,ink)
    for j in range(5):
        f.box(0,(j-2)*.097,.47,1.69,.085,.051,pick([honey,0x996137]),.019)
    for j in range(3):f.box(0,-.218-j*.021,.651+j*.124,1.69,.048,.107,honey,.013)
    f.finish()

def walls():
    f=Form('Terrace',(1,3,0))
    stone=[0x997d61,0xb79773,0xa38869,0x967960,0xc19571,0x937a67,0xb39976]
    f.box(0,0,.17,3.18,.35,1.18,0x685747)
    for k in range(6):
        n=pick([5,6,7]) if k<5 else 5
        xs=[-1.6]+[-1.6+i*3.2/n+rand(-.145,.145) for i in range(1,n)]+[1.6]
        for a,b in zip(xs,xs[1:]):
            h=rand(.20,.228) if k<5 else .149
            f.box((a+b)/2,rand(-.016,.016),k*.222-.211,b-a-.009,
                  rand(.405,.48) if k<5 else .554,h,pick(stone if k<5 else stone[1:3]),.052,rand(-.054,.054))
    f.finish()
    f=Form('Sill',(-2,3,0))
    f.box(0,.13,0,1.73,.32,.1,0xa6927c,.02)
    f.box(0,.16,.162,1.33,.19,.23,honey,.023)
    for j in (-.48,.48):
        f.box(j,.26,.138,.05,.047,.254,ink)
    for i in range(24):
        x=rand(-.58,.58)
        a=rand(.22,.42)
        f.rod((x,.16,.266),(x+.07,a,rand(.3,.531)),.066,pick([leaf,0x435521,0x92a735]),.012,5)
        if i%2==0:f.ball(x,a,.438+rand(-.05,.067),.074,pick([red,0xdd4d55,0xff8626,cream]),5)
    f.finish()

def balcony():
    # Local +depth faces downhill. Cantilevered gallery, 6.8 by 1.25 m.
    f=Form('Gallery',(0,7,0))
    walnut=0x5c392b
    blue=0x396767
    f.box(0,.52,.01,6.84,1.43,.19,walnut,.04)
    f.box(0,1.21,-.02,6.94,.13,.23,blue)
    for z in (-.125,.09):f.box(0,1.28,z,6.94,.038,.032,0xe9ba78)
    f.box(0,.5,2.52,7.06,1.75,.12,0x4b3b37,.056)
    f.box(0,1.37,2.49,7.1,.063,.17,0x934528)
    for i in range(7):
        x=i*1.1-3.3
        f.rod((x,.04,-.98),(x,1.11,-.09),.09,walnut,n=6)
        f.box(x,.59,-.148,.136,1.39,.135,honey)
        f.rod((x,1.1,.016),(x,1.1,2.48),.072,blue,n=8)
        for z in (.14,1,2.24,2.4):f.box(x,1.1,z,.182,.19,.067,cream,.018)
        for side in (-1,1):
            if abs(x+.38*side)<3.4:
                f.rod((x,1.1,2.07),(x+.38*side,1.1,2.46),.049,blue)
    f.box(0,1.098,.948,6.77,.152,.098,honey)
    f.box(0,1.098,.252,6.74,.115,.076,blue)
    for j in range(12):
        x=-3.025+j*.55
        f.box(x-.275,1.108,.585,.039,.067,.664,blue)
        f.curve([(x-.241,1.09,.581),(x,1.09,.883),(x+.241,1.09,.581),
                 (x,1.09,.296),(x-.241,1.09,.581)],.028,0xf3ce86)
        f.ball(x,1.1,.583,.061,0xcb6937,n=6)
    for s in [-1,1]:
        f.box(s*3.29,.54,.927,.107,1.1,.09,honey)
        for i in range(5):f.box(s*3.29,i*.19+.1,.52,.052,.052,.79,blue)
    for i in range(6):
        x=i*1.1-2.75
        f.box(x,.011,1.298,1.01,.087,1.86,0x253644)
        for j in (-.481,0,.481):f.box(x+j,.084,1.31,.057,.082,1.93,0xf2d098)
        for z in (.405,1.79,2.22):f.box(x,.083,z,1.03,.079,.067,0xffe0b0)
    f.finish()
    f=Form('Courtyard',(-5,6,0))
    f.box(0,.076,1.21,1.81,.27,2.5,0x34251e)
    for j in range(12):
        f.box((j-5.5)*.135,.22,1.22,.129,.074,2.34,pick([0x794d34,0x67402b,0x835435]))
    for z in (.292,1.92,2.21):
        for s in [-1,1]:
            f.box(s*.423,.27,z,.709,.066,.082,ink,.015)
            for j in range(3):f.ball(s*(.186+j*.243),.304,z,.03,brass,5)
    for s in [-1,1]:
        f.ball(.124*s,.323,1.16,.073,brass,n=8)
        for j in range(8):f.box(.971*s,.1,.163+j*.309,.233,.39,.291,pick([0xbc9b75,0x947455,0xb79871]),.028)
    f.box(0,.24,2.518,2.33,.81,.175,walnut,.034)
    f.box(0,.27,2.669,2.55,.95,.129,0x78422a,.036)
    f.box(0,.36,-.018,2.21,.83,.27,0x9f856e,.041)
    f.finish()

balcony()
bazaar()
lamp()
cafe()
walls()
# Bundle only the small indexed meshes used by the web game. Per corner
# normals preserve the hard edges of planks and smooth the turned pottery.
def pack(obj,colors):
    mesh=obj.data
    mesh.calc_loop_triangles()
    normals=mesh.corner_normals
    verts={}
    ids=[]
    for tri in mesh.loop_triangles:
        for l in tri.loops:
            vi=mesh.loops[l].vertex_index
            x,y,z=mesh.vertices[vi].co
            a,b,c=normals[l].vector
            color=colors[vi]
            record=struct.pack('<hhhbbbBBB',round(x*2000),round(z*2000),round(-y*2000),
                               round(a*127),round(c*127),round(-b*127),
                               color>>16,(color>>8)&255,color&255)
            ids.append(verts.setdefault(record,len(verts)))
    print(obj.name,len(verts),'vertices',len(ids)//3,'triangles')
    return (struct.pack('<12sHI',obj.name.encode(),len(verts),len(ids))
            +b''.join(verts)+struct.pack('<%dH'%len(ids),*ids))

packed=b'KBC1'+b''.join(pack(*entry) for entry in models)
(Path(__file__).resolve().parents[1]/'art/kubachi/street.bin').write_bytes(packed)
print('Total bytes',len(packed))
bpy.context.preferences.filepaths.save_version=0
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type=='VIEW_3D':
            view=area.spaces.active
            view.shading.color_type='VERTEX'
            view.shading.show_cavity=True
            view.shading.cavity_type='BOTH'
            view.region_3d.view_distance=13
bpy.ops.wm.save_as_mainfile(filepath=str(out/'KubachiStreet.blend'),compress=True)
bpy.ops.export_scene.gltf(filepath=str(out/'KubachiStreet.glb'),export_format='GLB',
                           export_vertex_color='ACTIVE',export_materials='EXPORT')
