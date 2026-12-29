// 82CF circuit boards. Hand-traced from photographs 04, 06, 07, 13–16.
// The white traces illustrate visible routing, not an electrical netlist.
import * as T from 'three';
import {bumperFit} from './bumper-motion.js';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {FontLoader} from 'three/addons/loaders/FontLoader.js';
import face from 'three/examples/fonts/helvetiker_regular.typeface.json' with {type:'json'};

const TAU = Math.PI*2, both = [-1,1];
const vec = (x,y)=>new T.Vector2(x,y);
const glyphs = new FontLoader().parse(face);
function finish(name, color, roughness=.48, metalness=0) {
  return new T.MeshStandardMaterial({name,color,roughness,metalness});
}
const mask=finish('Porcelain solder mask',0xe8ebed,.33,.06);
const ink=finish('Carbon contact',0x242830,.65);
const trace=finish('PCB traces',0xc8d0d1,.38,.15);
const dark=finish('IC epoxy',0x171c22,.54);
const graphite=finish('Gimbal cage',0x393e44,.42,.23);
const tin=finish('Solder',0xc4c8ca,.33,.62);
const steel=finish('Stamped steel',0xb9b8b1,.29,.76);
const brass=finish('Gold finish',0xdbaa55,.32,.59);
const gold=finish('Snap domes',0xefd289,.3,.53);
const ceramic=finish('Capacitors',0x8b6e4e,.43);
const blue=finish('Blue encoder',0x1557ac,.39,.04);
const ivory=finish('Terminal housing',0xe8d9bb,.5);
const lens=finish('LED ceramic',0xfff9e9,.22);
const diode=finish('LED phosphor',0xf8d973,.32,.07);
const ribbon=finish('FFC insulation',0xe8e7d9,.47);

// Circular-arc corners on the board outline, mounting holes and slots.
function outline(points) {
  const s=new T.Shape(), n=points.length;
  for (let i=0;i<n;i++) {
    const [x,y,r=.75]=points[i], p=vec(x,y);
    const toward=j=>{
      const q=vec(...points[(i+j+n)%n]);
      return p.clone().lerp(q,Math.min(.5,r/p.distanceTo(q)));
    };
    const a=toward(-1),b=toward(1);
    if(!i) s.moveTo(a.x,a.y);
    else s.lineTo(a.x,a.y);
    s.quadraticCurveTo(x,y,b.x,b.y);
  }
  s.closePath(); return s;
}
function rect(x,y,w,h,r) {
  return outline([[x-w/2,y-h/2,r],[x+w/2,y-h/2,r],[x+w/2,y+h/2,r],[x-w/2,y+h/2,r]]);
}
function circle(x,y,r) {
  const p=new T.Path(); p.absarc(x,y,r,0,TAU); return p;
}
function solid(s,height,n=5) {
  return new T.ExtrudeGeometry(s,{depth:height,bevelEnabled:false,curveSegments:n}).translate(0,0,-height/2);
}

// Accumulate by finish within each removable assembly to keep draw calls low.
function batch(parent,name) {
  const parts=new Map();
  let frame=new T.Matrix4();
  function place(geo,mat,x=0,y=0,z=0,angle=0) {
    if(geo.index) geo=geo.toNonIndexed();
    geo.rotateZ(angle).translate(x,y,z).applyMatrix4(frame);
    if(!parts.has(mat)) parts.set(mat,[]);
    parts.get(mat).push(geo);
  }
  function local(x,y,z,a,fn) {
    const prev=frame;
    frame=frame.clone().multiply(new T.Matrix4().makeRotationZ(a).setPosition(x,y,z));
    fn(); frame=prev;
  }
  const box=(m,x,y,z,w,h,d,bevel=0,a=0)=>place(bevel?new RoundedBoxGeometry(w,h,d,1,bevel):new T.BoxGeometry(w,h,d),m,x,y,z,a);
  const pad=(m,x,y,z,r,h=.035,n=20)=>place(new T.CylinderGeometry(r,r,h,n).rotateX(Math.PI/2),m,x,y,z);
  function ring(m,x,y,z,r,w=.15,arc=TAU,start=0,n=48) {
    const g=new T.RingGeometry(r-w/2,r+w/2,n,1,start,arc);
    if(z<0) g.rotateX(Math.PI);
    place(g,m,x,y,z);
  }
  function poly(m,z,points,width=.16) {
    for(let i=1;i<points.length;i++) {
      let [x,y]=points[i-1], [u,v]=points[i];
      box(m,(x+u)/2,(y+v)/2,z,Math.hypot(u-x,v-y)+.035,width,.019,0,Math.atan2(v-y,u-x));
    }
  }
  function label(txt,x,y,z,h=1.27,width=1,back=true,m=ink,a=0) {
    const g=new T.ShapeGeometry(glyphs.generateShapes(txt,h),3);
    g.center();g.scale(width,1,1); if(back)g.rotateY(Math.PI);
    place(g,m,x,y,z,a);
  }
  function close() {
    for(const [mat,list] of parts) {
      const joined=mergeGeometries(list,false);
      const mesh=new T.Mesh(joined,mat);
      mesh.name=name+' · '+mat.name;
      parent.add(mesh);
    }
    parts.clear();
  }
  return {place,local,box,pad,ring,poly,label,close};
}

