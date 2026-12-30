// Run with node check/interface-test.mjs. Feed the real markup and app handlers
// deterministic input, without a browser, GPU, hardware, or elapsed wall time.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {parts, steps, captions} from '../src/parts.js'
import * as inspect from '../src/inspect.js'
import {createStudy} from '../src/study.js'
import {lessons} from '../src/lessons.js'
import {imageStage} from '../src/gallery.js'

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
    this.style = {}
    this.clientWidth=640; this.clientHeight=480
    this.scrollLeft=0; this.scrollWidth=640
    this.offsetWidth=80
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
  getAttribute(k) { return this.attrs[k]??null }
  get offsetLeft() { return this.parentElement.children.indexOf(this)*this.offsetWidth }
  getBoundingClientRect() { return {left:0,top:0,right:this.clientWidth,bottom:this.clientHeight} }
  get innerHTML() { return this._html ?? '' }
  set innerHTML(html) {
    assert.doesNotMatch(html,/\bundefined\b/,'Missing icon, image or copy')
    this._html = html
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
      const [first, ...rest] = s.split(' ')
      return this.querySelectorAll(first).flatMap(el=>el.querySelectorAll(rest.join(' ')))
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
  focus() { document.activeElement=this }
  blur() { if (document.activeElement===this) document.activeElement=document.body }
  scrollTo({left}) { this.scrollLeft=Math.max(0,left) }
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
const routes=[]
const memos=new Map()
window.localStorage={getItem:k=>memos.get(k),setItem:(k,v)=>memos.set(k,v),removeItem:k=>memos.delete(k)}
window.location={hash:''}
window.history={
  pushState(state,title,hash){routes.push(hash);window.location.hash=hash},
  replaceState(state,title,hash){routes[Math.max(0,routes.length-1)]=hash;window.location.hash=hash}
}
function route(hash) {window.location.hash=hash; window.events.hashchange()}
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
const sticks={'-1':[0,0],1:[0,0]}
// Run the real sound switch in isolation. No device is opened and no
// samples are played; the fake audio clock follows the input clock.
const audio={}, samples=[]
let started=0,stopped=0
const sound=runInNewContext(source('sound.js').replace('export function mechanicalSound','function mechanicalSound')+'\nmechanicalSound()',audio)
class AudioContext {
  sampleRate=48000
  state='suspended'
  get currentTime(){return now/1000}
  async resume(){this.state='running';calls.audio=true}
  async suspend(){this.state='suspended';calls.audio=false}
  createBuffer(channels,n,rate){
    assert.equal(channels,1)
    assert.equal(rate,this.sampleRate)
    assert(n>0 && n<=rate/10,'Clicks must be shorter than 100 ms')
    const buffer=new Float32Array(n)
    samples.push(buffer)
    return {getChannelData:()=>buffer}
  }
  createBufferSource(){
    return {connect(){},playbackRate:{},start(){started++},stop(){stopped++}}
  }
}
const view = {
  pose(state){
    pose=state
    calls.cover=state.covered
    calls.shell=state.shellOpen
    calls.lens=state.lens
    calls.springs=state.lens==='spring'
    sticks[-1]=[0,0]; sticks[1]=[0,0]
  },
  inspect(value){
    if(pose.id==='press') {
      calls.lens=value
      calls.springs=value==='spring'
    } else calls.inspect=value
  },
  stick(side,x,y,source='pad'){
    assert.ok(side===-1||side===1)
    assert.ok(Math.abs(x)<=1 && Math.abs(y)<=1)
    sticks[side]=[x,y]
    calls.source=source
  },
  turn(x,y){calls.turn=[x,y]}
}
view.press=(k,value,direct)=>{
  assert.ok(k in levels && value>=0 && value<=1)
  levels[k]=value
  calls.direct=direct
}
for (const op of ['preset','reset','labels','zoom','orbit','clasp','expand','cover','shell']) view[op]=value=>{calls[op]=value}
runInNewContext(app, {
  document, window, performance:{now:()=>now}, parts, steps, captions, __PHOTOS__:photos, __THUMBS__:photos, __COVER__:cover,
  ...inspect, imageStage, createStudy, mechanicalSound:()=>sound,
  viewer: async (choose,hold,handleSurface,options)=>{
    pick=choose;surface=handleSurface
    assert.equal(options.sound,sound)
    options.progress(.42)
    assert.equal($('#loading').attrs['aria-valuenow'],'42')
    options.progress(1)
    return view
  }, bindPad:handlers=>{pad=handlers},
  matchMedia:()=>({matches:false}), requestAnimationFrame:fn=>fn(),
  setTimeout(fn,ms){
    if(ms<=150){releases.set(fn,now+ms); return fn}
    assert.ok(!timer); timer={fn,ms}; return timer
  },
  clearTimeout(id){ if (id===timer) timer=null; releases.delete(id) },
  console
}, {filename:'src/app.js'})
await new Promise(setImmediate)
function scene(step, id=null, reference) {
  assert.equal(pose.step,step)
  assert.equal(pose.id,id)
  assert.equal($('[aria-current=step]').dataset.step,String(step))
  const photo=id==='press'?(calls.cover?2:calls.lens==='switch'?16:3):id==='joint'?3:id==='stick'?(calls.shell?13:7):id?parts[id].photo:steps[step][2]
  assert.equal(Number($('.reference').dataset.pic),reference??photo)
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
assert.ok($('#loading').classList.contains('ready'))
assert.equal($('#loading div').style.transform,'scaleX(1)')
assert.equal($('#loading').getAttribute('aria-valuenow'),'100')
assert.equal(document.querySelectorAll('#dots .playable').length,3)
assert.equal(document.querySelectorAll('.entries details').length,4)
assert.deepEqual(document.querySelectorAll('.entries button').map(b=>b.dataset.part).sort(),Object.keys(parts).sort())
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
assert.equal(window.location.hash,'#side=back')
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
assert.equal(window.location.hash,'#step=0')
key('y')
assert.equal(calls.labels,false)
pad.press('y')
assert.equal(calls.labels,true)

key('A')
scene(1)
click('[data-joint]')
scene(1,'joint')
assert.ok(!$('#gap').hidden && !$('#clasp').hidden)
assert.equal(window.location.hash,'#demo=joint')
assert.ok(!$('#sounds').hidden && $('#selector').hidden && $('#lenses').hidden)
assert.equal($('#sounds').getAttribute('aria-pressed'),'false')
click('#sounds')
assert.equal($('#sounds').getAttribute('aria-pressed'),'false','No AudioContext')
audio.AudioContext=AudioContext
click('#sounds')
assert.equal(calls.audio,true)
assert.equal($('#sounds').getAttribute('aria-pressed'),'true')
sound.joint(0); sound.joint(1); sound.joint(.25); sound.joint(0)
assert.equal(started,1,'Only the closing latch should click')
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
assert.ok(!pad.sticks() && !$('#selector').hidden && !$('#lenses').hidden)
assert.equal(window.location.hash,'#demo=press')
assert.equal($('#sounds').getAttribute('aria-pressed'),'true')
sound.travel('lb',.35)
assert.equal(started,1,'Free play')
for(const k of ['lb','rb'])for(const value of [.36,.35,.37,1,0,1,0])sound.travel(k,value)
assert.equal(started,5,'Two independent contacts and releases, debounced')
for(const k of ['lt','rt'])for(const value of [.17,.4,.94,.92,.95,1,.5,0])sound.travel(k,value)
assert.equal(started,11,'Trigger damping, stop and return')
assert.equal(samples.length,6,'The same sound buffers serve both channels')
for(const buffer of samples){
  assert(buffer.every(v=>Number.isFinite(v) && Math.abs(v)<1))
  assert(buffer.some(v=>Math.abs(v)>.001))
}
click('#sounds')
assert.equal(calls.audio,false)
assert.equal(stopped,started)
assert.equal($('#sounds').getAttribute('aria-pressed'),'false')
for(const [k,slider] of [['lt',27],['rt',63],['lt',27],['rt',63]]) {
  click('[data-axis='+k+']')
  assert.equal($('#gap label').textContent,k.toUpperCase())
  assert.equal($('[data-axis='+k+']').getAttribute('aria-pressed'),'true')
  assert.equal(Number($('#spacing').value),Math.round(levels[k]*100))
  slide(slider)
}
assert.deepEqual(levels,{lt:.27,lb:0,rt:.63,rb:0})
click('[data-lens=switch]')
scene(2,'press')
assert.equal(calls.lens,'switch')
assert.equal(window.location.hash,'#demo=press&lens=switch')
assert.equal($('[data-lens=switch]').getAttribute('aria-pressed'),'true')
assert.match($('#panel .copy p').textContent,/柱塞/)
click('[data-lens=all]')
scene(2,'press')
assert.deepEqual(levels,{lt:.27,lb:0,rt:.63,rb:0},'Changing the lens preserves both triggers')
slide(0);click('[data-axis=lt]');slide(0)
assert.deepEqual(levels,idle)
pointer('lt','down',11); pointer('rt','down',12)
key('W'); key('o')
assert.deepEqual(levels,{lt:1,lb:1,rt:1,rb:1})
assert.equal(calls.direct,false)
elapse(230)
pointer('rt','up',12);up('W')
assert.deepEqual(levels,{lt:1,lb:0,rt:0,rb:1})
pointer('lt','cancel',11);up('o')
assert.deepEqual(levels,idle)
pointer('rb','down',27)
elapse(200)
$('[data-testkey=rb]').onlostpointercapture({pointerId:27})
assert.deepEqual(levels,idle)
key(' ',{target:$('[data-testkey=lb]')})
assert.equal(levels.lb,1)
elapse(200); up(' ')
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
assert.equal(window.location.hash,'#demo=press&lens=spring')
assert.equal($('#springs').getAttribute('aria-pressed'),'true')
assert.equal(pose,pressedPose)
click('#springs')
assert.equal(calls.springs,false)
click('[data-cover]'); scene(2,'press')
assert.equal(calls.cover,true)
assert.equal(window.location.hash,'#demo=press&cover=1')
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
assert.equal(window.location.hash,'#view=exploded')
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
  assert.ok(!$('#mates').hidden && $('#xray').hidden)
  const fastener=['screws','mainBolts','beamScrews','keyBolts','beam'].includes(id)
  assert.equal($('#socket').hidden,!fastener)
  assert.equal($('#socket').getAttribute('aria-pressed'),'false')
  if(fastener) {
    click('#socket')
    assert.equal(calls.inspect,'socket')
    assert.equal($('#socket').getAttribute('aria-pressed'),'true')
    click('#socket')
    assert.equal(calls.inspect,false)
    click('#socket');click('#mates')
    assert.equal(calls.inspect,true)
    assert.equal($('#socket').getAttribute('aria-pressed'),'false')
    assert.equal($('#mates').getAttribute('aria-pressed'),'true')
    assert.equal(inspect.readRoute(window.location.hash).context,true)
    click('#socket')
    assert.equal(calls.inspect,'socket')
    assert.equal($('#mates').getAttribute('aria-pressed'),'false')
    assert.equal(inspect.readRoute(window.location.hash).context,false)
  }
  assert.equal(document.querySelector('[data-read]'),undefined,'Part details are unified inside #study')
  click('.question')
  assert.ok(!$('#study').hidden)
  assert.equal($('#studyTitle').textContent,lessons[id].title)
  assert.equal($('#studySpec').textContent,'结构实测 · '+parts[id].info)
  const related=document.querySelectorAll('#studyMates [data-compare]').map(b=>b.dataset.compare)
  assert.deepEqual(related,inspect.mates(id))
  assert.ok(related.length && related.every(k=>k!==id && Object.hasOwn(parts,k)))
  click('#closeStudy')
  assert.ok($('#study').hidden)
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
const entries=routes.length
for (let i=5;i<=10;i++) { timer.fn(); scene(i) }
assert.equal(routes.length,entries,'Playback must not flood browser history')
assert.ok(!timer)
click('#play'); scene(0)
document.hidden=true
document.events.visibilitychange()
assert.ok(!timer && !calls.orbit)
document.hidden=false
document.events.visibilitychange()

// Mechanical menu, keyboard versus physical sticks, and return paths.
click('#mechanics')
assert.equal($('#mechanics').getAttribute('aria-expanded'),'true')
assert.ok(!$('#demos').hidden)
key('Escape')
assert.ok($('#demos').hidden)
assert.equal(document.activeElement,$('#mechanics'))
for(const [name,step] of [['joint',1],['press',2],['stick',6]]) {
  click('#mechanics')
  click('#demos [data-demo='+name+']')
  scene(step,name)
  assert.ok($('#demos').hidden)
  assert.equal(window.location.hash,'#demo='+name)
  assert.equal($('#mechanics').getAttribute('aria-pressed'),'true')
  assert.equal(pad.sticks(),name==='stick')
  assert.equal(pad.testing(),name==='press')
  if(name==='press') {
    sound.travel('lt',1);sound.travel('lt',0)
    assert.equal(started,11,'Muting must silence subsequent key motion')
    assert.equal($('#sounds').getAttribute('aria-pressed'),'false')
  }
  key('b')
  scene(step)
}
click('#panel [data-demo=stick]')
scene(6,'stick')
assert.ok($('#gap').hidden && $('#tryKeys').hidden && $('#sounds').hidden)
assert.ok(!$('#stickHint').hidden)
assert.match($('#labTaskHead').textContent,/导光圈追光/)
assert.equal($('.taskLink').dataset.learn,'rings')
assert.match($('#panel').innerHTML,/取下前壳/)
click('[data-shell]')
scene(6,'stick')
assert.equal(calls.shell,true)
assert.equal($('[data-shell]').textContent,'装上前壳')
assert.match($('#labTaskHead').textContent,/裸板灯珠联动/)
assert.equal($('.taskLink').dataset.learn,'sticks')
assert.equal(window.location.hash,'#demo=stick&shell=open')
assert.equal(Number($('.reference').dataset.pic),13)
click('[data-shell]')
scene(6,'stick')
assert.equal(calls.shell,false)
assert.equal($('[data-shell]').textContent,'取下前壳')
assert.match($('#labTaskHead').textContent,/导光圈追光/)
assert.equal(window.location.hash,'#demo=stick')
assert.match($('#plot').getAttribute('aria-label'),/WASD/)
const centred={'-1':[0,0],1:[0,0]}
key('a');key('W');key('i');key('L')
assert.deepEqual(sticks,{'-1':[-1,1],1:[1,1]})
assert.equal(calls.source,'keys')
up('w');up('L')
assert.deepEqual(sticks,{'-1':[-1,0],1:[0,1]})
up('A');up('i')
assert.deepEqual(sticks,centred)
assert.equal(calls.source,'keyUp')
pad.axes(-1,.26,-.42);pad.axes(1,.1,.6)
assert.deepEqual(sticks,{'-1':[.26,-.42],1:[.1,.6]})
key('s')
assert.deepEqual(sticks[1],[.1,.6],'Left keyboard control must preserve the right physical stick')
window.events.blur()
assert.deepEqual(sticks,centred)
key('j');key('k');window.events.pagehide()
assert.deepEqual(sticks,centred)
click('#photos')
assert.ok(!pad.sticks())
key('w')
assert.deepEqual(sticks,centred)
key('b'); key('d')
assert.deepEqual(sticks[-1],[1,0])
document.hidden=true;document.events.visibilitychange()
assert.deepEqual(sticks,centred)
document.hidden=false;document.events.visibilitychange()
key('Escape')
scene(6)
assert.ok(!pad.sticks())
for(const part of ['caps','rings','sticks']) {
  pick(part);scene(6,part)
  click('#panel [data-demo=stick]');scene(6,'stick')
  click('[data-do]');scene(6,part)
  key('b');scene(6)
}
click('[data-mode=0]')
pick('triggers')
click('#mechanics');click('#demos [data-demo=stick]');scene(6,'stick')
key('b');scene(6)

// Browser navigation must restore the context without adding a new entry.
const historyLength=routes.length
route('#demo=press&lens=switch&cover=1')
scene(2,'press')
assert.equal(pose.lens,'switch')
assert.ok(pose.covered)
key('q')
assert.equal(levels.lt,1)
click('#photos')
route('#part=main&fit=1&side=back')
assert.ok(!$('#gallery').open)
assert.deepEqual(levels,idle)
scene(5,'main')
assert.ok(pose.linked)
assert.equal(calls.preset,'back')
assert.equal($('#mates').getAttribute('aria-pressed'),'true')
route('#demo=joint&step=10');scene(10,'joint')
route('#part=__proto__&demo=constructor&step=-1');scene(0)
route('#view=exploded');scene(10)
route('#xray=1');scene(0)
assert.ok(pose.xray)
assert.ok(!$('#xray').hidden)
assert.equal(routes.length,historyLength)
click('#xray')
assert.equal(calls.inspect,false)
assert.equal(window.location.hash,'#step=0')
click('#xray')
assert.equal(calls.inspect,true)
assert.equal(window.location.hash,'#xray=1')
click('[data-read]')
assert.equal($('#reading p').textContent,steps[0][1])
click('[data-related=main]')
scene(0,'main')
assert.ok($('#reading').hidden)
click('#mates')
assert.equal(calls.inspect,true)
assert.equal(window.location.hash,'#part=main&step=0&fit=1')
click('.question');key('Escape')
assert.ok($('#study').hidden)
scene(0,'main')
click('.question');click('#studyMates [data-compare=sticks]')
scene(0,'sticks')
assert.equal(pose.linked,false)
assert.ok(!$('#study').hidden)
click('#closeStudy')
click('#mates');click('#mates')
assert.equal(calls.inspect,false)
key('b');scene(0)
key('ArrowUp')
assert.deepEqual(calls.turn,[0,-.12])
key('ArrowRight',{target:$('#plot')})
assert.deepEqual(calls.turn,[.12,0])
scene(0)
key('+');assert.equal(calls.zoom,1.2)
key('-');assert.equal(calls.zoom,1/1.2)

// The reference card keeps the originating photo even when several
// different photographs point at the same assembly.
const targets=[0,'back',1,2,3,5,6,7,8,'ffc','face',10,'main','main','key','key','big','small',4,'main','rings','sticks','key','main']
assert.equal(targets.length,captions.length)
for(const [i,target] of targets.entries()){
  click('#photos')
  click('#thumbs [data-pic='+(i+1)+']')
  assert.equal($('#large').src,photos[i])
  assert.equal($('#large').alt,captions[i])
  const {step,id,view:side}=inspect.photoTarget(i+1)
  assert.equal(id??step,target)
  click('#toModel')
  assert.ok(!$('#gallery').open)
  scene(step,id,i+1)
  if(side)assert.equal(calls.preset,side)
  const restored=inspect.readRoute(window.location.hash)
  assert.equal(restored.id,id)
  assert.equal(restored.step,step)
  assert.equal(restored.preset,side)
  click('.reference')
  assert.equal($('#large').src,photos[i])
  key('b')
}
click('#photos')
const gallery=$('.galleryBody'), image=$('#large')
const point=(phase,x)=>gallery['onpointer'+phase]({type:'pointer'+phase,button:0,pointerId:1,clientX:x,clientY:240,target:image})
point('down',460);point('move',140);point('up',140)
assert.equal(image.src,photos[0],'Swipe wraps around to first photograph')
key('+')
assert.ok(image.classList.contains('expand'))
point('down',300);point('move',450);point('up',450)
assert.equal(image.src,photos[0],'Zoomed drag must pan, never advance')
assert.match(image.style.transform,/translate3d\(64px,0px,0\)/)
click('#nextPic')
assert.ok(!image.classList.contains('expand'))
assert.equal(image.style.transform,'translate3d(0px,0px,0) scale(1)')
key('b')

// Hero acts as a teardown outcome showcase with 4 theme cards and overview entry;
// each teardown step (1..10) opens its part lesson in a single click.
assert.deepEqual(Object.keys(lessons).sort(),Object.keys(parts).sort())
click('[data-step=0]')
assert.ok($('.heroMetrics') && $('.heroThemes'))
assert.equal(document.querySelectorAll('.heroThemes [data-archive]').length,4)
click('.heroThemes [data-archive=装配]')
assert.ok($('#handbook').open && $('#overview').hidden && !$('#lessons').hidden)
click('#handbook [data-close]')
click('.actions [data-archive]')
assert.ok($('#handbook').open && !$('#overview').hidden)
click('#overview .ovCard')
assert.ok($('#overview').hidden && !$('#lessons').hidden)
click('#handbook [data-close]')
for(const step of steps.keys()){
  if(step===0)continue
  click('[data-step='+step+']')
  const k=$('.question').dataset.learn
  assert.ok(parts[k])
  click('.question');scene(step,k)
  assert.equal($('#studyTitle').textContent,lessons[k].title)
  assert.equal($('#principle').textContent,lessons[k].principle)
  assert.equal($('#panel').inert,true)
  click('#closeStudy')
  assert.equal($('#panel').inert,false)
  key('b');scene(step)
}
const visited=new Set()
for(const theme of ['装配','手感','布局','反馈']){
  const keys=Object.keys(lessons).filter(k=>lessons[k].theme===theme)
  assert(keys.length===6)
  for(const k of keys){
    click('#book');click('[data-topic='+theme+']')
    assert($('#handbook').open)
    assert.deepEqual(document.querySelectorAll('[data-entry]').map(b=>b.dataset.entry),keys)
    click('[data-entry='+k+']')
    assert.equal(pose.id,k)
    const l=lessons[k]
    assert(!$('#handbook').open&&!$('#study').hidden)
    for(const name of ['observe','practice','tradeoff','principle']){
      assert.equal($('#'+name).textContent,l[name])
      assert(l[name].length>8&&!l[name].includes('？'))
    }
    assert.ok(l.compare!==k&&parts[l.compare])
    const hasBoard=k==='rings'||k==='sticks'||k==='main'
    assert.equal($('#boardProof').hidden,!hasBoard)
    if(hasBoard){
      click('#boardProof');assert($('#gallery').open)
      assert.equal($('#large').alt,captions[12])
      key('b');assert(!$('#study').hidden)
    }
    click('#proof');assert($('#gallery').open)
    if(hasBoard)assert.equal($('#large').alt,captions[k==='main'?2:k==='rings'?20:21])
    key('b');assert(!$('#study').hidden)
    const memo=$('#memo')
    memo.value='<input> '+k;memo.oninput()
    for(const action of ['a','b','x','y',' ','ArrowLeft','ArrowUp','+'])key(action,{target:memo})
    assert.equal(pose.id,k)
    assert.equal(memos.get('82cf.design.v1.'+k),memo.value)
    click('#closeStudy');click('.question')
    assert.equal(memo.value,'<input> '+k)
    memo.value='';memo.oninput()
    assert.ok(!memos.has('82cf.design.v1.'+k))
    click('[data-compare]');assert.equal(pose.id,l.compare)
    assert.equal($('#studyTitle').textContent,lessons[l.compare].title)
    key('Escape');assert($('#study').hidden)
    visited.add(k)
  }
}
assert.equal(visited.size,24)
assert.equal($('#bookProgress').textContent,'24/24')
for(const [k,lens] of [['triggers','spring'],['bumper','switch']]){
  pick(k);click('.question');click('#compare [data-demo]')
  assert.equal(pose.id,'press');assert.equal(pose.lens,lens)
  assert($('#study').hidden)
  click('[data-lens=rear]')
  assert.equal(inspect.readRoute(window.location.hash).lens,'rear')
  assert.match($('#labTaskHead').textContent,/背面空间检查/)
  click('[data-lens=rear]')
  assert.equal(calls.lens,'all','Clicking active rear lens toggles back to all')
  assert.equal(inspect.readRoute(window.location.hash).lens,'all')
  assert.match($('#labTaskHead').textContent,/握持手感对比/)
  click('[data-lens=switch]')
  assert.equal(calls.lens,'switch')
  assert.match($('#labTaskHead').textContent,/副板微动触发/)
  assert.equal($('.taskLink').dataset.learn,'bumper')
  click('[data-lens=switch]')
  assert.equal(calls.lens,'all','Clicking active switch lens toggles back to all')
  key('b');assert.equal(pose.id,k)
}

// Lab task CTA jumps straight to the paired lesson.
click('#mechanics');click('#demos [data-demo=joint]')
assert.match($('#labTaskHead').textContent,/卡扣退让/)
click('.taskLink')
assert.equal(pose.id,'screws')
assert.ok(!$('#study').hidden)
click('#closeStudy')

// Escape inside memo blurs the textarea first without dismissing the study panel.
pick('rings');click('.question')
assert.ok(!$('#study').hidden)
assert.equal(window.location.hash,'#part=rings&step=1&study=1')
const memoBox=$('#memo')
memoBox.focus()
key('Escape',{target:memoBox})
assert.ok(!$('#study').hidden,'Escape in memo must blur first, not close study')
assert.notEqual(document.activeElement,memoBox)
key('Escape')
assert.ok($('#study').hidden)
assert.equal(window.location.hash,'#part=rings&step=1')

// Deep-link routes restore both stick shell=open and part study=1 without extra history entries.
const routesBeforeDeep=routes.length
route('#demo=stick&shell=open')
scene(6,'stick')
assert.equal(pose.shellOpen,true)
assert.match($('#panel').innerHTML,/装上前壳/)
route('#part=caps&study=1')
scene(6,'caps')
assert.ok(!$('#study').hidden)
assert.equal($('#studyTitle').textContent,lessons.caps.title)
assert.equal(routes.length,routesBeforeDeep)

// Floating workbench photo reference from panel pin button, study, and gallery.
assert.ok($('#peek').hidden)
click('#closeStudy')
click('[data-pinref]')
assert.ok(!$('#peek').hidden)
assert.equal($('#peekImg').src,photos[parts.caps.photo-1])
click('#peekClose')
assert.ok($('#peek').hidden)
click('.question')
click('#pinProof')
assert.ok(!$('#peek').hidden)
assert.equal($('#peekImg').src,photos[parts.caps.photo-1])
click('#peekNext')
assert.equal($('#peekImg').src,photos[parts.caps.photo%photos.length])
click('#peekPrev')
assert.equal($('#peekImg').src,photos[parts.caps.photo-1])
click('#peekSize')
assert.ok($('#peek').classList.contains('wide'))
click('#peekExpand')
assert.ok($('#gallery').open)
click('#nextPic')
click('#pinPhoto')
assert.ok(!$('#gallery').open && !$('#peek').hidden)
click('#peekClose')
assert.ok($('#peek').hidden)

// Handbook overview, theme counts, and Markdown note import round-trip safely.
click('#closeStudy')
click('[data-step=0]')
click('#book')
assert.ok(!$('#overview').hidden)
assert.match($('#subjects [data-topic=装配]').innerHTML,/0\/6/)
const sampleMd=[
  '# 拆解学习与实践 · 8BitDo Ultimate C',
  '## 01 前壳 · 布局',
  '### 我的实践记录',
  '> <script>alert(1)</script> 实测壁厚均匀',
  '## 24 外部螺钉 · 装配',
  '### 我的实践记录',
  '> 4 颗 T6 规格一致'
].join('\n')
const importFile=$('#importFile')
await importFile.onchange({target:{value:'notes.md',files:[{async text(){return sampleMd}}]}})
assert.equal(memos.get('82cf.design.v1.face'),'<script>alert(1)</script> 实测壁厚均匀')
assert.equal(memos.get('82cf.design.v1.screws'),'4 颗 T6 规格一致')
assert.match($('#subjects [data-topic=装配]').innerHTML,/1\/6/)
assert.match($('#subjects [data-topic=布局]').innerHTML,/1\/6/)
assert.equal($('#bookProgress').textContent,'2/24')
assert.match($('#stats').textContent,/已导入 2 组/)
click('#handbook [data-close]')
console.log('Study OK — all stages, 24 lessons, paired parts, photo evidence, local notes, import/progress, peek compare, and four press views')

console.log('Interface OK — '+steps.length+' scenes, '+Object.keys(parts).length+' parts, '+photos.length+' photo links, demos, input, details, routes and playback')
