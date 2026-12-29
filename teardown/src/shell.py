"""Generate the two mouldings using a curved, hollow surface with cut-outs. Units nominal."""
import numpy as np, shapely as sh
from scipy.interpolate import CubicSpline
from scipy.spatial import Delaunay
from pathlib import Path
import json,base64
from shapely.geometry import Point,Polygon,box
out=Path(__file__).parent
outline=[[0,42],[24,41.65],[38,40.6],[51,38.7],[58,36],[63.3,31.2],[67.8,23.0],[71.1,10.7],[74.2,-7],[76,-26],[75.9,-40],[73.4,-51.5],[68,-59],[61.2,-62.8],[56.4,-63.4],[52.3,-60],[47,-49.6],[42,-38.5],[36,-29],[30,-27.15],[18,-26.5],[0,-26.3]]
def mirror(points):
    return np.array(points+[[-x,y] for x,y in points[-2::-1]])
def curve(points):
    p=mirror(points)
    ts=np.r_[0,np.linalg.norm(np.diff(p,axis=0),axis=1).cumsum()]
    return CubicSpline(ts,p,bc_type='periodic')(np.linspace(0,ts[-1],640)[:-1])
outer=Polygon(curve(outline))
def circle(x,y,r):return Point(x,y).buffer(r,quad_segs=20 if r>5 else 12)
def channel(x,y,w,h,r):
    return box(x-w/2+r,y-h/2+r,x+w/2-r,y+h/2-r).buffer(r,quad_segs=7)
def sat(x):
    t=np.clip(x,0,1)
    return t*t*(3-2*t)
# Photos 03, 11 and 12 show a straight parting line across the grip bridge.
# Both mouldings and the two central snap seats use this same plane.
bridge_z=7.875
def seam(x,y):
    # The top-centre step places the full Type-C opening in the rear case.
    neck=4.30*sat((12-abs(x))/4)*sat((y-34)/5)
    side=neck-1.6-11*sat((-y-17)/50)+5*sat((-y-13)/13)*sat((60-abs(x))/22)
    # Only turn down at the inner grip radii. The headset bore has no
    # influence on the seam height, outer skin or split between the halves.
    bridge=sat((49-abs(x))/18)*sat((-y-14)/8)
    return side+(bridge_z-side)*bridge
def front_lip(x,y):
    # Front shoulder rockers enter two separate radiused slots in the top rim.
    a=abs(x)
    window=sat((a-31.92)/1.20)*sat((56.02-a)/1.12)*sat((y-33.4)/3.45)
    return seam(x,y)+12.56*window
def rear_lip(x,y):
    # Behind each trigger the crossmember and its wires pass over the rim.
    relief=sat((y-18)/8)*sat((37.9-y)/2.4)*sat((abs(x)-29)/3.7)*sat((60-abs(x))/3.5)
    side=sh.distance(sh.points(x,y),outer.exterior)
    return seam(x,y)-11.25*relief*sat((side-.06)/1.25)
def zval(x,y,d,front):
    a=abs(x)
    if front:
        z=15.7-.00015*x**2 - 17*sat((-y-11)/57)**1.45-3.8*sat((a-54)/23)
        for xx,yy in [(22,-6),(-44,18)]:
            z-=1.56*sat((17.2-np.hypot(x-xx,y-yy))/5.2)
        z-=.55*sat((16.3-np.hypot(x+21,y+9))/2.9)
        radius=4.45+5.5*sat((a-50)/21)+3*sat((-y-10)/32)
        drop=np.clip(z-front_lip(x,y)-1,2.8,11)
        return z-drop*(1-np.sqrt(1-np.clip((radius-d)/radius,0,1)**2))
    else:
        radius=8+6*sat((a-39)/25)
        z=-17.6-9.5*sat((a-25)/29)*(.6+.4*sat((-y+15)/36))-6*sat((-y-15)/42)
        neck=3.35*sat((12-a)/4)*sat((y-23)/10)
        # At the trigger cutouts the outer surface terminates in a short rim.
        # A grip-sized blend at the U would expose the spring and the wiring.
        # Roll over the grip perimeter independently of the opening. This
        # avoids the crease where distances to the slot and grip coincide.
        side=sh.distance(sh.points(x,y),outer.exterior)
        blend=sat((a-28.4)/4.6)*sat((63-a)/5)*sat((y-12)/9)
        def roll(distance,r):return 1-np.sqrt(1-np.clip((r-distance)/r,0,1)**2)
        cut=1.12*roll(d,1.7)*sat((side-.18)/2.3)
        raw=z+np.minimum(13-neck,seam(x,y)-z-1.5)*roll(side,radius)+cut
        original=z+np.minimum(13-neck,rear_lip(x,y)-z-1.5)*roll(d,radius)
        return np.minimum(original+(raw-original)*blend,rear_lip(x,y)-1.46)
