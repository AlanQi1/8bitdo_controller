import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { TessellateModifier } from 'three/addons/modifiers/TessellateModifier.js';

// 01 正面，06–12 背面限位、灯环、导电膜及键帽。+Z 为手指侧。
const tau = 2 * Math.PI;
const crossPoints = d => [[0, d], [-d, 0], [0, -d], [d, 0]];
function mount(p, name, x, y) {
  const g = new T.Group();
  g.name = name;
  g.position.set(x, y, 0);
  p.add(g);
  return g;
}
function plast(name, color, roughness = .5, opt = {}) {
  return new T.MeshStandardMaterial({name, color, roughness, ...opt});
}
function put(parent, mesh, material, x = 0, y = 0, z = 0) {
  const obj = new T.Mesh(mesh, material);
  obj.name = material.name;
  obj.position.set(x, y, z);
  parent.add(obj);
  return obj;
}
function brick(p, mat, x, y, z, w, h, d, corner = .08, rotation = 0) {
  const geom = corner ? new RoundedBoxGeometry(w, h, d, 1, corner) : new T.BoxGeometry(w, h, d);
  const m = put(p, geom, mat, x, y, z);
  m.rotation.z = rotation;
  return m;
}
// Profiles are specified in radius/height order starting at the underside.
function turn(p, mat, profile, n = 48, x = 0, y = 0, angle = 0, length = tau) {
  const geom = new T.LatheGeometry(profile.map(([r,z]) => new T.Vector2(r,z)), n, angle, length);
  geom.rotateX(Math.PI / 2);
  return put(p, geom, mat, x, y);
}
function band(p, mat, inner, outer, low, high, bevel = .08, x = 0, y = 0, n = 48) {
  const a = Math.min(bevel, (outer - inner) / 3, (high - low) / 3);
  const rim = [
    [outer-a,low],[outer,low+a],[outer,high-a],[outer-a,high]
  ];
  const profile = inner === 0
    ? [[0,low],...rim,[0,high]]
    : [[inner+a,low],...rim,[inner+a,high],[inner,high-a],[inner,low+a],[inner+a,low]];
  return turn(p, mat, profile, n, x, y);
}
function path(points, corner = 0) {
  const s = new T.Shape();
  if (!corner) {
    for (const [i,pt] of points.entries()) i ? s.lineTo(...pt) : s.moveTo(...pt);
  } else {
    const vertices = points.map(([x,y]) => new T.Vector2(x,y));
    for (let i=0; i<vertices.length; ++i) {
      const c = vertices[i], prev = vertices[(i+vertices.length-1)%vertices.length], next = vertices[(i+1)%vertices.length];
      const a = c.clone().lerp(prev, Math.min(.5, corner / prev.distanceTo(c)));
      const b = c.clone().lerp(next, Math.min(.5, corner / next.distanceTo(c)));
      if (i) s.lineTo(a.x,a.y);
      else s.moveTo(a.x,a.y);
      s.quadraticCurveTo(c.x,c.y,b.x,b.y);
    }
  }
  s.closePath();
  return s;
}
function hole(shape,x,y,r) {
  const n=r<2 ? 16:24;
  shape.holes.push(path(Array.from({length:n},(_,i)=>{
    const a=(i+.16)*tau/n;
    return [x+r*Math.cos(a),y+r*Math.sin(a)];
  })));
}
function plus(radius, halfWidth, rounding) {
  const a = radius, w = halfWidth;
  return path([[-w,a],[w,a],[w,w],[a,w],[a,-w],[w,-w],[w,-a],[-w,-a],[-w,-w],[-a,-w],[-a,w],[-w,w]],rounding);
}
function cut(p, mat, shape, low, high, b = 0, segments = 6) {
  const geom = new T.ExtrudeGeometry(shape, {
    depth: high-low-2*b, bevelEnabled:!!b, bevelSegments:2,
    bevelSize:b, bevelThickness:b, curveSegments:segments
  });
  return put(p,geom,mat,0,0,low+b);
}
// The key dish and the printed mark on the convex guide button need matching
// curved faces. Bend the faces and their normals by the same height field.
function deform(mesh, height, edge) {
  const old = mesh.geometry;
  const g = new TessellateModifier(edge,10).modify(old);
  const pos = g.attributes.position, norm = g.attributes.normal;
  const v = new T.Vector3();
  for (let i=0;i<pos.count;i++) {
    const x=pos.getX(i), y=pos.getY(i), z=pos.getZ(i), d=.005;
    const dx=(height(x+d,y)-height(x-d,y))/(2*d), dy=(height(x,y+d)-height(x,y-d))/(2*d);
    v.fromBufferAttribute(norm,i);
    v.set(v.x-v.z*dx, v.y-v.z*dy, v.z).normalize();
    norm.setXYZ(i,v.x,v.y,v.z);
    pos.setZ(i,z+height(x,y));
  }
  mesh.geometry=g;
  old.dispose();
  return mesh;
}

