"""Generate articulated hand poses for the Kubachi mobile model library.

Local coordinates during construction are millimetres. X goes to the index
finger, U goes from wrist to fingertips, Z faces out through the knuckles.
The palm is the continuous, gender-specific base scan. Joint and nail details
share its topology in all animated poses. Only the steering grip is independent.
"""
from collections import defaultdict
import gzip
import numpy as np


def unit(v):
    return v / np.maximum(1e-10, np.linalg.norm(v, axis=-1, keepdims=True))


def smooth(lo, hi, value):
    t = np.clip((value-lo)/(hi-lo), 0, 1)
    return t*t*(3-2*t)


def normals(v, tri):
    result = np.zeros_like(v)
    face = np.cross(v[tri[:, 1]]-v[tri[:, 0]], v[tri[:, 2]]-v[tri[:, 0]])
    for j in tri.T:
        np.add.at(result, j, face)
    return unit(result)


def read_base(folder):
    base = []
    groups = defaultdict(set)
    polygons = []
    for line in (folder/'base.obj').read_text().splitlines():
        if line.startswith('v '):
            base.append([float(s) for s in line.split()[1:4]])
        elif line.startswith('g '):
            key = line.split()[1]
        elif line.startswith('f '):
            poly = [int(s.split('/')[0])-1 for s in line.split()[1:]]
            groups[key].update(poly)
            if key == 'body':
                polygons.extend((poly[0], poly[j-1], poly[j]) for j in range(2, len(poly)))
    return np.asarray(base), groups, np.asarray(polygons)


def scan(base, folder, male):
    vertices, groups, polys = base
    points = vertices.copy()
    sex = 'male' if male else 'female'
    with gzip.open(folder/('caucasian-'+sex+'-young.target.gz')) as stream:
        for ln in stream:
            k, *v = ln.split()
            points[int(k)] += np.array(v, float)

    def marker(label):
        return points[list(groups['joint-l-'+label])].mean(0)
    wrist = marker('hand')
    down = unit(marker('finger-3-4')-wrist)
    width = unit(marker('finger-2-1')-marker('finger-5-1'))
    across = unit(np.cross(down, width))
    width = unit(np.cross(across, down))
    basis = np.column_stack((width, down, -across))
    relative = (points-wrist)@basis
    x, u, z = relative.T
    mask = (u > -.6) & (u < 2.7) & (abs(x) < 1) & (abs(z) < 1)
    selected = polys[mask[polys].all(1)]
    indices, inverse = np.unique(selected, return_inverse=True)
    triangles = inverse.reshape(-1, 3)
    p = relative[indices]
    factor = (188 if male else 174)/p[:, 1].max()
    p *= factor
    markers = np.array([[marker('finger-%d-%d' % (i, j)) for j in range(1, 5)]
                        for i in range(1, 6)])
    joints = ((markers-wrist)@basis)*factor
    return p, triangles, joints


def subdivide(p,t):
    """One shared midpoint iteration, then relax only the local silhouette."""
    edges = np.vstack([t[:,[0,1]],t[:,[1,2]],t[:,[2,0]]])
    edges, inv = np.unique(np.sort(edges, axis=1), axis=0, return_inverse=True)
    a,b,c = inv.reshape(3,-1)+len(p)
    p = np.vstack((p,p[edges].mean(1)))
    tri = np.array([[t[:,0],a,c],[a,t[:,1],b],[c,b,t[:,2]],[a,b,c]])
    t = tri.transpose(0,2,1).reshape(-1,3)
    for alpha in (.39,.31):
        q = np.zeros_like(p)
        count = np.zeros((len(p),1))
        for i in range(3):
            np.add.at(q,t[:,i],p[t[:,(i+1)%3]]+p[t[:,(i+2)%3]])
            np.add.at(count,t[:,i],2.)
        p += alpha*(q/np.maximum(count,1)-p)
    return p,t