function mainShape() {
  // The left and right arms differ at the two asymmetrical joystick wells.
  const s=outline([
    [-61,-10,1.6],[-40,-15,2],[-39,-21.7,1.7],[-5,-21.7,1],[-3.6,-22.5,1],
    [4,-22.5,.7],[5.3,-21.7,.7],[12,-21.7,2],[22,-23,4],[31,-21.7,3],
    [39,-21.7,2],[39.5,-15,2.2],[61,-10,1.8],[61,21.5,1.5],[59,22.5,1.2],
    [58.6,28,2],[53,28.3,1.8],[52.5,35,3],[36,35,4],[32,33,1.5],
    [18.5,18,2.6],[11.4,26.8,1.9],[14,28.5,1.8],[14,33,2.6],[6,33,.8],
    [5.7,35,.7],[-5.7,35,.7],[-6,33,.8],[-14,33,2.5],[-14,28.5,2],
    [-11.5,26.8,1.8],[-18.5,18,2.9],[-32,32.5,2.4],[-36.5,35,2],
    [-53.7,35,2],[-54,31.8,1],[-59,29,1.7],[-59.15,26.2,.6],
    [-57.8,24.95,.48],[-57.32,22.04,.7],[-61,21.85,1.2]
  ]);
  for(const k of both) for(const [x,y,r] of [[35,-18.5,1.2],[57,-7.5,.95],[10.5,30.7,1.12],[34,8,.8]])
    s.holes.push(circle(x*k,y,r));
  s.holes.push(circle(-10.5,8,1.12),circle(0,-13.3,.84),rect(0,6.15,8.6,3.25,.42));
  return s;
}

