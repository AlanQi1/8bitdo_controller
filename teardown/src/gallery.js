// Fit coordinates are measured from the middle of the visible image.
export function imageStage(frame,img,{className,onZoom=()=>{},swipe}){
 let x=0,y=0,z=1,gesture,dirty=false
 const points=new Map()
 const limit=(v,m)=>Math.max(-m,Math.min(m,v))
 const mid=()=>{
   const [a,b=a]=points.values()
   const r=frame.getBoundingClientRect()
   return {x:(a.x+b.x-r.left-r.right)/2,y:(a.y+b.y-r.top-r.bottom)/2,d:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))}
 }
 function render(){
   const w=frame.clientWidth||1,h=frame.clientHeight||1
   const nw=img.naturalWidth||w,nh=img.naturalHeight||h
   const fit=Math.min(w/nw,h/nh)
   x=limit(x,Math.max(0,(nw*fit*z-w)*.5))
   y=limit(y,Math.max(0,(nh*fit*z-h)*.5))
   img.style.transform='translate3d('+x+'px,'+y+'px,0) scale('+z+')'
   img.classList.toggle(className,z>1)
   onZoom(z)
 }
 function zoom(k,at={x:0,y:0}){
   const next=k<=1.000001?1:Math.min(10,k)
   x=at.x+(x-at.x)*next/z
   y=at.y+(y-at.y)*next/z
   z=next
   render()
 }
 function reset(){points.clear();gesture=null;x=y=0;z=1;img.classList.remove('moving');render()}
 function toggle(){zoom(z>1?1:Math.min(6,Math.max(2.25,img.naturalHeight/(frame.clientHeight||1)||0)))}
 frame.onwheel=e=>{
   e.preventDefault()
   const r=frame.getBoundingClientRect()
   zoom(z*Math.exp(-limit(e.deltaY*(e.deltaMode?16:1),160)*.0019),
     {x:e.clientX-(r.left+r.right)*.5,y:e.clientY-(r.top+r.bottom)*.5})
 }
 frame.ondblclick=e=>{if(!e.target.closest('button')){e.preventDefault();reset()}}
 frame.onpointerdown=e=>{
   if(e.target.closest('button')||e.button!==0)return
   frame.setPointerCapture(e.pointerId)
   points.set(e.pointerId,{x:e.clientX,y:e.clientY})
   if(points.size===1){dirty=false;gesture={start:mid()}}
   else dirty=true
   gesture.last=mid()
   img.classList.add('moving')
 }
 frame.onpointermove=e=>{
   if(!points.has(e.pointerId))return
   points.set(e.pointerId,{x:e.clientX,y:e.clientY})
   const m=mid(),p=gesture.last
   if(Math.hypot(m.x-gesture.start.x,m.y-gesture.start.y)>4)dirty=true
   if(z>1||points.size>1){x+=m.x-p.x;y+=m.y-p.y;zoom(z*m.d/p.d,m)}
   gesture.last=m
 }
 function up(e){
   if(!points.delete(e.pointerId))return
   if(points.size){gesture.last=mid();gesture.start=mid();gesture.pinch=true;return}
   img.classList.remove('moving')
   if(e.type!=='pointerup'||gesture.pinch)return
   const {start:a,last:b}=gesture
   if(z===1&&swipe&&Math.abs(b.x-a.x)>48&&Math.abs(b.x-a.x)>1.6*Math.abs(b.y-a.y))swipe(-Math.sign(b.x-a.x))
   else if(!dirty&&z===1)zoom(2.25,a)
 }
 frame.onpointerup=frame.onpointercancel=frame.onlostpointercapture=up
 img.ondragstart=()=>false
 img.onload=reset
 if(typeof ResizeObserver!=='undefined')new ResizeObserver(render).observe(frame)
 return {reset,toggle,adjust:f=>zoom(z*f)}
}