// Contact faces are drawn as solids, including the two counters of B.
function glyph(letter) {
  if (letter==='X') return path([[-2.28,2.91],[-1.29,2.91],[0,.75],[1.34,2.91],[2.29,2.91],[.51,.05],[2.38,-2.91],[1.35,-2.91],[0,-.7],[-1.36,-2.91],[-2.34,-2.91],[-.5,.04]]);
  if (letter==='Y') return path([[-2.3,2.91],[-1.29,2.91],[.02,.27],[1.33,2.91],[2.32,2.91],[.45,-.52],[.45,-2.91],[-.43,-2.91],[-.43,-.52]]);
  if (letter==='A') {
    const a=path([[-2.42,-2.91],[-.5,2.91],[.52,2.91],[2.46,-2.91],[1.52,-2.91],[1,-1.35],[-1.02,-1.35],[-1.51,-2.91]]);
    a.holes.push(path([[-.78,-.6],[.78,-.6],[0,1.96]]));
    return a;
  }
  const b=new T.Shape();
  b.moveTo(-1.86,-2.91).lineTo(-1.86,2.91).lineTo(.04,2.91);
  b.bezierCurveTo(2.03,2.91,2.42,.93,1.05,.18);
  b.bezierCurveTo(2.76,-.35,2.29,-2.91,.28,-2.91).closePath();
  for (const [bottom,top,r] of [[.43,2.14,1.23],[-2.14,-.31,1.54]]) {
    const h=new T.Path();
    h.moveTo(-.98,bottom).lineTo(.06,bottom).bezierCurveTo(r,bottom,r,top,.06,top).lineTo(-.98,top).closePath();
    b.holes.push(h);
  }
  return b;
}

function actionKeys(p, m) {
  const keys = [['Y',0,10.5,0],['X',-10.5,0,.25],['A',0,-10.5,-.22],['B',10.5,0,.85]];
  for (const [letter,dx,dy,index] of keys) {
    const g=mount(p,'键帽 '+letter,44+dx,18+dy);
    turn(g,m.gloss,[[0,5.02],[4.96,5.02],[5.18,5.18],[5.21,15.81],[5.17,16.4],
      [5.06,16.88],[4.84,17.26],[4.53,17.55],[4.13,17.73],[3.64,17.8],[0,17.8]],56);
    // Opposing tabs stop the caps rotating in their open-sided guides.
    for (const a of [index,index+Math.PI])
      brick(g,m.black,5.57*Math.sin(a),5.57*Math.cos(a),6.1,2.6,2.15,2.16,.23,-a);
    band(g,m.black,3.28,4.36,4.61,5.07,.1);
    band(g,m.black,0,2.67,4.48,5.08,.15);
    cut(g,m.ink,glyph(letter),17.784,17.842,.008);
  }
}

