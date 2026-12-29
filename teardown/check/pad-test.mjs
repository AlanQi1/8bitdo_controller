import assert from 'node:assert/strict'
import {bindPad} from '../src/gamepad.js'

// Pure event and frame simulation. No window, hardware or permissions required.
const w = new EventTarget(), doc = new EventTarget(), nav = {}
const emit = (name, target = w) => target.dispatchEvent(new Event(name))
let focused = true, pending = null, denied = false, devices = []
w.document = doc
w.navigator = nav
doc.hidden = false
doc.hasFocus = () => focused
w.requestAnimationFrame = fn => {
  assert.equal(pending, null, 'duplicate frame')
  pending = fn
  return 0
}
w.cancelAnimationFrame = id => {
  assert.equal(id, 0)
  pending = null
}
function tick() {
  assert.ok(pending)
  const fn = pending
  pending = null
  fn()
}
const pressed = [], changes = [], levels = [], moves = []
let demo=false, steer=false
const actions = {press:k=>pressed.push(k), change:value=>changes.push(value),
  testing:()=>demo,travel:(k,value)=>levels.push([k,value]),
  sticks:()=>steer,axes:(side,x,y)=>moves.push([side,x,y])}
const pad = {
  connected:true, mapping:'standard',
  buttons:Array.from({length:17}, () => ({pressed:false})),
  get id(){ throw Error('No device information needed') }
}
const set = (...indexes) => pad.buttons.forEach((b,i)=>b.pressed=indexes.includes(i))
bindPad(actions)()
globalThis.window = w
bindPad(actions)()
nav.getGamepads = () => {
  if (denied) throw new Error('access disabled')
  return devices
}
denied = true
bindPad(actions)()
denied = false
const stop = bindPad(actions)
assert.equal(pending, null)
devices = [null, {connected:true, mapping:''}]
emit('gamepadconnected')
assert.equal(pending, null)
devices.push(pad)
set(0)
emit('gamepadconnected')
tick()
assert.deepEqual(pressed, [])
for (const [i,key] of [[0,'a'],[1,'b'],[2,'x'],[3,'y'],[4,'left'],[5,'right'],[9,'start'],[14,'left'],[15,'right']]) {
  set(); tick()
  set(i); tick(); tick()
  assert.deepEqual(pressed.splice(0), [key])
}
set(); tick()
set(4,14,6,8,12); tick()
set(14); tick()
assert.deepEqual(pressed.splice(0), ['left'])
demo=true
pad.buttons[6].value=.38
pad.buttons[7].value=.91
set(4,5,7);tick();tick()
assert.deepEqual(levels.splice(0),[['lb',1],['rb',1],['lt',.38],['rt',.91]])
assert.deepEqual(pressed,[],'Shoulders cannot turn pages in the demo')
pad.buttons[7].value=.14
set(4);tick()
assert.deepEqual(levels.splice(0),[['rb',0],['rt',.14]])
set(4,15);tick()
assert.deepEqual(pressed.splice(0),['right'],'D-pad keeps its normal functions')
demo=false
set(4);tick()
assert.deepEqual(levels.splice(0),[['lb',0],['lt',0],['rt',0]])
assert.deepEqual(pressed,[],'Holding LB while leaving the demo cannot turn a page')
set();tick()
set(4);tick()
assert.deepEqual(pressed.splice(0),['left'])
demo=true
set(5);tick()
assert.deepEqual(levels.splice(0),[['rb',1],['lt',.38],['rt',.14]])
focused = false
emit('blur')
assert.equal(pending, null)
assert.deepEqual(levels.splice(0),[['rb',0],['lt',0],['rt',0]])
demo=false
set(1)
focused = true
emit('focus')
tick()
doc.hidden = true
emit('visibilitychange', doc)
assert.equal(pending, null)
set(2)
doc.hidden = false
emit('visibilitychange', doc)
tick()
assert.deepEqual(pressed, [])
set(3); tick()
assert.deepEqual(pressed.splice(0), ['y'])
pad.axes=[1,0,0,-1]
tick()
assert.deepEqual(moves,[],'Inactive stick mode')
steer=true
pad.axes=[.07,.08,.12,0]
tick()
assert.deepEqual(moves,[],'Radial dead zone')
pad.axes=[1,0,0,-1]
tick();tick()
assert.deepEqual(moves.splice(0),[[-1,1,0],[1,0,1]],'Y points up, no repeated events')
pad.axes=[.336,.448,0,-1]
tick()
assert.equal(moves.length,1)
const [side,x,y]=moves.shift()
assert.equal(side,-1)
assert(Math.abs(x-.3)<1e-6 && Math.abs(y+.4)<1e-6,'Dead zone is rescaled continuously')
pad.axes=[1,1,0,-1]
tick()
const diagonal=moves.shift()
assert(Math.abs(diagonal[1]-Math.SQRT1_2)<1e-6 && diagonal[1]===-diagonal[2])
pad.axes=[NaN,1]
tick()
assert.deepEqual(moves.splice(0),[[-1,0,0],[1,0,0]],'Missing or invalid axes reset')
pad.axes=[-.6,0,0,1]
devices.push({connected:true,mapping:'standard',buttons:[],axes:[0,-1,.4,0]})
tick()
assert.deepEqual(moves.splice(0),[[-1,0,1],[1,0,-1]],'Independent strongest vectors')
devices.pop()
steer=false
tick()
assert.deepEqual(moves.splice(0),[[-1,0,0],[1,0,0]],'Exit resets both sticks')
steer=true
pad.axes=[1,0,0,0]
tick()
focused=false
emit('blur')
assert.deepEqual(moves.splice(0),[[-1,1,0],[-1,0,0]])
focused=true
emit('focus')
doc.hidden=true
emit('visibilitychange',doc)
assert.deepEqual(moves.splice(0),[[-1,1,0],[-1,0,0]])
doc.hidden=false
emit('visibilitychange',doc)
devices = []
emit('gamepaddisconnected')
assert.deepEqual(moves.splice(0),[[-1,1,0],[-1,0,0]])
assert.equal(pending, null)
devices = [pad]
emit('gamepadconnected')
denied = true
tick()
assert.deepEqual(moves.splice(0),[[-1,1,0],[-1,0,0]])
assert.equal(pending, null)
assert.deepEqual(changes, [true,false,true,false])
denied = false
emit('focus')
stop(); stop()
assert.deepEqual(moves.splice(0),[[-1,1,0],[-1,0,0]])
emit('focus')
emit('gamepadconnected')
assert.equal(pending, null)
delete globalThis.window
console.log('Gamepad input checks passed')
