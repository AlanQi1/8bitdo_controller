import { LatheGeometry, Mesh, MeshStandardMaterial, Vector2 } from 'three';
import { bumperFit } from './bumper-motion.js';

const pad = new MeshStandardMaterial({
  name:'肩键 · 缓冲胶垫', color:'#dcd8d4', roughness:.84
});

// The bumper is hinged on the front of the crossmember. Its arm goes
// around the upper case boss and a dogleg reaches the oblique switch.
export function shoulder(p,s,{loft,olive,green,path,prism,circle,roundHole,box}) {
  loft(p,olive,s,[
    [38.97,10.09,3.7,6.12],[39.15,10.28,3.7,6.19],
    [41.55,10.26,3.76,6.3],[42.36,10.08,3.8,6.17],
    [42.97,9.51,3.8,5.97],[43.37,8.37,3.81,5.61],
    [43.77,6.88,3.82,4.94],[44.27,4.39,3.82,3.57],
    [44.49,.08,3.8,.04],[43.28,.08,3.8,.04],
    [43.16,4.14,3.8,3.1],[42.63,6.82,3.81,4.3],
    [41.75,8.94,3.8,4.92],[38.99,8.95,3.8,4.95]
  ],.085,.56);

  // A recessed flange behind the cap closes the line of sight to MAIN
  // while keeping the two button surfaces separate.
  box(p,green,s*44.02,38.65,3.07,20.67,1.43,14.81,.42);
  box(p,olive,s*44.05,40.08,-3.39,20.56,2.97,1.62,.44,0,0,-.035*s);
  const outline=points=>path(points.map(([x,y])=>[s*x,y]));
  const ax=bumperFit.pivotX*s, ay=bumperFit.pivotY;
  // A narrow neck passes the rounded upper corner of 82CF MAIN.
  for(const [r,z0,z1] of [[2.02,-4.59,-.97],[1.39,-1.11,1.13]]) {
    const collar=circle(ax,ay,r);
    roundHole(collar,ax,ay,1.17);
    prism(p,green,collar,(z0+z1)/2,z1-z0,.055);
  }
  const arm=outline([
    [12.93,33.25],[12.93,35.34],[14.17,37.03],[19.28,37.03],
    [22.68,38.92],[24.34,39.18],[27.13,39.18],[29.63,38.88],
    [33.8,38.88],[36.46,40.69],[41.96,40.69],[41.96,39.48],
    [36.87,39.48],[34.11,37.7],[29.37,37.7],[26.59,38.51],
    [24.75,38.51],[23.35,38.08],[19.95,35.55],[16.67,35.55],
    [16.67,33.25],[16.39,32.22],[15.74,31.64],[14.86,31.56],
    [14.11,32.01],[13.72,32.35],[13.44,32.89]
  ]);
  roundHole(arm,ax,ay,1.17);
  prism(p,green,arm,2.21,2.58,.07);

  const tongue=outline([
    [18.72,36.42],[18.72,34.48],[19.47,32.55],[22.62,30.20],
    [23.16,30.48],[21.02,33.58],[20.7,34.64],[20.7,36.61]
  ]);
  prism(p,green,tongue,1.85,2.28,.1);
  // The pale rubber puck sits on the moving arm (teardown 5:45–5:59).
  // Place it on the switch axis, .09 from the end of the plunger.
  const {tilt, switchX, switchY, plungerTop}=bumperFit;
  const face=plungerTop+.09;
  const sn=Math.sin(tilt), cs=Math.cos(tilt);
  const at=(u,v)=>[s*(switchX+cs*u+sn*v),switchY+cs*v-sn*u,1.51];
  box(p,green,...at(0,face+1.24),3.45,.68,2.94,.15,0,0,-s*tilt);
  for(const u of [-1.51,1.51]) {
    box(p,green,...at(u,face+.78),.33,.56,1.84,.09,0,0,-s*tilt);
  }
  const profile=[[0,0],[.96,0],[1.16,.04],[1.26,.15],[1.3,.29],
    [1.3,.79],[1.26,.9],[1.18,.96],[0,.96]];
  const lathe=new LatheGeometry(profile.map(v=>new Vector2(...v)),24);
  // A lathe duplicates the on-axis points at each longitude. Keep only
  // the non-degenerate triangle of each end quad for distance queries.
  const stride=(profile.length-1)*6;
  lathe.setIndex(Array.from(lathe.index.array).filter((_,i)=>i%stride>=3&&i%stride<stride-3));
  const cushion=new Mesh(lathe,pad);
  cushion.position.set(...at(0,face));
  cushion.rotation.z=-s*tilt;
  p.add(cushion);
  // Internal webs tie the arm to the roof of the cap and the outside tab.
  box(p,green,s*41.4,41.54,2.38,2.14,4.28,2.52,.16);
  box(p,green,s*48.55,39.8,3.04,3.56,5.28,2.75,.21);
  box(p,green,s*50.18,38.22,3.04,4.42,.84,2.79,.12);
}