def centres(j, scale):
    """The base markers are dorsal; move pivots into the phalanges."""
    j = j.copy()
    j[1:, :, 2] -= scale*np.array([9,5.3,3.5,-1.45])
    j[1:, 0, 1] -= scale*np.array([8,7,6,4])
    j[1:, 0, 0] += scale*np.array([-2,-.8,-1,-.8])
    j[1:, 1:, 0] += scale*np.array([[-1.7,-2,-1.1],[.8,.2,.45],[.9,1.6,2.5],[.4,1.4,2.4]])
    j[0, :, 0] -= scale*np.array([2,1.1,4.1,2.5])
    j[0, :, 2] += scale*np.array([1,0,1,2.0])
    return j


def closest(p,start,end):
    v = end-start
    progress = ((p-start)@v)/(v@v)
    foot = start+v*np.clip(progress,0,1)[:,None]
    return np.linalg.norm(p-foot,axis=1),progress


def nail(p,t,chain,finger,scale):
    """Drape a thin nail plate over the scan using orthographic surface hits."""
    tip = chain[3]
    axis = unit(tip-chain[2])
    normal = np.array([1.,0.,-.43]) if finger==0 else np.array([.0,.0,1.])
    lateral = unit(np.cross(axis,normal))
    normal = np.cross(lateral,axis)
    frame = np.column_stack((lateral,axis,normal))
    q = (p-tip)@frame
    local = (np.abs(q[:,0])<14*scale)&(abs(q[:,1])<22*scale)&(abs(q[:,2])<13*scale)
    tri = t[local[t].all(1)]
    near = q[local]
    end = near[:,1].max()-.94*scale
    length = [13.0,11.8,12.3,11.4,9.1][finger]*scale
    half = [5.24,4.48,4.59,4.41,3.58][finger]*scale
    bounds = q[local & (q[:,1]>end-length) & (q[:,1]<end-1.7*scale)]
    centre = .5*(np.min(bounds[:,0])+np.max(bounds[:,0]))
    # An 11 by 13 grid retains separate sidewall, lunula and free edge colours.
    s,v = np.meshgrid(np.linspace(-1,1,11),np.linspace(0,1,13))
    s,v = s.ravel(),v.ravel()
    x = centre+s*half*(1-.167*(v*2-1)**6)
    y = end-length+v*length+(.91-v*1.66)*s**4*1.48*scale
    A,B,C = q[tri[:,0]],q[tri[:,1]],q[tri[:,2]]
    e = B-A
    f = C-A
    det = e[:,0]*f[:,1]-e[:,1]*f[:,0]
    det[abs(det)<1.e-12] = 1.e-12

    def project(x,y):
        dx,dy = x[:,None]-A[:,0],y[:,None]-A[:,1]
        u = (dx*f[:,1]-dy*f[:,0])/det
        w = (dy*e[:,0]-dx*e[:,1])/det
        hit = (u>=-1.e-5)&(w>=-1.e-5)&(u+w<=1.00001)
        return np.max(np.where(hit,A[:,2]+u*e[:,2]+w*f[:,2],-1.e4),axis=1)
    h = project(x,y)
    # Pull extreme lateral samples back onto the fingertip if necessary.
    for _ in range(6):
        outside = h < -1
        if not outside.any():break
        x[outside] = centre+(x[outside]-centre)*.84
        y[outside] -= .57*scale
        h[outside] = project(x[outside],y[outside])
    if np.min(h)<-1:
        raise ValueError('Missing nail surface, finger '+str(finger))
    border = np.minimum(1-abs(s),np.minimum(v*2,(1-v)*2))
    h += .17*scale+.26*scale*smooth(.0,.46,border)
    plate = tip+np.column_stack((x,y,h))@frame.T
    grid = np.arange(len(x)).reshape(13,11)[:-1,:-1].ravel()
    faces = np.vstack((np.stack((grid,grid+1,grid+11),axis=1),
                       np.stack((grid+11,grid+1,grid+12),axis=1)))
    # RGB multiplier. The nail bed is pinker than the skin, the crescents
    # at its two ends are paler, and the cuticle casts a very small shadow.
    light = np.array([1.,.915,.973])
    plate_tone = np.array([1.,.766,.899])
    c = (1-smooth(.81,.984,v))[:,None]*plate_tone+smooth(.81,.984,v)[:,None]*light
    c += (.11*(1-smooth(.022,.225,v+.17*s*s)))[:,None]*[.0,.99,.86]
    c *= (.83+.17*smooth(0,.31,border))[:,None]
    return plate,faces,c