function thumb(g,m) {
  // Hollow rotating skirt, shaft socket and elastomer overmould.
  turn(g,m.skirt,[[2.28,14.65],[2.28,11.4],[3.07,11.4],[3.24,11.57],[3.43,14.38],
    [5,14.06],[7.8,13.18],[9.4,12.14],[10.53,10.98],[11.78,8.54],[12.03,7.2],
    [12.89,7.2],[12.94,7.62],[12.46,9.52],[11.46,11.44],[10.18,12.96],[8.48,14.23],
    [6.67,15.07],[5.14,15.67],[4.67,16.14],[4.53,17.62],[4.84,18.08],[6.85,18.63],
    [8.24,19.21],[8.4,19.97],[0,19.97],[0,14.65],[2.28,14.65]],64);
  turn(g,m.grip,[[0,19.45],[7.59,19.45],[8.2,19.57],[8.81,19.89],[9.12,20.25],
    [9.26,20.86],[9.26,22.17],[9.18,22.6],[8.95,23.11],[8.53,23.58],[8,23.89],
    [7.47,24],[7.04,23.95],[6.73,23.82],[6.58,23.68],[6.47,23.48],[6.24,23.46],
    [6.06,23.58],[5.75,23.59],[5.03,23.44],[4.22,23.28],[3.41,23.17],[2.1,23.07],[0,23]],72);
  // Four rows of staggered, individually faceted ridges around the thumb rim.
  const verts=[], faces=[], uv=[], n=65;
  for (let j=0;j<4;j++) {
    for(let i=0;i<n;i++) {
      const angle=(i+(j%2)*.5)*tau/n, z=20.56+j*.625, start=verts.length/3;
      for (const [u,v] of [[-.48,0],[0,-.94],[.48,0],[0,.94],[0,0]]) {
        const t=angle+u*tau/n;
        const radius=(u||v ? 9.19 : 9.4)-(j===0?.07:j===3?.04:0);
        verts.push(radius*Math.cos(t),radius*Math.sin(t),z+v*.625);
        uv.push((i+u)/n,(j+v)/4);
      }
      for(let k=0;k<4;k++) faces.push(start+k,start+(k+1)%4,start+4);
    }
  }
  const geom=new T.BufferGeometry();
  geom.setAttribute('position',new T.Float32BufferAttribute(verts,3));
  geom.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geom.setIndex(faces);
  const knurl=geom.toNonIndexed();
  knurl.computeVertexNormals();
  put(g,knurl,m.grip);
}

function lightPipe(g,m) {
  // One segmented carrier window per LED. The lower aperture clears the skirt.
  band(g,m.ivory,13.55,15.5,1.84,2.4,.1,0,0,64);
  band(g,m.ivory,14.29,15.5,4.82,5.64,.12,0,0,64);
  for(let i=0;i<12;i++) {
    const a=(i+.5)*tau/12;
    brick(g,m.ivory,14.79*Math.sin(a),14.79*Math.cos(a),3.6,1.32,1.19,2.54,.1,-a);
  }
  turn(g,m.pipe,[[13.36,2.31],[14.34,2.31],[14.36,5.26],[14.2,8.54],[13.75,10.97],
    [12.28,13.16],[11.88,13.76],[11.88,14.52],[11.7,14.7],[10.56,14.7],[10.39,14.49],
    [10.72,13.95],[12.3,12.03],[13.22,10.42],[13.45,8.53],[13.36,2.31]],64);
  band(g,m.edge,10.39,11.91,14.38,14.71,.13,0,0,64);
}

