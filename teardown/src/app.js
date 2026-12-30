import {categories,photoTarget,readRoute,makeRoute,demos,mates,fasteners} from './inspect.js'
import {mechanicalSound} from './sound.js'
import {imageStage} from './gallery.js'
import {bindPad} from './gamepad.js'
import {parts,steps,captions} from './parts.js'
import {viewer} from './viewer.js'
import {createStudy} from './study.js'
const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)]
const photos=__PHOTOS__, cover=__COVER__
const num=v=>String(v).padStart(2,'0'),act=(id,fn)=>$('#'+id).onclick=fn
const paths={
 book:'M12 6Q8 2 2 4v15q6-2 10 1 4-3 10-1V4q-6-2-10 2v14',
 save:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
 upload:'M12 15V3m-5 5 5-5 5 5M4 15v5h16v-5',
 pin:'M12 17v5M9 4h6l1 6 3 3v2H5v-2l3-3 1-6Z',
 motion:'M6 19v-9a2 2 0 0 1 4 0v4-5a2 2 0 0 1 4 0v5-3a2 2 0 0 1 4 0v4-1a2 2 0 0 1 4 0v2q0 4-4 6H9l-6-6q-2-3 1-3l2 2M5 6a4 4 0 0 1 7-2',
 xray:'M3 8V4h4m10 0h4v4M3 16v4h4m10 0h4v-4M2 12h20M7 9l5-3 5 3M7 15l5 3 5-3',
 stick:'M4 17l5-3h6l5 3v3H4zM11 15V9m2 6V9M8 6a4 4 0 1 0 8 0 4 4 0 1 0-8 0Z',
 cube:'m12 2 9 5v10l-9 5-9-5V7l9-5Zm-9 5 9 5 9-5m-9 5v10',
 info:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 11v5m0-9v.2',
 sound:'M3 9h4l5-4v14l-5-4H3zM16 9q3 3 0 6M19 5q6 7 0 14',
 muted:'M3 9h4l5-4v14l-5-4H3zM16 10l5 5m0-5-5 5',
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
let spreadLevel=100,originPart=null,preferred=null,covered=false,shellOpen=false
const demo=k=>Object.hasOwn(demos,k)
const sound=mechanicalSound()
let lens='all',xray=false,linked=false,audible=false,fromPhoto=null
let socket=false,peekPic=0,peekX=0,peekY=0,peekDrag=null
const axesKeys=new Set()
const reading=$('#reading')
const study=createStudy({$,all,icon,hold,choose,showPic,host:window,onToggle:()=>remember(),pinPic:n=>showPeek(n)})
let pendingOpen=false,resumeStudy=false
const photoStage=imageStage($('.galleryBody'),$('#large'),{className:'expand',swipe:d=>showPic(photo+d)})
const sheetStage=imageStage($('.paper'),$('#sheet img'),{className:'zoomed',onZoom:z=>{
 const title=z>1?'适应窗口':'原尺寸'
 $('#printview').innerHTML=icon(z>1?'minus':'plus')
 $('#printview').setAttribute('aria-label',title);$('#printview').title=title
}})
const controls=Object.fromEntries(all('[data-testkey]').map(el=>[el.dataset.testkey,el]))
const shortcuts={q:'lt',w:'lb',o:'rb',p:'rt'}
const sources=new Map(), releases=new Map()
const travel={lt:0,lb:0,rb:0,rt:0}
let selected='lt'

const currentPhoto=()=>fromPhoto??(id==='stick'?(shellOpen?13:7):demo(id)?(id==='press'&&covered?2:lens==='switch'?16:3):id?parts[id].photo:step===0&&preferred==='back'?2:steps[step][2])
const key=k=>'<kbd aria-hidden="true" class="key '+k+'">'+k.toUpperCase()+'</kbd>'
const directions=[
  '以 8BitDo Ultimate C (82CF) 为样本，完成 10 步实物拆解、三维重建与工业设计原理实训。','卸下 4 颗 T6 内梅花螺钉，松开边缘卡扣。','拔下插头，卸下两端十字螺钉。','拔下插头，取出左右马达。','松开插座，抽出蓝尾排线。','卸下 2 颗十字螺钉，连同摇杆抬起。','沿轴拔出杆帽，分开导光圈。','揭开胶垫，取出两组按键。','卸下 3 颗十字螺钉，抬起副板。','取出胶垫、功能键和透光件。','24 组零件按装配层级展开'
]
const titles=['从一只手柄学工业设计','打开后壳','取下扳机总成','取出马达','分离排线','提起主板','取下杆帽','分离按键','拆下副板','取出功能键','结构爆炸图']
const notes={
 face:'固定摇杆与按键。',caps:'包胶凹面，侧壁防滑。',rings:'引导摇杆周围的灯光。',abxy:'底部定位脚限制转动。',dpad:'绕中心支点按压。',home:'透光套位于导航键下方。',menu:'按压中央副板的触点。',rubberAB:'按下后接通碳膜触点。',rubberD:'把压力传到金属弹片。',rubberM:'为功能键提供回弹。',key:'连接功能键和肩键。',keyBolts:'3 颗十字螺钉固定副板。',ffc:'连接主板和按键副板。',sticks:'双轴摇杆固定在主板上。',main:'上沿 USB-C，下沿 3.5 mm 耳麦插座。',mainBolts:'2 颗十字螺钉固定主板下沿。',big:'偏心块带 6 层配重片。',small:'偏心块带 4 层配重片。',bumper:'连杆触发副板上的微动开关。',triggers:'扳机绕支架转动，霍尔元件感应磁臂位移。',beam:'3 颗深色十字螺钉随支架移出。',beamScrews:'2 颗银色十字螺钉固定横梁。',back:'内侧可见纵筋、连筋与扣座。',screws:'4 颗 T6 内梅花螺钉。',joint:'拖动滑杆，观察卡舌回弹。',press:'按住模型或下方按键，松开回位。',stick:'拖动左右摇杆，松手回中。'
}
function labTask(){
 if(id==='joint')return {head:'实验任务 01 · 卡扣退让',body:'拖动下方滑杆从 100% 推至 0%，观察卡舌如何先向内退让、越过扣座后再回弹锁紧。',part:'screws',label:'记入「外壳螺钉与卡扣」笔记'}
 if(id==='press'){
   const byLens={
     all:['握持手感对比','同时按住 LT/RT 与 LB/RB（或按 Q/W/O/P），对比扳机的线性行程与肩键的瞬时触发。','triggers','记入「左右扳机」笔记'],
     rear:['背面空间检查','观察后壳握把空腔与磁臂摆动范围，留意扳机轴位与外壳壁面的避让间隙。','triggers','记入「左右扳机」笔记'],
     spring:['扭簧储能观察','缓慢拖动 LT 滑杆，观察扭簧固定脚如何抵住横梁槽位、活动脚随扳机扭转储能。','triggers','记入「左右扳机」笔记'],
     switch:['副板微动触发','按住 LB 或 RB，观察连杆末端缓冲胶垫如何沿斜向精准压下副板背面的微动柱塞。','bumper','记入「肩键与连杆」笔记']
   }[lens]
   return {head:'实验任务 02 · '+byLens[0],body:byLens[1],part:byLens[2],label:byLens[3]}
 }
 if(id==='stick'){
   return shellOpen
     ?{head:'实验任务 03 · 裸板灯珠联动',body:'前壳已移开：倾斜摇杆并旋转视角，观察主板外围 2×12 颗贴片 LED 与金属万向轴座的联动空间。',part:'sticks',label:'记入「摇杆模组」笔记'}
     :{head:'实验任务 03 · 导光圈追光',body:'拖动左右摇杆（或用 WASD / IJKL），观察半透明导光圈如何把离散灯珠柔化成连续追光弧。',part:'rings',label:'记入「摇杆导光圈」笔记'}
 }
 return null
}
const buttonIcon=i=>'<i>'+icon(i)+'</i>'
const tiles=(s,i)=>'<button data-step="'+i+'" title="跳到'+steps[i][0]+([1,2,6].includes(i)?' · 可互动':'')+'" aria-label="'+steps[i][0]+'"><div><img src="'+thumbs[steps[i][2]-1]+'" alt="">'+([1,2,6].includes(i)?'<strong class="playable" aria-label="可互动">'+icon(i===6?'stick':'motion')+'</strong>':'')+'<i aria-hidden="true"></i></div><span><b>'+num(i)+'</b>'+s+'</span></button>'
$('#dots').innerHTML=short.map(tiles).join('')
$('.entries').innerHTML=categories.map(([name,items])=>'<details open><summary>'+name+buttonIcon('next')+'</summary>'+items.split(' ').map(k=>'<button data-part="'+k+'"><em>'+num(parts[k].n)+'</em>'+parts[k].name+'<small>步骤 '+num(parts[k].step)+'</small>'+buttonIcon('next')+'</button>').join('')+'</details>').join('')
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
 for(const b of all('[data-axis]'))b.setAttribute('aria-pressed',b.dataset.axis===selected)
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
 axesKeys.clear()
 if(id==='stick')for(const side of [-1,1]){view?.stick(side,0,0);view?.stick(side,0,0,'keyUp')}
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
 photoStage.reset()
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
function showPeek(n){
 peekPic=(n-1+photos.length)%photos.length+1
 const peek=$('#peek'),img=$('#peekImg')
 img.src=photos[peekPic-1];img.alt=captions[peekPic-1]
 $('#peekNum').textContent='实拍 '+num(peekPic)+' / '+photos.length
 $('#peekCap').textContent=captions[peekPic-1]
 peek.hidden=false
}
function closePeek(){$('#peek').hidden=true}
const peekEl=$('#peek'),peekHead=$('.peekHead')
peekHead.onpointerdown=e=>{
 if(e.target.closest('button')||e.button!==0)return
 peekHead.setPointerCapture?.(e.pointerId)
 peekDrag={id:e.pointerId,x:e.clientX-peekX,y:e.clientY-peekY}
 peekEl.classList.add('moving')
}
peekHead.onpointermove=e=>{
 if(!peekDrag||e.pointerId!==peekDrag.id)return
 const stage=$('#stage'),sw=stage.clientWidth||640,sh=stage.clientHeight||480
 const pw=peekEl.offsetWidth||228,ph=peekEl.offsetHeight||210
 peekX=Math.max(-(sw-pw-20),Math.min(10,e.clientX-peekDrag.x))
 peekY=Math.max(-(sh-ph-24),Math.min(60,e.clientY-peekDrag.y))
 peekEl.style.transform='translate3d('+Math.round(peekX)+'px,'+Math.round(peekY)+'px,0)'
}
peekHead.onpointerup=peekHead.onpointercancel=peekHead.onlostpointercapture=e=>{
 if(!peekDrag||e.pointerId!==peekDrag.id)return
 peekDrag=null;peekEl.classList.remove('moving')
}
function renderPhoto(){
 const im=currentPhoto(),box=$('.reference')
 if(box.dataset.pic===String(im))return
 box.dataset.pic=im
 box.setAttribute('aria-label','实拍取证 '+num(im)+' '+captions[im-1]+'，点击放大查看')
 box.title=captions[im-1]+' · X'
 box.innerHTML='<img src="'+photos[im-1]+'" alt="'+captions[im-1]+'"><span>'+key('x')+'实拍取证<small>'+num(im)+'</small></span><i>'+icon('full')+'</i>'
 if(!view)fallback.src=!id&&step===0&&!preferred?cover[0]:!id&&step===10?cover[1]:photos[im-1]
}
function menu(open){
 $('#demos').hidden=!open
 $('#mechanics').setAttribute('aria-expanded',open)
 if(open)hold()
}
function readDetails(open){
 reading.hidden=!open
 $('[data-read]')?.setAttribute('aria-expanded',open)
 if(!open)return
 study.close()
 hold()
 $('#readTitle').textContent=id?parts[id].name:steps[step][0]
 $('#reading p').textContent=id?parts[id].info:steps[step][1]
 const keys=id?mates(id):step===0?['face','back','main']:step===10?[]:ids.filter(k=>parts[k].step===step)
 $('.related').innerHTML=keys.map(k=>'<button data-related="'+k+'"><em>'+num(parts[k].n)+'</em>'+parts[k].name+buttonIcon('next')+'</button>').join('')
}
function syncLabTask(){
 const task=labTask()
 if(!task)return
 const head=$('#labTaskHead'),body=$('#labTaskBody'),link=$('.taskLink')
 if(head)head.textContent=task.head
 if(body)body.textContent=task.body
 if(link){link.dataset.learn=task.part;link.innerHTML=task.label+icon('arrow')}
}
function syncLens(){
 all('[data-lens]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.lens===lens))
 if(id==='press')$('#panel .copy p').textContent=lens==='spring'?'一脚抵住横梁，一脚随扳机转动。':lens==='switch'?'按 LB 或 RB，观察胶垫推动柱塞。':lens==='rear'?'从背面观察扳机转动和肩键行程。':notes.press
 syncLabTask()
}
function remember(replace=false){
 if(!window.history)return
 const hash=makeRoute(step,id,lens,covered,xray,linked,preferred,socket,fromPhoto,shellOpen,study.active())
 if(window.location.hash===hash)return
 try{window.history[replace||playing?'replaceState':'pushState'](null,'',hash)}
 catch{if(window.location.hash!==hash)window.location.hash=hash}
}
function loadRoute(){
 pendingOpen=false
 if(!window.location?.hash&& !window.history)return
 const r=readRoute(window.location.hash)
 hold();menu(false)
 for(const dlg of all('dialog'))if(dlg.open)dlg.close()
 id=r.id;step=r.step;preferred=r.preset;covered=r.cover;shellOpen=r.shell;lens=r.lens;linked=r.context;xray=r.xray
 mode=step===10?2:step?1:0;originPart=null;fromPhoto=r.photo;socket=r.socket;spreadLevel=100
 update(false)
 if(r.study&&parts[id])study.open(id,true)
}
function clearMode(){
 covered=false;shellOpen=false;linked=false;xray=false;lens='all';fromPhoto=null;preferred=null;socket=false
}
function update(write=true){
 study.close(false,true)
 const close=demo(id),press=id==='press',full=!id&&step===10,hero=!id&&!step,d=parts[id]
 clearKeys()
 all('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',!close&&mode===+b.dataset.mode))
 chapters.forEach((b,n)=>b.setAttribute('aria-current',n===step?'step':'false'))
 focusTile(chapters[step])
 $('#prev').disabled=step===0;$('#next').disabled=step===10
 $('#count').innerHTML='<strong>'+num(step)+'</strong> / 10'
 $('#labels').hidden=!!id&&id!=='joint'
 menu(false);readDetails(false)
 $('#selector').hidden=!press
 $('#lenses').hidden=!press
 $('#sounds').hidden=!press&&id!=='joint'
 $('#xray').hidden=!hero
 $('#mates').hidden=!d
 $('#socket').hidden=!fasteners.includes(id)
 $('#socket').setAttribute('aria-pressed',socket)
 $('#xray').setAttribute('aria-pressed',xray)
 $('#mates').setAttribute('aria-pressed',linked)
 $('#mechanics').setAttribute('aria-pressed',close)
 $('#plot').setAttribute('aria-label',press?'按住扳机或肩键试按':id==='stick'?'拖动摇杆，或用 WASD 和 IJKL 移动':'拖动旋转，方向键旋转，加减号缩放，点选零件')
 $('#gap').hidden=!(full||press||id==='joint');$('#clasp').hidden=id!=='joint';$('#tryKeys').hidden=!press
 $('#stickHint').hidden=id!=='stick'
 $('.views').hidden=close||full
 $('#hint').hidden=close||full
 $('#pickHint').hidden=!!id
 $('#gap label').textContent=press?selected.toUpperCase():close?'开合':'展开'
 $('#spacing').max=close?100:115
 $('#spacing').value=press?0:close?100:spreadLevel;syncGap()
 lab.dataset.scene=hero?'hero':full?'exploded':close?id:id?'detail':'step'
 lab.dataset.tone=['caps','triggers','beam','bumper','rubberAB','rubberD','rubberM','abxy','dpad','menu','sticks'].includes(id)||(!id&&[2,3,6,7,9,10].includes(step))?'lift':'base'
 const tag=id==='stick'?'实验 03 · 灯光效果示意':press?'实验 02 · 回位簧据同系列推定':close?'实验 01 · 边缘卡扣示意':id?'零件 '+num(d.n)+' / 24':hero?'拆解样本 · 8BitDo Ultimate C (82CF)':full?'24 组零件总览':'步骤 '+num(step)+' / 10'
 const name=id==='stick'?'摇杆与灯环':press?'扳机与肩键':close?'边缘卡扣':id?d.name:titles[step]
 const info=id==='stick'&&shellOpen?'前壳已取下，可直接观察主板灯珠与摇杆机构联动。':id?notes[id]:directions[step]
 const metrics=hero?'<div class="heroMetrics"><span><b>10</b>步实拆</span><span><b>24</b>组 3D 零件</span><span><b>24</b>张实拍显微</span><span><b>4</b>大专题</span></div>':''
 const media='<div class="mediaCard"><button class="reference"></button><button class="pinRef" data-pinref aria-label="固定到工作台并排对照" title="固定到工作台并排对照">'+icon('pin')+'<span>并排对照</span></button></div>'
 const label=id?'返回'+(close&&originPart?parts[originPart].name:modes[mode]):hero?'按拆解步骤学习':full?'高清标注图':step===9?'全部展开':'下一步'
 const action='<button class="primary" data-do title="'+label+' · '+(id?'B':'A')+'">'+key(id?'b':'a')+'<span>'+label+'</span>'+buttonIcon(id?'return':full?'full':'arrow')+'</button>'
 const extra=hero?'<button class="secondary clip" data-archive>成果总览</button>':
   full?'<button class="secondary" data-rejoin aria-label="重新装配" data-tip="重新装配">'+buttonIcon('reset')+'</button>':
   press?'<button class="secondary clip" data-cover>'+(covered?'取下后壳':'装上后壳')+'</button>':
   id==='stick'?'<button class="secondary clip" data-shell>'+(shellOpen?'装上前壳':'取下前壳')+'</button>':
   (!id&&step===6||['caps','rings','sticks'].includes(id))?'<button class="secondary clip" data-demo="stick">做摇杆实验</button>':
   (!id&&step===2||id==='triggers'||id==='bumper')?'<button class="secondary clip" data-press>做手感实验</button>':
   ((!id&&step===1||id==='back'||id==='face')?'<button class="secondary clip" data-joint>做卡扣实验</button>':'')
 const task=close?labTask():null
 const lesson=hero?study.heroThemes():task?'<div class="labTask"><span id="labTaskHead">'+task.head+'</span><p id="labTaskBody">'+task.body+'</p><button class="taskLink" data-learn="'+task.part+'">'+task.label+icon('arrow')+'</button></div>':study.prompt(step,id)
 const meta='<div class="meta"><span>'+tag+'</span>'+(!close&&!id?'<button data-read aria-expanded="false" aria-controls="reading">'+buttonIcon('info')+(hero?'样本说明':'本步零件')+'</button>':'')+'</div>'
 panel.innerHTML='<div class="copy">'+meta+'<div class="heading"><h1>'+name+'</h1></div>'+(hero?metrics:'<p>'+info+'</p>')+'</div>'+media+lesson+'<div class="actions">'+action+extra+'</div>'
 lab.style.setProperty?.('--position',(step*24)+'deg')
 syncLens();renderPhoto()
 if(view){view.pose({step,id,labels,lens,covered,shellOpen,xray,linked,socket});if(preferred)view.preset(preferred)}
 if(write)remember()
}
function go(n,auto=false){
 pendingOpen=!view&&n===1&&!step&&!id
 if(!auto)pause()
 setOrbit(false)
 id=null;originPart=null;clearMode()
 step=Math.min(10,Math.max(0,n));mode=step===10?2:step?1:0
 spreadLevel=100;update()
}
function choose(k,focus){
 pendingOpen=false
 hold()
 const restore=!k&&demo(id)&&originPart&&resumeStudy
 resumeStudy=demo(k)&&study.active()
 if(demo(k))originPart=parts[id]?id:null
 else if(!k&&demo(id))k=originPart
 clearMode()
 if(catalog.open)catalog.close()
 id=k;preferred=null
 if(k==='press'&&['switch','spring','rear'].includes(focus))lens=focus
 update()
 if(restore)study.open(k)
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
 sheetStage.reset();$('#sheet img').src=cover[2];$('#printview').innerHTML=icon('plus')
 $('#sheet').showModal()
}
function showCatalog(){
 hold()
 all('.entries button').forEach(o=>o.setAttribute('aria-current',o.dataset.part===id))
 const active=catalog.querySelector('[aria-current=true]')?.closest('details')
 if(active)active.open=true
 catalog.showModal()
 catalog.querySelector('[aria-current=true]')?.scrollIntoView({block:'nearest'})
}
document.addEventListener('click',e=>{
 const b=e.target.closest('button')
 if(!e.target.closest('#demos')&&!e.target.closest('#mechanics'))menu(false)
 if(!e.target.closest('#reading')&&(!b||!('read'in b.dataset)))readDetails(false)
 if(!b)return
 const a=b.dataset
 study.click(b,id)
 if('read'in a)readDetails(reading.hidden)
 if(a.related)choose(a.related)
 if(a.demo){
   if(b.closest('#demos')){id=null;step=demos[a.demo];mode=1}
   choose(a.demo,a.focus)
 }
 if(a.axis){selected=a.axis;sliderState()}
 if(a.lens){hold();lens=a.lens!=='all'&&lens===a.lens?'all':a.lens;fromPhoto=null;syncLens();renderPhoto();view?.inspect(lens);remember()}
 if(a.mode)go([0,step>0&&step<10?step:1,10][a.mode])
 if('joint'in a)choose('joint')
 if('press'in a)choose('press')
 if('cover'in a&&id==='press'){
   covered=!covered
   b.textContent=covered?'取下后壳':'装上后壳'
   view?.cover(covered)
   fromPhoto=null;renderPhoto();remember()
 }
 if('shell'in a&&id==='stick'){
   shellOpen=!shellOpen
   b.textContent=shellOpen?'装上前壳':'取下前壳'
   $('#panel .copy p').textContent=shellOpen?'前壳已取下，可直接观察主板灯珠与摇杆机构联动。':notes.stick
   syncLabTask()
   view?.shell(shellOpen)
   fromPhoto=null;renderPhoto();remember()
 }
 if('pinref'in a)showPeek(currentPhoto())
 if(a.step)go(+a.step)
 if(a.part)choose(a.part)
 if(a.pic)showPic(+a.pic)
 if('do'in a)primary()
 if('rejoin'in a)go(0)
 if('catalog'in a)showCatalog()
 if(a.view){
   hold();preferred=a.view;view?.preset(a.view);remember()
   if(!step&&!id)renderPhoto()
 }
 if('close'in a)b.closest('dialog').close()
})
act('prev',()=>go(step-1));act('next',()=>go(step+1))
act('speed',()=>{speed=speed===1?1.5:speed===1.5?2:speed===2?.5:1;$('#speed').textContent=speed+'×';schedule()})
act('play',toggle);act('photos',()=>showPic(currentPhoto()))
act('lastPic',()=>showPic(photo-1));act('nextPic',()=>showPic(photo+1))
act('pinPhoto',()=>{const n=photo;gallery.close();showPeek(n)})
act('peekPrev',()=>showPeek(peekPic-1));act('peekNext',()=>showPeek(peekPic+1))
act('peekExpand',()=>showPic(peekPic));act('peekClose',closePeek)
act('peekSize',()=>{
 const wide=peekEl.classList.toggle('wide')
 $('#peekSize').setAttribute('aria-pressed',wide)
 $('#peekSize').innerHTML=icon(wide?'minus':'plus')
})
act('toModel',()=>{
 pendingOpen=false
 const dest=photoTarget(photo)
 gallery.close();hold();clearMode()
 step=dest.step;id=dest.id;preferred=dest.view;fromPhoto=photo;originPart=null
 mode=step===10?2:step?1:0
 update()
})
act('help',()=>{hold();manual.showModal()})
act('full',async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{$('#full').hidden=true}})
if(!document.fullscreenEnabled)$('#full').hidden=true
document.addEventListener('fullscreenchange',()=>{
 tip('full',document.fullscreenElement?'退出全屏':'全屏')
 $('#full').innerHTML=buttonIcon(document.fullscreenElement?'fit':'full')
})
function reset(){
 hold();preferred=null;view?.reset();remember()
 if(!step&&!id)renderPhoto()
}
act('reset',reset);act('plus',()=>{pause();view?.zoom(1.21)});act('minus',()=>{pause();view?.zoom(1/1.21)})
act('orbit',()=>{pause();setOrbit(!orbit)})
function mark(){
 if($('#labels').hidden)return
 labels=!labels;$('#labels').setAttribute('aria-pressed',labels);view?.labels(labels)
}
act('labels',mark)
act('mechanics',()=>menu($('#demos').hidden))
act('fold',()=>readDetails(false))
act('sounds',()=>{
 audible=sound.enable(!audible)
 $('#sounds').setAttribute('aria-pressed',audible)
 tip('sounds',audible?'关闭机械音效':'开启机械音效')
 $('#sounds').innerHTML=buttonIcon(audible?'sound':'muted')
})
act('xray',()=>{hold();xray=!xray;view?.inspect(xray);$('#xray').setAttribute('aria-pressed',xray);remember()})
act('mates',()=>{
 hold();socket=false;$('#socket').setAttribute('aria-pressed',false)
 linked=!linked;preferred=null;view?.inspect(linked)
 $('#mates').setAttribute('aria-pressed',linked);remember()
})
act('socket',()=>{
 hold();linked=false;$('#mates').setAttribute('aria-pressed',false)
 socket=!socket;preferred=null;view?.inspect(socket?'socket':false)
 $('#socket').setAttribute('aria-pressed',socket);remember()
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
     if(k==='a')photoStage.toggle()
   }else if(k==='a'&&$('#sheet').open)$('#printview').click()
   return
 }
 if(study.active()&&k==='b'){study.close(true);return}
 if(k==='a')primary()
 if(k==='b')id?choose(null):step?go(step-1):reset()
 if(k==='x')showPic(currentPhoto())
 if(k==='y')mark()
 if(k==='left'&&step>0)go(step-1)
 if(k==='right'&&step<10)go(step+1)
 if(k==='start')toggle()
}
function steer(k){
 const v=k=>+axesKeys.has(k)
 const left='wasd'.includes(k),held=[...axesKeys].some(a=>'wasd'.includes(a)===left)
 view?.stick(left?-1:1,left?v('d')-v('a'):v('l')-v('j'),left?v('w')-v('s'):v('i')-v('k'),held?'keys':'keyUp')
}
document.addEventListener('keydown',e=>{
 if(e.altKey||e.ctrlKey||e.metaKey||e.isComposing)return
 const k=e.key.toLowerCase()
 if(e.target.matches('textarea')){
   if(k==='escape')e.target.blur?.()
   return
 }
 if(k==='escape'&&study.active()&&!$('dialog[open]')){study.close(true);return}
 if(k==='escape'&&!$('#demos').hidden){menu(false);$('#mechanics').focus();return}
 if(k==='escape'&&!reading.hidden){readDetails(false);return}
 const modal=$('dialog[open]')
 if(id==='stick'&&!modal&&k.length===1&&'wasdijkl'.includes(k)){
   e.preventDefault();hold();axesKeys.add(k);steer(k);return
 }
 if(['+','=','-','_'].includes(k)){
   const f=k==='-'||k==='_'?1/1.2:1.2
   if(!modal){hold();view?.zoom(f)}
   else if(gallery.open)photoStage.adjust(f)
   else if($('#sheet').open)sheetStage.adjust(f)
   e.preventDefault();return
 }
 if(!modal&&k.startsWith('arrow')&&(e.target===$('#plot')||e.shiftKey||k==='arrowup'||k==='arrowdown')&&!e.target.matches('input')){
   e.preventDefault();hold()
   view?.turn(k==='arrowright'?.12:k==='arrowleft'?-.12:0,k==='arrowup'?-.12:k==='arrowdown'?.12:0)
   return
 }
 if(id==='press'&&!modal){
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
 if(axesKeys.delete(e.key.toLowerCase()))steer(e.key.toLowerCase())
 const token='key:'+e.key.toLowerCase()
 const sample=sources.get(token)
 if(sample)drive(sample.k,0,token)
})
all('dialog').forEach(d=>d.onclick=e=>{if(e.target===d)d.close()})
act('printview',()=>sheetStage.toggle())
document.addEventListener('visibilitychange',()=>{if(document.hidden){hold();clearKeys()}})
async function init(){
 try{
    const meter=$('#loading')
    view=await viewer(choose,hold,surface,{sound,progress:f=>{
       meter.setAttribute('aria-valuenow',Math.round(f*100))
       $('#loading div').style.transform='scaleX('+f+')'
    }})
    // An early click should still travel from the controller to the open shell.
    // A direct link to step 1 should land on that step instead.
    if(pendingOpen&&step===1&&!id)view.pose({step:0,id:null,labels})
    pendingOpen=false
    view.pose({step,id,labels,lens,covered,shellOpen,xray,linked,socket});view.orbit(orbit)
    if(id==='press')for(const k in travel)if(travel[k])view.press(k,travel[k],true)
    if(preferred)view.preset(preferred)
    requestAnimationFrame(()=>{
      $('#fallback').hidden=true
      meter.classList.add('ready')
    })
 }catch(e){
    console.warn('已启用图解模式',e)
    $('#loading').hidden=true
    document.body.classList.add('simple')
    $('#fallback p').hidden=false;$('#fallback').hidden=false
 }
}
window.addEventListener('hashchange',loadRoute)
if(window.location?.hash)loadRoute();else update(false)
init()
bindPad({press:input,sticks:()=>id==='stick'&&!$('dialog[open]'),axes:(side,x,y)=>view?.stick(side,x,y),testing:()=>id==='press'&&!$('dialog[open]'),travel:(k,value)=>drive(k,value,'pad:'+k,true),change(connected){
 $('.padState span').textContent=connected?'手柄已连接':'支持键盘和标准手柄'
 $('.padState').classList.toggle('connected',connected)
}})