def rig(p, fingers,scale):
    """Compute envelopes in rest space, retaining independent fingertip joints."""
    n = len(p)
    weight = np.empty((n,5))
    for i,chain in enumerate(fingers):
        d = np.minimum.reduce([closest(p,a,b)[0] for a,b in zip(chain,chain[1:])])
        weight[:,i] = d*d
    weight[:,0] *= .87
    # Wide feathering across the palm, tighter at the interdigital folds.
    width = 73.-50.*smooth(70,105,p[:,1]/scale)
    w = np.exp(-(weight-weight.min(1)[:,None])/width[:,None])
    x,u,z = p.T/scale
    w[:,0] *= 1-.985*smooth(31.,64.,u)*smooth(-9.,3.,z)
    return w/w.sum(1)[:,None]


def paint(p,bones,weights,scale):
    x,u,z = p.T/scale
    zback = smooth(-3,7,z)
    c = np.ones_like(p)*[.993,.939,.91]
    # Wrist occlusion, dorsal tendons and a warm roll-off near the fingertips.
    c *= (.70+.30*smooth(-6,22,u))[:,None]
    c += (smooth(99,154,u)+weights[:,0]*smooth(51,90,u))[:,None]*[.004,-.08,-.076]
    vein = np.cos(.31*x+.046*u+.3*np.sin(.22*u))
    c += (zback*vein*smooth(16,38,u)*smooth(91,66,u))[:,None]*[-.029,.014,.023]
    # The palmar creases follow the thenar pad, not the UV seam of a cylinder.
    palm = smooth(3,-5,z)*smooth(40,29,abs(x))
    folds = np.exp(-((u-59+.19*x+.004*x*x)/1.6)**2)
    folds += np.exp(-((u-73-.24*x)/1.45)**2)
    folds += np.exp(-((x-22+.012*(u-12)**2)/1.7)**2)*smooth(61,40,u)
    c *= (1-.25*folds*palm)[:,None]
    for i,chain in enumerate(bones):
        w = weights[:,i]
        for k,centre in enumerate(chain[:3]):
            direction = unit(chain[k+1]-centre)
            along = ((p-centre)@direction)/scale
            fold = np.exp(-((along-.47*np.sin(.59*x))/1.35)**2)
            fold += .49*np.exp(-((along+2.9)/.93)**2)
            warm = np.exp(-(along/6.2)**2)
            c += (warm*w)[:,None]*[.003,-.065,-.034]
            c *= (1-fold*w*(.116+.127*(1-zback)))[:,None]
    return np.clip(c,0,1)


def rotate(p,centre,axis,angle):
    """Rodrigues rotation with a smoothly distributed bend around each pivot."""
    v = p-centre
    c = np.cos(angle)[:,None]
    s = np.sin(angle)[:,None]
    return centre+c*v+s*np.cross(axis,v)+(1-c)*(v@axis)[:,None]*axis


def articulate(p,j,w,scale,closure):
    """Pose each chain tip-to-base. Closure -1 = spread, 0 = rest, 1 = jog."""
    q = np.zeros_like(p)
    for i,bones in enumerate(j):
        part = p.copy()
        active = w[:,i]>.0001
        r = p[active].copy()
        if i:
            # Relative to the naturally slightly curved hand in the original scan.
            rest = np.array([4.5+i*2.5,5+i*2.2,1.5+i*1.6])
            full = np.array([46.+i*3.,55.+i*3.9,24.+i*3.])
            opened = np.array([-2.,-7.,-8.])
            angles = rest+max(closure,0)*(full-rest)+max(-closure,0)*(opened-rest)
            spread = [0,6,-2,-10,-15][i]*(1+min(0.,closure))
            spread += max(closure,0)*[0,1,-.5,-1.,-1.][i]
            for k in (2,1,0):
                a,b = bones[k:k+2]
                u = ((p[active]-a)@unit(b-a))/scale
                f = smooth(-[16,9,6][k],[10,7,5][k],u)
                r = rotate(r,a,np.array([1.,0.,0.]),-np.deg2rad(angles[k])*f)
                if k==0:
                    r = rotate(r,a,np.array([0.,0.,1.]),np.deg2rad(spread)*f)
            # Adduction is applied after flexion to maintain space for the
            # finger pads without leaving wide gaps between the knuckles.
            pull = smooth(bones[0,1],bones[-1,1],p[active,1])
            r[:,0] += pull*scale*[0,-10.,3.,12.,12.][i]*max(0.,closure)
        else:
            opposition = (.213+max(closure,0)*.787)*(1+min(closure,0))
            for k,rad in ((2,.57),(1,.41),(0,.43)):
                a,b = bones[k:k+2]
                u = ((p[active]-a)@unit(b-a))/scale
                f = smooth(-[18,10,7][k],[17,11,6][k],u)
                r = rotate(r,a,np.array([0.,1.,0.]),rad*f*opposition)
                if k==0:
                    r = rotate(r,a,np.array([1.,0.,0.]),-.217*f*opposition)
        part[active] = r
        q += part*w[:,i,None]
    return q