function keyShape() {
  // Asymmetric fillets around the left stick and the share key.
  const s=outline([
    [-24.1,40],[-6.7,40,.35],[-6.7,38.7,.3],[-4.6,38.7,.3],[-4.6,40,.3],
    [4.6,40,.3],[4.6,38.7,.3],[6.7,38.7,.3],[6.7,40,.35],[24.1,40],
    [24.1,34.6,1.6],[27,33.5,1],[27,23.5,.75],[24.6,20.6,1.3],[24.3,16.4,1.3],
    [25.8,12.2,1.2],[20,12.95,2.5],[14,12,2.1],[9.1,9.2,1.9],[5,5.2,1.7],
    [3,1.1,1.25],[2.25,-3.75,.5],[-2.8,-3.75,.5],[-3.7,.32,.8],[-6.7,4.5,1.3],
    [-7.9,6.2,.8],[-7.2,8.6,1.9],[-9.6,11.8,2],[-12.7,11.65,1.7],
    [-14.3,10.4,1.25],[-18.9,11.5,1.65],[-25.75,11,2],[-24.7,17.2,2.1],
    [-25.8,22.4,1.3],[-25.8,33.5],[-24.1,34.9]
  ]);
  for(const k of both) {
    for(const [x,y,r] of [[20.5,18,1.09],[21.5,37,.85],[10,37,.82]])
      s.holes.push(circle(k*x,y,r));
    s.holes.push(outline([[k*10.9,32.5,1.6],[k*13.25,31,1.7],[k*11.65,24.25,1.8],[k*10.15,24.25,1.8],[k*8.6,31,1.7]]));
    s.holes.push(outline([[k*15.6,39.5,1.8],[k*18.5,38.6,1.3],[k*18.35,34.1,2],[k*13.3,33.4,1.8]]));
  }
  s.holes.push(circle(0,-1,1.1));
  return s;
}
function plusPad(b,x,y,z,r) {
  // Four separate black quadrants over the white mask.
  for(let i=0;i<4;i++) {
    const a=.071;
    const s=new T.Shape();s.moveTo(.22,.22);s.lineTo(r*Math.cos(a),r*Math.sin(a));
    s.absarc(0,0,r,a,Math.PI/2-a,false);s.closePath();
    b.place(new T.ShapeGeometry(s,6),ink,x,y,z,i*Math.PI/2);
  }
}
function switchTop(b,x,y,z,size,lift) {
  const {box,place}=b;
  box(ink,x,y,z+.04,size+.3,size+.3,.07);
  box(brass,x,y,z+.15,size,size,.24,.11);
  for(const k of both)for(const m of both)
    box(tin,x+k*size*.416,y+m*size*.419,z+.25,size*.153,size*.15,.18);
  const cap=new T.SphereGeometry(size*.466,22,5,0,TAU,0,Math.PI/2);
  cap.scale(1,(lift-.24)/(size*.466),1).rotateX(Math.PI/2);
  place(cap,gold,x,y,z+.24);
}
function resistor(b,x,y,z,a=0,material=dark,len=1.65) {
  const sign=Math.sign(z);
  b.box(tin,x,y,z+sign*.19,len,.78,.38,0,a);
  b.box(material,x,y,z+sign*.23,len*.66,.83,.49,0,a);
}
function chip(b,x,y,z,w,pins) {
  const k=Math.sign(z);
  b.box(dark,x,y,z+k*.57,w,w,1.05,.16);
  b.pad(graphite,x-w*.31,y+w*.31,z+k*1.1,w*.057);
  for(let axis=0;axis<4;axis++)b.local(x,y,z,axis*Math.PI/2,()=>{
    const spacing=w*.91/pins;
    for(let j=0;j<pins;j++) {
      const dx=(j-(pins-1)/2)*spacing;
      b.box(tin,dx,w*.53,k*.125,spacing*.56,.66,.23);
      b.box(steel,dx,w*.515,k*.34,spacing*.53,.21,.38);
    }
  });
}
function logo(b,x,y,z,unit) {
  for(const [i,j] of [[0,1],[1,0],[-1,0],[-2,1],[2,1],[0,-1],[-1,2],[1,2],[0,3]])
    b.box(ink,x+i*unit,y+(j-1)*unit,z,unit*.95,unit*.95,.035);
}
function motorSocket(b,x,y,ang) {
  b.local(x,y,-.7,ang,()=>{
    for(const k of both) {
      b.box(tin,k*3.14,0,-.21,2.08,3,.39);
      b.box(brass,k*2.59,.53,-.86,.58,1.88,1.53);
      b.box(ivory,k*1.93,0,-1.36,.57,3.32,2.72,.13);
      b.box(brass,k*.795,.03,-1.38,.42,.45,2.25);
      b.box(tin,k*.795,-1.89,-.28,.54,1.32,.56);
    }
    b.box(ivory,0,0,-.37,4.1,3.1,.72);
    b.box(ivory,0,1.51,-1.48,3.65,.51,2.42);
    b.box(ivory,0,-1.51,-1.21,3.75,.46,1.84);
    b.poly(ink,-.024,[[-3,-3],[-1.6,-3]]);
    b.poly(ink,-.024,[[1.6,-3],[3,-3]]);
    b.poly(ink,-.024,[[2.3,-3.7],[2.3,-2.3]]);
  });
}
function flatSocket(b,y,z) {
  b.local(0,y,z,0,()=>{
    b.box(ivory,0,0,-.86,9.25,4.1,1.72,.18);
    b.box(dark,0,-1.44,-1.15,8.1,1.34,1.42,.09);
    b.box(graphite,0,-1.4,-1.93,7.95,.92,.3,.08);
    for(let j=0;j<10;j++) b.box(brass,(j-4.5)*.52,2.18,-.32,.26,1.36,.53);
    for(const k of both)b.box(tin,k*4.61,.1,-.45,.49,2.7,.88);
  });
}