screws=[(-25.5,35.6),(25.5,35.6),(-65.3,-53),(65.3,-53)]
def rear_outline():
    shape=outer
    for s in [-1,1]:
        shape=shape.difference(channel(s*44.5,42,22.9,30,8))
    # Keep the exact same spline on both sides of the parting line.
    rounded=shape.buffer(-1.2).buffer(1.2)
    return shape.difference(shape.difference(rounded).intersection(box(-58,33,58,44)))
rear=rear_outline()
def make(front):
    shape=outer
    if front:
        dpad=sh.union(channel(-21,-9,27.5,10.2,1.1),channel(-21,-9,10.2,27.5,1.1)).buffer(1.05).buffer(-1.05)
        holes=[dpad,channel(0,7,8,4.7,2.34)]+[circle(x,y,r) for x,y,r in
         [(-44,18,12.1),(22,-6,12.1),(0,31,5.95)]+[(x,18,3.98) for x in [-11.5,0,11.5]]+[(x,y,5.55) for x,y in [(44,28.5),(33.5,18),(54.5,18),(44,7.5)]]]
    else:
        shape=rear
        holes=[circle(x,y,2.42) for x,y in screws]
    reg=shape.difference(sh.union_all(holes)).simplify(.001).segmentize(.42 if front else .55)
    assert reg.is_valid
    # Dense relief around all apertures, with coarser triangulation on the level fields.
    loops=[np.array(a.coords[:-1]) for a in [reg.exterior,*reg.interiors]]
    p=[*loops]
    if not front:
        # The radiused corners at the two trigger openings have a steep
        # change in depth. Resolve that transition locally, not across the lid.
        u,w=np.mgrid[55.6:58.05:.16,34.5:36.65:.16]
        for s in [-1,1]:
            p.append(np.stack((s*u.ravel(),w.ravel()),-1))
    for offset in [.22,.58,1.15,1.95,3.1,4.55,6.25,8.45,11.4,14.45]:
        ap=shape.buffer(-offset).exterior
        ap=ap.interpolate(np.arange(0,ap.length,.85 if offset<2 else 1.25))
        p.append(np.array([(a.x,a.y) for a in ap]))
    X,Y=np.mgrid[-77:77:1.52,-65:44:1.52]
    p.append(np.stack((X.ravel(),Y.ravel()),-1))
    pts=np.concatenate(p[len(loops):])
    pts=pts[sh.contains_xy(reg.buffer(-.18),*pts.T)]
    pts=np.concatenate([*loops,pts])
    f=Delaunay(pts).simplices
    qq=pts[f]; u=qq[:,1]-qq[:,0]; w=qq[:,2]-qq[:,0]; f=f[(u[:,0]*w[:,1]-u[:,1]*w[:,0]>1e-7)&sh.contains_xy(reg,*qq.mean(axis=1).T)]
    n=len(pts)
    x,y=pts.T
    dist=sh.distance(sh.points(pts),shape.exterior)
    dist[:len(loops[0])]=0
    z=zval(x,y,dist,front)
    sign=1 if front else -1
    def arr(x,y,z):return np.stack((x,y,z),1)
    # Interior wall pulled inwards along the outer normal, maintains the actual screw and button bore.
    dir=sh.get_coordinates(sh.get_point(sh.shortest_line(sh.points(pts),shape.exterior),-1))
    norm=(pts-dir)/np.maximum(.0001,dist[:,None])
    N=len(loops[0])
    edge=loops[0]
    ds=np.roll(edge,-1,axis=0)-np.roll(edge,1,axis=0)
    norm[:N]=ds[:,[1,0]]*np.array([1,-1])/np.linalg.norm(ds,axis=1)[:,None]
    if not shape.contains(Point(*(edge[0]+norm[0]*.2))):norm[:N]*=-1
    # The outline is sampled more densely than the interior. Differentiate
    # the unquantized mould surface so this never creates shading ripples.
    def slope(u,v):
        h=.01
        dn=h*(norm[:,0]*u+norm[:,1]*v)
        return (zval(x+h*u,y+h*v,dist+dn,front)-zval(x-h*u,y-h*v,dist-dn,front))/(2*h)
    shading=sign*arr(-slope(1,0),-slope(0,1),np.ones(n))
    shading/=np.linalg.norm(shading,axis=1)[:,None]
    shading[:N,:2]=-norm[:N]
    shading[:N,2]=0
    rim_end=sum(map(len,loops))
    norm[N:rim_end]=0
    inner=pts+norm*1.39*sat((4.8-dist)/4.8)[:,None]
    iZ=z-sign*(1.44-.96*sat((4.5-dist)/4.5))
    if not front:
        # Extend each bore inwards to meet its recessed, level screw seat.
        iZ[N:rim_end]=np.where(y[N:rim_end]>0,-14.2,-27.7)
    positions=[arr(x,y,z),arr(*inner.T,iZ)]
    faces=[f,n+f[:,::-1]]
    def join(a,b,mask=None):
        f=np.stack([a,b,np.roll(b,-1),np.roll(a,-1)],axis=-1)
        if mask is not None:f=f[mask]
        faces.extend([f[:,[0,1,2]],f[:,[0,2,3]]])
    # Loop 0 is traversed clockwise in GEOS. Each connection must oppose the adjacent edge.
    def walls(A,B,rev=False,mask=None):
        if rev:join(B,A,mask)
        else:join(A,B,mask)
    def append(p):
        i=sum(map(len,positions));positions.append(p)
        return np.arange(i,i+len(p))
    def port_cutout(I,A,C,headset=False):
        # Photo 03: the rear moulding carries both openings. Both sockets
        # stay on the PCB. The headset jack faces -Y, the USB-C faces +Y.
        window=((abs(edge[:,0])<4.4)&(edge[:,1]<-26) if headset else
                (abs(edge[:,0])<7.8)&(edge[:,1]>40))
        order=np.where(window)[0]
        order=order[np.argsort(edge[order,0])]
        x_outer,y_outer=edge[order].T
        x_inner,y_inner=inner[order].T
        assert np.all(np.diff(x_inner)>0)
        if headset:
            # Flared lead-in and a short guide ending before the socket.
            # Use the same bore axis as the jack in pcb.js.
            angle=np.linspace(0,2*np.pi,72,endpoint=False)
            def bore(r,depth,internal=False):
                x=r*np.cos(angle)
                wall=np.interp(x,x_inner,y_inner) if internal else np.interp(x,x_outer,y_outer)
                return append(arr(x,wall+depth,3.08+r*np.sin(angle)))
            rings=[bore(r,d) for r,d in [
                (2.88,0),(2.76,.024),(2.65,.089),(2.57,.2),
                (2.53,.34),(2.46,1.53),(2.4,2.58),(2.42,2.67),
                (2.53,2.74),(2.81,2.74),(2.94,2.65),(2.99,2.53)]]
            rings.extend(bore(r,d,True) for r,d in [(3.03,.24),(3.08,.10),(3.18,.03),(3.28,0)])
        else:
            zc=-2.34
            def oval(c,r,depth,internal=False):
                angle=np.linspace(-np.pi/2,np.pi/2,37)
                xx=c+r*np.cos(angle);zz=r*np.sin(angle)
                flat=np.linspace(c,-c,17)[1:-1]
                x=np.r_[xx,flat,-xx,-flat]
                z=zc+np.r_[zz,flat*0+r,-zz,flat*0-r]
                if internal:
                    y=np.interp(x,x_inner,y_inner)-depth
                else:
                    y=np.interp(x,x_outer,y_outer)-depth
                return append(arr(x,y,z))
            # Progressively round the entrance, then step down at the seat.
            # The last rings wrap back along the outside of the internal guide.
            rings=[oval(c,r,d) for c,r,d in [
                (3.23,3.53,0),(3.23,3.438,.012),(3.23,3.334,.051),
                (3.23,3.245,.128),(3.23,3.196,.224),(3.23,3.18,.33),
                (3.12,3.05,4.35),(3.12,3.026,4.46),(3.12,2.93,4.53),
                (3.12,2.84,4.54),(2.93,2.23,4.54),(2.93,2.133,4.58),
                (2.93,2.062,4.66),(2.93,2.04,4.76),(2.93,2.04,5.32),
                (2.93,2.068,5.44),(2.93,2.15,5.53),(2.93,2.25,5.56),
                (3.12,3.44,5.56),(3.12,3.55,5.53),(3.12,3.64,5.44),
                (3.12,3.67,5.33)]]
            rings.extend(oval(3.12,r,d,True) for r,d in [
                (3.74,.27),(3.77,.134),(3.87,.036),(4.0,0)])
        for start,end in zip(rings,rings[1:]):
            if headset:join(start,end)
            else:join(end,start)
        v=np.concatenate(positions)
        for lower,upper,opening,flip in [(I,A,rings[0],False),(I+n,C,rings[-1],True)]:
            boundary=np.r_[lower[order],upper[order[::-1]]]
            outline=v[boundary][:,[0,2]]
            hole=v[opening][:,[0,2]]
            region=Polygon(outline,[hole])
            assert region.is_valid
            lookup={tuple(v[j,[0,2]]):j for j in np.r_[boundary,opening]}
            tri=sh.constrained_delaunay_triangles(region)
            for face in sh.get_parts(tri):
                ids=[lookup[point] for point in list(face.exterior.coords)[:3]]
                if sh.is_ccw(face.exterior)==(flip!=headset):ids=ids[::-1]
                faces.append(np.asarray(ids)[None,:])
        # Preserve concave transition normals on the inside face of the wall.
        return ~(window&np.roll(window,-1))
    def port_gussets():
        # Photo 03 shows two webs on the lip side and two tapered feet
        # blending into the curved interior. Follow the local height of the
        # interior floor and stop short of the trigger beam at y = 33.6.
        for sign in (-1,1):
            for top in (True,False):
                if top:
                    profile=[(36.87,.22),(40.81,.22),(40.81,2.38),
                        (39.62,2.38),(39.27,2.30),(37.13,1.39),(36.90,1.15)]
                else:
                    profile=[(36.77,-4.82),(36.92,-6.56),(37.53,-12.96),
                        (37.64,-15.28),(38.32,-14.84),(39,-13.89),
                        (39.64,-12.52),(40.18,-10.96),(40.82,-9.49),(40.82,-4.82)]
                path=np.asarray(profile)
                shape=Polygon(profile)
                assert shape.is_valid and sh.is_ccw(shape.exterior)
                # A small flat on either side prevents a paper-thin glint
                # at the rib root. The two ends have a light mould draft.
                bevel=shape.buffer(-.068,join_style='mitre')
                inset=np.asarray(bevel.exterior.coords[:-1])
                assert path.shape==inset.shape
                inset=inset[np.linalg.norm(path[:,None,:]-inset[None,:,:],axis=-1).argmin(1)]
                stacks=[]
                for dx,contour in ((-.36,inset),(-.287,path),(.287,path),(.36,inset)):
                    y,z=contour.T
                    x=sign*5.52+dx
                    if top:z=z-.83*sign*dx*sat((1.32-z)/1.01)
                    else:z=z+.85*sign*dx*sat((z+6.46)/1.39)
                    stacks.append(append(arr(y*0+x,y,z)))
                for a,b in zip(stacks,stacks[1:]):join(a,b)
                cut=Polygon(inset)
                lookup={tuple(p):i for i,p in enumerate(inset)}
                for patch in sh.get_parts(sh.constrained_delaunay_triangles(cut)):
                    ids=[lookup[p] for p in list(patch.exterior.coords)[:3]]
                    if not sh.is_ccw(patch.exterior):ids=ids[::-1]
                    faces.extend((stacks[0][ids][None,:],stacks[-1][ids[::-1]][None,:]))
    i=0
    for j,loop in enumerate(loops):
        index=np.arange(i,i+len(loop)); i+=len(loop)
        rev=bool(sh.is_ccw(sh.LinearRing(loop))) if not j else not bool(sh.is_ccw(sh.LinearRing(loop)))
        if j==0:
            # Closed mating faces with a fine edge radius instead of a gap.
            x,y=loop.T
            seamz=front_lip(x,y) if front else rear_lip(x,y)
            sideA=append(arr(x,y,seamz+sign*.09))
            sideB=append(arr(*(loop+norm[:N]*.08).T,seamz))
            sideC=append(arr(*inner[:N].T,seamz))
            seq=[index,sideA,sideB,sideC,index+n]
        else:
            # Roll only the visible mouth. Keep the locating bore and the inner
            # surface fixed so the buttons and the screw seats still fit.
            tangent=np.roll(loop,-1,axis=0)-np.roll(loop,1,axis=0)
            radial=tangent[:,[1,0]]*np.array([1,-1])
            radial/=np.linalg.norm(radial,axis=1)[:,None]
            if rev:radial*=-1
            radius=.105 if front else .126
            # Follow the local surface on sloping grips instead of cutting
            # a horizontal bevel through the high side of a curved opening.
            gradient=-shading[index,:2]/shading[index,2,None]
            rise=np.sum(radial*gradient,axis=1)
            positions[0][index,:2]+=radius*radial
            positions[0][index,2]+=radius*rise
            seq=[index]
            for theta in (np.pi/6,np.pi/3,np.pi/2):
                d=radius*(1-np.sin(theta))
                h=z[index]+d*rise-sign*radius*(1-np.cos(theta))
                seq.append(append(arr(*(loop+d*radial).T,h)))
            seq.append(index+n)
        keep=None
        if j==0 and not front:
            keep=port_cutout(index,sideA,sideC)
            keep &= port_cutout(index,sideA,sideC,headset=True)
        for slot,(a,b) in enumerate(zip(seq,seq[1:])):
            walls(a,b,not rev,keep if slot in (0,3) else None)
    if not front:port_gussets()
    v=np.concatenate(positions)
    # The raised lip must not fold over any adjacent skin triangles.
    xy=v[f,:2]
    u,w=xy[:,1]-xy[:,0],xy[:,2]-xy[:,0]
    assert np.all(u[:,0]*w[:,1]-u[:,1]*w[:,0]>0)
    F=np.concatenate(faces)
    if not front: F=F[:,::-1]
    # Consistent face winding along the shell boundary
    from collections import Counter
    pairs=np.concatenate([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]])
    edges=Counter(map(tuple,pairs))
    print('vertices',len(v),'unpaired',sum(1 for a,b in edges if (b,a) not in edges),'bad orientation',sum(1 for a in edges.values() if a==2))
    assert all(count==1 and edges[b,a]==1 for (a,b),count in edges.items())
    # Hard normals on the aperture walls. Split vertices only after validating
    # watertight topology, retaining the same positions on either side.
    rim=np.r_[N:rim_end,n+N:n+rim_end]
    remap=np.arange(len(v))
    remap[rim]=len(v)+np.arange(len(rim))
    F[2*len(f):]=remap[F[2*len(f):]]
    return np.concatenate((v,v[rim])),F,shading
data={'bridgeZ':bridge_z}
for flag,name in [(True,'face'),(False,'back')]:
    v,f,shading=make(flag)
    assert len(v)<65536
    enc=lambda a:base64.b64encode(a.tobytes()).decode('ascii')
    data[name]=[enc(np.round(v*256).astype('<i2')),enc(f.astype('<u2')),enc(np.round(shading*127).astype('i1'))]
    print(name,[(x,y,round(zval(x,y,outer.exterior.distance(Point(x,y)),flag),1)) for x,y in screws])
# Follow the curved rear surface with the fine grip detail visible in the photos.
t=np.linspace(0,1,40)
y=22-72*t
x=45.8+19*t+1.7*np.sin(np.pi*t)
d=sh.distance(sh.points(x,y),rear.exterior)
data['grip']=np.stack((x,y,zval(x,y,d,False)+.04),axis=1).round(3).tolist()
(out/'surfaces.json').write_text(json.dumps(data),encoding='utf-8')
