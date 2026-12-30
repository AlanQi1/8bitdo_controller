const fs=require('fs'),assert=require('node:assert/strict'),{buildSync}=require('esbuild')
let pending,root,current=0,frame=0,camera,element,controls={},flow,rafid=0
const noop=()=>{}
class Node{
 constructor(){this.value=100;this.style={setProperty:noop};this.children=[];this.classList={add:noop,remove:noop};this.clientWidth=850;this.clientHeight=610;this.offsetWidth=83;this.dataset={}}
 animate(){}
 replaceChildren(){this.children=[]}
 appendChild(a){this.children.push(a)}
 setPointerCapture(){}
 setAttribute(){}
 set innerHTML(x){this.html=x;this.lastElementChild=new Node();this.children=[new Node(),new Node(),this.lastElementChild]}
 querySelector(){return new Node()}
 getBoundingClientRect(){return {top:0,left:0,width:this.clientWidth,height:this.clientHeight}}
}
global.document={querySelector:key=>controls[key]??=new Node(),querySelectorAll:()=>[],createElement:()=>new Node()}
global.self=global.window=global
global.devicePixelRatio=1
global.matchMedia=()=>({matches:process.argv.includes('--still')})
global.ResizeObserver=class {constructor(cb){flow=cb}observe(){}}
global.requestAnimationFrame=fn=>{pending=fn;return ++rafid}
global.MockRenderer=class {
 constructor(){this.domElement=new Node()}
 setSize(){}setPixelRatio(){}
 render(scene,cam){root=scene.children[0];camera=cam;root.updateMatrixWorld(true);camera.updateMatrixWorld(true);frame++}
}
global.__MESH__=fs.readFileSync('check/packed.bin').toString('base64')
const source=fs.readFileSync('src/viewer.js','utf8').replace('new T.WebGLRenderer','new global.MockRenderer')
const js=buildSync({stdin:{contents:source,resolveDir:process.cwd()+'/src'},bundle:true,format:'cjs',platform:'node',write:false}).outputFiles[0].text
const exportsObject={}
new Function('module','require',js)(exportsObject,require)
// Sample the transformed vertices independently of the viewer's framing code.
function checkBounds(){
 let mx=0,my=0
 for(const group of root.children)if(group.visible)group.traverse(mesh=>{
   if(!mesh.isMesh||!mesh.visible)return
   const m=mesh.matrixWorld.elements,p=mesh.geometry.attributes.position.array
   const index=mesh.geometry.index?.array
   const count=index?index.length:p.length/3
   const stride=Math.max(1,Math.floor(count/200))
   for(let i=0;i<count;i+=stride){
     const j=(index?index[i]:i)*3
     const x=p[j],y=p[j+1],z=p[j+2]
     mx=Math.max(mx,Math.abs(m[0]*x+m[4]*y+m[8]*z+m[12]))
     my=Math.max(my,Math.abs(m[1]*x+m[5]*y+m[9]*z+m[13]))
   }
 })
 assert(mx<=camera.right&&my<=camera.top,`frame ${frame} cropped at (${mx/camera.right}, ${my/camera.top})`)
 return my/camera.top
}
let checkAuto=true
const tick=(ms=16)=>{const fn=pending;pending=undefined;if(fn){fn(current+=ms);if(checkAuto&&frame%4===0)checkBounds()}}
function rest(){let n=0;while(pending&&n<170){tick();n++};assert(!pending,'animation did not stop')}
const events=[]
;(async()=>{
 const {parts}=await import('../src/parts.js')
 const holds=new Map()
 const view=await exportsObject.exports.viewer(k=>events.push(k),noop,(k,v,p)=>{
   if(v)holds.set(p,k)
   else holds.delete(p)
   view.press(k,v)
 })
 global.performance={now:()=>current}
 const go=(step,id=null)=>{view.pose({step,id,labels:true});rest()}
 const visible=()=>root.children.filter(o=>o.visible)
 element=controls['#plot']
 for(const wh of [[850,610],[955,363],[342,401]]){
   element.clientWidth=wh[0];element.clientHeight=wh[1];flow()
   // The whole-product toolbar leaves more room once the disassembly starts.
   // As in a browser, deliver the new plot height after the first frame.
   go(0)
   const back=visible().find(o=>o.name==='back'),screws=visible().find(o=>o.name==='screws')
   const still=matchMedia('(prefers-reduced-motion: reduce)').matches
   view.pose({step:1,labels:true});tick()
   element.clientHeight+=21;flow();tick(284)
   if(!still){
     assert(screws.position.z<back.position.z&&back.position.z<0&&back.position.x===0,
       'resizing skipped screw withdrawal at the start of step 1')
     tick(650)
     assert(back.rotation.y>0&&back.rotation.y<Math.PI,'missed rear shell rotation')
     element.clientHeight+=3;flow();tick(50)
     assert(back.rotation.y>0&&back.rotation.y<Math.PI,'resize interrupted shell rotation')
     tick(600)
   }
   assert.equal(back.rotation.y,Math.PI)
   rest();checkBounds()
   view.pose({step:0,labels:true});tick()
   element.clientHeight=wh[1];flow();tick(634)
   if(!still)assert(back.rotation.y>0&&back.rotation.y<Math.PI,'resize skipped reassembly')
   rest();checkBounds()
   assert.equal(back.rotation.y,0)
   assert.equal(back.position.lengthSq()+screws.position.lengthSq(),0)
   for(const n of [0,1,2,3,4,5,6,7,8,9,10,0,10,0]){
     go(n)
     const height=checkBounds()
     if(!n&&wh[0]===850)assert(Math.abs(height-.86)<.015)
     const group=visible()
     assert(group.length>=4)
     for(const g of group)assert(g.position.toArray().every(Number.isFinite))
     if(n===10)assert.equal(group.length,24)
     if(n===6)assert.equal(group.length,4)
     if(n===2){
       controls['#spacing'].value=0
       go(2,'press')
       const levers=visible().find(o=>o.name==='triggers').children
       const magnets=levers.filter(m=>m.material.name==='扳机磁体')
       const sockets=levers.filter(m=>m.name.startsWith('扳机插头'))
       assert.equal(magnets.length,2)
       assert(sockets.length>=2)
       assert.equal(visible().length,22)
       const initial=camera.right
       assert(root.matrixWorld.elements[0]>.99&&root.matrixWorld.elements[5]>.3,'player view has the grips hanging down')
       const [lt,rt]=[...magnets].sort((a,b)=>a.geometry.attributes.position.getX(0)-b.geometry.attributes.position.getX(0))
       const coils=levers.filter(m=>m.material.name==='回位扭簧').sort((a,b)=>a.geometry.attributes.position.getX(0)-b.geometry.attributes.position.getX(0))
       assert.equal(coils.length,2)
       const spring=coils.map(m=>m.geometry.attributes.position.array),home=spring.map(a=>a.slice())
       const pads=visible().find(o=>o.name==='bumper').children.filter(m=>m.material.name==='肩键 · 缓冲胶垫')
       const [lb,rb]=['LB','RB'].map(k=>pads.find(m=>m.name.includes(' '+k+' · ')))
       const atPad=(x,y,z,pointerId)=>{
         const pt=root.position.clone().set(x,y,z).applyMatrix4(root.matrixWorld).project(camera)
         return {pointerId,button:0,timeStamp:current,clientX:(pt.x+1)*element.clientWidth/2,clientY:(1-pt.y)*element.clientHeight/2}
       }
       for(const closed of [false,true]){
         view.cover(closed);rest()
         const fingers=[atPad(-44.5,42,-15,31),atPad(-44,43,5,32),atPad(44,43,5,33),atPad(44.5,42,-15,34)]
         for(const f of fingers)element.onpointerdown(f)
         rest()
         assert.deepEqual([...holds.values()],['lt','lb','rb','rt'])
         assert(magnets.every(m=>m.matrix.elements[6]<-.12))
         element.onpointercancel(fingers[3]);element.onlostpointercapture(fingers[1]);rest()
         assert.deepEqual([...holds.values()],['lt','rb'])
         const shells=visible().flatMap(g=>g.children).filter(m=>['扳机 · 深绿','肩键 · 橄榄绿'].includes(m.material.name))
         for(const key of ['LT','LB','RB','RT']){
           const cap=shells.find(m=>m.name.includes(' '+key+' · '))
           assert.equal(cap.userData.light.level.y,Number(key==='LT'||key==='RB'))
         }
         assert(lt.matrix.elements[6]<-.12&&rt.matrix.elements[6]===0&&rb.matrix.elements[1]<-.02&&lb.matrix.elements[1]===0)
         for(const f of fingers)element.onpointerup(f)
         rest()
         assert.equal(holds.size,0)
       }
       view.cover(false);view.springs(true);rest()
       assert.equal(camera.right,initial)
       view.springs(false);rest()
       view.press('lt',1);rest()
       const full=lt.matrix.clone()
       assert(full.elements[6]<-.12)
       assert(rt.matrix.elements[6]===0)
       assert.deepEqual(spring[1],home[1])
       let fixed=0,hook=0
       for(let i=0;i<home[0].length;i+=3){
         const [x,y,z]=home[0].subarray(i,i+3)
         if(y<31){assert.equal(spring[0][i+1],y);assert.equal(spring[0][i+2],z);fixed++}
         if(x < -37.5&&y>34&&z< -10.5){assert(spring[0][i+1]<y-.25);hook++}
       }
       assert(fixed&&hook)
       assert(lb.matrix.elements[1]===0&&rb.matrix.elements[1]===0)
       view.press('rb',1);rest()
       assert(rb.matrix.elements[1]<-.02&&lb.matrix.elements[1]===0)
       assert(lt.matrix.equals(full)&&!rt.matrix.elements[6])
       assert(sockets.every(m=>m.matrix.elements[6]===0))
       view.cover(true);rest()
       assert.equal(visible().length,24)
       assert.equal(camera.right,initial)
       view.press('lb',1);view.press('rt',1);rest()
       assert(magnets.every(m=>m.matrix.equals(full)))
       assert(rb.matrix.elements[1]<-.02&&lb.matrix.elements[1]>.02)
       for(const at of [.25,.78,0]){
         view.press('lt',at,true);rest()
         assert(Math.abs(lt.matrix.elements[6]+Math.sin(at*Math.PI/24))<1e-6)
         assert(rt.matrix.equals(full))
         assert.equal(camera.right,initial)
       }
       assert.deepEqual(spring[0],home[0])
       view.cover(false);rest()
       assert.equal(visible().length,22)
       view.press('lt',1);tick()
       controls['#spacing'].value=100
       go(2)
       assert(magnets.every(m=>m.matrix.elements[6]===0))
       assert(pads.every(m=>m.matrix.elements[1]===0))
       assert.deepEqual(spring,home)
     }
     if(n===1){
       go(n,'joint')
       assert.equal(visible().length,1)
       for(const k of [0,1,0,1]){view.clasp(k);rest()
          const [a,b]=visible()[0].children
          assert(Math.abs(a.position.z-b.position.z-5.6*k)<1e-5)
       }
       go(1)
     }
   }
   for(const id of Object.keys(parts)){
     go(0,id)
     assert.equal(visible().length,id==='main'?2:1)
     const m=root.matrixWorld.elements
     if(['main','key','face','back','dpad','abxy','menu','home'].includes(id)){
       assert(m[0]>.99&&m[5]>.95&&Math.abs(m[1])<.03,id+' should be right side up with level rows')
     }
     if(['triggers','bumper'].includes(id)){
       assert(m[0]>.99&&m[5]>.3&&m[9]<-.6,'player left must read left, triggers above shoulders')
     }
   }
   for(const step of [0,1,5,10]){
     go(step)
     for(const [side,part] of [['front','caps'],['back','back'],['top','bumper']]){
       view.preset(side);rest();checkBounds()
       if(!step)assert(controls['#pins'].children.some(pin=>!pin.hidden&&pin.html.includes('data-part="'+part+'"')))
     }
     view.orbit(true);for(let i=0;i<360;i++)tick(40);view.orbit(false);rest();checkBounds()
   }
 }
 for(const k of ['screws','mainBolts','beam','beamScrews','keyBolts']){
   go(2,k);view.inspect('socket');rest()
   const item=visible()[0]
   assert(camera.right<18&&item.children.some(m=>m.visible))
   for(const m of item.children)if(m.visible)assert(m.geometry.index.count>0)
   view.inspect(true);rest();assert.equal(visible().length,24)
   view.inspect(false);rest();assert.equal(visible().length,1)
   assert(item.children.every(m=>m.visible))
 }
 go(0);view.inspect(true);rest()
 assert.equal(visible().length,24)
 assert(visible().find(g=>g.name==='face').children[0].material.transparent)
 view.inspect(false);rest()
 assert(!visible().find(g=>g.name==='face').children[0].material.transparent)
 go(2,'press')
 for(const lens of ['rear','spring','switch','all']){
   view.inspect(lens);rest();checkBounds()
   assert(root.matrixWorld.elements[5]>.3,'grips should stay below the shoulder line in '+lens)
   view.press('lb',1);view.press('rt',.9);rest()
   view.press('lb',0);view.press('rt',0);rest()
 }
 go(6,'stick')
 const hats=visible().find(g=>g.name==='caps').children
 view.stick(-1,.7,-.4);rest()
 for(const m of hats)assert.equal(m.matrix.elements[10]<.999,m.geometry.attributes.position.getX(0)<0)
 view.shell(true);rest();checkBounds()
 assert(!visible().some(g=>g.name==='face'),'Front shell should hide when shell(true)')
 assert(visible().some(g=>g.name==='sticks')&&visible().some(g=>g.name==='main'),'Gimbals and main PCB must remain visible')
 view.shell(false);rest();checkBounds()
 assert(visible().some(g=>g.name==='face'),'Front shell should return when shell(false)')
 view.stick(-1,0,0);rest()
 assert(hats.every(m=>m.matrix.elements[10]===1))
 go(0)
 const point=root.position.clone().set(-44,18,24).applyMatrix4(root.matrixWorld).project(camera)
 const p={pointerId:1,clientX:(point.x+1)*element.clientWidth/2,clientY:(1-point.y)*element.clientHeight/2,timeStamp:current}
 const finishes=hats.map(m=>[m.material,m.material.emissive.getHex()])
 element.onpointermove({...p,pointerType:'mouse',buttons:0})
 await new Promise(resolve=>setTimeout(resolve,60));rest()
 assert.equal(element.children[0].style.cursor,'pointer')
 assert.equal(controls['#hoverName'].textContent,'摇杆帽')
 assert.notEqual(controls['#hoverName'].hidden,false)
 for(const [i,m] of hats.entries()){
   assert.equal(m.userData.light.level.x,Number(m.geometry.attributes.position.getX(0)<0))
   assert.equal(m.material,finishes[i][0])
   assert.equal(m.material.emissive.getHex(),finishes[i][1])
 }
 element.onpointerleave();rest()
 assert(hats.every(m=>m.userData.light.level.x===0))
 assert.equal(element.children[0].style.cursor,'')
 element.onpointerdown(p);element.onpointerup({...p,type:'pointerup'});rest()
 assert.deepEqual(events,['caps'])
 const f=frame;for(let i=0;i<1000;i++)element.onpointermove({...p,pointerType:'mouse'});rest();assert.equal(frame,f)
 element.onpointerdown(p)
 for(let i=0;i<50;i++){element.onpointermove({...p,clientX:p.clientX+i*2,timeStamp:current});tick()}
 element.onpointerup({...p,type:'pointerup',timeStamp:current});rest()
 view.orbit(true);for(let i=0;i<55;i++)tick();view.orbit(false);rest()
 checkAuto=false
 view.reset();rest()
 const normal=camera.right
 let stopped=false
 element.onwheel({deltaY:-110,deltaMode:0,preventDefault(){stopped=true}});rest()
 assert(stopped&&camera.right<normal)
 view.reset();rest()
 const one={...p,pointerId:22,clientX:110},two={...p,pointerId:23,clientX:210}
 element.onpointerdown(one);element.onpointerdown(two)
 element.onpointermove({...two,clientX:250})
 element.onpointerup({...one,type:'pointerup'});element.onpointerup({...two,type:'pointerup'});rest()
 assert(camera.right<normal)
 assert.deepEqual(events,['caps'])
 view.reset();rest();view.zoom(1.5);rest();assert(camera.right<normal)
 view.pose({step:10,labels:true});for(let i=0;i<10;i++)tick();go(0)
 go(10)
 for(let n=0;n<=115;n++){view.expand(n/100);tick()}
 for(const obj of visible()){
    const off=parts[obj.name].offset
    assert(obj.position.toArray().every((x,i)=>Math.abs(x-off[i]*1.15)<1e-5))
 }
 console.log('Passed: 3 layouts, 11 stages, 24 isolates, joint open/close, pick, idle mouse, drag, orbit, framing and labels, wheel/pinch/zoom, interrupt and gap 0-115.',{frame})
})().catch(e=>{console.error(e);process.exitCode=1})