// Shell stamping seen in photos 04 and 14. Local +Y points towards the
// rear-shell opening. Keep the rolled front of the shield open to the tongue.
function usbSocket(b) {
  const z=-2.36, halfFlat=2.81, arc=28, n=2*(arc+1)
  // A continuous section from the outside of the stamping, around the
  // rounded mouth and back to its solder end. Units follow the board scale.
  const section=[[27.88,1.595],[27.90,1.63],[27.96,1.64],
    [35.57,1.64],[35.65,1.657],[35.73,1.657],[35.79,1.635],
    [35.83,1.583],[35.845,1.51],[35.83,1.445],[35.77,1.4],
    [35.65,1.37],[35.42,1.355],[27.95,1.355],[27.88,1.385]]
  const xyz=[],idx=[]
  section.forEach(([y,r],i)=>{
    for(let j=0;j<n;j++){
      const s=j>arc?-1:1,t=(j%(arc+1))/arc*Math.PI-Math.PI/2
      xyz.push(s*(halfFlat+r*Math.cos(t)),y,z+s*r*Math.sin(t))
      const a=i*n,b=((i+1)%section.length)*n,k=(j+1)%n
      idx.push(a+j,b+j,b+k,a+j,b+k,a+k)
    }
  })
  const metal=new T.BufferGeometry()
  metal.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  metal.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(xyz.length/3*2),2))
  metal.setIndex(idx);metal.computeVertexNormals()
  b.place(metal,steel)
  // Recessed base and stepped insulator, leaving an air gap around the tongue.
  b.place(solid(rect(0,0,8.23,2.63,1.31),2.97,10).rotateX(-Math.PI/2),dark,0,29.15,z)
  b.box(ink,0,30.82,z,6.99,.57,1.09,.16)
  b.box(graphite,0,31.16,z,6.89,.44,.83,.12)
  b.box(ink,0,33.05,z,6.64,4.12,.56,.125)
  for(const k of both){
    // Rolled tongue edges and the two sets of plated wiping surfaces.
    b.box(steel,k*3.29,33.18,z,.104,3.36,.24,.044)
    for(let i=0;i<12;i++){
      const x=(i-5.5)*.5
      const tip=[0,3,8,11].includes(i)?34.96:34.73
      b.box(brass,x,(31.37+tip)*.5,z+k*.292,.219,tip-31.37,.038,.016)
      if(k>0){
        // Bent solder tails are visible between the base and the silk outline.
        b.box(tin,x,27.64,-1.125,.213,.33,.77,.046)
        b.box(tin,x,27.31,-.819,.242,.88,.226,.05)
      }
    }
    for(const y of [28.73,33.17]){
      b.box(tin,k*4.44,y,-.843,1.31,1.52,.285,.13)
      b.box(steel,k*4.36,y,-1.466,.39,1.09,1.52,.09)
      b.box(tin,k*4.48,y,-1.057,.51,.93,.23,.071)
      b.box(tin,k*4.43,y,.76,.8,1.34,.154,.072)
      b.box(steel,k*4.43,y,.868,.32,.89,.11,.04)
    }
    // Two small stamped dimples and the folded tabs on the back of the shield.
    b.pad(graphite,k*1.85,30.15,-4.013,.56,.044,22)
    b.ring(tin,k*1.85,30.15,-4.06,.482,.16,TAU,0,28)
    b.pad(steel,k*1.85,30.06,-4.073,.31,.044,20)
    b.box(graphite,k*1.94,28.66,-4.016,1.72,1.42,.041,.018)
    b.box(tin,k*1.94,28.37,-4.061,1.49,.91,.081,.038)
  }
}
function interfaces(b) {
  usbSocket(b);
  // 3.5 mm headset socket at the opposite edge.
  b.box(dark,0,-16.4,3.08,6.54,11.98,4.76,.27);
  b.box(brass,0,-20.8,5.45,6.42,2.8,.26,.05);
  b.box(steel,0,-22.36,3.1,6.5,.29,4.74,.12);
  const barrel=new T.CylinderGeometry(2.26,2.26,.59,26).translate(0,-22.77,3.12);
  b.place(barrel,dark);
  b.place(new T.RingGeometry(1.72,2.04,28).rotateX(Math.PI/2),brass,0,-23.08,3.12);
  for(let i=0;i<3;i++)for(const k of both)b.box(tin,k*3.5,-12.3-3.9*i,1.08,1.37,1.24,.71);
  flatSocket(b,19,-.7);
  for(const k of both) {
    motorSocket(b,k*45,-10,Math.PI);
    motorSocket(b,k*46,0,k<0? Math.PI/2:-Math.PI/2);
  }
}
function leds(b,x,y) {
  b.ring(ink,x,y,.735,12.3,.16,TAU,0,80);
  if(x<0)b.ring(ink,x,y,.735,16.36,.12,TAU-.34,2.952,88);
  else b.ring(ink,x,y,.735,16.36,.12,TAU,0,88);
  for(let j=0;j<12;j++) {
    const a=j*Math.PI/6 - (x<0 && j===5 ? .077 : 0);
    b.local(x+14.8*Math.cos(a),y+14.8*Math.sin(a),.7,a,()=>{
      b.box(tin,0,0,.075,2.67,3.65,.15);
      b.box(ivory,0,0,.5,2.87,3.24,.82,.09);
      b.pad(brass,0,0,.924,1.13,.04,16);
      b.pad(lens,0,0,.959,1.03,.078,16);
      b.box(diode,.13,0,1,.55,.53,.08);
      b.box(gold,-.32,.08,1.014,.18,1.76,.095);
      for(const k of both)b.box(tin,k*.99,1.6,.39,.49,.47,.61);
    });
  }
}
function analog(b,x,y,a) {
  b.local(x,y,.7,a,()=>{
    b.box(dark,0,0,.65,13.3,13.2,1.3,.24);
    b.box(graphite,0,0,3.85,12.51,12.51,5.9,.58);
    for(const s of both) {
      b.box(steel,s*6.35,0,4.8,.4,12.64,7.6,.13);
      b.box(steel,0,s*6.35,4.8,12.64,.4,7.6,.13);
      b.box(tin,s*6.18,-4.65,1.98,1,1.24,4);
      b.box(tin,s*6.18,4.65,1.98,1,1.24,4);
    }
    const roof=rect(0,0,13.27,13.27,.62);
    roof.holes.push(circle(0,0,5.24));
    b.place(solid(roof,.66,10),steel,0,0,8.74);
    b.place(new T.SphereGeometry(4.98,20,8,0,TAU,0,Math.PI/2).scale(1,.43,1).rotateX(Math.PI/2),dark,0,0,6.8);
    for(const s of both) {
      b.box(graphite,s*2.53,0,8.34,.89,8.99,1.34,.3);
      b.box(graphite,0,s*2.58,7.81,8.92,1.02,1.13,.28);
    }
    b.pad(ink,0,0,10.93,2.18,5.74);
    b.box(graphite,0,0,13.77,2.92,3.18,.07,.03);
    b.pad(dark,0,0,13.83,.81,.025);
    for(const angle of [0,Math.PI/2]) b.local(0,0,0,angle,()=>{
      b.box(blue,7.93,0,4.36,2.86,9.39,8.3,.47);
      b.box(graphite,9.23,0,4.9,.51,6.06,6.02,.2);
      b.place(new T.CylinderGeometry(2.53,2.53,.51,15).rotateZ(Math.PI/2),blue,9.53,0,4.91);
      for(let p=-1;p<=1;p++)b.box(steel,9.69,p*2.55,1.5,.65,.68,3.01);
    });
    b.box(tin,-7.92,0,4.23,2.85,8.34,7.24,.17);
    b.box(dark,-7.77,0,7.82,2.68,7.54,.88,.15);
    b.pad(graphite,-7.81,0,8.35,1.44,1.43,16);
    for(const k of both)b.pad(tin,-7.81,k*2.66,8.42,.46,.34,12);
  });
}

