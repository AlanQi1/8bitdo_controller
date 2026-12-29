import * as T from 'three'
import surfaces from './surfaces.json' with {type:'json'}

// Sample the actual moulded interior, including the slope of each grip.
// The lookup and all the sweeps run only during mesh generation.
export function lining(which='back') {
  const facing=which==='back'?1:-1
  const buffer = s => Uint8Array.from(atob(s), c=>c.charCodeAt(0)).buffer
  const p = new Int16Array(buffer(surfaces[which][0])), t = new Uint16Array(buffer(surfaces[which][1]))
  const cell=(x,y)=>Math.floor(x/3) + 100*Math.floor(y/3)
  const cells = new Map()
  for (let i=0;i<t.length;i+=3) {
    const A=t[i]*3,B=t[i+1]*3,C=t[i+2]*3
    const x0=p[A]/256,y0=p[A+1]/256,z0=p[A+2]/256
    const x1=p[B]/256,y1=p[B+1]/256,x2=p[C]/256,y2=p[C+1]/256
    const ax=x1-x0,ay=y1-y0,bx=x2-x0,by=y2-y0
    const det=ax*by-ay*bx
    if (facing*det<1e-6) continue
    const face={x0,y0,z0,ax:ax/det,ay:ay/det,bx:bx/det,by:by/det,az:p[B+2]/256-z0,bz:p[C+2]/256-z0}
    const xMax=Math.floor(Math.max(x0,x1,x2)/3),yMax=Math.floor(Math.max(y0,y1,y2)/3)
    for(let u=Math.floor(Math.min(x0,x1,x2)/3);u<=xMax;u++)
      for(let v=Math.floor(Math.min(y0,y1,y2)/3);v<=yMax;v++){
        const key=u+v*100
        if(!cells.has(key))cells.set(key,[])
        cells.get(key).push(face)
      }
  }
  return (x,y)=>{
    let support=-Infinity
    for(const f of cells.get(cell(x,y))||[]){
      const dx=x-f.x0,dy=y-f.y0
      const u=dx*f.by-dy*f.bx,v=dy*f.ax-dx*f.ay
      if(u>=-1e-6&&v>=-1e-6&&u+v<=1.000001) support=Math.max(support,facing*(f.z0+u*f.az+v*f.bz))
    }
    return facing*support
  }
}