def wheel_contact(p,j,w,scale):
    """Wrap the finger chains around a nominal 18 mm leather section.

    Variables are developed arc length T, distance forward F and distance
    from the steering axis R. The live steering rig maps the same contact
    surface onto its own torus and compensates for the avatar's world scale.
    """
    x,u,z = p.T/scale
    wf,wt,wr = -66.,-41.,24.
    a = smooth(-5.,35.,u)
    curl = smooth(24.,79.,u)
    # The index and little fingers do not start at the same transverse line.
    root = (w@np.array([78.,83.,85.,81.,71.]))
    length = w@np.array([75.,81.,89.,81.,61.])
    angle = np.clip((u-root)/length*3.13,-1.275,3.55)
    # Preserve the scanned section of each finger including its dorsal nail.
    mid = np.zeros(len(p))
    for i,chain in enumerate(j/scale):
        mid += w[:,i]*np.interp(u,chain[:,1],chain[:,2])
    radius = np.maximum(19.3,27.6+np.clip(z-mid,-11.,18.)*.87)
    tangent = x*(.63+.35*a)+wt*(1-smooth(0.,89.,u))
    tangent += smooth(78.,164.,u)*(w@np.array([0.,-7.,4.,10.,11.]))
    forward = (wf+np.maximum(-10.,u*.87))*(1-curl)+radius*np.sin(angle)*curl
    radial = (wr+z*(.53+.30*a))*(1-curl)+radius*np.cos(angle)*curl
    # The opposable thumb follows the near arc. Keep its pad and nail on
    # opposite sides of the phalanx instead of collapsing them into a line.
    chain = j[0]/scale
    axis = unit(chain[-1]-chain[1])
    dorsal = np.array([1.,0.,-.43])
    width = unit(np.cross(dorsal,axis))
    dorsal = np.cross(axis,width)
    local = p/scale-chain[1]
    s = local@axis
    side = local@width
    depth = local@dorsal
    thumb = w[:,0]*smooth(-25.,15.,s)*smooth(17.,39.,x)
    arc = -.796-.0171*s+.016*side-.094*smooth(17.,38.,s)
    r = np.maximum(19.4,28.6+depth*.97)
    tangent += thumb*(16.+s*.727+side*.95-tangent)
    forward += thumb*(r*np.sin(arc)-forward)
    radial += thumb*(r*np.cos(arc)-radial)
    dist = np.hypot(forward,radial)
    limit = np.maximum(1.,19.55/np.maximum(.01,dist))
    radial *= limit
    forward *= limit
    theta = tangent/180.
    q = np.column_stack(((180.+radial)*np.sin(theta)-wt,
                         forward-wf,(180.+radial)*np.cos(theta)-180.-wr))
    return q, .68+.32*smooth(18.,42.,dist)


def emit(meshes,key,pts,tri,c):
    # One handedness change from anatomical depth to the game's +Y up.
    q = pts*[.001,-.001,.001]
    faces = tri[:,::-1]
    meshes[key].append((q,normals(q,faces),255*np.clip(c,0,1),faces))