function frontLogic(b) {
  const z=.728;
  // Pin fan-out alongside the large controller and the crystal.
  for(let j=0;j<10;j++){
    const x=-13.98+j*.49;
    b.poly(trace,z,[[x,16.57],[x,18.14+j*.35],[x+6.8,24.94+j*.35],[x+6.8,29.5]],.17);
    if(j<4) b.poly(trace,z,[[x,10.7],[x,6.01],[x+3.8,2.21]],.13);
    else b.poly(trace,z,[[x,10.7],[x+3.33,10.7],[x+4.3,9.73],[x+4.3,1.7]],.13);
    const y=11.1+j*.47;
    b.poly(trace,z,[[-14.9,y],[-18.7,y],[-21.3,y-2.6],[-25.7,y-2.6]],.13);
  }
  chip(b,-11.7,14.4,.7,6.22,14);
  b.label('JL',-11.7,14.38,1.84,1.44,1,false,graphite);
  b.box(ink,-5.18,19,1,3.67,2.89,.62,.13);
  b.box(gold,-5.18,19,1.42,3.13,2.36,.34,.2);
  b.label('24.000',-5.18,19,1.62,.45,.85,false,ceramic);
  chip(b,0,-.7,.7,3.3,5);
  chip(b,8.4,24.9,.7,2.35,4);
  for(const [x,y,w] of [[7.8,18.7,2.6],[4.3,19.6,2.62],[12.45,15.2,1.4],[11.93,21.1,1.68],[7.36,10.98,1.34],[6,28.83,1.32]]) {
    b.box(dark,x,y,1.21,w,1.9,.96,.095);
    for(const k of both)for(const n of both)b.box(tin,x+k*w*.33,y+n*1.02,.92,.43,.79,.41);
  }
  const smd=[[4.5,16.5],[6.33,15.52],[8.55,13.5],[11.63,13],[12.28,18.27],[15.13,14.77],[15.04,18.47],
    [8.51,21.14],[5.67,22.89],[5.72,24.67],[11.02,24.62],[9.3,28.9],[6.82,7.67],[17.48,7.61],
    [1.3,-6.17],[-1.2,-6.17],[3.33,1.13],[-2.36,1.39],[.17,1.59],[-6.28,11.91],
    [-6.18,13.33],[-6.21,10.51],[-15.95,12.4],[-15.65,17.75],[-7.23,18.65],[-3.04,14.02],
    [-4.77,15.62],[-10.61,28.94],[-8.67,25.1],[-1.71,25.6],[.19,27.9],[1.74,26.02],[-21.54,17.23],
    [-19.7,10.4],[-5.6,-16.6],[-5.9,-19.4],[5.76,-19.77],[6.63,-17.3]];
  smd.forEach(([x,y],i)=>resistor(b,x,y,.7,(i%3===1)?Math.PI/2:0,i%3?dark:ceramic));
  for(const k of both) {
    for(const side of both) {
      for(let j=0;j<3;j++)resistor(b,k*(40+j*2.46),-4.3+side*.91,.7,0,(j+side)%2?ceramic:dark);
      b.poly(trace,z,[[k*39,-4+side*.9],[k*36,-4+side*.9],[k*33.7,-6.3+side*.9]],.23);
    }
    b.box(dark,k*46.19,-6.9,1.2,1.25,2.68,.96,.1);
    for(let j=-1;j<=1;j++)b.box(tin,k*47.12,-6.9+j,.97,1.22,.4,.43);
  }
  for(const [x,y] of [[-45.4,7.55],[-43.64,7.55],[-41.9,7.55],[32.63,-7],[32.63,-5],[32.63,-3]]) {
    resistor(b,x,y,.7,x<0?Math.PI/2:0);
  }
  for(const [x,y] of [[44,7.5],[44,28.5],[33.5,18],[54.5,18]]) {
    plusPad(b,x,y,.749,2.68);
    b.pad(tin,x+2.92,y-1.16,.743,.22,.047,8);
  }
  b.poly(ink,.746,[[25,24],[26.1,13],[28.5,10.8],[30,7.4],[34.8,5.05],[37.2,4.2],[40,1.93],[47,1.33],[51.78,4.42],[53,5.99],[56.4,5.93],[58,11.2],[60.8,14.07]],.145);
  for(const [x,y] of [[-21,-17.6],[-21,-.4],[-29.6,-9],[-12.4,-9]])switchTop(b,x,y,.7,6.96,.96);
  b.poly(ink,.745,[[-38,-16.15],[-34.6,-5.22],[-36.1,.16],[-29,4.75],[-21,7.78],[-13.84,7.51]],.12);
  b.poly(ink,.743,[[-10,9.57],[-8.2,7.1],[-7.32,3.11],[-4.15,-5.72],[-5.26,-13.33],[-11.3,-21.62]],.131);
}

