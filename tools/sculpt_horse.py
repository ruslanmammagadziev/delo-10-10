"""Bake the original Kubachi mountain horse in metres (+X forward).
Regenerate with python tools/sculpt_horse.py (numpy, scipy, scikit-image,
fast-simplification). Only the compressed triangle surface ships on mobile.
"""
from pathlib import Path
import gzip
import numpy as np
from scipy.interpolate import PchipInterpolator
from scipy.ndimage import gaussian_filter
from skimage.measure import marching_cubes
from fast_simplification import simplify

step = .008
origin = np.array([-1.12, -.04, 0])
X,Y,Z = [np.arange(a,b,step,dtype='f') for a,b in zip(origin,[1.58,2.18,.46])]
field = np.full((len(X),len(Y),len(Z)),1,dtype='f')


def stamp(bounds, distance, blend, carve=False):
    view = tuple(slice(*axis.searchsorted(pair)) for axis,pair in zip([X,Y,Z],bounds))
    s = field[view]
    d = distance(X[view[0]][:,None,None], Y[view[1]][None,:,None], Z[view[2]][None,None,:])
    if carve:
        s *= -1
    s[:] = np.minimum(s,d) - .25/blend*np.maximum(blend-np.abs(s-d),0)**2
    if carve:
        s *= -1


def muscle(x,y,z, a,b,w, tilt=0, blend=.055, carve=False):
    u,v = np.cos(tilt),np.sin(tilt)
    m = np.array([x,y,z])
    r = np.array([np.hypot(u*a,v*b),np.hypot(v*a,u*b),w]) * (1+blend/min(a,b,w)) + .02
    def dist(i,j,k):
        p,q=i-x,j-y
        return (np.sqrt(((p*u+q*v)/a)**2+((q*u-p*v)/b)**2+((k-z)/w)**2)-1)*min(a,b,w)
    stamp(zip_arrays(m-r,m+r),dist,blend,carve)


def zip_arrays(a,b):
    return np.stack((a,b),axis=-1)


# Cross sections along a bone: distance, deep and superficial contours, half-width.
def loft(x,y,z,tilt,rows,blend=.05):
    u,v=np.cos(tilt),np.sin(tilt)
    p,l,h,w=np.array(rows).T
    span=np.array([[x+u*i-v*j,y+v*i+u*j] for i in [min(p),max(p)] for j in [min(l),max(h)]])
    box=zip_arrays(span.min(0)-.16,span.max(0)+.16)
    ix,iy=[axis[slice(*axis.searchsorted(pair))] for axis,pair in zip([X,Y],box)]
    t=(ix[:,None]-x)*u+(iy-y)*v
    cross=(iy-y)*u-(ix[:,None]-x)*v
    L,H,W=PchipInterpolator(p,np.array([l,h,w]),axis=1)(t.clip(min(p),max(p))).astype('f')
    A=np.maximum(.001,(H-L)*.5)
    R=((cross-(H+L)*.5)/A)**2
    B=np.maximum(.001,W)
    def dist(i,j,k):
        return np.maximum(np.maximum(min(p)-t,t-max(p))[:,:,None],
            (np.sqrt(R[:,:,None]+((k-z)/B[:,:,None])**2)-1)*np.minimum(A,B)[:,:,None])
    stamp([*box,(z-max(w)-.16,z+max(w)+.16)],dist,blend)


loft(0,0,0,0,[
    (-.958,1.15,1.16,.007),(-.925,1.025,1.31,.119),(-.827,.94,1.44,.224),
    (-.684,.91,1.506,.287),(-.541,.893,1.534,.303),(-.43,.852,1.518,.291),
    (-.288,.811,1.489,.298),(-.07,.766,1.465,.326),(.089,.752,1.474,.338),
    (.26,.747,1.558,.323),(.39,.75,1.589,.297),(.55,.802,1.50,.233),
    (.659,.913,1.373,.18),(.716,1.02,1.247,.101),(.729,1.082,1.146,.01)])
# Paired gluteals, biceps femoris and the hollow before the hip.
muscle(-.65,1.22,.164,.314,.276,.177,.16,.086)
muscle(-.776,1.14,.164,.157,.303,.146,-.13,.069)
muscle(-.579,1.033,.221,.159,.299,.127,-.51,.049)
muscle(-.513,1.332,.204,.167,.137,.111,.33,.06)
muscle(-.947,1.045,0,.105,.24,.048,.15,.048,True)
# Run from elbow to coronet. The projecting hocks, flexors, fetlocks
# and pasterns are part of the continuous surface, down to the heel.
fore=[
    (-1.223,.399,.669,.055),(-1.04,.343,.671,.136),(-.914,.318,.633,.128),
    (-.807,.34,.579,.098),(-.754,.344,.566,.091),(-.678,.397,.542,.065),(-.518,.427,.536,.049),
    (-.484,.41,.536,.05),(-.445,.415,.526,.044),(-.39,.425,.515,.035),
    (-.258,.424,.51,.032),(-.188,.407,.51,.044),(-.155,.403,.517,.049),
    (-.131,.421,.529,.045),(-.086,.46,.554,.044),(-.052,.459,.571,.052),(-.044,.495,.536,.016)]
