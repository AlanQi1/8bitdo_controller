import { MeshStandardMaterial } from 'three';
import { bumperFit } from './bumper-motion.js';

const pad = new MeshStandardMaterial({
  name:'肩键 · 缓冲胶垫', color:'#dcd8d4', roughness:.84
});

// The bumper is hinged on the front of the crossmember. Its arm goes
// around the upper case boss and a dogleg reaches the oblique switch.
export function shoulder(p,s,{loft,olive,green,path,prism,revolve,roundHole,box}) {
  loft(p,olive,s,[
    [38.97,10.04,3.7,6.02],[39.04,10.21,3.7,6.15],
    [39.25,10.28,3.7,6.21],[40.76,10.29,3.73,6.29],
    [41.55,10.26,3.76,6.3],[42.02,10.20,3.78,6.26],
    [42.36,10.08,3.8,6.17],[42.71,9.86,3.8,6.08],
    [42.97,9.51,3.8,5.97],[43.37,8.37,3.81,5.61],
    [43.77,6.88,3.82,4.94],[44.27,4.39,3.82,3.57],
    [44.43,2.33,3.81,1.92],[44.49,0,3.8,0],[43.28,0,3.8,0],
    [43.16,4.14,3.8,3.1],[42.63,6.82,3.81,4.3],
    [42.16,8.43,3.8,4.76],[41.75,8.94,3.8,4.92],
    [39.27,8.95,3.8,4.95],[39.05,9.04,3.8,5.06],[38.97,9.19,3.8,5.2]
  ],.085,.56);

  // A recessed flange behind the cap closes the line of sight to MAIN
  // while keeping the two button surfaces separate.
  box(p,green,s*44.02,38.65,3.07,20.67,1.43,14.81,.42);
  box(p,olive,s*44.05,40.08,-3.39,20.56,2.97,1.62,.44,0,0,-.035*s);
  const outline=points=>path(points.map(([x,y])=>[s*x,y]));
  const ax=bumperFit.pivotX*s, ay=bumperFit.pivotY;
  // One continuous bore through the bearing, with a rounded step down
  // to the narrow neck that clears the upper corner of 82CF MAIN.
  revolve(p,green,ax,ay,0,[[1.27,-4.59],[1.86,-4.59],[2.01,-4.54],
    [2.07,-4.39],[2.07,-1.28],[2.02,-1.12],[1.88,-1.02],[1.55,-1.02],
    [1.44,-.91],[1.44,1.13],[1.13,1.13],[1.13,-4.42],[1.27,-4.59]],24,Math.PI/2);
  const arm=outline([
    [12.93,33.25],[12.93,35.13],[13.07,35.55],[13.93,36.78],
    [14.21,36.98],[14.48,37.03],[18.83,37.03],[19.33,37.13],
    [22.39,38.78],[22.94,38.96],[24.34,39.18],[27.13,39.18],
    [29.63,38.88],[33.47,38.88],[33.99,39.02],[36.46,40.69],
    [41.96,40.69],[41.96,39.48],[36.87,39.48],[34.39,37.88],
    [33.94,37.7],[29.61,37.7],[29.05,37.79],[26.59,38.51],
    [24.75,38.51],[23.35,38.08],[20.27,35.8],[19.72,35.55],
    [17.05,35.55],[16.79,35.47],[16.67,35.12],[16.67,33.25],
    [16.53,32.53],[16.13,31.97],[15.48,31.65],[14.8,31.56],
    [14.36,31.83],[14.04,32.13],[13.72,32.46],[13.43,32.91]
  ]);
  roundHole(arm,ax,ay,1.17);
  prism(p,green,arm,2.21,2.58,.07);

  const tongue=outline([
    [18.72,36.42],[18.72,34.48],[18.83,34.03],[19.3,32.98],
    [19.69,32.39],[22.62,30.20],[23.16,30.48],[21.23,33.27],
    [20.89,33.96],[20.7,34.64],[20.7,36.61]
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
  revolve(p,pad,...at(0,face),profile,24,0,0,-s*tilt);
  // Internal webs tie the arm to the roof of the cap and the outside tab.
  box(p,green,s*41.4,41.54,2.38,2.14,4.28,2.52,.16);
  box(p,green,s*48.55,39.8,3.04,3.56,5.28,2.75,.21);
  box(p,green,s*50.18,38.22,3.04,4.42,.84,2.79,.12);
}