// In photo 14 the connector points down. Both three-lead packages have
// their single lead facing USB-C (+Y). Package dimensions are illustrative.
function triggerSensor(b,side) {
  b.local(side*53.4,8.45,0,0,()=>{
    b.box(dark,0,0,-1.38,2.94,1.52,1,.095);
    for(const [x,sign] of [[0,1],[-.95,-1],[.95,-1]]) {
      b.box(tin,x,sign*1.21,-.766,.64,.91,.132,.055);
      // Form a gull-wing lead from the epoxy edge down to its own pad.
      const profile=outline([[.70,-1.40],[.94,-1.40],[1.18,-.98],[1.49,-.98],
        [1.49,-.83],[1.08,-.83],[.84,-1.25],[.70,-1.25]].map(([y,z])=>[sign*y,z,.04]));
      b.place(solid(profile,.39,2).rotateX(Math.PI/2).rotateZ(Math.PI/2),steel,x);
    }
    // Both footprints repeat in the same orientation, including the passives.
    for(let i=0;i<3;i++)resistor(b,2.14+i,-.87,-.7,Math.PI/2,dark,1.55);
    for(const y of [-1.45,-.39])resistor(b,-2.63,y,-.7,0,ceramic,1.57);
    resistor(b,-4.02,-.9,-.7,Math.PI/2,dark,1.72);
  });
}

