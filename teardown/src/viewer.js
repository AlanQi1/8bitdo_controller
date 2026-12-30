import * as T from 'three'
import {junction} from './joint.js'
import {decode} from './decode.js'
import {spread,stepPath} from './motion.js'
import {triggerMotion} from './press.js'
import {bumperMotion} from './bumper-motion.js'
import {stickMotion} from './stick-motion.js'
import {mates} from './inspect.js'
import {parts} from './parts.js'
const $=s=>document.querySelector(s),V=(...a)=>new T.Vector3(...a),Q=()=>new T.Quaternion(), pi=Math.PI
const spin=(a,b,c)=>Q().setFromEuler(new T.Euler(a,b,c,'XYZ'))
const view=(x,y,z,up=V(0,1,0))=>Q().setFromRotationMatrix(new T.Matrix4().lookAt(V(x,y,z),V(),up)).invert()
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x))
const ids=Object.keys(parts),centerOf=(pts)=>new T.Box3().setFromPoints(pts).getCenter(V())
const anchors={face:[50,-18,11],back:[-45,-18,-22],dpad:[-21,-9,18],caps:[-44,18,24],abxy:[59,20.4,17.5],rings:[32,-6,13],menu:[11,18,17],home:[0,31,17],main:[-32,9,0],sticks:[22,-6,10],beam:[0,18,-12],triggers:[-44,37,-22],bumper:[44,43,3],screws:[65,-53,-31],mainBolts:[35,-18,-2],beamScrews:[61.18,24,-7.97],keyBolts:[-21,18,4],key:[0,18,6]}
const guides=[
 ['caps','abxy','dpad'],['back','beam','big','small'],['triggers','beam','main','ffc'],['big','small','main'],['ffc','main','key'],['main','rubberAB','rubberD'],['sticks','caps','rings','main'],['dpad','rubberD','abxy','rubberAB'],['key','keyBolts','menu','home'],['menu','home','face','rubberM'],['face','caps','main','beam','back']
]
const bodyGuides={front:guides[0],back:['back','screws','triggers'],top:['triggers','bumper'],edge:[]}
const bodyPoints={back:{back:[-36,1,-20],screws:[65.3,-53,-28.1],triggers:[-44.5,37,-23.7]},top:{triggers:[-44.5,42,-15],bumper:[44,44,5]}}

