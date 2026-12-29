// node check/gallery-test.mjs
import assert from 'node:assert/strict'
import {imageStage} from '../src/gallery.js'

// Start inside a closed dialog with no intrinsic size, just like a cold load.
let resize, zoom, captured
const swipes=[], classes=new Set()
const frame={
  clientWidth:0, clientHeight:0,
  setPointerCapture(id){captured=id},
  getBoundingClientRect(){
    return {left:100,top:40,right:100+this.clientWidth,bottom:40+this.clientHeight}
  }
}
const image={
  style:{}, naturalWidth:0, naturalHeight:0,
  closest:()=>null,
  classList:{
    add:c=>classes.add(c),remove:c=>classes.delete(c),
    toggle:(c,on)=>on?classes.add(c):classes.delete(c)
  }
}
globalThis.ResizeObserver=class {
  constructor(fn){resize=fn}
  observe(node){assert.equal(node,frame)}
}
const stage=imageStage(frame,image,{className:'expand',onZoom:z=>{zoom=z},swipe:d=>swipes.push(d)})
delete globalThis.ResizeObserver
const near=(v,target)=>assert.ok(Math.abs(v-target)<1e-7,v+' != '+target)
function position(x,y,z) {
  const m=/^translate3d\((.+)px,(.+)px,0\) scale\((.+)\)$/.exec(image.style.transform)
  assert.ok(m)
  near(+m[1],x); near(+m[2],y); near(+m[3],z)
  near(zoom,z)
  assert.equal(classes.has('expand'),z>1)
}
// Pointer coordinates below are relative to the viewport centre.
function event(type,x=0,y=0,id=1,opts={}) {
  let prevented=false
  frame['on'+type]({type,target:image,button:0,pointerId:id,
    clientX:x+100+frame.clientWidth/2, clientY:y+40+frame.clientHeight/2,
    preventDefault(){prevented=true},...opts})
  return prevented
}
const down=(...args)=>event('pointerdown',...args)
const drag=(...args)=>event('pointermove',...args)
const up=(...args)=>event('pointerup',...args)
const swipe=(x,y=0)=>{down();drag(x,y);up(x,y)}

stage.reset()
position(0,0,1)
frame.clientWidth=600; frame.clientHeight=400
image.naturalWidth=2400;image.naturalHeight=1600
image.onload()
position(0,0,1)
assert.equal(image.ondragstart(),false)
stage.toggle();position(0,0,4)
stage.toggle();position(0,0,1)
stage.adjust(100);position(0,0,10)
stage.adjust(.01);position(0,0,1)

const button={closest:s=>s==='button'?{}:null}
down(0,0,7,{target:button});down(0,0,8,{button:2})
assert.equal(captured,undefined)
down(100,60)
assert.equal(captured,1)
assert.ok(classes.has('moving'))
up(100,60)
position(-125,-75,2.25)
assert.ok(!classes.has('moving'))
assert.ok(!event('dblclick',0,0,1,{target:button}))
position(-125,-75,2.25)
assert.ok(event('dblclick'))
position(0,0,1)

// Wheel zoom keeps the pixel under the cursor fixed even in an offset dialog.
assert.ok(event('wheel',-100,50,1,{deltaY:-5,deltaMode:1}))
const factor=Math.exp(80*.0019)
position(100*(factor-1),-50*(factor-1),factor)
event('wheel',-100,50,1,{deltaY:80,deltaMode:0})
position(0,0,1)
stage.reset()

// A swipe is valid at 1x only. Vertical drag, tiny motions and lost
// pointer capture must never change the reference photo.
swipe(-120,12);swipe(87,-18)
assert.deepEqual(swipes,[1,-1])
swipe(47);swipe(90,95)
for(const name of ['pointercancel','lostpointercapture']){
  down();drag(-160);event(name);up()
  assert.ok(!classes.has('moving'))
}
assert.deepEqual(swipes,[1,-1])
position(0,0,1)

// Pinch out and continue panning with the remaining finger. Limit pan
// to the image edges, including a resize to a landscape viewport.
down(-50,0,1);down(50,0,2)
drag(150,0,2)
position(50,0,2)
up(150,0,2)
drag(0,-30,1)
position(100,-30,2)
drag(-900,-900,1)
position(-300,-200,2)
up(-900,-900,1)
swipe(900,900)
position(300,200,2)
assert.deepEqual(swipes,[1,-1])
frame.clientWidth=900
resize()
position(150,200,2)
image.naturalWidth=900;image.naturalHeight=1800
resize()
position(0,200,2)
down(0,0);drag(10,20)
image.onload()
up(10,20)
position(0,0,1)
assert.ok(!classes.has('moving'))
console.log('Gallery OK — hidden load, wheel zoom, pinch, swipe, pan bounds, resize and pointer cancellation')