function dPad(p,m) {
  const g=mount(p,'方向键与中心支点',-21,-9);
  const base = new T.Shape();
  base.absarc(0,0,15.27,-1.19,Math.PI+1.19,false);
  base.closePath();
  base.holes.push(plus(11.68,3.45,.52));
  cut(g,m.black,base,4.64,5.86,.15,12);
  const wall=plus(12.69,4.35,.69);
  wall.holes.push(plus(11.68,3.45,.52));
  cut(g,m.black,wall,5.78,10.97,.09);
  band(g,m.black,0,1.14,2.02,10.88,.17);
  for(let i=0;i<4;i++) {
    const a=i*Math.PI/2;
    brick(g,m.black,Math.sin(a)*6.35,Math.cos(a)*6.35,7.26,.69,12.37,5.48,.07,-a);
    band(g,m.black,0,1.42,4.43,9.34,.1,Math.sin(a)*8.6,Math.cos(a)*8.6,18);
  }
  const dish=(x,y)=>-1.17*Math.max(0,1-(x*x+y*y)/191);
  const keyShape=plus(12.84,4.2,.88);
  hole(keyShape,0,0,3.04);
  const pad=cut(g,m.pad,keyShape,10.98,17.77,.49,4);
  deform(pad,dish,2.65);
  turn(g,m.black,[[0,9.7],[2.47,9.7],[2.68,9.99],[2.68,16.08],
    [2.5,16.23],[2.29,16.17],[1.97,15.98],[1.52,15.83],[.74,15.69],[0,15.65]],40);
  // Recessed triangular arrows point away from the dished central pivot.
  const tri=path([[-2.94,6.12],[0,11.72],[2.94,6.12]],.69);
  tri.holes.push(path([[-2.56,6.36],[0,11.27],[2.56,6.36]],.52));
  const marker=deform(cut(g,m.engraving,tri,17.745,17.819,.01,4),dish,1.1);
  for(let i=1;i<4;i++) {
    const a=marker.clone();
    a.rotation.z=i*Math.PI/2;
    g.add(a);
  }
}

function middleKeys(p,m) {
  const raised=(g,shape)=>cut(g,m.relief,shape,17.39,17.53,.018,4);
  for(const [name,x] of [['视图键',-11.5],['星标键',0],['菜单键',11.5]]) {
    const g=mount(p,name,x,18);
    turn(g,m.olive,[[0,9.43],[3.39,9.43],[3.66,9.57],[3.66,16.73],
      [3.61,17.02],[3.41,17.3],[3.03,17.43],[0,17.43]],40);
    for(const y of [-3.83,3.83]) brick(g,m.olive,0,y,10.19,1.58,1.26,1.28,.16);
    band(g,m.olive,0,2.24,9.18,9.48,.08);
    if(x===0) {
      const pts=Array.from({length:10},(_,i)=>{
        const r=i%2 ? 1.26 : 2.44;
        return [Math.sin(i*tau/10)*r,Math.cos(i*tau/10)*r];
      });
      raised(g,path(pts,.155));
    } else if(x>0) {
      for(const y of [-1.35,0,1.35]) brick(g,m.relief,0,y,17.47,3.91,.42,.13,.052);
    } else {
      const view=path([[-.62,.41],[2.06,.41],[2.06,-1.81],[-.62,-1.81]],.08);
      view.holes.push(path([[-.25,.05],[1.69,.05],[1.69,-1.45],[-.25,-1.45]],.05));
      raised(g,view);
      raised(g,path([[-2.12,1.75],[.56,1.75],[.56,.79],[.19,.79],[.19,1.39],[-1.75,1.39],[-1.75,-.11],[-1.07,-.11],[-1.07,-.47],[-2.12,-.47]],.06));
    }
  }
  const g=mount(p,'分享键',0,7);
  function oblong(half,r) {
    const s=new T.Shape();
    s.absarc(half,0,r,-Math.PI/2,Math.PI/2,false);
    s.absarc(-half,0,r,Math.PI/2,1.5*Math.PI,false);
    s.closePath();
    return s;
  }
  cut(g,m.olive,oblong(1.61,1.78),9.7,17.43,.26,10);
  cut(g,m.olive,oblong(1.61,2.56),9.46,10.12,.1,10);
  band(g,m.olive,0,1.55,9.16,9.58,.08);
  raised(g,path([[-1.76,-.37],[-1.43,-.37],[-1.43,-.99],[1.43,-.99],[1.43,-.37],[1.76,-.37],[1.76,-1.31],[-1.76,-1.31]],.05));
  raised(g,path([[0,1.5],[.89,.57],[.66,.36],[.15,.89],[.15,-.63],[-.15,-.63],[-.15,.89],[-.66,.36],[-.89,.57]],.05));
}

