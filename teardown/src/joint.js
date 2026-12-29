import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'

// Same moulded features for the complete shell and the enlarged section.
export function features(a,b,put,block,olive,milk){
 const path=new T.Shape()
 path.moveTo(1.08,1.87)
 // Radius at the tongue root and at the lead-in. Preserve the flat land
 // behind the hook so it can still bear against the rear rail.
 path.lineTo(2.68,1.87)
 path.quadraticCurveTo(2.85,1.87,2.85,1.7)
 path.lineTo(2.85,-2.68)
 path.quadraticCurveTo(2.85,-2.86,2.67,-2.86)
 path.lineTo(2.48,-2.86)
 path.quadraticCurveTo(2.38,-2.86,2.3,-2.756)
 path.lineTo(1.581,-1.823)
 path.quadraticCurveTo(1.54,-1.77,1.54,-1.68)
 path.lineTo(1.54,-1.52)
 path.lineTo(2.15,-1.52)
 path.lineTo(2.15,.1)
 path.quadraticCurveTo(2.15,.35,1.9,.35)
 path.lineTo(1.08,.35)
 path.closePath()
 const tab=new T.ExtrudeGeometry(path,{depth:3.12,curveSegments:4,bevelEnabled:false})
 tab.translate(0,0,-1.56);tab.rotateX(Math.PI/2);tab.rotateZ(Math.PI/2)
 put(a,tab,olive)
 block(b,milk,0,1.55,-.95,4.22,.85,.78,.09)
 for(const dir of [-1,1])block(b,milk,dir*2.02,1.85,-2.56,.53,1.56,3.96,.072)
 return tab
}

export function junction(){
 const front=new T.Group(),back=new T.Group(),section=new T.Group()
 section.add(front,back)
 const put=(parent,geom,material)=>{
   const o=new T.Mesh(geom,material);parent.add(o);return o
 }
 const block=(g,m,x,y,z,w,h,d,r=.075)=>{
   const o=put(g,new RoundedBoxGeometry(w,h,d,3,r),m)
   o.position.set(x,y,z)
 }
 const olive=new T.MeshStandardMaterial({color:0x77765d,roughness:.54})
 const milk=new T.MeshStandardMaterial({color:0xd6d1bf,roughness:.49})
 const tab=features(front,back,put,block,olive,milk)
 // Show the local tangent walls only. A full grip would hide the rear seat.
 block(front,olive,0,.66,2.46,12,1.32,4.92,.115)
 block(back,milk,0,.66,-2.46,12,1.32,4.92,.115)
 const attr=tab.getAttribute('position'),neutral=attr.array.slice()
 return {section,front,back,move(t){
   const gap=5.6*t
   front.position.z=gap*.5;back.position.z=-gap*.5
   const ease=T.MathUtils.smoothstep
   const bend=.59*ease(gap,.04,.18)*(1-ease(gap,1.19,2.21))
   for(let i=0;i<attr.count;i++)attr.setY(i,neutral[3*i+1]+bend*(1-ease(attr.getZ(i),-1.74,1.36)))
   attr.needsUpdate=true
   tab.computeVertexNormals()
 }}
}
