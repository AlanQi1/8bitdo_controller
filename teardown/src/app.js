import {bindPad} from './gamepad.js'
import {parts,steps,captions} from './parts.js'
import {viewer} from './viewer.js'
const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)]
const photos=__PHOTOS__, cover=__COVER__
const num=v=>String(v).padStart(2,'0'),act=(id,fn)=>$('#'+id).onclick=fn
const paths={
 pad:'M8 5h8q4 0 5 5l1.5 7c.5 3-2 4-4 2l-3-3h-7l-3 3c-2 2-4.5 1-4-2L3 10q1-5 5-5ZM5.5 11h4M7.5 9v4M15 12h.4m2-2h.4',
 help:'M22 12a10 10 0 1 0-20 0 10 10 0 1 0 20 0M9 9a3 3 0 1 1 4.6 2.5Q12 12.4 12 14m0 3v.2',
 cursor:'m4 3 6 17 2.8-7L20 10 4 3Zm9 10 7 7',

 pinch:'M4 10V4h6M4 4l6.5 6.5M20 14v6h-6m6 0-6.5-6.5',
 pan:'M3 12h18M12 3v18M9 6l3-3 3 3m-6 12 3 3 3-3M6 9l-3 3 3 3m12-6 3 3-3 3',
 fit:'M4 9h5V4m6 0v5h5m0 6h-5v5m-6 0v-5H4',
 drag:'M4 12V7l-3 3m3-3 3 3M20 12v5l-3-3m3 3 3-3M4 8c2-6 12-7 16-1m0 9c-2 6-12 7-16 1',
 mouse:'M4.8 9a7.2 7.2 0 0 1 14.4 0v6a7.2 7.2 0 0 1-14.4 0ZM12 6v4',
 orbit:'M6 8C3 9 1 10 1 12c0 3 5 5 11 5s11-2 11-5c0-2-2-3-5-4M8 13l4 4-4 4M12 3v9',
 list:'M8 6h13M8 12h13M8 18h13M3 6h.3M3 12h.3M3 18h.3',arrow:'M3 12h17m-6-6 6 6-6 6',
 layers:'m2 7 10-5 10 5-10 5L2 7Zm0 5 10 5 10-5M2 17l10 5 10-5',
 explode:'M3 3h7v7H3zM14 14h7v7h-7zM16 3h5v5M3 16v5h5M21 3l-6 6M3 21l6-6',
 full:'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5',
 picture:'M5 3h14q2 0 2 2v14q0 2-2 2H5q-2 0-2-2V5q0-2 2-2ZM3 17l5-5 4 4 5-6 4 5M10 8a1.4 1.4 0 1 0-2.8 0 1.4 1.4 0 1 0 2.8 0',
 tag:'M3 3h9l9 9-9 9-9-9V3Zm6 4.6a1.4 1.4 0 1 1-2.8 0 1.4 1.4 0 1 1 2.8 0',
 reset:'M5 9a8 8 0 1 1-.5 6M4 4v6h6',plus:'M5 12h14M12 5v14',minus:'M5 12h14',
 prev:'m15 5-7 7 7 7',next:'m9 5 7 7-7 7',x:'M5 5l14 14M5 19 19 5',
 play:'M7 4.5Q7 3 8.5 4L20 11Q21.5 12 20 13L8.5 20Q7 21 7 19.5Z',pause:'M6 4h4v16H6zM14 4h4v16h-4z',
 return:'M9 5 3 11l6 6M3 11h11a6 6 0 0 1 6 6v2',
 }