function guideKey(p,m) {
  const g=mount(p,'Xbox 导航键',0,31);
  turn(g,m.white,[[0,9.54],[5.16,9.54],[5.28,9.65],[5.28,16.15],[5.22,16.6],
    [5.09,16.96],[4.94,17.18],[4.66,17.36],[4,17.54],[3.3,17.674],[2.5,17.774],
    [1.5,17.855],[0,17.9]],64);
  band(g,m.white,0,5.74,9.18,10.02,.14);
  band(g,m.white,0,2.6,8.89,9.35,.12);
  const emblem=new T.Shape();
  emblem.moveTo(0,3.37)
    .quadraticCurveTo(-2.17,4.76,-3.49,3.69)
    .quadraticCurveTo(-2.49,3.65,-1.11,2.18)
    .bezierCurveTo(-2.98,.36,-4.67,-1.82,-3.66,-3.46)
    .quadraticCurveTo(-3.27,-1.78,0,.97)
    .quadraticCurveTo(3.27,-1.78,3.66,-3.46)
    .bezierCurveTo(4.67,-1.82,2.98,.36,1.11,2.18)
    .quadraticCurveTo(2.49,3.65,3.49,3.69)
    .quadraticCurveTo(2.17,4.76,0,3.37).closePath();
  deform(cut(g,m.mark,emblem,17.76,17.951,.01,9),(x,y)=>-.0195*(x*x+y*y),1.2);

  const lens=mount(p,'导航键导光套',0,31);
  band(lens,m.pipe,5.88,8.19,9.23,10.55,.1);
  band(lens,m.pipe,5.38,5.89,10.3,15.39,.09);
  for(let i=0;i<12;i++) {
    const a=i*tau/12;
    brick(lens,m.edge,6.94*Math.sin(a),6.94*Math.cos(a),10.42,.69,1.86,.4,.06,-a);
  }
  const pad=mount(p,'透明回弹片',0,31);
  band(pad,m.silica,0,8.16,7.98,8.68,.1);
  band(pad,m.silica,7.63,8.1,8.59,9.03,.08);
  band(pad,m.silica,2.37,3.25,8.65,9.03,.1);
  band(pad,m.silica,0,1.41,6.57,8.92,.14);
  for(let i=0;i<3;i++) {
    const a=i*tau/3;
    brick(pad,m.silica,5.23*Math.sin(a),5.23*Math.cos(a),8.76,.54,5.04,.4,.09,-a);
  }
}