function backLogic(b) {
  for(let j=0;j<7;j++){
    const y=9.21+j*.41;
    b.poly(trace,-.72,[[-57,y-3.44],[-39.5-j*.37,y-3.44],[-36.06-j*.37,y],[-9.14-j*.18,y],[-6.02-j*.18,y+3.12],[12+j*.57,y+3.12],[15.12+j*.57,y],[40.4-j*.28,y],[44.81-j*.28,y-4.41],[55,y-4.41]],.2);
  }
  // Soldered contacts on both stick assemblies.
  for(const [x,y,a] of [[-44,18,-Math.PI/2],[22,-6,0]])b.local(x,y,0,a,()=>{
    b.ring(trace,0,0,-.742,13.1,.32);
    for(const k of both) {
      for(const j of both) {
        b.pad(ink,k*5,j*5,-.744,1,.07,12);
        b.pad(tin,k*5,j*5,-.87,.84,.24,12);
        b.pad(steel,k*5,j*5,-1,.49,.25,10);
      }
      b.pad(ink,k*4.28,0,-.74,.88,.06,10);
      b.pad(ivory,k*4.28,0,-.86,.56,.25,10);
    }
    for(const side of [0,Math.PI/2])b.local(0,0,0,side,()=>{
      for(let j=-1;j<=1;j++) {
        b.pad(ink,8.13,j*3.12,-.76,.76,.09,10);
        b.pad(tin,8.13,j*3.12,-.91,.46,.25,10);
      }
    });
  });
  for(const k of both) {
    b.ring(ink,k*35,-18.5,-.752,2.09,.16);
    b.ring(ink,k*10.5,30.7,-.752,2.05,.16);
    for(let j=0;j<5;j++)resistor(b,k*(39+1.51*(j%3)),1.8*Math.floor(j/3),-.7,Math.PI/2,j%2?dark:ceramic);
    triggerSensor(b,k);
  }
  for(const [x,y] of [[4.5,-4],[4.5,-1.17]])resistor(b,x,y,-.7,0,ceramic,3.7);
  for(let j=0;j<9;j++)resistor(b,5.25+(j%2)*1.89,(j-4)*2.2-3.16,-.7,Math.PI/2);
  b.label('YEMSWIRE 82CF MAIN',-19,10.15,-.769,1.33,.95);
  b.label('JLV3 240622',-18.6,6.23,-.769,1.31,1.1);
  b.label('2630',-9.72,4.1,-.769,1.4,1);
  logo(b,-19,14.53,-.786,1.2);
  // Colour identification sticker from photograph 04. The strokes are
  // physical geometry so the mark is preserved in the exported GLB.
  b.place(solid(rect(0,0,9.65,9.65,.65),.098),ivory,40.2,23.07,-.749);
  const sticker=[
    ['01 12','04 15','17 09','22 20 90 92','51 33','71 93','25 95','63 69','65 29','65 99'],
    ['20 03 23','32 05 35','07 36','09 38','40 80 84','52 82','34 94','64 69 59','45 56','67 38','65 99','86 95'],
    ['40 03','31 71 54','13 93 96 16','53 56','13 18 29 89 98']
  ];
  sticker.forEach((char,i)=>char.forEach(path=>b.poly(ink,-.824,
    path.split(' ').map(pair=>[43.51-i*2.42-.21*Number(pair[0]),24-.21*Number(pair[1])]),.118)));
  b.ring(ink,-21,-9,-.758,2.95,.115);
  for(const k of both){
    for(const [x,y] of [[44+k*10.5,18],[44,18+k*10.5]]) {
      b.pad(brass,x,y,-.746,.36,.068,10);
    }
    for(const [x,y] of [[-21+k*8.6,-9],[-21,-9+k*8.6]]) {
      b.ring(ink,x,y,-.753,3.24,.12);
    }
  }
  for(const [x,y] of [[-53.77,-8.4],[50.34,32.1]]) {
    for(const k of both)b.pad(brass,x,y,k*.744,1.34,.072);
  }
  b.pad(ivory,-2,-3.91,-.753,3.78,.085);
  logo(b,-2,-3.91,-.825,.52);
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6;
    b.box(ink,-2+3*Math.cos(a),-3.91+3*Math.sin(a),-.815,.45,.13,.038,0,a);
  }
}

