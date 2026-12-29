// Run with node check/interface-test.mjs. Feed the real markup and app handlers
// deterministic input, without a browser, GPU, hardware, or elapsed wall time.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {parts, steps, captions} from '../src/parts.js'

const source = name => readFileSync(new URL('../src/'+name, import.meta.url), 'utf8')
const app = source('app.js').replace(/^import .*$/gm, '')
const photos = captions.map((_, i) => 'photo-'+(i+1))
const cover = ['front', 'exploded', 'sheet']

// Only the subset of HTML, events and selectors exercised by src/app.js.
class Element {
  constructor(tag, parent, attrs='') {
    this.tag = tag
    this.parentElement = parent
    this.children = []
    this.attrs = {}
    this.dataset = {}
    this.events = {}
    for (const [,name,value=''] of attrs.matchAll(/([\w-]+)(?:="([^"]*)")?/g)) this.setAttribute(name,value)
    this.hidden = 'hidden' in this.attrs
    const classes = new Set((this.attrs.class || '').split(' '))
    this.classList = {
      add: c=>classes.add(c), remove: c=>classes.delete(c), contains: c=>classes.has(c),
      toggle(c, on=!classes.has(c)) { if (on) classes.add(c); else classes.delete(c); return on }
    }
  }
  setAttribute(k,v) {
    this.attrs[k] = String(v)
    if (k.startsWith('data-')) this.dataset[k.slice(5)] = String(v)
  }
  set innerHTML(html) {
    assert.doesNotMatch(html,/\bundefined\b/,'Missing icon, image or copy')
    this.children = []
    let node = this
    for (const [token,tag,attrs] of html.matchAll(/<\/?([a-z][\w-]*)\b([^>]*)>/gi)) {
      if (token.startsWith('</')) { node=node.parentElement; continue }
      const child = new Element(tag,node,attrs)
      node.children.push(child)
      if (!token.endsWith('/>') && !['meta','img','input','hr','br','link'].includes(tag)) node=child
    }
  }
  matches(s) {
    if (s.includes(',')) return s.split(',').some(x=>this.matches(x))
    if (s.startsWith('#')) return this.attrs.id===s.slice(1)
    if (s.startsWith('.')) return this.classList.contains(s.slice(1))
    if (s==='dialog[open]') return this.tag==='dialog' && this.open
    if (!s.startsWith('[')) return s===this.tag
    const [key,val] = s.slice(1,-1).split('=')
    return key in this.attrs && (val===undefined || this.attrs[key]===val)
  }
  closest(s) { return this.matches(s) ? this : this.parentElement?.closest(s) }
  querySelectorAll(s,out=[]) {
    if (s.includes(' ')) {
      const [first, child] = s.split(' ')
      return this.querySelectorAll(first).flatMap(el=>el.querySelectorAll(child))
    }
    for (const el of this.children) {
      if (el.matches(s)) out.push(el)
      if (el.children.length) el.querySelectorAll(s,out)
    }
    return out
  }
  querySelector(s) { return this.querySelectorAll(s)[0] }
  showModal() { this.open=true }
  close() { this.open=false }
  scrollIntoView() {}
  setPointerCapture() {}
  addEventListener(type, fn) { this.events[type]=fn }
  click() {
    if (this.disabled) return
    const event = {target:this}
    this.onclick?.(event)
    document.events.click(event)
  }
}
const document = new Element('document')
const window = new Element('window')
document.innerHTML = source('index.html')
const $ = selector => {
  const el = document.querySelector(selector)
  assert.ok(el, 'Missing control '+selector)
  return el
}
document.body = $('body')
const click = s => $(s).click()
const key = (key, opts={}) => document.events.keydown({
  key, code:key===' ' ? 'Space' : key, target:document.body, preventDefault(){}, ...opts
})
let pose, pad, pick, timer, surface, now=0
const releases=new Map()
const calls = {}
const levels={lt:0,lb:0,rb:0,rt:0}
const view = {pose(state){pose=state;if(state.id==='press')calls.cover=false}}
view.press=(k,value,direct)=>{
  assert.ok(k in levels && value>=0 && value<=1)
  levels[k]=value
  calls.direct=direct
}
for (const op of ['preset','reset','labels','zoom','orbit','clasp','expand','cover']) view[op]=value=>{calls[op]=value}
view.springs=value=>{calls.springs=value}
runInNewContext(app, {
  document, window, performance:{now:()=>now}, parts, steps, captions, __PHOTOS__:photos, __THUMBS__:photos, __COVER__:cover,
  viewer: async (choose,hold,handleSurface)=>{pick=choose;surface=handleSurface;return view}, bindPad:handlers=>{pad=handlers},
  matchMedia:()=>({matches:false}), requestAnimationFrame:fn=>fn(),
  setTimeout(fn,ms){
    if(ms<=150){releases.set(fn,now+ms); return fn}
    assert.ok(!timer); timer={fn,ms}; return timer
  },
  clearTimeout(id){ if (id===timer) timer=null; releases.delete(id) },
  console
}, {filename:'src/app.js'})
await new Promise(setImmediate)
function scene(step, id=null) {
  assert.equal(pose.step,step)
  assert.equal(pose.id,id)
  assert.equal($('[aria-current=step]').dataset.step,String(step))
  assert.equal(Number($('.reference').dataset.pic),id==='press'?(calls.cover?2:3):id==='joint'?3:id?parts[id].photo:steps[step][2])
}
function slide(value) {
  const target=$('#spacing')
  target.value=String(value)
  target.oninput({target})
  if(pose.id==='press'){
    assert.equal(levels[$('#gap label').textContent.toLowerCase()],value/100)
    assert.equal(calls.direct,true)
  }else assert.equal(calls.expand,value/100)
  assert.equal($('#percent').textContent,value+'%')
}
function elapse(ms){
  now+=ms
  for(const [fn,deadline] of releases)if(deadline<=now){releases.delete(fn);fn()}
}
function pointer(k,action,pointerId) {
  $('[data-testkey='+k+']')['onpointer'+action]({pointerId,button:0})
}
const up=key=>document.events.keyup({key})
const idle={lt:0,lb:0,rb:0,rt:0}

scene(0)
assert.equal($('#fallback').hidden,true)
assert.equal(calls.orbit,false)
assert.equal(calls.zoom,undefined)
pad.change(true); assert.ok($('.padState').classList.contains('connected'))
pad.change(false); assert.ok(!$('.padState').classList.contains('connected'))
key('a',{repeat:true}); key('A',{ctrlKey:true}); key('a',{isComposing:true}); key('ArrowLeft')
scene(0)
click('#orbit')
assert.equal(calls.orbit,true)
click('[data-view=back]')
assert.equal(calls.orbit,false)
assert.equal(calls.preset,'back')
key('X')
assert.equal($('#large').src,photos[1])
key('ArrowLeft'); pad.press('left')
assert.equal($('#large').src,photos.at(-1))
click('#nextPic')
assert.equal($('#large').src,photos[0])
click('[data-pic=5]')
assert.equal($('#picName').textContent,captions[4])
key('a')
assert.ok($('#large').classList.contains('expand'))
key('x')
assert.ok(!$('#gallery').open)
key('r')
scene(0)
key('y')
assert.equal(calls.labels,false)
pad.press('y')
assert.equal(calls.labels,true)

key('A')
scene(1)
click('[data-joint]')
scene(1,'joint')
assert.ok(!$('#gap').hidden && !$('#clasp').hidden)
click('#clasp')
assert.equal(calls.clasp,0)
click('#clasp')
assert.equal(calls.clasp,1)
slide(36)
key('ArrowRight',{target:$('#spacing')})
scene(1,'joint')
key('Escape')
scene(1)
assert.ok($('#gap').hidden && $('#clasp').hidden)
click('#next'); scene(2)
click('[data-press]'); scene(2,'press')
assert.ok($('#labels').hidden && !$('#gap').hidden && $('#clasp').hidden && !$('#tryKeys').hidden)
assert.equal($('#gap label').textContent,'LT')
assert.equal(Number($('#spacing').max),100)
assert.equal(Number($('#spacing').value),0)
assert.ok(pad.testing())
pointer('lt','down',11); pointer('rt','down',12)
key('W'); key('o')
assert.deepEqual(levels,{lt:1,lb:1,rt:1,rb:1})
assert.equal(calls.direct,false)
elapse(230)
pointer('rt','up',12);up('W')
assert.deepEqual(levels,{lt:1,lb:0,rt:0,rb:1})
pointer('lt','cancel',11);up('o')
assert.deepEqual(levels,idle)
key('q');up('q');elapse(50)
assert.equal(levels.lt,1,'A tap should stay visible for at least one frame')
elapse(100)
assert.deepEqual(levels,idle)
key('p')
surface('rt',1,29)
elapse(200);up('p')
assert.equal(levels.rt,1)
surface('rt',0,29)
assert.deepEqual(levels,idle)
slide(41)
pad.travel('lt',.58)
assert.deepEqual(levels,{lt:.58,lb:0,rt:.41,rb:0})
assert.equal($('#gap label').textContent,'LT')
pad.travel('lt',0)
key('q');key('p')
window.events.blur()
assert.deepEqual(levels,idle)
click('[data-testkey=lt]');elapse(150)
assert.deepEqual(levels,idle)
slide(39)
const pressedPose=pose
click('#springs')
assert.equal(calls.springs,true)
assert.equal(pose,pressedPose)
click('#springs')
assert.equal(calls.springs,false)
click('[data-cover]'); scene(2,'press')
assert.equal(calls.cover,true)
assert.equal($('[data-cover]').textContent,'取下后壳')
assert.equal(pose,pressedPose,'Fitting the cover must preserve the active view')
assert.equal(Number($('#spacing').value),39)
key('X')
assert.equal($('#large').src,photos[1])
assert.ok(!pad.testing())
key('q')
assert.equal(levels.lt,.39)
key('b')
click('[data-cover]'); scene(2,'press')
assert.equal(calls.cover,false)
assert.equal($('[data-cover]').textContent,'装上后壳')
assert.equal(Number($('#spacing').value),39)
slide(0)
assert.deepEqual(levels,idle)
click('[data-cover]')
pointer('lb','down',8)
key('Escape'); scene(2)
assert.deepEqual(levels,idle)
assert.ok(!pad.testing() && !$('#labels').hidden && $('#gap').hidden && $('#clasp').hidden && $('#tryKeys').hidden)
pick('bumper');scene(2,'bumper')
click('[data-press]');scene(2,'press')
key('b');scene(2,'bumper')
key('b');scene(2)
key('ArrowRight'); scene(3)
click('#prev'); scene(2)
key('B'); scene(1)
click('[data-mode=0]'); scene(0)
click('[data-mode=2]'); scene(10)
click('[data-mode=1]'); scene(1)
for (const i of steps.keys()) { click('[data-step='+i+']'); scene(i) }
assert.ok($('#next').disabled)
slide(87)
pick('triggers'); scene(10,'triggers')
click('[data-press]'); scene(10,'press')
assert.equal(calls.cover,false)
assert.equal(Number($('#spacing').value),0)
slide(80)
click('[data-do]'); scene(10,'triggers')
pad.press('b'); scene(10)
assert.equal(Number($('#spacing').value),87)
pick('back')
scene(10,'back')
click('[data-joint]'); scene(10,'joint')
key('b'); scene(10,'back')
click('[data-do]'); scene(10)
assert.equal(Number($('#spacing').value),87)
for (const id of Object.keys(parts)) {
  click('[data-catalog]')
  assert.ok($('#catalog').open)
  click('[data-part='+id+']')
  assert.ok(!$('#catalog').open)
  scene(10,id)
  click('.reference')
  assert.equal($('#large').src,photos[parts[id].photo-1])
  pad.press('b'); scene(10,id)
  pad.press('b'); scene(10)
}
click('[data-do]')
assert.ok($('#sheet').open)
assert.equal($('#sheet img').src,cover[2])
key('a')
assert.ok($('#sheet img').classList.contains('zoomed'))
click('#sheet [data-close]')
assert.ok(!$('#sheet').open)
click('[data-rejoin]'); scene(0)
assert.equal(calls.zoom,undefined,'No forced zoom during navigation')

key(' '); scene(1)
const normal=timer.ms
click('#speed')
assert.equal(timer.ms,normal/1.5)
timer.fn(); scene(2)
click('#help')
assert.ok(!timer && $('#manual').open)
key('ArrowRight'); key('a'); scene(2)
key('b')
assert.ok(!$('#manual').open)
click('#play'); scene(3)
key(' ')
assert.ok(!timer)
pad.press('start')
for (let i=5;i<=10;i++) { timer.fn(); scene(i) }
assert.ok(!timer)
click('#play'); scene(0)
document.hidden=true
document.events.visibilitychange()
assert.ok(!timer && !calls.orbit)
console.log('Interface OK — '+steps.length+' scenes, '+Object.keys(parts).length+' parts, gallery, joint, triggers, shell, sheet, shortcuts and playback')