// Model both sides of each flexible dome, leaving a cavity around the carbon
// puck. The D-pad has moulded plungers acting on metal domes instead.
function dome(p,m,x,y,r,bottom,top,foot,conductive) {
  const scale=(a)=>a*r;
  turn(p,m.membrane,[
    [0,bottom+.37],[scale(.49),bottom+.37],[scale(.57),bottom+.5],
    [scale(.63),top-.68],[scale(.72),top-.68],[scale(.94),bottom],
    [scale(1.1),bottom],[scale(1.1),bottom+.86],[scale(.98),bottom+.9],
    [scale(.82),top-.24],[scale(.73),top],[scale(.58),top],[scale(.55),top-.08],[0,top-.08]
  ],32,x,y);
  band(p,conductive?m.carbon:m.black,0,scale(.51),foot,bottom+.46,.12,x,y,28);
}
function membranes(part,m) {
  const ab=mount(part('rubberAB'),'动作键四向胶垫',44,18);
  const clover=new T.Shape();
  clover.moveTo(7.55,9.02);
  clover.bezierCurveTo(7.4,20.57,-6.62,20.93,-7.56,11.53);
  clover.bezierCurveTo(-8.04,15.04,-14.1,14.32,-13.41,9.78).lineTo(-12.87,7.23);
  clover.bezierCurveTo(-21.9,4.1,-19.08,-8.61,-9,-7.54).quadraticCurveTo(-7.48,-7.46,-7.55,-9.02);
  clover.bezierCurveTo(-7.4,-20.57,6.62,-20.93,7.56,-11.53);
  clover.bezierCurveTo(8.04,-15.04,14.1,-14.32,13.41,-9.78).lineTo(12.87,-7.23);
  clover.bezierCurveTo(21.9,-4.1,19.08,8.61,9,7.54).quadraticCurveTo(7.48,7.46,7.55,9.02).closePath();
  for(const [x,y] of [[-10.5,10.5],[10.5,-10.5]]) hole(clover,x,y,1.93);
  for(const [x,y] of crossPoints(10.5)) {
    hole(clover,x,y,5.17);
    dome(ab,m,x,y,4.91,1.33,4.54,.85,true);
    band(ab,m.membrane,5.4,6.42,2.04,2.63,.1,x,y,32);
  }
  cut(ab,m.membrane,clover,1.34,2.17,.1,10);

  const dir=mount(part('rubberD'),'方向键缓冲片',-21,-9);
  const round=new T.Shape();
  round.moveTo(-16.59,-11.5).lineTo(-16.59,-.03);
  round.bezierCurveTo(-16.59,12.84,-4.95,20.28,6.68,15.06);
  round.bezierCurveTo(9.39,17.34,13.68,14.71,11.66,11.21);
  round.bezierCurveTo(16.61,6.1,17.83,-2.34,14.11,-8.06);
  round.quadraticCurveTo(9.72,-9.91,7.51,-13.65);
  round.bezierCurveTo(6.96,-14.81,-8.81,-14.71,-13.76,-14.51);
  round.quadraticCurveTo(-16.58,-14.18,-16.59,-11.5).closePath();
  hole(round,-14,-9.5,2.22); // clearance around the left MAIN screw boss
  for(const [x,y] of [[8.5,13],[0,0]]) hole(round,x,y,1.72);
  for(const [x,y] of crossPoints(8.6)) {
    hole(round,x,y,3.43);
    dome(dir,m,x,y,3.27,2.1,4.54,1.74,false);
    const frame=path([[-3.83,3.83],[3.83,3.83],[3.83,-3.83],[-3.83,-3.83]],.3);
    hole(frame,0,0,3.54);
    cut(dir,m.carbon,frame,1.88,2.18,.03,7).position.set(x,y,1.91);
  }
  cut(dir,m.membrane,round,2.05,2.98,.1,12);
  band(dir,m.membrane,1.59,2.26,2.9,3.45,.09);

  const ctr=mount(part('rubberM'),'功能键胶垫',0,18);
  const tee=new T.Shape();
  tee.moveTo(-11.5,5.52).lineTo(11.5,5.52);
  tee.bezierCurveTo(18.37,5.52,19.29,-4.71,11.77,-5.54);
  tee.lineTo(9.94,-5.75).lineTo(6.3,-9.11).lineTo(5.45,-12.16);
  tee.bezierCurveTo(4.52,-17.71,-4.52,-17.71,-5.45,-12.16);
  tee.lineTo(-6.3,-9.11).lineTo(-9.94,-5.75).lineTo(-11.77,-5.54);
  tee.bezierCurveTo(-19.29,-4.71,-18.37,5.52,-11.5,5.52).closePath();
  for(const [x,y] of [[0,-11],[-11.5,0],[0,0],[11.5,0]]) {
    hole(tee,x,y,3.93);
    dome(ctr,m,x,y,3.76,6.84,9.26,y?6.56:5.85,!y);
    band(ctr,m.membrane,4,4.75,7.61,8.16,.07,x,y,28);
  }
  cut(ctr,m.membrane,tee,6.81,7.65,.1,9);
}