function keyBoard(b){
  b.place(solid(keyShape(),1.4),mask,0,0,5);
  const z=5.74;
  for(const x of [-11.5,0,11.5]){
    plusPad(b,x,18,z,2.72);
    b.ring(ink,x,18,z,3.14,.145);
    b.pad(steel,x-3.35,14.74,z,.27);
  }
  for(const y of [31,7])switchTop(b,0,y,5.7,4.59,.8);
  for(const k of both) {
    b.ring(ink,20.5*k,18,z,1.99,.14);
    b.poly(ink,z,[[22.4*k,17.4],[24.6*k,17.4]]);
    b.poly(ink,z,[[22.4*k,18.6],[24.6*k,18.6]]);
    b.poly(ink,z,[[6.7*k,8.2],[6.7*k,9.1],[9.6*k,12.15],[11.6*k,12.15]]);
    b.ring(ink,11.5*k,18,z,5.85,.12,Math.PI,Math.PI*k/2+Math.PI);
    b.poly(ink,z,[[0,23.85],[11.5*k,23.85]]);
    b.ring(ink,0,31,z,8.94,.12,1.29,k===1?-.49:Math.PI-.8);
    b.poly(ink,z,[[7.7*k,37.02],[8.7*k,36.98]]);
    b.poly(ink,4.255,[[0,32.3],[16.3*k,32.3],[24.7*k,23.4]]);
    b.local(k*bumperFit.switchX,bumperFit.switchY,4.3,-k*bumperFit.tilt,()=>{
      // Two diagonal switches visible on the back of the daughterboard.
      // The actuator enters an open bore when the shoulder is pressed.
      for (const [mat,y,z,w,h,d,r] of [[dark,0,-2.78,6.15,4.14,5.56,.31],
                                       [steel,1.72,-2.8,6.35,1.08,5.83,.18]]) {
        const body=rect(0,0,w,d,r);
        // Avoid a repeated 2π endpoint on the bore. Tiny seam triangles
        // collapse when vertices are quantized and break clearance queries.
        body.holes.push(new T.Path(Array.from({length:32},(_,i)=>{
          const t=TAU*i/32;
          return vec(1.65*Math.cos(t),z+2.79+1.65*Math.sin(t));
        })));
        b.place(solid(body,h,16).rotateX(-Math.PI/2),mat,0,y,z);
      }
      b.box(steel,0,-1.64,-2.86,6.34,.43,5.98,.11);
      // Keep the two plungers in independent batches for the web demo.
      const plunger=finish(k<0?'LB plunger':'RB plunger',0xe8d9bb,.5);
      const length=2.69;
      b.place(new T.CylinderGeometry(1.54,1.54,length,24),plunger,0,bumperFit.plungerTop-length/2,-2.79);
      for(const s of both){
        b.box(tin,s*3.11,0,-.8,.55,6.76,1.39);
        b.box(steel,s*2.8,0,-4.56,.65,4.62,.65);
        for(const t of both){
          b.pad(steel,s*3.09,t*2.91,-.22,.97,.41,14);
          b.pad(steel,s*3.09,t*2.91,1.53,.94,.26,14);
          b.pad(tin,s*3.09,t*2.91,1.72,.63,.22,14);
        }
      }
    });
  }
  b.ring(ink,0,-1,z,1.92,.15);
  for(const [x,y] of [[0,37.2],[-5.38,28.08],[5.38,28.08]])b.local(x,y,5.7,Math.sign(x)*1.02,()=>{
    b.box(tin,0,0,.19,2.11,.97,.36);
    b.box(diode,0,0,.42,1.12,.98,.29);
  });
  for(const [x,y] of [[22.75,14.3],[-21.8,33.5]])for(const k of both)b.pad(brass,x,y,5+.73*k,1.44,.05);
  flatSocket(b,21.7,4.3);
  for(const x of [-4.61,-2.83,-1.48,4.93])resistor(b,x,28.62,4.275,Math.PI/2);
  b.box(tin,1.41,28.61,3.87,2.2,2.1,.59);
  b.box(dark,1.41,28.61,3.67,1.31,2.84,1.07,.11);
  b.poly(ink,4.22,[[-4.1,25.68],[-2.65,25.68]]);
  b.poly(ink,4.22,[[3.35,24.92],[3.35,26.46]]);
  b.poly(ink,4.22,[[2.64,25.68],[4.11,25.68]]);
  logo(b,0,17.24,4.24,1.09);
  b.label('YEMSWIRE 82CF KEY',0,13.68,4.216,1.26,1);
  b.label('JLV3 240628',-.78,11.62,4.216,1.28,1.06);
  b.label('2630',-13.61,17.85,4.217,1.56,1.04);
  b.place(new T.RingGeometry(2.47,2.63,31).rotateY(Math.PI),ink,0,7.02,4.26);
}

function flatCable(b){
  // Fold a flat band through the main board cutout, with two smooth bends.
  const band=new T.Shape();
  band.moveTo(20.1,3.23);
  band.lineTo(7.78,3.23);
  band.quadraticCurveTo(6.01,3.23,6.01,1.51);
  band.lineTo(6.01,-.43);
  band.quadraticCurveTo(6.01,-2.19,7.78,-2.19);
  band.lineTo(17.44,-2.19);
  band.lineTo(17.44,-1.94);
  band.lineTo(7.78,-1.94);
  band.quadraticCurveTo(6.26,-1.94,6.26,-.43);
  band.lineTo(6.26,1.51);
  band.quadraticCurveTo(6.26,2.98,7.78,2.98);
  band.lineTo(20.1,2.98);band.closePath();
  b.place(solid(band,6.27,8).rotateX(Math.PI/2).rotateZ(Math.PI/2),ribbon);
  for(const [y,z] of [[18.7,2.89],[16.08,-2.27]]){
    b.box(blue,0,y,z,6.29,2.61,.18);
    for(let i=-4.5;i<5;i++)b.box(brass,i*.57,y+.64,z-.106,.34,1.18,.046);
    b.label('AWM',-1.31,y-5.96,z+.053,1.15,1,true,blue,Math.PI/2);
  }
  for(let i=-4.5;i<5;i++) b.box(trace,i*.56,13.01,3.24,.15,10.24,.032);
}

export function addPCB(part) {
  const main=batch(part('main'),'82CF MAIN');
  main.place(solid(mainShape(),1.4),mask);
  frontLogic(main);backLogic(main);interfaces(main);
  const sticks=part('sticks');
  for(const [x,y,a,side] of [[-44,18,-Math.PI/2,'Left'],[22,-6,0,'Right']]) {
    leds(main,x,y);
    const g=batch(sticks,side+' joystick');
    analog(g,x,y,a);g.close();
  }
  main.close();
  const key=batch(part('key'),'82CF KEY');
  keyBoard(key);key.close();
  const ffc=batch(part('ffc'),'FFC');
  flatCable(ffc);ffc.close();
}