const smooth=(x,a=0,b=1)=>T.MathUtils.smoothstep(x,a,b)
const mounted=new Set(['face','caps','rings','abxy','dpad','home','menu','bumper','triggers','beam','back','screws','main'])
const faceUnit=new Set(['face','abxy','dpad','home','menu'])
const board=new Set(['main','sticks','caps','rings'])
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
export async function viewer(onPick,hold,onSurface=()=>{},options={}){
 const el=$('#plot'),pins=$('#pins'),presets=Array.from(document.querySelectorAll('button[data-view]'))
 const {root,groups}=await decode(__MESH__,options.progress)
 const tilt=stickMotion(groups)
 const sticks=[-1,1].map(side=>({side,x:0,y:0,tx:0,ty:0,padX:0,padY:0,owner:null}))
 function stick(side,x,y,source='pad'){
   if(id!=='stick')return
   const a=sticks[side<0?0:1]
   if(source==='pad'){
     a.padX=x;a.padY=y
     if(a.owner!=null||a.keys)return
   }
   if(source==='keys'){a.keys=true;a.keyX=x;a.keyY=y}
   if(source==='keyUp'){a.keys=false;x=a.padX;y=a.padY}
   if(source!=='drag'&&a.owner!=null)return
   const r=Math.max(1,Math.hypot(x,y))
   a.tx=x/r;a.ty=y/r;wake()
 }
 function moveSticks(dt){
   let active=false
   for(const s of sticks){
     if(s.x===s.tx&&s.y===s.ty)continue
     const t=reduced?1:1-Math.exp(-dt/(s.tx||s.ty?27:50))
     s.x+=t*(s.tx-s.x);s.y+=t*(s.ty-s.y)
     if(Math.hypot(s.x-s.tx,s.y-s.ty)<.003){s.x=s.tx;s.y=s.ty}
     else active=true
     tilt(s.side,s.x,s.y)
   }
   return active
 }
 const trigger=triggerMotion(groups.triggers),bumper=bumperMotion(groups)
 const coils=groups.triggers.children.filter(m=>m.material.name==='回位扭簧')
 // Show the real moving wire through the case. A depth offset preserves
 // self-occlusion across turns without changing the model or camera.
 const copper=new T.MeshStandardMaterial({color:0xffa129,emissive:0x652600,metalness:.28,roughness:.4})
 copper.onBeforeCompile=shader=>{
   shader.vertexShader=shader.vertexShader
     .replace('#include <begin_vertex>','#include <begin_vertex>\ntransformed+=normal*.075;')
     .replace('#include <project_vertex>','#include <project_vertex>\ngl_Position.z-=.17*gl_Position.w;')
 }
 function springs(show){
   for(const mesh of coils)mesh.material=show?copper:silver.get(mesh)
   wake()
 }
 const channels=new Map(),surfacePointers=new Map()
 for(const k of ['lt','lb','rb','rt']){
   const side=k[0]==='l'?-1:1
   const lever=k[1]==='t'
   const cap=(lever?groups.triggers:groups.bumper).children.find(m=>
     m.name.includes(' '+k.toUpperCase()+' · ')&&m.material.name===(lever?'扳机 · 深绿':'肩键 · 橄榄绿'))
   channels.set(k,{key:k,cap,level:0,apply:lever?v=>trigger(v,side):v=>bumper(side,v)})
 }
 function setLevel(c,v){
   if(c.level!==v)options.sound?.travel(c.key,v)
   c.level=v;c.cap.userData.light.level.y=v;c.apply(v)
 }
 function press(key,value,immediate=false){
   const c=channels.get(key)
   if(id!=='press'||!c||!Number.isFinite(value))return
   const to=clamp(value,0,1)
   c.motion=null
   if(immediate||reduced||c.level===to)setLevel(c,to)
   else c.motion={from:c.level,to,start:performance.now(),duration:to>c.level?86:145}
   wake()
 }
 function updateKeys(now){
   let active=false
   for(const c of channels.values()){
     if(!c.motion)continue
     const {from,to,start,duration}=c.motion
     const t=clamp((now-start)/duration,0,1)
     setLevel(c,t===1?to:from+(to-from)*smooth(t))
     if(t===1)c.motion=null
     else active=true
   }
   return active
 }
 let covered=false,shellOpen=false,lens='all',xray=false,linked=false
 self.packed82=null
 const renderer=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'high-performance'})
 const canvas=renderer.domElement;el.appendChild(canvas)
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,1,2800)
 camera.position.z=1250
 renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=.91
 scene.add(root,new T.HemisphereLight(0xf1f4ff,0xb5c1be,1.03))
 function soft(x,y,z,strength,color){
   const l=new T.DirectionalLight(color,strength)
   l.position.set(x,y,z);scene.add(l)
 }
 soft(-6.2,4.5,5.3,3.25,0xfffaea)
 soft(4,2,-2,4.1,0xe4f4ff)
 soft(-3,-1,-3,1.35,0xe7f2cd)
 soft(1,-3,5,.61,0xe5eeff)
 // Approximate the reflection of the studio strip lights without a PMREM render at startup.
 // Soften clipped highlights on black plastic so the key legends stay readable.
 // Keep the original albedo, texture, and LED emission. A passing reflection
 // is limited to the surface under the pointer, even for a merged key cluster.
 const lights=new Map(),materialLights=new WeakMap()
 const movingLight=new Set()
 function studio(shader){
   const light=materialLights.get(this)
   shader.uniforms.partLight={value:light.level}
   shader.uniforms.spot={value:light.spot}
   shader.fragmentShader='uniform vec3 partLight; uniform vec3 spot;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',
    'vec3 rv=reflect(-geometryViewDir,normal);\n'+
    'float edge=pow(clamp(1.0-dot(geometryViewDir,normal),0.0,1.0),3.0);\n'+
    'float strip=smoothstep(.62,.99,abs(rv.y*.82+rv.x*.52));\n'+
    'outgoingLight-=(1.-metalnessFactor)*reflectedLight.directSpecular*(1.-vec3(.085)/(.085+reflectedLight.directSpecular));\n'+
    'outgoingLight+=vec3(.93,.96,1.)*((.025+.16*strip)*edge+(.1+.54*strip)*metalnessFactor+strip*.028*(1.-roughnessFactor));\n'+
    `
    if (any(notEqual(partLight,vec3(0.0)))) {
      float distanceToPointer=length((vViewPosition.xy + spot.xy)*spot.z);
      float footprint=1.-smoothstep(.04,1.,distanceToPointer);
      float local=partLight.x*footprint;
      float press=partLight.y;
      float selected=max(0.,partLight.z);
      float rim=pow(1.-abs(dot(normal,geometryViewDir)),2.);
      float softbox=smoothstep(.06,.94,dot(normal,vec3(-.48,.72,.5)));
      float reflected=local*(.012+.024*softbox+.17*rim)
                     +press*(.035*softbox+.22*rim)
                     +selected*(.014*softbox+.095*rim);
      outgoingLight*=1.+local*.135+selected*.075-press*.095+min(0.,partLight.z)*.18;
      outgoingLight+=vec3(.98,.992,1.)*reflected;
    }
    #include <opaque_fragment>`)
 }
 function bindLight(mesh,k){
   const side=['caps','rings','triggers','bumper'].includes(k)?
     (mesh.geometry.attributes.position.getX(0)<0?'-l':'-r'):''
   const finish=mesh.material.name
   const key=k+side+(['扳机 · 深绿','肩键 · 橄榄绿'].includes(finish)?'-cap':
     finish.endsWith(' plunger')||finish==='肩键 · 缓冲胶垫'?'-contact':'')
   if(!lights.has(key))lights.set(key,{part:k,side,level:V(),spot:V(),materials:new Map()})
   const light=lights.get(key)
   mesh.userData.light=light
   const base=mesh.material
   if(!light.materials.has(base)){
     const mat=materialLights.has(base)?base.clone():base
     light.materials.set(base,mat)
     materialLights.set(mat,light)
     mat.onBeforeCompile=studio
   }
   mesh.material=light.materials.get(base)
 }
 const join=junction();root.add(join.section);join.section.visible=false
 const sample={},centers={},rays=new T.Raycaster(),scratch=V(),box=new T.Box3()
 for(const [k,g] of Object.entries(groups)){
   const pts=sample[k]=[]
   for(const mesh of g.children){
     bindLight(mesh,k)
     mesh.matrixAutoUpdate=false
     const a=mesh.geometry.attributes.position,stride=Math.max(1,Math.floor(a.count/(k==='face'||k==='back'?550:60)))
     for(let j=0;j<a.count;j+=stride)pts.push(V().fromBufferAttribute(a,j))
     // Retain the outermost points even on small parts with a finely tessellated bevel.
     if(stride>1)for(let axis=0;axis<3;axis++){
       const arr=a.array
       let lo=axis,hi=axis
       for(let i=axis+3;i<arr.length;i+=3){
         if(arr[i]<arr[lo])lo=i
         if(arr[i]>arr[hi])hi=i
       }
       pts.push(V().fromArray(arr,lo-axis),V().fromArray(arr,hi-axis))
     }
   }
   centers[k]=g.boundingBox?.getCenter(V())||centerOf(pts)
 }
 const silver=new Map(coils.map(mesh=>[mesh,mesh.material]))
 let step=0,id=null,labels=true,amount=1,seen=false,w=1,h=1,frame=0,anim=null
 let scale=1,base=1,desired=1,origin=V(),pan=V(),auto=false,vx=0,vy=0,prevTime=0,expanding=false,waitPins=0
 let presented=1,manualZoom=false,projected=false
 const ghostMats=new Map()
 const hoverLabel=$('#hoverName')
 let hovered=null,hoverTime=0,hoverTimer,hoverRequest=0,hoverPoint=null,focused=null,pointed=null,hotPin=null
 function ghostFinish(m){
   if(ghostMats.has(m))return ghostMats.get(m)
   const mat=m.clone()
   mat.onBeforeCompile=m.onBeforeCompile
   materialLights.set(mat,materialLights.get(m))
   mat.transparent=true;mat.opacity=.12;mat.depthWrite=false;mat.side=T.FrontSide
   ghostMats.set(m,mat)
   return mat
 }
 function fadeLight(light,to){
   if(!light)return
   if(reduced){light.level.x=to;return}
   light.from=light.level.x;light.to=to;light.start=performance.now()
   movingLight.add(light)
 }
 function updateLights(now){
   for(const s of movingLight){
     const t=clamp((now-s.start)/(s.to?125:170),0,1)
     s.level.x=T.MathUtils.lerp(s.from,s.to,smooth(t))
     if(t===1)movingLight.delete(s)
   }
 }
 function clearHover(){
   hoverPoint=null
   if(hoverRequest){clearTimeout(hoverRequest);hoverRequest=0}
   if(!hovered)return
   clearTimeout(hoverTimer)
   hoverLabel.hidden=true;canvas.style.cursor=''
   hotPin?.wrap.classList.remove('hot');hotPin=null
   fadeLight(focused,0);focused=null;hovered=null
   wake(true)
 }
 function markHover(k,x,y){
   if(hovered!==k||focused!==pointed){
     clearHover()
     if(!k)return
     hovered=k;focused=pointed
     canvas.style.cursor='pointer'
     const ch=channels.get(k)
     fadeLight(focused,1)
     hotPin=labels&&badges.find(item=>item.k===k&&!item.wrap.hidden&&
       (!focused.side||focused.side===(item.pt.x<0?'-l':'-r')))||null
     hotPin?.wrap.classList.add('hot')
     hoverLabel.textContent=parts[k]?.name||(ch?k.toUpperCase()+' · 按住':(k==='left'?'左摇杆':'右摇杆')+' · 拖动')
     if(!hotPin)hoverTimer=setTimeout(()=>{if(hovered===k)hoverLabel.hidden=false},370)
   }
   if(k){
     const radius=clamp(presented*(k==='abxy'?4.2:k==='menu'?3.5:18),23,108)
     focused.spot.set((x-w/2)/presented,(h/2-y)/presented,presented/radius)
     if(!hotPin){
       hoverLabel.style.left=(x>w-138?x-17:x+17)+'px'
       hoverLabel.style.top=(y<45?y+18:y-39)+'px'
       hoverLabel.style.translate=x>w-138?'-100%':'0'
     }
     wake(true)
   }
 }
 const faded=new Map(),subsets=new Map()
 let closeHead=false
 const screwCenters={screws:[-25.5,35.6],keyBolts:[-20.5,18],mainBolts:[-35,-18.5],beamScrews:[-61.18,24],beam:[-10.5,30.7]}
 // Isolate one actual fastener on request. Assembly meshes stay untouched.
 function socket(show){
   if(closeHead){
     const entry=subsets.get(id)
     for(const [m,original] of entry.originals){m.geometry=original;m.visible=true}
     sample[id]=entry.all
   }
   closeHead=show&&!!screwCenters[id]
   if(!closeHead)return
   if(!subsets.has(id)){
     const [x,y]=screwCenters[id],entry={originals:new Map(),pieces:new Map(),all:sample[id],points:[]}
     for(const m of groups[id].children){
       const g=m.geometry,p=g.attributes.position,ix=g.index.array,tri=[]
       entry.originals.set(m,g)
       if(id==='beam'&&!m.name.startsWith('横梁内部螺钉'))continue
       for(let i=0;i<ix.length;i+=3){
         const j=ix[i]
         if(Math.abs(p.getX(j)-x)<2.2&&Math.abs(p.getY(j)-y)<2.2)tri.push(j,ix[i+1],ix[i+2])
       }
       if(!tri.length)continue
       const piece=new T.BufferGeometry()
       for(const [name,attr] of Object.entries(g.attributes))piece.setAttribute(name,attr)
       piece.setIndex(tri)
       for(const j of new Set(tri))entry.points.push(V().fromBufferAttribute(p,j))
       entry.pieces.set(m,piece)
     }
     subsets.set(id,entry)
   }
   const entry=subsets.get(id)
   for(const [m] of entry.originals){
     m.visible=entry.pieces.has(m)
     if(m.visible)m.geometry=entry.pieces.get(m)
   }
   sample[id]=entry.points
 }
 function finishes(){
   clearHover()
   for(const s of movingLight)s.level.x=0
   movingLight.clear()
   for(const [m,mat] of faded)m.material=mat
   faded.clear()
   springs(false)
   const adjacent=linked?mates(id):[]
   for(const s of lights.values())s.level.z=linked?(s.part===id?1:adjacent.includes(s.part)?-1:0):0
   for(const k of ids){
     const thin=xray&&['face','back'].includes(k)||linked&&k!==id&&!adjacent.includes(k)||
       lens==='switch'&&!['bumper','key'].includes(k)||lens==='spring'&&['back','face','main'].includes(k)
     for(const m of groups[k].children){
       const contact=lens==='switch'&&(m.material.name.endsWith(' plunger')||m.material.name==='肩键 · 缓冲胶垫')
       if(contact)m.userData.light.level.z=1
       if(!thin)continue
       faded.set(m,m.material)
       m.material=ghostFinish(m.material)
     }
   }
   if(lens==='spring')springs(true)
 }
 const pointers=new Map(),turn=Q(),euler=new T.Euler(),temp=V(),boundsCenter=V()
 let layoutNeeded=true
 function wake(lightOnly=false){
   if(!lightOnly)layoutNeeded=true
   if(!frame)frame=requestAnimationFrame(draw)
 }
 function orbitQ(dx,dy){
   projected=false
   root.quaternion.premultiply(turn.setFromEuler(euler.set(dy,dx,0))).normalize()
 }
 // The assembled pad uses +Y at the cable, +X on the player's right and +Z at the key legends.
 // Keep the thumb layout and PCB legends level. The shoulders are read from above, like the trial view.
 function partPose(k){
   switch(k){
     case 'face':return view(.08,-.25,1)
     case 'back':return view(0,-.27,1)
     case 'main':case 'key':return view(0,-.115,1)
     case 'abxy':case 'dpad':case 'menu':case 'home':return view(0,-.23,1)
     case 'caps':case 'sticks':return view(.08,-.61,1)
     case 'rings':return view(0,-.32,1)
     case 'rubberAB':case 'rubberD':case 'rubberM':return view(0,-.39,1)
     case 'beam':return view(0,-.42,-1)
     case 'bumper':case 'triggers':return view(0,1,.48,V(0,0,-1))
     case 'big':case 'small':{
       const q=view(0,-.46,-1)
       // The grip axes lean in opposite directions. Level each motor only on its own.
       return linked?q:q.multiply(spin(0,0,k==='big'?.18:-.18))
     }
     case 'ffc':return linked?view(.22,-.25,-1):view(1,.32,-.78)
     case 'screws':case 'beamScrews':case 'keyBolts':case 'mainBolts':
       return view(0,linked?-.24:-.67,-1)
     default:return Q()
   }
 }
 function orientation(){
   if(closeHead)return view(0,-.15,-1)
   if(id==='press')return lens==='spring'?view(.52,.33,-1):
     lens==='switch'?view(0,.66,-1):lens==='rear'?view(0,.90,-1):partPose('triggers')
   if(id==='stick')return view(.02,-.08,1)
   if(id==='joint')return view(.74,1,.17,V(0,0,1))
   if(id)return partPose(id)
   if(step===10)return spin(0,0,w/h>1.17?-1.31:-.23).multiply(view(.31,-1,.645,V(0,0,1)))
   if(!step)return spin(0,0,.052).multiply(view(.27,-.36,1))
   if(step===6)return view(.06,-.40,1)
   if(step===2)return view(0,-.32,-1)
   return view(step===1?.42:.19,-.45,-1)
 }
 function arrange(stage,t){
   join.section.visible=id==='joint'
   if(join.section.visible){join.move(t);for(const k of ids)groups[k].visible=false;return}
   for(const k of ids){
     const g=groups[k]
     g.visible=linked||xray?true:id==='stick'?(mounted.has(k)||k==='sticks')&&(!shellOpen||!faceUnit.has(k)):id==='press'?(covered||k!=='back'&&k!=='screws'):
       id?(k===id||id==='main'&&k==='sticks'):
       stage===6?board.has(k):stage===10||stage===1?true:!stage?mounted.has(k):parts[k].step>=stage
     if(lens==='switch'&&!['bumper','key','face','back','triggers','beam','screws'].includes(k))g.visible=false
     if(!g.visible&&id!=='press')continue
     if(id||!stage)g.position.set(0,0,0)
     else if(stage===10)spread(k,t,g.position)
     else stepPath(k,stage,t,g.position)
     if(k==='back')g.rotation.y=stage===1&&!id?pi*smooth(t,.46,.84):0
   }
 }
 // Project a small, fixed subset of each mesh. No DOM measurements or geometry allocations.
 function fit(q){
   if(id==='joint'){boundsCenter.set(0,1.36,0);return Math.min(w/18,h/19.5)}
   projected=q===root.quaternion
   box.makeEmpty()
   for(const k of ids){
     const g=groups[k]
     if(!g.visible&&id!=='press')continue
     const flip=k==='back'&&g.rotation.y!==0
     for(const v of sample[k]){
       scratch.copy(v)
       if(flip)scratch.applyQuaternion(g.quaternion)
       box.expandByPoint(scratch.add(g.position).applyQuaternion(q))
     }
   }
   box.getSize(scratch)
   box.getCenter(boundsCenter).applyQuaternion(turn.copy(q).invert())
   const z=!id&&step===10,mobile=w<580,pw=mobile?.90:z?.93:!step&&!id?.84:.88,ph=!step&&!id?.86:mobile?.81:z?.82:.84
   return Math.max(.06,Math.min(pw*w/Math.max(.1,scratch.x),ph*h/Math.max(.1,scratch.y)))
 }
 function refit(){
   manualZoom=false
   base=scale=desired=presented=fit(root.quaternion);origin.copy(boundsCenter);pan.set(0,0,0)
 }
 // A side-on view can be far narrower than the shape swept on the way to it.
 // Keep the original pivot and scale unless an edge would actually leave the frame.
 function displayScale(){
   if(manualZoom||id==='joint')return scale
   if(!projected)fit(root.quaternion)
   const center=temp.copy(origin).applyQuaternion(root.quaternion)
   const rx=Math.max(box.max.x-center.x,center.x-box.min.x)
   const ry=Math.max(box.max.y-center.y,center.y-box.min.y)
   const ceiling=.475*Math.min(w/rx,h/ry)
   if(scale<ceiling*.96)return scale
   const d=Math.max(0,1.04-scale/ceiling)
   return ceiling*(1-d*d/.16)
 }
 function activePreset(v){for(const b of presets)b.setAttribute('aria-pressed',b.dataset.view===v)}
 function hidePins(){pins.classList.add('off')}
 function start(q,stage=step,from=1,to=1,duration=620,reveal=false){
   clearHover()
   if(reveal&&!reduced&&canvas.animate)canvas.animate([{opacity:.55},{opacity:1}],{duration:240,easing:'ease-out'})
   vx=vy=0;expanding=false;manualZoom=false
   hidePins()
   const a={q:root.quaternion.clone(),origin:origin.clone(),s:presented,pan:pan.clone()}
   arrange(stage,to)
   const b={q,s:fit(q),origin:boundsCenter.clone()}
   if(reveal){
     arrange(stage,from)
     a.q=q.clone().premultiply(spin(.04,-.14,-.018))
     a.s=fit(a.q);a.origin.copy(boundsCenter);a.pan.set(0,0,0)
   }
   anim={a,b,stage,from,to,duration:reduced?0:duration,time:performance.now()}
   if(!anim.duration)transition(1)
   wake()
 }
 function transition(t){
   const {a,b,stage,from,to}=anim
   const k=smooth(t),travel=from!==to
   root.quaternion.slerpQuaternions(a.q,b.q,k)
   origin.lerpVectors(a.origin,b.origin,k);pan.copy(a.pan).multiplyScalar(1-k)
   scale=desired=T.MathUtils.lerp(a.s,b.s,k)
   if(travel){
     if(id==='joint')options.sound?.joint(from+(to-from)*k)
     arrange(stage,from+(to-from)*(id==='joint'||id==='press'?k:t))
     // Center on moving parts while the shell unfolds, with eased entry and exit.
     const middle=smooth(t,0,.28)*(1-smooth(t,.72,1)),safe=fit(root.quaternion)
     origin.lerp(boundsCenter,middle)
     scale=desired=T.MathUtils.lerp(scale,Math.min(scale,safe*1.015),middle)
   }
   if(t>=1){base=b.s;anim=null;arrange(step,amount)}
 }
 function finish(){if(anim){transition(1);presented=scale}}
 function pose(st){
   const before=step,old=id,extent=anim?.stage===step?anim.from+(anim.to-anim.from)*clamp((performance.now()-anim.time)/anim.duration,0,1):amount,first=!seen
   clearHover()
   for(const c of channels.values()){c.motion=null;setLevel(c,0)}
   for(const s of sticks){
     s.x=s.y=s.tx=s.ty=s.padX=s.padY=0;s.owner=null;s.keys=false;tilt(s.side,0,0)
   }
   surfacePointers.clear()
   socket(false)
   seen=true;step=st.step;id=st.id;labels=st.labels;amount=id==='press'?0:+$('#spacing').value/100
   covered=!!st.covered
   shellOpen=id==='stick'&&!!st.shellOpen
   linked=!!st.linked;xray=!!st.xray;lens=st.lens||'all'
   if(st.socket)socket(true)
   finishes()
   rebuild();activePreset(null)
   const q=orientation()
   if(first){
     root.quaternion.copy(q).premultiply(spin(.055,-.13,-.032))
     arrange(step,amount);refit()
     start(q,step,amount,amount,590);return
   }
   // Every jump starts from a real subassembly. Do not dissolve individual solid meshes.
   if(!id&&!old&&!step&&(before===10||before===1)){
     start(q,before,extent,0,Math.max(540,(before===10?1550:1300)*extent));return
   }
   if(old&&!id&&step===before){
     start(q,step,amount,amount,550,true)
   }else if(id==='joint'){
     start(q,step,0,1,1120,true)
   }else if(id||!step){
     start(q,step,1,1,680,!!id||!!old||!!before)
   }else{
     const contiguous=!old&&((step===before+1&&![6,7,10].includes(step))||step===10&&!before)
     start(q,step,0,amount,step===10?1840:step===1?1580:1160,!contiguous)
   }
 }
 function reset(q=orientation(),name=null){
   activePreset(name);start(q,step,amount,amount)
 }
 let badges=[],sideShown='front'
 function rebuild(side='front'){
   sideShown=side
   pins.replaceChildren()
   badges=(id==='joint'?['face','back']:id?[]:step?guides[step]:xray?['big','small','main']:bodyGuides[side]).map((k,i)=>{
     const wrap=document.createElement('div');wrap.className='pin'
     wrap.style.setProperty('--wait',i*56+'ms')
     wrap.innerHTML='<svg class="leader" aria-hidden="true"><path pathLength="1"/></svg><span class="target"></span><button data-part="'+k+'"><em>'+String(parts[k].n).padStart(2,'0')+'</em>'+(id==='joint'?(k==='face'?'前壳卡舌':'后壳扣座'):parts[k].name)+'</button>'
     pins.appendChild(wrap)
     const anchor=bodyPoints[side]?.[k]||anchors[k]
     const pt=id==='joint'?(k==='face'?V(0,2.85,-.75):V(2,2.46,-1.29)):step===1&&k==='back'?V(-21,-9,-5.42):anchor?V(...anchor):centers[k].clone()
     return {k,wrap,pt,b:wrap.lastElementChild,dot:wrap.children[1],line:wrap.querySelector('path')}
   })
 }
 function placePins(){
   if(!labels||(id==='joint'?temp.set(0,1,0).applyQuaternion(root.quaternion).z<.17:id||step===10&&amount<.31)){hidePins();return}
   if(!id&&!step&&!xray){
     const front=temp.set(0,0,1).applyQuaternion(root.quaternion).z
     const top=temp.set(0,1,0).applyQuaternion(root.quaternion).z
     const face=top>.72?'top':front>.36?'front':front<-.36?'back':'edge'
     if(face!==sideShown)rebuild(face)
   }
   const mobile=w<580,wide=w>h*1.17,sides=[[],[]]
   for(let i=0;i<badges.length;i++){
     const o=badges[i],{k,wrap,b}=o
     const g=id==='joint'?(k==='face'?join.front:join.back):groups[k]
     temp.copy(o.pt).applyMatrix4(g.matrixWorld).project(camera)
     const x=(1+temp.x)*w/2,y=(1-temp.y)*h/2
     const show=g.visible&&x>1&&x<w-1&&y>4&&y<h-4&&(!mobile||(step===10?i%2===0:i<2))
     wrap.hidden=!show
     if(!show)continue
     const side=id==='joint'?1-i:x>=w*.5?1:0
     let yy=y+(y<h*.5?-1:1)*h*.12
     if(!id&&!step&&sideShown==='front')yy=h*[mobile?.17:.21,mobile?.1:.15,.78][i]
     if(!id&&!step&&sideShown==='top')yy=h*(i?.24:.76)
     if(id==='joint')yy=h*(i?.76:.25)
     else if(step===10&&wide)yy=h*(i%2?.925:.072)
     Object.assign(o,{x,y,yy,side})
     sides[side].push(o)
   }
   // Read all dimensions together, then update transforms once after the movement settles.
   const all=sides.flat()
   for(const item of all)item.width=item.b.offsetWidth
   for(const list of sides){
     let last=mobile?-10:2
     list.sort((a,b)=>a.yy-b.yy)
     for(const o of list){o.yy=Math.max(last+(mobile?32:41),o.yy);last=o.yy}
     last=h-(mobile?20:27)
     for(let j=list.length-1;j>=0;j--){
       const {x,y,yy,width,side,line,dot,b,wrap}=list[j]
       let cy=Math.min(last,yy);last=cy-(mobile?33:42)
       let left=side?w-width-w*.026:w*.026
       if(!id&&step===10&&wide)left=clamp(x-width*.5+(x-w/2)*.14,6,w-width-6)
       if(cy<15){wrap.hidden=true;continue}
       const edge=clamp(x,left+4,left+width-4),bend=x+(edge-x)*.64
       b.style.left=Math.round(left)+'px';b.style.top=Math.round(cy-15)+'px'
       dot.style.left=x+'px';dot.style.top=y+'px'
       line.setAttribute('d','M'+x+' '+y+' L'+bend+' '+cy+' H'+edge)
     }
   }
   pins.classList.remove('off')
 }

 let fullRes=1,quality=1,slow=0,resizeBuffer=false
 function draw(now){
   frame=0
   if(w<=1||h<=1)return
   // A ResizeObserver can fire just after draw. Resize the WebGL buffer
   // together with the next render so a cleared canvas never gets painted.
   if(resizeBuffer){
     renderer.setPixelRatio(fullRes);renderer.setSize(w,h,false)
     resizeBuffer=false
   }
   updateLights(now)
   // A reflection never moves the camera, screen-space pins or meshes.
   if(!layoutNeeded){
     renderer.render(scene,camera)
     if(movingLight.size)wake(true)
     return
   }
   layoutNeeded=false;projected=false
   const delta=prevTime?clamp(now-prevTime,1,48):16
   prevTime=now
   if(anim)transition(clamp((now-anim.time)/anim.duration,0,1))
   if(expanding){expanding=false;arrange(step,amount);if(id==='joint')options.sound?.joint(amount);if(id!=='joint'&&id!=='press')refit()}
   if(auto&&!anim)orbitQ((id==='joint'?.00027:.00046)*delta,0)
   if(!pointers.size&&!anim&&!auto&&(vx||vy)){
     orbitQ(vx*delta,vy*delta)
     const drag=Math.exp(-delta/90);vx*=drag;vy*=drag
     if(Math.abs(vx)+Math.abs(vy)<.00012)vx=vy=0
   }
   if(scale!==desired){
     scale+=(desired-scale)*(1-Math.exp(-delta/52))
     if(Math.abs(scale-desired)/desired<.002)scale=desired
   }
   const movingSticks=moveSticks(delta)
   const running=!!(updateKeys(now)||movingSticks||auto||anim||vx&&!pointers.size||vy&&!pointers.size||scale!==desired)
   const motion=running||pointers.size>0||now<waitPins
   // On slower devices reduce the pixel budget during long gestures only.
   if(motion){
     if(delta>23)slow++;else slow=Math.max(0,slow-1)
     if(slow>=5&&quality===1&&w*h*fullRes*fullRes>485000){
       quality=Math.max(.56,Math.min(.82,Math.sqrt(440000/(w*h))/fullRes));renderer.setPixelRatio(fullRes*quality)
     }
     hidePins()
   }else{
     if(quality!==1){quality=1;renderer.setPixelRatio(fullRes)}
     slow=0;prevTime=0
   }
   presented=displayScale()
   root.position.copy(origin).applyQuaternion(root.quaternion).negate()
   root.position.x+=pan.x/presented;root.position.y-=pan.y/presented
   camera.left=-w/(2*presented);camera.right=-camera.left;camera.top=h/(2*presented);camera.bottom=-camera.top
   camera.updateProjectionMatrix()
   renderer.render(scene,camera)
   if(!motion){
     placePins()
     if(hoverPoint&&!hoverRequest)hoverCheck()
   }
   if(running)wake()
   else if(movingLight.size)wake(true)
 }
 let settle
 function settleLater(){
   waitPins=performance.now()+110
   clearTimeout(settle)
   settle=setTimeout(()=>{waitPins=0;wake()},128)
 }
 function resize(){
   const width=el.clientWidth,height=el.clientHeight
   if(!width||!height||w===width&&h===height)return
   clearHover()
   w=width;h=height
   quality=1;fullRes=Math.min(window.devicePixelRatio||1,1.65,Math.sqrt(1600000/(w*h)))
   resizeBuffer=true
   if(seen){
     if(anim){
       // The toolbar changes the plot height on step 0 → 1. Reframe the
       // destination without completing or restarting the extraction.
       const {stage,to,b}=anim
       arrange(stage,to)
       b.s=fit(b.q);b.origin.copy(boundsCenter)
     }else{
       arrange(step,amount);refit()
     }
     wake()
   }
 }
 resize();new ResizeObserver(resize).observe(el)
 let moved=false,ox=0,oy=0,pinch,panMode=false,prevDrag=0
 function zoom(m,snap=false){
   clearHover()
   finish()
   if(!manualZoom){manualZoom=true;base=scale=desired=presented}
   desired=clamp(desired*m,base*.28,base*7)
   if(snap||reduced)scale=desired
   settleLater();wake()
 }
 const hits=[],rayPoint=new T.Vector2()
 function hit(e,r=el.getBoundingClientRect()){
   rays.setFromCamera(rayPoint.set((e.clientX-r.left)/w*2-1,1-(e.clientY-r.top)/h*2),camera)
   hits.length=0
   for(const part of ids){
     const g=groups[part]
     if(!g.visible||(xray||lens==='spring')&&(part==='face'||part==='back'))continue
     if(lens==='switch'&&part!=='bumper'&&part!=='key'&&part!=='triggers')continue
     for(const mesh of g.children)if(mesh.visible)mesh.raycast(rays,hits)
   }
   let first
   for(const h of hits)if(!first||h.distance<first.distance)first=h
   const m=first?.object,k=m?.userData.part
   pointed=m?.userData.light||null
   if(id==='stick')return k==='caps'||k==='rings'?(m.geometry.attributes.position.getX(0)<0?'left':'right'):null
   if(id!=='press')return k
   if(k==='bumper')return m.name.includes(' LB · ')?'lb':m.name.includes(' RB · ')?'rb':null
   if(k==='triggers'&&!/^扳机(引线|插头)/.test(m.name))return m.geometry.attributes.position.getX(0)<0?'lt':'rt'
 }
 function touch(){
   const [a,b]=pointers.values()
   return {mx:(a.x+b.x)/2,my:(a.y+b.y)/2,d:Math.hypot(a.x-b.x,a.y-b.y)}
 }
 el.oncontextmenu=e=>e.preventDefault()
 el.onwheel=e=>{
   e.preventDefault();hold()
   const pixels=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?h:1)
   zoom(Math.exp(-clamp(pixels,-180,180)*.00165))
 }
 el.onpointerdown=e=>{
   clearHover()
   el.setPointerCapture(e.pointerId);hold();finish()
   panMode=e.shiftKey||e.button===2;vx=vy=0
   if(id==='stick'&&!panMode){
     const k=hit(e)
     if(k){
       const s=sticks[k==='left'?0:1]
       if(s.owner==null){s.owner=e.pointerId;s.ox=e.clientX;s.oy=e.clientY}
       return
     }
   }
   if(id==='press'&&!panMode){
     const k=hit(e)
     if(k){surfacePointers.set(e.pointerId,k);onSurface(k,1,e.pointerId);return}
   }
   const x=e.clientX,y=e.clientY;pointers.set(e.pointerId,{x,y})
   if(pointers.size===1){moved=false;ox=x;oy=y;prevDrag=e.timeStamp}
   else {moved=true;pinch=touch()}
   hidePins();wake()
 }
 function hoverCheck(){
   hoverRequest=0
   if(!hoverPoint||pointers.size||anim||auto||vx||vy||scale!==desired)return
   hoverTime=performance.now()
   const e=hoverPoint,r=el.getBoundingClientRect()
   hoverPoint=null
   markHover(hit(e,r)||null,e.clientX-r.left,e.clientY-r.top)
 }
 el.onpointerleave=clearHover
 el.onpointermove=e=>{
   if(id==='stick'){
     const s=sticks.find(a=>a.owner===e.pointerId)
     if(s){
       const reach=clamp(7*presented,22,60)
       stick(s.side,(e.clientX-s.ox)/reach,(s.oy-e.clientY)/reach,'drag')
       return
     }
   }
   const last=pointers.get(e.pointerId)
   if(!last){
     if(e.pointerType==='mouse'&&!e.buttons&&(!id||id==='press'||id==='stick')&&!surfacePointers.size){
       hoverPoint=e
       if(!hoverRequest)hoverRequest=setTimeout(hoverCheck,Math.max(0,44-performance.now()+hoverTime))
     }
     return
   }
   const x=e.clientX,y=e.clientY,dx=x-last.x,dy=y-last.y
   last.x=x;last.y=y
   if(pointers.size>1){const p=touch();zoom(p.d/Math.max(1,pinch.d),true);pan.x+=p.mx-pinch.mx;pan.y+=p.my-pinch.my;pinch=p;return}
   if(!moved&&Math.hypot(x-ox,y-oy)<4)return
   if(!moved)activePreset(null)
   moved=true
   if(panMode){pan.x+=dx;pan.y+=dy}
   else{
     const dt=clamp(e.timeStamp-prevDrag,6,42),speed=clamp(4.8/w,.005,.009)
     orbitQ(dx*speed,dy*speed)
     if(!reduced){
       vx=.35*vx+.65*clamp(dx*speed/dt,-.005,.005);vy=.35*vy+.65*clamp(dy*speed/dt,-.005,.005)
     }
     prevDrag=e.timeStamp
   }
   wake()
 }
 function release(e){
   const s=sticks.find(a=>a.owner===e.pointerId)
   if(s){s.owner=null;if(s.keys)stick(s.side,s.keyX,s.keyY,'keys');else stick(s.side,s.padX,s.padY);return}
   const k=surfacePointers.get(e.pointerId)
   if(k){surfacePointers.delete(e.pointerId);onSurface(k,0,e.pointerId);return}
   if(!pointers.delete(e.pointerId))return
   if(e.timeStamp-prevDrag>55||e.type!=='pointerup')vx=vy=0
   if(!moved&&!id&&!panMode&&e.type==='pointerup'){const k=hit(e);if(k)onPick(k)}
   wake()
 }
 el.onpointercancel=el.onpointerup=el.onlostpointercapture=release
 function disengage(){
   clearHover()
   for(const [pointer,key] of surfacePointers)onSurface(key,0,pointer)
   surfacePointers.clear();pointers.clear();vx=vy=0
   for(const s of sticks){
     s.owner=null;s.keys=false
     s.tx=s.ty=s.padX=s.padY=0
   }
   wake()
 }
 window.addEventListener?.('blur',disengage)
 window.addEventListener?.('pagehide',disengage)
 return {
   pose,reset,zoom,press,springs,stick,labels(v){clearHover();labels=v;wake()},
   turn(dx,dy){finish();clearHover();vx=vy=0;activePreset(null);orbitQ(dx,dy);wake()},
   inspect(which){
     finish()
     socket(which==='socket')
     if(id==='press')lens=which
     else if(id)linked=which===true
     else xray=!!which
     finishes();arrange(step,amount);rebuild(sideShown)
     if(id&&screwCenters[id])start(orientation(),step,amount,amount,420,true)
     else if(id)reset()
     else wake()
   },
   cover(show){if(id!=='press')return;clearHover();finish();covered=show;arrange(step,amount);wake()},
   shell(open){if(id!=='stick')return;clearHover();finish();shellOpen=!!open;arrange(step,amount);wake()},
   orbit(v){if(auto===v)return;clearHover();auto=v;vx=vy=0;if(v)activePreset(null);wake()},
   preset(d){reset(d==='front'?Q():d==='back'?spin(0,pi,0):spin(pi/2,0,0),d)},
   clasp(f){
     if(id!=='joint')return
     finish()
     const from=amount
     amount=f
     start(root.quaternion.clone(),step,from,f,790)
   },
   expand(f){clearHover();finish();amount=f;expanding=true;settleLater();wake()}
 }
}