def build_hands(art,meshes):
    folder = art/'scans'
    base = read_base(folder)
    for index in range(2):
        scale = 188/174 if index else 1.
        p,t,j = scan(base,folder,index)
        j = centres(j,scale)
        p,t = subdivide(p,t)
        x,u,z = p.T
        # The forearm end disappears inside the moving sleeve. Avoid retaining
        # any of the source elbow which could emerge through a rotated cuff.
        # Keep the carpal volume inside the opening of the cuff. Radius is
        # measured at the wrist, away from the wider base of the thumb.
        taper = 1+(.172+.054*index)*smooth(33.,8.,u/scale)-.40*smooth(-9.,-44.,u/scale)
        x *= taper
        z *= taper
        u[u<0] *= .29
        # The two scans share topology. Adjust the distal soft tissue about
        # each skeletal centreline independently of the bone lengths.
        area = rig(p,j,scale)
        pad = .047 if index else -.035
        for i,chain in enumerate(j):
            width = pad*area[:,i]*smooth(chain[0,1]-9.,chain[1,1],u)
            x += (x-np.interp(u,chain[:,1],chain[:,0]))*width
            z += (z-np.interp(u,chain[:,1],chain[:,2]))*width*.69
        # Relief on the back of each MCP and the extensor tendon proximal to it.
        for chain in j[1:]:
            bx,bu,bz = chain[0]
            ridge = np.exp(-((x-.97*bx)/7.)**2-((u-bu)/8.3)**2)
            tendon = np.exp(-((x-bx*(.53+.47*u/bu))/2.75)**2)*smooth(8.,49.,u)*smooth(bu,bu-15.,u)
            z += smooth(4.,14.,z)*((.96+.49*index)*ridge+(.63+.52*index)*tendon)
        # Small depression where neighboring metacarpals separate.
        for one,two in zip(j[1:4],j[2:]):
            gap = .5*(one[0]+two[0])
            z -= (.63+.54*index)*smooth(5.,18.,z)*np.exp(-((x-gap[0])/4.4)**2-((u-gap[1])/9.8)**2)
        weights = rig(p,j,scale)
        c = paint(p,j,weights,scale)
        plates = [nail(p,t,chain,i,scale) for i,chain in enumerate(j)]
        for i,(points,faces,col) in enumerate(plates):
            t = np.vstack((t,faces+len(p)))
            p = np.vstack((p,points))
            c = np.vstack((c,col))
            weights = np.vstack((weights,np.tile(np.eye(5)[i],(len(points),1))))
        for key,closure in ((1,0.),(3,1.),(5,-1.),(7,.47)):
            pose = articulate(p,j,weights,scale,closure)
            emit(meshes,key+index,pose,t,c)
        target,ao = wheel_contact(p,j,weights,scale)
        emit(meshes,9+index,target,t,c*ao[:,None])
        print('Hands',index+1,'vertices',len(p),'triangles',len(t))


def verify(art):
    """Validate the ten poses in memory. Do not overwrite the deployed pack."""
    hands = defaultdict(list)
    build_hands(art,hands)
    for id_ in (1,2):
        _,_,_,topology = hands[id_][0]
        for k in range(id_,11,2):
            p,n,c,tri = hands[k][0]
            assert np.array_equal(tri,topology), ('Incompatible pose',k)
            assert np.isfinite(p).all() and np.isfinite(c).all()
            assert np.allclose(np.linalg.norm(n,axis=1),1.,atol=.001)
        # Simulate the mobile pack's 0.1 mm coordinate quantisation and test
        # the actual vertices, edge midpoints and centroids against the tube.
        p = np.round(hands[id_+8][0][0]*10000)/10000
        sampled = np.vstack((p,p[topology].mean(1),
            *[.5*(p[topology[:,i]]+p[topology[:,(i+1)%3]]) for i in range(3)]))
        clearance = np.hypot(sampled[:,1]+.066,
            np.hypot(sampled[:,0]-.041,sampled[:,2]+.204)-.18)-.018
        assert clearance.min()>.0005, ('Wheel penetration',id_,clearance.min())
        assert clearance.min()<.0025, ('No contact',id_,clearance.min())
        print('Pose family',id_,'minimum clearance %.2f mm'%(1000*clearance.min()))


if __name__=='__main__':
    import sys
    from pathlib import Path
    verify(Path(sys.argv[1])/'SourceArt')
