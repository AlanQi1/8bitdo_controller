import {shoulder} from './shoulder.js';
import {screw} from './screw.js';
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

// Photos 03–05 and 12 show the bridge from the back. X here is the
// player's right, so the larger eccentric is on the negative X side.
export function addDrive(part) {
  const PI = Math.PI, HALF = PI / 2, TAU = 2 * PI;
  const V = (x,y,z) => new T.Vector3(x,y,z);
  const mat = (name,color,roughness,metalness=0) =>
    new T.MeshStandardMaterial({name, color, roughness, metalness});
  const green = mat('支架 · 墨绿','#414938',.42);
  const pull = mat('扳机 · 深绿','#404c3c',.37);
  const olive = mat('肩键 · 橄榄绿','#75745b',.42);
  const edge = mat('卡扣','#313829',.48);
  const steel = mat('镀镍钢','#c5c7c3',.29,.76);
  const bright = mat('叠片配重','#e4ded2',.22,.8);
  const iron = mat('机壳','#a3a9aa',.39,.63);
  const blackSteel = mat('发黑钢','#565047',.29,.68);
  const dark = mat('孔底','#141720',.79);
  const rubber = mat('减震泡棉','#1b1c21',.92);
  const foam = mat('泡棉压纹','#26282d',.84);
  const ivory = mat('插头','#f2eddf',.57);
  const red = mat('红引线','#c32436',.44);
  const black = mat('黑引线','#171b20',.49);
  const blue = mat('蓝引线','#1a3057',.45);
  const gold = mat('接线片','#d7af65',.29,.71);
  const magnet = mat('扳机磁体','#888e96',.24,.78);
  const coin = mat('扳机纽扣马达','#c1c4c6',.32,.7);
  const spring = mat('回位扭簧','#d4d7da',.26,.68);
  const rib = mat('扳机磁臂','#495541',.41);

  // Bake each small subassembly by material, preserving the parent as
  // the origin for selection, explosion, and the portable glTF export.
  function unit(id,name,build) {
    const node = new T.Group();
    build(node);
    node.updateMatrixWorld(true);
    const batches = new Map();
    node.traverse(m => {
      if (!m.isMesh) return;
      const g = m.geometry.clone().applyMatrix4(m.matrixWorld);
      let list = batches.get(m.material);
      if (!list) batches.set(m.material, list={p:[], n:[], f:[]});
      const base = list.p.length/3;
      for(const a of g.attributes.position.array) list.p.push(a);
      for(const a of g.attributes.normal.array) list.n.push(a);
      if(g.index) for(const i of g.index.array) list.f.push(i+base);
      else for(let i=0; i<g.attributes.position.count; i++) list.f.push(base+i);
      g.dispose();
    });
    for(const [material, {p,n,f}] of batches) {
      const g = new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(p,3));
      g.setAttribute('normal',new T.Float32BufferAttribute(n,3));
      g.setIndex(f);
      const mesh = new T.Mesh(mergeVertices(g),material);
      g.dispose();
      mesh.name = name+' · '+material.name;
      part(id).add(mesh);
    }
  }
  function place(parent, obj, x, y, z, rx=0, ry=0, rz=0) {
    obj.position.set(x,y,z);
    obj.rotation.set(rx,ry,rz);
    parent.add(obj);
    return obj;
  }
  function mesh(parent,g,m,...args) {
    return place(parent,new T.Mesh(g,m),...args);
  }
  function box(p,m,x,y,z,w,h,d,r=0,...rot) {
    const geo = r ? new RoundedBoxGeometry(w,h,d,1,r) : new T.BoxGeometry(w,h,d);
    return mesh(p,geo,m,x,y,z,...rot);
  }
  function cylinder(p,m,x,y,z,r,h,sides=20,...rot) {
    return mesh(p,new T.CylinderGeometry(r,r,h,sides),m,x,y,z,...rot);
  }
  function revolve(p,m,x,y,z,profile,seg=40,...rot) {
    const g=new T.LatheGeometry(profile.map(a=>new T.Vector2(...a)),seg);
    // Three duplicates the poles on every meridian. Keep one triangle
    // per segment at each pole, including for the coin motor and shaft.
    const row=(profile.length-1)*6;
    const start=profile[0][0]===0?3:0, end=row-(profile.at(-1)[0]===0?3:0);
    if(start||end<row)g.setIndex(Array.from(g.index.array).filter((_,i)=>i%row>=start&&i%row<end));
    return mesh(p,g,m,x,y,z,...rot);
  }
  function path(points,kind=T.Shape) {
    const poly = new kind();
    points.forEach(([x,y],i)=>(i?poly.lineTo(x,y):poly.moveTo(x,y)));
    poly.closePath();
    return poly;
  }
  function circle(x,y,r,kind=T.Shape) {
    // Integer wrap keeps the start and end identical after beveling.
    const n=r<1.6?12:18;
    return path(Array.from({length:n},(_,j)=>[x+r*Math.cos(j*TAU/n),y+r*Math.sin(j*TAU/n)]),kind);
  }
  function roundHole(shape,x,y,r) {
    shape.holes.push(circle(x,y,r,T.Path));
  }
  function prism(p,m,shape,z,t,r=0) {
    const opts={depth:t-2*r,curveSegments:6,bevelEnabled:!!r,
      bevelSize:r,bevelThickness:r,bevelSegments:r<.11?1:2};
    return mesh(p,new T.ExtrudeGeometry(shape,opts),m,0,0,z-t/2+r);
  }
  function wire(p,m,r,points,n=20,sides=7) {
    const spline = new T.CatmullRomCurve3(points.map(xyz=>V(...xyz)));
    return mesh(p,new T.TubeGeometry(spline,n,r,sides,false),m,0,0,0);
  }
  function plug(p,x,y,z,rot) {
    const h=place(p,new T.Group(),x,y,z,0,0,rot);
    box(h,ivory,0,0,0,3.09,2.2,2.1,.15);
    box(h,ivory,0,.6,-1.15,2.75,.7,.52,.07);
    for(const q of [-1,1]) {
      box(h,ivory,q*1.59,0,-.48,.39,1.4,.92,.07);
      box(h,dark,q*.7,-.33,-1.05,.91,.97,.04);
      box(h,gold,q*.7,-.35,-1.09,.77,.81,.06);
    }
  }

  // In 17/18 the shaft is visible down the middle of the stack.
  // Stamp the open seat and the pair of reliefs into every lamination.
  function eccentric(p,large) {
    const a = large?8.95:4.7, n = large?6:4;
    const gap=large?1.005:1.035, t=gap-.063;
    const b=.38*a, k=large?.34:.22;
    const profile=new T.Shape();
    profile.moveTo(-a+.9,-.28);
    for(const x of [-b,b]){
      profile.lineTo(x-k,-.28);
      profile.lineTo(x-k*.51,.03);
      profile.lineTo(x+k*.52,.03);
      profile.lineTo(x+k,-.28);
      if(x<0){
        profile.lineTo(-1.11,-.45);
        profile.lineTo(-.91,-.26);
        profile.absarc(0,0,.91,PI,0,true);
        profile.lineTo(.91,-.26);
        profile.lineTo(1.11,-.45);
      }
    }
    profile.lineTo(a-.9,-.28);
    profile.quadraticCurveTo(a,-.28,a,1);
    profile.bezierCurveTo(a,a*.5,a*.55,a*.97,0,a*.97);
    profile.bezierCurveTo(-a*.55,a*.97,-a,a*.5,-a,1);
    profile.quadraticCurveTo(-a,-.28,-a+.9,-.28);
    for(const q of [-1,1]) roundHole(profile,a*.51*q,a*.33,large?1.41:.91);
    const assembly=place(p,new T.Group(),0,-9.1,0,-HALF,0,PI);
    const panel = prism(assembly,bright,profile,-t/2,t,.087);
    for(let i=1;i<n;i++){
      const copy=panel.clone();
      copy.position.z-=i*gap;
      assembly.add(copy);
    }
    const length = n*gap-.07;
    for(const q of [-1,1]) {
      const x=a*.51*q, h=a*.33;
      cylinder(assembly,iron,x,h,-length/2,large?1.34:.84,length+.18,18,HALF);
      cylinder(assembly,steel,x,h,-length-.13,large?1.53:1.04,.21,20,HALF);
      cylinder(assembly,blackSteel,x,h,-length-.24,large?.88:.5,.04,16,HALF);
    }
    revolve(assembly,bright,0,0,0,[[0,-length-.15],[.67,-length-.15],
      [.78,-length-.11],[.81,-length-.03],[.81,2.25],[0,2.25]],24,HALF);
  }
  // Roll the whole relief around the motor, including its centre. Merely
  // bending the corners of a box buries its flat faces inside the sleeve.
  function sleevePad(body,angle) {
    const xyz=[],f=[];
    function band(w,h,r,radius){
      const curve=[];
      for(let i=0;i<=3;i++)curve.push([-w+r-r*Math.cos(i*PI/6),h-r+r*Math.sin(i*PI/6)]);
      for(let i=-3;i<=3;i++)curve.push([(w-r)*i/4,h]);
      for(let i=3;i>=0;i--)curve.push([w-r+r*Math.cos(i*PI/6),h-r+r*Math.sin(i*PI/6)]);
      const base=xyz.length/3, n=curve.length, count=n*2;
      for(const sign of [-1,1]){
        for(const [x,y] of curve){
          const u=x/12.43;
          xyz.push(radius*Math.sin(u),sign*y,radius*Math.cos(u));
        }
        curve.reverse();
      }
      if(base)for(let i=0;i<count;i++){
        const a=base+i,b=base+(i+1)%count;
        f.push(a-count,b-count,a,b-count,b,a);
      }
      return {base,n};
    }
    band(5.82,2.92,1.06,12.32);
    band(5.69,2.79,.95,12.59);
    band(5.55,2.65,.82,12.71);
    band(5.42,2.52,.69,12.66);
    const {base,n}=band(5.25,2.35,.52,12.55);
    for(let i=0;i<n-1;i++){
      const a=base+i,b=base+2*n-1-i;
      f.push(a,a+1,b,b,a+1,b-1);
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
    g.setIndex(f);
    g.computeVertexNormals();
    mesh(body,g,foam,0,0,0,0,angle);
  }
  function gripMotor(p,s) {
    const a = .18*s;
    const body=place(p,new T.Group(),s*56,-25,-3,0,0,a);
    revolve(body,iron,0,0,0,[[0,-6.69],[8.1,-6.69],[10.43,-6.52],
      [10.92,-6.39],[11.23,-6.13],[11.42,-5.84],[11.5,-5.53],
      [11.5,5.73],[11.42,6.01],[11.26,6.2],[11.07,6.3],[10.85,6.31],
      [10.64,6.16],[10.49,6.29],[0,6.29]],48);
    // Recesses around the stamped end cap, shaft collar and bearings.
    for(const q of [-1,1]) {
      revolve(body,steel,0,0,0,[[2.66,6.16],[3.07,6.16],[3.07,6.74],
        [3,6.97],[2.86,7.09],[2.73,7.12],[1.42,7.12],[1.42,6.16]],28,q<0?PI:0);
      cylinder(body,blackSteel,0,7.15*q,0,1.62,.23,24);
      cylinder(body,bright,0,7.28*q,0,1.14,.22,24);
      for(const i of [0,1,2,3]) {
        const angle=.63+i*HALF;
        const x=Math.sin(angle)*8.63, z=Math.cos(angle)*8.63;
        cylinder(body,dark,x,q<0?-6.67:6.32,z,.77,.12,12);
      }
    }
    // Recessed seams and raised rectangular pads in the acoustic sleeve.
    revolve(body,rubber,0,0,0,[[11.28,-5.66],[12.2,-5.66],[12.46,-5.47],[12.46,-3.81],
      [12.23,-3.53],[12.43,-3.22],[12.43,3.25],[12.25,3.5],[12.46,3.87],
      [12.46,5.21],[12.21,5.41],[11.27,5.41]],48);
    for(let i=0;i<4;i++)sleevePad(body,HALF*i);
    eccentric(body,s<0);
    for(const q of [-1,1]){
      const terminal = V(-8.45*s+q*.89,6.57,-4.7);
      box(body,gold,...terminal.toArray(),1.15,.62,2.47,.16);
      terminal.applyAxisAngle(V(0,0,1),a).add(body.position);
      // Carry the spacing around the bend and turn the two leads up
      // into the crimp faces, clear of the board's socket side walls.
      const d=q*s;
      wire(p,q===1?red:black,.384,[
        terminal.toArray(),[s*45+q*.68,-16.6-d*.32,-9.6],[s*47.1,-14.7-d*.57,-10.4+d*.19],
        [s*57.3,-12.2-d*.57,-8.8+d*.21],[s*61.3+q*.57,-10.3-d*.29,-7+d*.18],
        [s*60.5+q*.37,-7.5+d*.42,-5.9+d*.21],[s*56.6,-7+d*.58,-5.2+d*.21],
        [s*49,-8.66+d*.55,-5.76+d*.39],[s*45.9+q*.34,-9.11+d*.31,-6.53+d*.51],
        [s*45+q*.68,-9.43,-6.18],
        [s*45+q*.7,-9.65,-5.22]
      ],46,8);
    }
    plug(p,s*45,-10,-4.28,PI);
  }
  unit('big','左握把电机 · 六层配重',p=>gripMotor(p,-1));
  unit('small','右握把电机 · 四层配重',p=>gripMotor(p,1));

  // Double-wall keycaps. Slow the sampling near the axes to offset the
  // superellipse exponent. Two independent poles close the crown and
  // its lining without a pinhole or a crease around the finger pad.
  function skin(p,m,s,rows,q,power,point) {
    const verts=[], indices=[];
    const bend = x=>Math.sign(x)*Math.pow(Math.abs(x),power);
    const rings=rows.map(row=>{
      const pole=row[1]===0, base=verts.length/3;
      for(let j=0;j<(pole?1:q);j++){
        const t=TAU*j/q, u=t-.085*Math.sin(t*4);
        verts.push(...point(row,bend(Math.cos(u)),bend(Math.sin(u))));
      }
      return j=>base+(pole?0:j%q);
    });
    const tri=(a,b,c)=>s>0?indices.push(a,b,c):indices.push(a,c,b);
    rings.forEach((at,i)=>{
      const next=rings[(i+1)%rows.length];
      for(let j=0;j<q;j++){
        const a=at(j),b=at(j+1),c=next(j),d=next(j+1);
        if(a!==b)tri(a,c,b);
        if(c!==d)tri(b,c,d);
      }
    });
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(verts,3));
    g.setIndex(indices);
    g.computeVertexNormals();
    mesh(p,g,m,0,0,0);
  }
  function loft(p,m,s,rows,tilt,power) {
    skin(p,m,s,rows,52,power,([y,w,z,r],dx,dz)=>
      [s*(44+w*dx),y-tilt*w*dx,z+r*dz]);
  }
  // The lower edge of each trigger follows the U cutout in the lid. The
  // side that faces the shoulder rises clear of the axle. Both the inside
  // and outside are built off the same edge, with a return along the bottom.
  function leverSkin(p,s) {
    const ease=(v,a,b)=>T.MathUtils.smoothstep(v,a,b);
    const sections=[
      // height, half width, centre Z, depth radius, skirt blend, roundover
      [30,10.56,-14.65,9.26,1,.05],
      [30,10.76,-14.65,9.43,1,.23],
      [30,10.79,-14.67,9.52,1,.55],
      [31,10.73,-14.83,9.71,.86,.58],
      [32,10.61,-14.91,9.78,.64,.53],
      [33.4,10.47,-14.97,9.93,.42,.49],
      [35,10.30,-14.79,9.89,.22,.39],
      [36.8,10.17,-14.25,9.46,.11,.18],
      [37.5,10.08,-14.09,9.32,.04,.08],
      [38.1,10.02,-14.12,9.43,0,0],
      [39.0,9.96,-14.66,9.95,0,0],
      [39.72,9.87,-15.26,10.42,0,0],
      [40.48,9.62,-15.79,10.71,0,0],
      [40.82,9.44,-16.04,10.63,0,0],
      [41.15,9.22,-16.34,10.35,0,0],
      [42.06,8.5,-17.44,9.14,0,0],
      [42.91,7.28,-18.66,7.28,0,0],
      [43.43,5.52,-19.77,5.12,0,0],
      [43.76,3.27,-20.77,3,0,0],
      [43.9,0,-21.13,0,0,0],
      [42.44,0,-21.13,0,0,0],
      [42.21,3.15,-20.61,2.75,0,0],
      [41.55,5.12,-19.45,4.80,0,0],
      [40.73,6.55,-17.70,6.94,0,0],
      [39.34,7.82,-15.16,8.1,0,0],
      [38.1,8.55,-14.13,7.89,0,0],
      [36.8,8.69,-14.23,7.94,.11,.18],
      [35,8.82,-14.67,8.37,.22,.39],
      [33.4,9,-14.91,8.5,.42,.49],
      [32,9.12,-14.95,8.34,.64,.53],
      [31,9.25,-14.89,8.34,.86,.58],
      [30,9.32,-14.70,8.1,1,.5],
      [30,9.43,-14.65,8.19,1,.17],
      [30,9.63,-14.65,8.34,1,.05]
    ];
    skin(p,pull,s,sections,72,.7,([y,w,z,r,m,t],dx,dz)=>{
      const x=44.5+w*dx,depth=z+r*dz;
      const u=Math.max(0,10.79*Math.abs(dx)-3.45);
      const edgeY=35-Math.sqrt(7.48**2-u*u);
      const lift=ease(dz,-.15,.56);
      // At rest the swept edge must stand off the lip. At the end of
      // a short press the skirt approaches the U instead of cutting it.
      const hem=edgeY+(35.80-edgeY)*lift+Math.max(0,-depth-8.06)*.14;
      const level=Math.max(y-.107*w*dx,hem+.65+(1-m)*.81);
      return [s*x,m*(hem+t)+(1-m)*level,depth];
    });
  }
  // The side view at 1:48 and the loose assembly at 6:04 in Thales
  // Campos' 82CF teardown show a ribbed, moving outboard leg. Its tip
  // faces the three-pin package on MAIN (photo 14). The paired wires
  // are inboard, on a different path. Dimensions are photo estimates.
  function magnetArm(p,s) {
    const x=53.4*s;
    const arm=place(p,new T.Group(),x,0,0,0,HALF);
    // Section coordinates are (-Z, Y), thickness measured along X.
    const web=path([[10.59,32.22],[12.07,32.34],[12.16,28.54],
      [14.22,10.19],[14.21,7.08],[13.73,6.45],[9.65,6.45],
      [9.65,11.35],[9.46,23.1],[10.75,26.86]]);
    prism(arm,rib,web,0,1.13,.13);
    const flange=path([[13.59,9.92],[11.47,28.39],[11.47,32.13],
      [12.34,32.13],[12.34,28.54],[14.72,9.92]]);
    prism(arm,rib,flange,0,4.46,.12);
    prism(arm,rib,path([[9.80,10.38],[9.25,23.13],[10.67,26.6],
      [10.61,31.72],[11.51,31.72],[11.59,26.53],[10.35,22.94],
      [10.84,10.38]]),0,4.53,.12);
    // Inboard gusset ties the moving leg to the cap, clear of its journals.
    box(p,pull,51.32*s,32.43,-13.65,4.95,3.02,4.35,.4);
    box(p,pull,50.50*s,34.01,-11.32,2.78,3.45,4.54,.26);
    // Leave the pole face open. Four separate lips form the pocket.
    box(p,rib,x,8.45,-12.25,5.07,4.93,4.72,.32);
    for(const a of [-1,1]) {
      box(p,rib,x+a*2.23,8.45,-8.09,.61,4.88,4.48,.13);
      box(p,rib,x,8.45+a*2.12,-8.09,4.21,.66,4.48,.11);
    }
    box(p,magnet,x,8.45,-7.91,3.78,3.52,4.07,.14);
  }
  function trigger(p,s) {
    const x=s*44.5;
    leverSkin(p,s);
    magnetArm(p,s);
    // The return behind the fingertip follows the opening in the rear shell.
    const lower=[],upper=[];
    for(let j=-14;j<=14;j++){
      const dx=8.94*j/14, u=Math.max(0,Math.abs(dx)-3.45);
      const y=37.43-Math.sqrt(7.68**2-u*u);
      lower.push([x+dx,y]);
      upper.push([x+dx,y+1.26]);
    }
    const sill=path([...lower,...upper.reverse()]);
    const returnGeo=prism(p,pull,sill,-18.31,8.82,.12).geometry;
    // Match the return to the curved cap in depth as well as height.
    // A flat extrusion leaves two sharp corners outside the finger pad.
    const rim=returnGeo.attributes.position;
    for(let i=0;i<rim.count;i++){
      const u=Math.abs(rim.getX(i)-x)/9.06;
      const rear=(4.29-rim.getZ(i))/8.82;
      rim.setZ(i,rim.getZ(i)+rear*3.79*u**3);
    }
    returnGeo.computeVertexNormals();
    box(p,edge,x,28.47,-11.89,3.21,2.51,1.34,.21);
    box(p,edge,x,29.44,-13.23,3.28,.9,1.84,.18);
    // 8BitDo lists coin motors for the Xbox Ultimate C. Their exact
    // diameters and the concealed retainers are not visible in photo 04.
    const motorY=35.47;
    revolve(p,coin,x,motorY,-17.47,[[0,-1.48],[3.77,-1.48],[4.04,-1.33],
      [4.19,-1.11],[4.19,.96],[4.05,1.27],[3.85,1.39],[0,1.39]],36,HALF);
    cylinder(p,steel,x,motorY,-16.04,3.72,.13,36,HALF);
    cylinder(p,edge,x,motorY,-15.94,3.22,.12,32,HALF);
    cylinder(p,green,x,motorY,-19.32,4.42,.84,36,HALF);
    box(p,green,x,motorY,-21.15,6.66,5.83,3.14,.38);
    for(const a of [-1,1]) {
      box(p,green,x+a*4.58,motorY,-17.58,.89,2.39,4.41,.17);
      box(p,edge,x+a*4.20,motorY,-15.39,1.83,2.32,.69,.15);
      box(p,gold,x+a*1.27,32.15,-15.86,.83,1.36,.24,.11);
      // The spring slips onto the inboard journal between the boss and fork.
      // Turned axle ends just clear the sides of the open journals.
      // Leave the winding length unchanged between the boss and fork.
      revolve(p,steel,x+a*9.05,33.15,-8.06,[[0,-2.42],[.77,-2.42],
        [.93,-2.27],[.93,2.27],[.77,2.42],[0,2.42]],20,0,0,HALF);
      revolve(p,edge,x+a*5.25,33.15,-8.06,[[0,-1.885],[1.89,-1.885],
        [2.04,-1.82],[2.12,-1.67],[2.12,1.67],[2.04,1.82],[1.89,1.885],
        [0,1.885]],22,0,0,HALF);
      box(p,pull,x+a*5.25,36.11,-7.71,3.77,5.9,3.62,.22);
    }
    // Moulded rib and ledge for the moving leg. The hooked tip lies
    // underneath the ledge so rotation of the finger pad winds the coil.
    box(p,pull,s*38.95,35.19,-10.91,1.30,2.82,2.45,.21);
    box(p,pull,s*37.68,34.92,-10.51,1.9,.50,2.33,.13);
    box(p,pull,s*37.86,34.02,-10.79,1.42,.57,1.14,.11);
    box(p,pull,s*37.65,34.43,-11.56,1.09,.81,.53,.085);
  }
  // iFixit guide 197755 step 9 shows a handed spring on the inner end
  // of each Ultimate trigger. Coil count, tang lengths and seats for
  // the Xbox C are a reconstruction, not measured production dimensions.
  function returnSpring(p,s) {
    const path=[[42.05,22.36,-8.83],[41.75,22.32,-8.83],
      [40.39,22.32,-8.83],[40.09,22.42,-8.83],[40.02,22.74,-8.83],
      [39.83,27.94,-8.75],[39.54,28.55,-8.66],[35.87,30.49,-7.31],
      [35.44,30.99,-6.97],[35.39,31.47,-6.81],[35.39,32.78,-6.72]];
    const n=72,turns=3.25;
    for(let j=0;j<=n;j++){
      const t=j/n, a=HALF-TAU*turns*t;
      path.push([35.39+1.60*t,33.15+1.34*Math.cos(a),-8.06+1.34*Math.sin(a)]);
    }
    path.push([36.99,34.49,-8.53],[36.99,34.49,-10.57],
      [37.08,34.49,-10.86],[37.38,34.49,-10.97],[38.08,34.49,-10.97]);
    // Sample each section explicitly to keep the mesh's cross-sections
    // aligned with the coil when interpolating between the fixed ends.
    const spline=new T.CatmullRomCurve3(path.map(([x,y,z])=>V(x*s,y,z)));
    mesh(p,new T.TubeGeometry(spline,164,.174,9,false),spring,0,0,0);
  }
  function triggerCable(p,s) {
    const x=44.5*s;
    for(const q of [-1,1]) {
      wire(p,q===1?red:blue,.291,[
        [x+q*1.27,32,-15.63],[x+q*.89,31.51,-13.33],[x+q*.71,29.08,-12.14],
        [x+q*.33,25.8,-10.95],[x+q*.38,20.84,-10.98],
        [x+q*.38,14.33,-10.96],[x+q*.34,9.92,-9.72],
        [x-s*1.15+q*.34,5.2,-6.48],[s*45.1+q*.43,2.22,-4.25],[s*46+q*.67,.88,-3.51]
      ],28);
    }
  }
  for(const s of [-1,1]) {
    unit('triggers',s<0?'左扳机 LT':'右扳机 RT',p=>trigger(p,s));
    unit('triggers',s<0?'LT 内侧回位簧':'RT 内侧回位簧',p=>returnSpring(p,s));
    unit('triggers','扳机引线',p=>triggerCable(p,s));
    unit('triggers','扳机插头',p=>plug(p,s*46,0,-4.28,-s*HALF));
    unit('bumper',s<0?'左肩键 LB':'右肩键 RB',p=>shoulder(p,s,{loft,olive,green,path,prism,revolve,roundHole,box}));
  }

  const screws=[[-61.18,24,-6.68],[61.18,24,-6.68],[-10.5,30.7,-9.43],
    [10.5,30.7,-9.43],[-10.5,8,-9.43]];
  unit('beam','横梁',p=>{
    const outline = path([[-55.7,13.38],[-54.89,12.18],[-14.28,12.18],
      [-13.44,8],[-12.6,5.98],[-8.5,5.98],[-2.42,7.15],[-.66,9.45],[2,10.18],
      [4.19,12.18],[55.03,12.18],[55.7,13.28],[55.7,31.02],[35.4,31.02],
      [32.4,33.5],[28.6,33.5],[27.33,32.25],[23.66,32.25],[22.4,33.5],
      [8.17,33.5],[7.43,32.61],[-7.43,32.61],[-8.17,33.5],
      [-22.4,33.5],[-23.66,32.25],[-27.33,32.25],[-28.6,33.5],
      [-32.4,33.5],[-35.4,31.02],[-55.7,31.02]]);
    for(const s of [-1,1]) {
      outline.holes.push(path([[16.22,31.5],[21.97,31.5],[22.38,31.39],
        [22.64,31.11],[22.71,30.75],[22.71,24.28],[22.59,23.89],
        [22.27,23.67],[21.92,23.7],[21.58,23.93],[15.88,30.38],
        [15.71,30.74],[15.76,31.13],[15.93,31.38]].map(([x,y])=>[s*x,y]),T.Path));
    }
    // The two round openings beside the cable guide are only visible
    // on the player's left (right of the detached bridge in photo 04).
    for(const y of [15.42,19.86])roundHole(outline,-48.03,y,1.36);
    for(const [x,y] of screws.slice(2)) roundHole(outline,x,y,1.36);
    prism(p,green,outline,-5.68,1.58,.16);
    // Shallow circular impressions inside the moulded rib bays (03/04).
    function imprint(x,y,r){
      revolve(p,green,x,y,0,[[0,-6.54],[r-.23,-6.54],[r-.13,-6.62],
        [r,-6.62],[r+.095,-6.43]],18,HALF);
    }
    for(const x of [-27.93,-6.33,6.33,27.93])imprint(x,15.26,1.54);
    // The recesses in the moulded part are left open between the ribs.
    for(const y of [12.51,18.04,23.58]) box(p,green,0,y,-8.21,64.39,.69,4.01,.12);
    for(const x of [-32,-20,0,20,32]) {
      box(p,green,x,17.91,-8.11,.73,11.38,3.91,.11);
    }
    box(p,green,0,33.22,-8,44.62,.84,3.84,.12);
    for(const s of [-1,1]){
      box(p,green,25*s,27.97,-6.97,.78,7.94,1.57,.11);
      box(p,green,8.32*s,26.78,-6.97,.78,5.91,1.57,.09);
      box(p,green,41.01*s,12.55,-7.1,18.4,.84,2.64,.12);
      // The fixed tang drops into this open groove on the crossmember.
      box(p,green,40.98*s,22.33,-7.51,2.58,1.44,2.25,.14);
      box(p,green,40.98*s,21.87,-8.93,2.57,.47,.87,.09);
      box(p,green,41.30*s,22.79,-8.93,1.94,.47,.87,.09);
      // Guide walls flank the moving leg. The thickened foot belongs
      // to the lever itself, not to the fixed crossmember.
      box(p,green,50.07*s,20.47,-8.73,1.15,16.6,5.19,.12);
      box(p,green,56.78*s,20.22,-7.54,1.01,12.18,3.18,.16);
      box(p,green,44.50*s,20.73,-7.94,4.15,2.42,3.62,.22);
      box(p,edge,44.50*s,20.73,-10.08,2.86,2.84,.52,.09);
      for(const i of [-1,1]) box(p,green,44.50*s+i*1.52,20.73,-10.55,.77,2.33,2.15,.13);
      for(const i of [-1,1]) {
        // Rear-loading journals let the pivot clear the frame during the explosion.
        const xx=44.5*s+10.38*i, profile=[[1.53,-1.09]];
        for(let n=0;n<=20;n++)profile.push([-1.09*Math.sin(PI*n/20),-1.09*Math.cos(PI*n/20)]);
        profile.push([1.53,1.09],[1.53,1.84],[.84,2.23]);
        for(let n=20;n>=0;n--)profile.push([-2.22*Math.sin(PI*n/20),-2.22*Math.cos(PI*n/20)]);
        profile.push([1.53,-2.22]);
        const socket=place(p,new T.Group(),xx,33.15,-8.06,0,HALF);
        prism(socket,green,path(profile),0,1.54,.065);
        box(p,green,xx,29.36,-7.89,1.46,4.56,3.65,.18);
      }
      // Recessed wall of the rocker pocket, below both keycaps. It meets
      // the tabs behind the two hinge seats and masks the PCB edge.
      box(p,green,44.36*s,36.15,-3.69,21.85,1.04,1.48,.2,0,0,-.012*s);
      for(const a of [-1,1]){
        const u=44.36*s+a*10.26;
        box(p,green,u,33.03,-4.64,1.04,5.95,1.62,.13);
        const outside=a===s;
        box(p,green,outside?s*53.86:u,36.12,outside?1.45:2.8,1.15,1.04,outside?9.17:11.76,.21);
      }
      const ear=path([[54*s,14],[56*s,14],[57.5*s,16],[57.5*s,20.77],
        [62.63*s,21.88],[63.75*s,23.78],[63.15*s,25.62],[61.9*s,26.78],
        [57.4*s,26.78],[56.13*s,28.21],[54*s,28.21]]);
      roundHole(ear,s*61.18,24,1.45);
      prism(p,green,ear,-5.69,1.58,.18);
      const bearing=path([[7.8,33.08],[7.8,37.51],[9,37.51],[12,35.37],
        [17.5,35.37],[18.09,36.29],[20.44,36.29],[21.45,33.08]].map(([u,y])=>[s*u,y]));
      prism(p,green,bearing,-7.04,4.33,.18);
      const gusset=path([[7.94,33.46],[7.94,37.41],[8.88,37.41],
        [9.37,37.08],[12.95,33.91],[14.34,33.72],[14.34,33.46]].map(([u,y])=>[s*u,y]));
      prism(p,green,gusset,-9.39,.81,.1);
      cylinder(p,edge,14.8*s,33.25,-4.17,1.02,6.65,24,HALF);
      revolve(p,green,14.8*s,33.25,0,[[.94,-10.02],[1.2,-10.1],
        [1.37,-10.06],[1.48,-9.96],[1.52,-9.74],[1.52,-9.01],[.94,-9.01]],24,HALF);
      revolve(p,edge,14.8*s,33.25,0,[[0,-10.23],[.81,-10.23],
        [.97,-10.14],[1.01,-9.99],[1.01,-9.11],[0,-9.11]],22,HALF);
      for(const [x,y,r] of [[37.74,15.34,1.68],[36.43,28.59,1.7],[5.36,28.84,1.89]]) {
        imprint(s*x,y,r);
      }
    }
    for(const [x,y,z] of screws.slice(2)){
      const standoff = circle(x,y,2.28);
      roundHole(standoff,x,y,1.32);
      prism(p,green,standoff,(z-6.34)/2,-z-6.34,.11);
      prism(p,green,standoff,-2.97,4.00,.11);
    }
    cylinder(p,green,0,27.52,-6.54,2.74,.39,32,HALF);
    cylinder(p,edge,0,27.52,-6.76,2.05,.06,32,HALF);
    cylinder(p,green,0,27.52,-6.82,1.8,.09,32,HALF);
  });

  // The lightly crowned heads face the back shell; the thread is a
  // continuous helix, with the length referenced to each mounting boss.
  // 03 → 04: only the two ear screws leave the bridge. The three
  // dark heads are still visible on the unit after it is lifted out.
  screws.forEach(([x,y,z],i)=>{
    unit(i<2?'beamScrews':'beam',i<2?'横梁耳螺钉':'横梁内部螺钉',p=>{
      const m=i<2?steel:blackSteel, L=i<2?7.41:7.76;
      screw(p,m,dark,x,y,z-.01,L,1.98,.39*i);
    });
  });
}