// Keep each key separately identifiable in the exported model while batching
// its collars, lettering, ribs and other details by finish.
function bake(group, target) {
  group.updateMatrixWorld(true);
  for (const component of group.children) {
    const materials=new Map();
    for (const mesh of component.children) {
      if (!materials.has(mesh.material)) materials.set(mesh.material,{p:[],n:[],f:[]});
      const {p,n,f}=materials.get(mesh.material);
      const g=mesh.geometry.clone().applyMatrix4(mesh.matrixWorld);
      const pos=g.attributes.position, norm=g.attributes.normal;
      const a=new T.Vector3(), b=new T.Vector3(), c=new T.Vector3();
      const count=g.index?.count ?? pos.count, indices=g.index?.array;
      const lookup=new Map();
      for(let i=0;i<count;i+=3) {
        const j=indices?.[i]??i, k=indices?.[i+1]??i+1, l=indices?.[i+2]??i+2;
        a.fromBufferAttribute(pos,j);
        b.fromBufferAttribute(pos,k).sub(a);
        c.fromBufferAttribute(pos,l).sub(a);
        // The zero-radius end of a revolved profile collapses to a point.
        if (b.cross(c).lengthSq()<1e-13) continue;
        for(const id of [j,k,l]) {
          if(!lookup.has(id)) {
            lookup.set(id,p.length/3);
            p.push(pos.getX(id),pos.getY(id),pos.getZ(id));
            n.push(norm.getX(id),norm.getY(id),norm.getZ(id));
          }
          f.push(lookup.get(id));
        }
      }
      g.dispose();
    }
    for(const [mat,{p,n,f}] of materials) {
      const geometry=new T.BufferGeometry();
      geometry.setAttribute('position',new T.Float32BufferAttribute(p,3));
      geometry.setAttribute('normal',new T.Float32BufferAttribute(n,3));
      geometry.setIndex(f);
      put(target,geometry,mat).name=component.name+' · '+mat.name;
    }
  }
}

export function addCaps(target) {
  const groups=new Map();
  const part=id=>{
    if(!groups.has(id)) groups.set(id,new T.Group());
    return groups.get(id);
  };
  const m={
    black:plast('深色键体',0x1b211e,.43), gloss:plast('釉黑按键',0x172120,.22),
    ink:plast('动作键白字',0xfdfdf9,.35), pad:plast('十字键面',0x333931,.44),
    engraving:plast('方向键刻线',0x111511,.62),
    olive:plast('橄榄绿键体',0x7c7d64,.38), relief:plast('功能浮雕',0x545741,.46),
    skirt:plast('摇杆球面防尘裙',0x171c1a,.24), grip:plast('防滑包胶',0x242e28,.71),
    white:plast('白色导航键',0xfbf8f0,.3), mark:plast('黑色导航键标记',0x121515,.32),
    ivory:plast('导光圈底座',0xe8e3d5,.45),
    pipe:plast('灯环扩散体',0xd5ddd9,.42,{transparent:true,opacity:.68}),
    edge:plast('磨砂光圈',0xada99d,.46),
    silica:plast('透光回弹片',0xc8d9d9,.61,{transparent:true,opacity:.76}),
    membrane:plast('导电胶片',0x2f2e33,.79), carbon:plast('触点及加强筋',0x1b1b1f,.77)
  };
  const sticks = part('caps'), rings=part('rings');
  for(const [label,x,y] of [['左',-44,18],['右',22,-6]]) {
    thumb(mount(sticks,label+'摇杆帽',x,y),m);
    lightPipe(mount(rings,label+'导光圈',x,y),m);
  }
  actionKeys(part('abxy'),m);
  dPad(part('dpad'),m);
  middleKeys(part('menu'),m);
  guideKey(part('home'),m);
  membranes(part,m);
  for(const [id,group] of groups) bake(group,target(id));
}