function icon(s){return '<svg viewBox="0 0 24 24" aria-hidden="true" fill="'+(['play','pause'].includes(s)?'currentColor':'none')+'" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round"><path d="'+paths[s]+'"/></svg>'}
all('[data-i]').forEach(i=>i.innerHTML=icon(i.dataset.i))
const thumbs=__THUMBS__,reduced=matchMedia('(prefers-reduced-motion:reduce)').matches
let step=0,mode=0,id=null,playing=false,timer,speed=1,labels=true,photo=1,view,orbit=false
const ids=Object.keys(parts), panel=$('#panel'),gallery=$('#gallery'),manual=$('#manual'),catalog=$('#catalog'),fallback=$('#fallback img')
const short=['整机','后壳','扳机','马达','排线','主板','摇杆','按键','副板','功能键','全展开']
const modes=['整机','拆解步骤','爆炸图']
const lab=$('#lab')
let spreadLevel=100,originPart=null,preferred=null,covered=false
const demo=k=>k==='joint'||k==='press'
const controls=Object.fromEntries(all('[data-testkey]').map(el=>[el.dataset.testkey,el]))
const shortcuts={q:'lt',w:'lb',o:'rb',p:'rt'}
const sources=new Map(), releases=new Map()
const travel={lt:0,lb:0,rb:0,rt:0}
let selected='lt'
let showSprings=false
const currentPhoto=()=>demo(id)?(id==='press'&&covered?2:3):id?parts[id].photo:step===0&&preferred==='back'?2:steps[step][2]
const key=k=>'<kbd aria-hidden="true" class="key '+k+'">'+k.toUpperCase()+'</kbd>'
const directions=[
  'Xbox 有线手柄','卸下 4 颗螺钉，松开边缘卡扣。','拔下插头，卸下两端螺钉。','拔下插头，取出左右马达。','松开插座，抽出蓝尾排线。','卸下 2 颗螺钉，连同摇杆抬起。','沿轴拔出杆帽，分开导光圈。','揭开胶垫，取出两组按键。','卸下 3 颗螺钉，抬起副板。','取出胶垫、功能键和透光件。','24 组零件'
]
const titles=['Ultimate C','打开后壳','取下扳机总成','取出马达','分离排线','提起主板','取下杆帽','分离按键','拆下副板','取出功能键','结构爆炸图']
const notes={
 face:'固定摇杆与按键。',caps:'包胶凹面，侧壁防滑。',rings:'引导摇杆周围的灯光。',abxy:'底部定位脚限制转动。',dpad:'绕中心支点按压。',home:'透光套位于导航键下方。',menu:'按压中央副板的触点。',rubberAB:'按下后接通碳膜触点。',rubberD:'把压力传到金属弹片。',rubberM:'为功能键提供回弹。',key:'连接功能键和肩键。',keyBolts:'固定副板的 3 个安装点。',ffc:'连接主板和按键副板。',sticks:'双轴摇杆固定在主板上。',main:'集成主控、摇杆和按键触点。',mainBolts:'固定主板下沿。',big:'偏心块带 6 层配重片。',small:'偏心块带 4 层配重片。',bumper:'连杆触发副板上的微动开关。',triggers:'扳机绕支架转动，霍尔元件感应磁臂位移。',beam:'三枚深色螺钉随支架移出。',beamScrews:'两枚银色螺钉固定横梁。',back:'内侧可见纵筋、连筋与扣座。',screws:'分布在扳机内侧与握把末端。',joint:'拖动滑杆，观察卡舌回弹。',press:'按住试按，松开回位。'
}
const buttonIcon=i=>'<i>'+icon(i)+'</i>'
const tiles=(s,i)=>'<button data-step="'+i+'" title="跳到'+steps[i][0]+'" aria-label="'+steps[i][0]+'"><div><img src="'+thumbs[steps[i][2]-1]+'" alt=""><i aria-hidden="true"></i></div><span><b>'+num(i)+'</b>'+s+'</span></button>'
$('#dots').innerHTML=short.map(tiles).join('')
$('.entries').innerHTML=ids.map(k=>'<button data-part="'+k+'"><em>'+num(parts[k].n)+'</em>'+parts[k].name+buttonIcon('next')+'</button>').join('')
const chapters=all('[data-step]')
// Let a vertical mouse wheel scrub a narrow filmstrip. Trackpad swipes stay native.
for(const strip of [$('#dots'),$('#thumbs')]){
 strip.addEventListener('wheel',e=>{
   if(e.ctrlKey||e.shiftKey||Math.abs(e.deltaX)>=Math.abs(e.deltaY)||strip.scrollWidth<=strip.clientWidth)return
   e.preventDefault()
   strip.scrollLeft+=e.deltaY*(e.deltaMode===1?22:e.deltaMode===2?strip.clientWidth:1)
 },{passive:false})
}
function focusTile(el){
 const strip=el.parentElement
 if(el.offsetLeft<strip.scrollLeft+2||el.offsetLeft+el.offsetWidth>strip.scrollLeft+strip.clientWidth-2)
  strip.scrollTo({left:el.offsetLeft+(el.offsetWidth-strip.clientWidth)/2,behavior:reduced?'instant':'smooth'})
}
function tip(k,title){const b=$('#'+k);b.dataset.tip=title;b.setAttribute('aria-label',title)}
function setOrbit(value){
 orbit=value;$('#orbit').setAttribute('aria-pressed',orbit);tip('orbit',orbit?'停止旋转':'自动旋转');view?.orbit(orbit)
}
function hold(){pause();setOrbit(false)}
function sliderState(){
 const slider=$('#spacing')
 $('#gap label').textContent=selected.toUpperCase()
 slider.setAttribute('aria-valuetext',Math.round(100*travel[selected])+'%')
 slider.value=Math.round(100*travel[selected])
 $('#percent').textContent=slider.value+'%'
 for(const k of ['lt','rt'])controls[k].classList.toggle('selected',k===selected)
}
// Each source owns its own hold. A key-up cannot release another finger
// or a physical controller that is still pressing the same lever.
function applyTravel(k,immediate=false){
 let value=0
 for(const sample of sources.values())if(sample.k===k)value=Math.max(value,sample.value)
 const changed=travel[k]!==value
 travel[k]=value
 controls[k].setAttribute('aria-pressed',value>0)
 if(k===selected)sliderState()
 if(changed)view?.press(k,value,immediate)
}
function drive(k,value,token,immediate=false){
 if(id!=='press'||!controls[k])return
 const prior=sources.get(token)
 if(value>0){
   if($('dialog[open]'))return
   if(!prior)hold()
   if(token!=='slider:'+k)sources.delete('slider:'+k)
   if(k==='lt'||k==='rt')selected=k
   clearTimeout(releases.get(token));releases.delete(token)
   sources.set(token,{k,value,at:performance.now()})
   if(prior&&prior.k!==k)applyTravel(prior.k,immediate)
   applyTravel(k,immediate)
 }else if(prior&&!releases.has(token)){
   const end=()=>{
     releases.delete(token)
     sources.delete(token)
     applyTravel(prior.k,immediate)
   }
   const wait=135-(performance.now()-prior.at)
   if(!immediate&&wait>0)releases.set(token,setTimeout(end,wait))
   else end()
 }
}
function clearKeys(){
 for(const timer of releases.values())clearTimeout(timer)
 releases.clear();sources.clear()
 selected='lt'
 for(const k in controls){
   if(travel[k])view?.press(k,0,true)
   travel[k]=0
   controls[k].setAttribute('aria-pressed','false')
 }
 if(id==='press')sliderState()
}
function surface(k,value,token){drive(k,value,'surface:'+token)}
for(const [k,button] of Object.entries(controls)){
 button.oncontextmenu=e=>e.preventDefault()
 button.onpointerdown=e=>{
   if(e.button!==0)return
   button.setPointerCapture(e.pointerId)
   drive(k,1,'pointer:'+e.pointerId)
 }
 button.onpointerup=button.onpointercancel=button.onlostpointercapture=e=>drive(k,0,'pointer:'+e.pointerId)
 // Assistive technologies can activate a button without a pointer event.
 button.onclick=e=>{
   if(e.detail)return
   drive(k,1,'click:'+k)
   drive(k,0,'click:'+k)
 }
}
window.addEventListener('blur',clearKeys)
window.addEventListener('pagehide',clearKeys)
function showPic(n){
 photo=(n-1+photos.length)%photos.length+1
 const img=$('#large')
 img.classList.remove('expand');img.src=photos[photo-1];img.alt=captions[photo-1]
 $('#picName').textContent=captions[photo-1]
 $('#picNum').textContent=num(photo)+' / '+photos.length
 if(!gallery.open){
  hold();gallery.showModal()
  if(!$('#thumbs').children.length)$('#thumbs').innerHTML=thumbs.map((url,i)=>'<button data-pic="'+(i+1)+'" aria-label="'+captions[i]+'"><img src="'+url+'" alt=""></button>').join('')
 }
 all('#thumbs button').forEach((b,i)=>b.setAttribute('aria-pressed',i+1===photo))
 focusTile($('#thumbs [aria-pressed=true]'))
}
function renderPhoto(){
 const im=currentPhoto(),box=$('.reference')
 if(box.dataset.pic===String(im))return
 box.dataset.pic=im
 box.setAttribute('aria-label','实拍 '+num(im)+' '+captions[im-1]+'，点击查看')
 box.title=captions[im-1]+' · X'
 box.innerHTML='<img src="'+photos[im-1]+'" alt="'+captions[im-1]+'"><span>'+key('x')+'实拍<small>'+num(im)+'</small></span><i>'+icon('full')+'</i>'
 if(!view)fallback.src=!id&&step===0&&!preferred?cover[0]:!id&&step===10?cover[1]:photos[im-1]
}
function update(){
 const close=demo(id),press=id==='press',full=!id&&step===10,hero=!id&&!step,d=parts[id]
 clearKeys()
 all('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',mode===+b.dataset.mode))
 chapters.forEach((b,n)=>b.setAttribute('aria-current',n===step?'step':'false'))
 focusTile(chapters[step])
 $('#prev').disabled=step===0;$('#next').disabled=step===10
 $('#count').innerHTML='<strong>'+num(step)+'</strong> / 10'
 $('#labels').hidden=!!id&&id!=='joint'
 showSprings=false
 $('#springs').hidden=!press
 $('#springs').setAttribute('aria-pressed','false')
 $('#springs span').textContent='看回位簧'
 $('#gap').hidden=!full&&!close;$('#clasp').hidden=id!=='joint';$('#tryKeys').hidden=!press
 $('.views').hidden=close||full
 $('#hint').hidden=close||full
 $('#pickHint').hidden=!!id
 $('#gap label').textContent=press?selected.toUpperCase():close?'开合':'展开'
 $('#spacing').max=close?100:115
 $('#spacing').value=press?0:close?100:spreadLevel;syncGap()
 lab.dataset.scene=hero?'hero':full?'exploded':close?id:id?'detail':'step'
 const tag=press?'回位簧 · 据同系列推定':close?'卡扣示意':id?'零件 '+num(d.n)+' / 24':hero?'8BitDo':full?'Ultimate C':'步骤 '+num(step)+' / 10'
 const name=press?'扳机与肩键':close?'边缘卡扣':id?d.name:titles[step]
 const info=id?notes[id]:directions[step]
 const line=hero?'<span class="modelNo">82CF</span>':''
 const media='<button class="reference"></button>'
 const label=id?'返回'+(close&&originPart?parts[originPart].name:modes[mode]):hero?'开始拆解':full?'高清标注图':step===9?'全部展开':'下一步'
 const action='<button class="primary" data-do title="'+label+' · '+(id?'B':'A')+'">'+key(id?'b':'a')+'<span>'+label+'</span>'+buttonIcon(id?'return':full?'full':'arrow')+'</button>'
 const extra=full?'<button class="secondary" data-rejoin aria-label="重新装配" data-tip="重新装配">'+buttonIcon('reset')+'</button>':
   press?'<button class="secondary clip" data-cover>装上后壳</button>':
   (!id&&step===2||id==='triggers'||id==='bumper')?'<button class="secondary clip" data-press>试按四键</button>':
   ((!id&&step===1||id==='back'||id==='face')?'<button class="secondary clip" data-joint>卡扣示意</button>':'')
 panel.innerHTML='<div class="copy"><div class="eyebrow">'+tag+'</div><h1>'+name+'</h1><p>'+info+line+'</p></div>'+media+'<div class="actions">'+action+extra+'</div>'
 renderPhoto()
 if(view)view.pose({step,id,labels})
}
function go(n,auto=false){
 if(!auto)pause()
 setOrbit(false)
 id=null;originPart=null;preferred=null
 step=Math.min(10,Math.max(0,n));mode=step===10?2:step?1:0
 spreadLevel=100;update()
}
function choose(k){
 hold()
 if(demo(k))originPart=parts[id]?id:null
 else if(!k&&demo(id))k=originPart
 covered=false
 if(catalog.open)catalog.close()
 id=k;preferred=null;update()
}
function playIcon(){
 $('#play').innerHTML=buttonIcon(playing?'pause':'play')
 tip('play',(playing?'暂停':'播放')+' · 空格')
 $('.chapters').classList.toggle('playing',playing)
}
let progressBar
function pause(){progressBar?.cancel();if(playing){clearTimeout(timer);playing=false;playIcon()}}
function schedule(){
 clearTimeout(timer);if(!playing)return
 if(step===10){pause();return}
 const ms=4800/speed
 progressBar?.cancel()
 if(!reduced)progressBar=chapters[step].querySelector('i').animate?.([{transform:'scaleX(0)'},{transform:'scaleX(1)'}],{duration:ms,fill:'forwards'})
 timer=setTimeout(()=>{go(step+1,true);schedule()},ms)
}
function toggle(){
 if(playing){pause();return}
 playing=true;playIcon();go(step===10?0:step+1,true);schedule()
}
function primary(){
 if(id){choose(null);return}
 if(step<10){go(step+1);return}
 hold()
 $('#printview').setAttribute('aria-label','原尺寸');$('#printview').title='原尺寸'
 $('#sheet img').classList.remove('zoomed');$('#sheet img').src=cover[2];$('#printview').innerHTML=icon('plus')
 $('#sheet').showModal()
}
function showCatalog(){
 hold()
 all('.entries button').forEach(o=>o.setAttribute('aria-current',o.dataset.part===id))
 catalog.showModal()
 catalog.querySelector('[aria-current=true]')?.scrollIntoView({block:'nearest'})
}
document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return
 const a=b.dataset
 if(a.mode)go([0,step>0&&step<10?step:1,10][a.mode])
 if('joint'in a)choose('joint')
 if('press'in a)choose('press')
 if('cover'in a&&id==='press'){
   covered=!covered
   b.textContent=covered?'取下后壳':'装上后壳'
   view?.cover(covered)
   renderPhoto()
 }
 if(a.step)go(+a.step)
 if(a.part)choose(a.part)
 if(a.pic)showPic(+a.pic)
 if('do'in a)primary()
 if('rejoin'in a)go(0)
 if('catalog'in a)showCatalog()
 if(a.view){
   hold();preferred=a.view;view?.preset(a.view)
   if(!step&&!id)renderPhoto()
 }
 if('close'in a)b.closest('dialog').close()
})
act('prev',()=>go(step-1));act('next',()=>go(step+1))
act('speed',()=>{speed=speed===1?1.5:speed===1.5?2:speed===2?.5:1;$('#speed').textContent=speed+'×';schedule()})
act('play',toggle);act('photos',()=>showPic(currentPhoto()))
act('lastPic',()=>showPic(photo-1));act('nextPic',()=>showPic(photo+1));act('large',()=>$('#large').classList.toggle('expand'))
act('help',()=>{hold();manual.showModal()})
act('full',async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{$('#full').hidden=true}})
if(!document.fullscreenEnabled)$('#full').hidden=true
document.addEventListener('fullscreenchange',()=>{
 tip('full',document.fullscreenElement?'退出全屏':'全屏')
 $('#full').innerHTML=buttonIcon(document.fullscreenElement?'fit':'full')
})
function reset(){
 hold();preferred=null;view?.reset()
 if(!step&&!id)renderPhoto()
}
act('reset',reset);act('plus',()=>{pause();view?.zoom(1.21)});act('minus',()=>{pause();view?.zoom(1/1.21)})
act('orbit',()=>{pause();setOrbit(!orbit)})
function mark(){
 if($('#labels').hidden)return
 labels=!labels;$('#labels').setAttribute('aria-pressed',labels);view?.labels(labels)
}
act('labels',mark)
act('springs',()=>{
 if(id!=='press')return
 hold()
 showSprings=!showSprings
 $('#springs').setAttribute('aria-pressed',String(showSprings))
 $('#springs span').textContent=showSprings?'隐藏透视':'看回位簧'
 $('#panel .copy p').textContent=showSprings?'一脚抵住横梁，一脚随扳机转动。':notes.press
 view?.springs(showSprings)
})
function syncGap(){
 const level=+$('#spacing').value
 $('#percent').textContent=level+'%'
 $('#spacing').setAttribute('aria-valuetext',level+'%')
 $('#clasp span').textContent=level>0?'扣合':'分开'
 if(!id&&step===10)spreadLevel=level
}
$('#spacing').oninput=e=>{
 const level=+e.target.value/100
 if(id==='press'){
   drive(selected,level,'slider:'+selected,true)
   sliderState()
 }else {syncGap();view?.expand(level)}
}
act('clasp',()=>{hold();$('#spacing').value=+$('#spacing').value?0:100;syncGap();view?.clasp(+$('#spacing').value/100)})
function input(k){
 const modal=$('dialog[open]')
 if(modal){
   if(k==='b'||k==='x'&&gallery.open)modal.close()
   else if(gallery.open){
     if(k==='left'||k==='right')showPic(photo+(k==='right'?1:-1))
     if(k==='a')$('#large').classList.toggle('expand')
   }else if(k==='a'&&$('#sheet').open)$('#printview').click()
   return
 }
 if(k==='a')primary()
 if(k==='b')id?choose(null):step?go(step-1):reset()
 if(k==='x')showPic(currentPhoto())
 if(k==='y')mark()
 if(k==='left'&&step>0)go(step-1)
 if(k==='right'&&step<10)go(step+1)
 if(k==='start')toggle()
}
document.addEventListener('keydown',e=>{
 if(e.altKey||e.ctrlKey||e.metaKey||e.isComposing)return
 const k=e.key.toLowerCase()
 if(id==='press'&&!$('dialog[open]')){
   const action=shortcuts[k]||((e.code==='Space'||k==='enter')&&e.target.dataset?.testkey)
   if(action){
     e.preventDefault()
     if(!e.repeat)drive(action,1,'key:'+k)
     return
   }
 }
 if(['a','b','x','y'].includes(k)&&!e.repeat){input(k);return}
 if(e.target.matches('input')&&['arrowleft','arrowright'].includes(k))return
 if(k==='arrowleft'||k==='arrowright'){
   e.preventDefault();input(k==='arrowleft'?'left':'right');return
 }
 if($('dialog[open]'))return
 if(e.code==='Space'&&(!e.target.matches('button')||e.target.matches('#play,[data-do],[data-step],[data-mode]'))){e.preventDefault();if(!e.repeat)toggle()}
 if(k==='escape'&&id)choose(null)
 if(k==='r')reset()
})
document.addEventListener('keyup',e=>{
 const token='key:'+e.key.toLowerCase()
 const sample=sources.get(token)
 if(sample)drive(sample.k,0,token)
})
let gx
$('#large').addEventListener('touchstart',e=>gx=e.touches[0]?.clientX,{passive:true})
$('#large').addEventListener('touchend',e=>{const d=e.changedTouches[0].clientX-gx;if(Math.abs(d)>50&&!$('#large').classList.contains('expand'))showPic(photo-Math.sign(d))})
all('dialog').forEach(d=>d.onclick=e=>{if(e.target===d)d.close()})
act('printview',()=>{
 const large=$('#sheet img').classList.toggle('zoomed')
 $('#printview').innerHTML=icon(large?'minus':'plus')
 $('#printview').setAttribute('aria-label',large?'适应窗口':'原尺寸');$('#printview').title=large?'适应窗口':'原尺寸'
})
document.addEventListener('visibilitychange',()=>{if(document.hidden){hold();clearKeys()}})
async function init(){
 try{
    view=await viewer(choose,hold,surface)
    view.pose({step,id,labels});view.orbit(orbit)
    if(id==='press'&&covered)view.cover(true)
    if(id==='press'&&showSprings)view.springs(true)
    if(id==='press')for(const k in travel)if(travel[k])view.press(k,travel[k],true)
    if(preferred)view.preset(preferred)
    requestAnimationFrame(()=>{$('#fallback').hidden=true})
 }catch(e){
    console.warn('已启用图解模式',e)
    document.body.classList.add('simple')
    $('#fallback p').hidden=false;$('#fallback').hidden=false
 }
}
update();init()
bindPad({press:input,testing:()=>id==='press'&&!$('dialog[open]'),travel:(k,value)=>drive(k,value,'pad:'+k,true),change(connected){
 $('.padState span').textContent=connected?'手柄已连接':'支持键盘和标准手柄'
 $('.padState').classList.toggle('connected',connected)
}})