// A tapered web follows a polyline on the floor. Round the exposed crown
// with two chamfers and fan the root out slightly at the wall.
export function addRibs(back,{put,milk}) {
  const skin=lining()
  function floor(x,y){
    const v=skin(x,y)
    if(!Number.isFinite(v))throw new Error('Rib over an opening at '+[x,y])
    return v
  }
  function mesh(name,v,t){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setIndex(t)
    g.computeVertexNormals()
    put(back,g,milk).name=name
  }
  function web(name,points,w=.74){
    const a=[],v=[],idx=[]
    for(let i=0;i<points.length-1;i++){
      const p=points[i],q=points[i+1]
      const n=Math.ceil(Math.hypot(q[0]-p[0],q[1]-p[1])/1.85)
      for(let j=0;j<n;j++)a.push(p.map((x,k)=>x+(q[k]-x)*j/n))
    }
    a.push(points.at(-1))
    const top=w*.5,foot=top+.115
    const side=[[foot+.24,0],[foot+.22,1],[foot+.06,2],[foot,3],[top,4],[top-.026,5],[top-.09,6]]
    const profile=side.concat(side.map(([r,k])=>[-r,k]).reverse())
    const m=profile.length
    for(let i=0;i<a.length;i++){
      const [x,y,z]=a[i], p=a[Math.max(0,i-1)],q=a[Math.min(a.length-1,i+1)]
      const dx=q[0]-p[0],dy=q[1]-p[1],d=Math.hypot(dx,dy)
      for(let j=0;j<m;j++){
        const [r,k]=profile[j],u=x-r*dy/d,b=y+r*dx/d
        const root=floor(u,b),crown=Math.max(root+.39,z)
        const h=[root-.24,root+.024,root+.124,root+.255,crown-.09,crown-.026,crown][k]
        v.push(u,b,h)
        if(!i)continue
        const f=(i-1)*m+j,b2=(i-1)*m+(j+1)%m
        idx.push(f,b2,b2+m,f,b2+m,f+m)
      }
    }
    for(const i of [0,a.length-1]){
      const off=v.length/3
      const path=profile.map(([r],j)=>new T.Vector2(r,v[3*(i*m+j)+2]))
      v.push(...v.slice(3*i*m,3*(i+1)*m))
      for(const [a,b,c] of T.ShapeUtils.triangulateShape(path,[]))
        idx.push(off+a,off+(i?b:c),off+(i?c:b))
    }
    mesh(name,v,idx)
  }

  function tube(x,y,z,r,ri){
    const n=40,v=[],idx=[]
    const rim=[
      [r+.43,-.23],[r+.39,.04],[r+.22,.16],[r+.14,.4],
      [r,z-.17],[r-.025,z-.071],[r-.105,z-.012],[r-.17,z],
      [ri+.13,z],[ri+.04,z-.045],[ri,z-.13],[ri-.1,.33],[ri-.16,.14],[ri-.27,.025],[ri-.28,-.23]
    ]
    for(let i=0;i<n;i++){
      const angle=i*2*Math.PI/n
      for(let j=0;j<rim.length;j++){
        const [d,h]=rim[j]
        const u=x+d*Math.cos(angle),b=y+d*Math.sin(angle)
        v.push(u,b,(j<4||j>=11)?floor(u,b)+h:h)
        const m=rim.length,f=i*m+j,next=i*m+(j+1)%m
        idx.push(f,(f+m)%(n*m),(next+m)%(n*m),f,(next+m)%(n*m),next)
      }
    }
    mesh('空心支承柱',v,idx)
  }

  // The D-pad has a cross of four hollow posts; the other half only has one.
  for (const [x,y] of [[-21,-.3],[-21,-17.5],[-29.6,-9],[-12.4,-9],[22,-6]])
    tube(x,y,-2.67,2.49,1.72)
  web('方向键支承十字筋 · 横',[[-27.29,-9,-5.48],[-14.71,-9,-5.48]],.77)
  web('方向键支承十字筋 · 纵',[[-21,-15.2,-5.42],[-21,-2.61,-5.42]],.77)
  web('左侧连接筋',[[-31.94,-9,-6.49],[-35.23,-9,-6.49]])
  web('右侧连接筋',[[24.33,-6,-6.49],[35.25,-6,-6.49]])

  for(const s of [-1,1]){
    const rib=(name,a,w)=>web(name,a.map(([x,y,z])=>[x*s,y,z]),w)
    // Four long tapered ribs against the trigger beam. The inner pair
    // runs on either side of the Type-C guide, the other pair ends at a post.
    tube(s*21.8,29,-11.55,2.43,1.06)
    rib('连柱纵筋',[[21.8,26.74,-11.99],[21.8,24.5,-12.02],[21.8,14,-13.43],[21.8,9.1,-15.54],[21.8,8.9,-15.77]],.68)
    rib('接口两侧纵筋',[[10.65,38.32,-9.74],[10.65,36.55,-10.6],[10.65,33,-11.61],[10.65,15.8,-12.34],[10.65,10.1,-14.46],[10.65,7.22,-15.77]],.72)
    rib('上角传力筋',[[23.05,30.86,-12.23],[24.21,33.29,-12.16]],.68)
    rib('上角螺柱侧撑',[[28.07,35.61,-9.22],[29.21,35.61,-9.54],[29.62,35.61,-12.75]],.72)
    // Outboard wall between the control PCB and the curved grip.
    rib('握把纵隔板',[[35.52,-24.5,-3.06],[35.33,-22.7,-3.06],[35.22,-18,-4.02],[35.22,5,-4.18],[35.12,8,-5.7],[35.12,11.5,-11.34],[35.12,22.96,-12.13],[35.36,25.23,-13.89]],.78)
    rib('隔板根部加强筋',[[35.38,-20,-7.07],[36.49,-20,-9.2],[39.7,-20,-19.34]],.6)
    rib('隔板根部短筋',[[35.29,7.2,-9.09],[37.82,7.2,-17.88]],.64)
    rib('扳机让位槽加强筋',[[35.07,23.71,-12.72],[39,23.71,-12.87],[41.27,23.71,-13.1],[43.39,23.71,-17.23]],.69)
    rib('扳机让位槽斜撑',[[40.02,23.7,-13.04],[40.02,21.32,-17.95]],.61)
    // Parallel triangular gussets rise on the grip flanks. The sloping ends
    // stay below the motor starter leads and the eccentric weights.
    for(const [x,y,z,dx] of [[66.75,12.4,-8.13,1.8],[68.32,3.41,-7.16,1.49],[70.46,-4.5,-7.24,1.13],[72.15,-17.5,-9.46,.6],[72.68,-33.7,-11.72,-.28],[72.16,-39.72,-13.26,-.53]]){
      const bottom=floor(s*(x-4),y-dx)
      rib('握把侧壁斜筋',[[x-4,y-dx,bottom+.73],[x-3.71,y-dx*.93,bottom+1.8],[x-.7,y-dx*.17,z-.55],[x,y,z]],.68)
    }
    // Shallow curved stop below the eccentric, with a return and two wings.
    for(const side of [-1,1]){
      const path=[]
      for(let i=-9;i<=9;i++){
        const u=i*5.6/9
        path.push([57.5+u,-36.2+.18*u+.031*u*u+side*1.42,-19.52])
      }
      rib('握把弧形限位座',path,.69)
      const u=side*5.6,x=57.5+u,y=-36.2+.18*u+.031*u*u
      rib('限位座端壁',[[x,y-1.44,-19.59],[x,y+1.44,-19.59]],.68)
      rib('限位座侧撑',[[x,y,-20.31],[x+3.28*side,y+.38*side,-26.45]],.62)
    }
    for(const [x,y,xx,yy] of [[62.7,-53,57.38,-53],[65.26,-50.4,65.19,-46.91],[67.91,-53,69.54,-53]]){
      rib('底端螺柱加强筋',[[x,y,-18.73],[x+.12*(xx-x),y+.12*(yy-y),-18.88],
        [xx,yy,Math.max(floor(xx*s,yy)+.69,-28.4)]],.7)
    }
  }
}