hind=[
    (-1.206,-.86,-.479,.115),(-1.023,-.889,-.416,.161),(-.897,-.821,-.411,.136),(-.839,-.776,-.417,.123),
    (-.77,-.738,-.431,.102),(-.661,-.749,-.57,.073),(-.576,-.803,-.63,.068),
    (-.534,-.827,-.656,.059),(-.503,-.82,-.674,.054),(-.46,-.796,-.677,.047),(-.401,-.781,-.684,.039),
    (-.259,-.774,-.685,.035),(-.187,-.787,-.68,.045),(-.149,-.788,-.67,.05),
    (-.122,-.762,-.661,.045),(-.087,-.737,-.631,.044),(-.052,-.735,-.622,.05),(-.044,-.7,-.654,.016)]
loft(0,0,.171,-np.pi/2,fore,.065)
loft(0,0,.175,-np.pi/2,hind,.066)
muscle(-.653,.766,.193,.196,.064,.076,1.026,.03)
muscle(.449,.8,.211,.165,.075,.069,-1.34,.028)
muscle(.491,1.207,.185,.294,.133,.122,-.932,.062)
muscle(.476,1.239,.256,.242,.067,.067,-.93,.038)
muscle(.398,1.071,.198,.115,.248,.12,-.38,.043)
muscle(.583,1.084,.111,.14,.189,.119,-.36,.044)
# Withers, crest, throat latch and near-side cervical muscles.
loft(.35,1.37,0,.84,[
    (-.18,-.21,.19,.176),(.047,-.344,.204,.248),(.22,-.302,.189,.232),
    (.412,-.201,.18,.179),(.626,-.135,.169,.145),(.775,-.105,.141,.116),
    (.84,-.093,.10,.098),(.914,-.034,.036,.035)],.088)
muscle(.699,1.588,.111,.348,.078,.084,.948,.042)
muscle(.542,1.47,.128,.31,.095,.082,.968,.049)
# Jaw, zygomatic arch, nasal bone, soft muzzle. Eye sockets and nares recessed.
loft(.997,1.965,0,-.934,[
    (-.125,-.04,.007,.023),(-.074,-.134,.063,.078),(.032,-.191,.094,.113),
    (.127,-.188,.108,.122),(.213,-.163,.098,.104),(.289,-.114,.097,.08),
    (.37,-.093,.091,.068),(.442,-.086,.081,.073),(.507,-.086,.077,.086),
    (.57,-.07,.062,.076),(.606,-.031,.04,.055),(.618,-.015,.008,.014)],.047)
muscle(1.032,1.768,.068,.135,.108,.077,-.16,.026)
muscle(1.11,1.806,.077,.102,.049,.032,-.55,.038)
muscle(1.104,1.914,.08,.063,.038,.039,-.32,.026)
muscle(1.129,1.876,.125,.043,.033,.02,-.08,.011,True)
muscle(1.346,1.578,.056,.063,.042,.033,-.94,.015)
muscle(1.354,1.579,.083,.037,.017,.024,-.94,.009,True)
muscle(1.291,1.481,.016,.057,.029,.045,-.41,.014)
muscle(1.298,1.497,.074,.061,.008,.024,-.494,.004,True)

field=np.concatenate([field[:,:,1:][:,:,::-1],field],axis=2)
verts,faces,_,_=marching_cubes(gaussian_filter(field,.735),0,spacing=(step,)*3,allow_degenerate=False)
verts += origin - [0,0,(len(Z)-1)*step]
verts,faces=simplify(verts,faces,target_count=18700,agg=5)
a,b,c=verts[faces].transpose(1,0,2)
if np.sum(a*np.cross(b,c))<0:
    faces=faces[:,::-1]
print('horse mesh',verts.shape,faces.shape)
packed=np.array([len(verts)],'<u2').tobytes()+np.rint(verts*10000).astype('<i2').tobytes()+faces.astype('<u2').tobytes()
Path(__file__).resolve().parents[1].joinpath('art/kubachi/horse.gz').write_bytes(gzip.compress(packed,mtime=0))
