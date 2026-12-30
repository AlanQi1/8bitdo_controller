import {parts} from './parts.js'
import {lessons} from './lessons.js'
import {mates} from './inspect.js'

// One design principle per stage, with a direct link to its supporting example.
const examples=[
 ['caps','摇杆帽的凹面便于拇指定位'],
 ['screws','螺钉拉紧外壳，卡扣约束接缝'],
 ['beam','扳机和肩键共用一根横梁'],
 ['big','左右马达采用不同的偏心配重'],
 ['ffc','排线穿过主板，连接上下两块板'],
 ['main','接口和摇杆位置限制了主板轮廓'],
 ['rings','导光圈将灯珠的光线扩散开'],
 ['dpad','十字键的四个方向共用一个支点'],
 ['key','副板背面的微动开关承接肩键连杆'],
 ['home','导航键共用一个开口完成按压和透光'],
 ['face','按键布局与拇指的活动范围']
]
const themes={
 装配:'零件定位与拆装顺序',
 手感:'按键行程与回弹',
 布局:'功能分区与空间分配',
 反馈:'光、振动与触觉反馈'
}
const themeDigest={
 装配:'4 颗 T6 外壳螺钉配隐藏卡扣，内部以横梁与 10 颗十字螺钉分层锁紧。',
 手感:'动作键用导电胶、方向键用金属锅仔片、肩键借连杆压微动、扳机用扭簧配霍尔。',
 布局:'双板以窄槽穿线上下叠放，接口中心线与摇杆摆动包络先定壳形。',
 反馈:'2×12 颗贴片 LED 经导光圈柔光，左右马达以 6 层与 4 层偏心配重区分振感。'
}
const methods={
 装配:'画一张装配树。先连起可独立测试的零件，再标出连接各组的紧固件，倒推拆装顺序。',
 手感:'从指尖画到触点，标出每个支点和回弹件。只改变一处，比较按下和松开的感受。',
 布局:'先圈出手指、接口和螺柱的位置，再叠上活动件的运动范围，找出可用空间。',
 反馈:'沿着光、声音或振动的传递路径，找出信号源、中间介质和使用者能感知的位置。'
}
const labAction={screws:['joint','做卡扣实验'],back:['joint','做卡扣实验'],face:['joint','做卡扣实验'],bumper:['press','做副板微动实验','switch'],beam:['press','做四键手感实验'],triggers:['press','做回位簧实验','spring'],key:['press','做副板微动实验','switch'],caps:['stick','做摇杆灯环实验'],sticks:['stick','做摇杆灯环实验'],rings:['stick','做摇杆灯环实验']}
const proofPhotos={main:3,key:16,rings:21,sticks:22,face:1,beamScrews:4}
const boardEvidence=k=>k==='rings'||k==='sticks'||k==='main'
const num=n=>String(n).padStart(2,'0')
const ids=Object.keys(parts)
const storeKey=k=>'82cf.design.v1.'+k
const seenKey='82cf.explored.v1'

const byNumber=new Map(ids.map(k=>[parts[k].n,k]))
const byName=new Map(ids.map(k=>[parts[k].name,k]))

export function parseNotes(markdown){
 const parsed=new Map()
 if(typeof markdown!=='string'||!markdown.trim())return parsed
 let current=null,inMemo=false,buf=[]
 const flush=()=>{
   if(!current||!buf.length){buf=[];return}
   const text=buf.join('\n').trim().slice(0,1200)
   if(text)parsed.set(current,text)
   buf=[]
 }
 for(const raw of markdown.split(/\r?\n/)){
   const line=raw.trimEnd()
   const h2=line.match(/^##\s+(?:(\d{1,2})\s+)?(.+?)\s*$/)
   if(h2){
     flush();inMemo=false
     const n=h2[1]?Number(h2[1]):0
     const label=h2[2].split(/\s*·\s*/)[0].trim()
     current=byNumber.get(n)||byName.get(label)||null
     continue
   }
   if(/^###\s*我的实践记录\s*$/.test(line)){
     flush();inMemo=!!current;continue
   }
   if(/^#{1,3}\s/.test(line)){
     flush();inMemo=false;continue
   }
   if(inMemo)buf.push(line.replace(/^>\s?/,''))
 }
 flush()
 return parsed
}

export function createStudy({$,all,icon,hold,choose,showPic,host,onToggle=()=>{},pinPic=()=>{}}){
 const study=$('#study'),book=$('#handbook'),memo=$('#memo'),notes=new Map(),explored=new Set()
 let topic='总览',active=null,local=true
 try{
   for(const k of ids){
     const text=host.localStorage.getItem(storeKey(k))
     if(text?.trim()){notes.set(k,text);explored.add(k)}
   }
   const rawSeen=host.localStorage.getItem(seenKey)
   if(rawSeen)for(const k of rawSeen.split(','))if(parts[k])explored.add(k)
 }catch{local=false}
 function saveExplored(){
   try{host.localStorage.setItem(seenKey,[...explored].join(','))}catch{}
 }
 function syncHeaderProgress(){
   const badge=$('#bookProgress')
   if(badge)badge.textContent=(notes.size||explored.size)+'/'+ids.length
 }
 function syncTopics(){
   for(const b of all('#subjects [data-topic]')){
     const t=b.dataset.topic
     if(t==='总览'){
       b.innerHTML='成果总览'
     }else{
       const group=ids.filter(k=>lessons[k].theme===t)
       const done=group.filter(k=>notes.has(k)).length
       b.innerHTML=t+'<small>'+done+'/'+group.length+'</small>'
     }
     b.setAttribute('aria-pressed',t===topic)
   }
   syncHeaderProgress()
 }
 function saveState(){
   $('#saved').textContent=!local?'仅本次打开有效，请导出':notes.has(active)?'已存到本机':'仅保存在本机'
   for(const el of all('[data-export]'))el.disabled=notes.size===0
 }
 memo.oninput=()=>{
   if(!active)return
   const text=memo.value
   if(text.trim()){notes.set(active,text);explored.add(active);saveExplored()}
   else notes.delete(active)
   try{
     if(text.trim())host.localStorage.setItem(storeKey(active),text)
     else host.localStorage.removeItem(storeKey(active))
     local=true
   }catch{local=false}
   syncTopics()
   saveState()
 }
 function exportNotes(){
   if(!notes.size)return
   const md=['# 拆解学习与实践 · 8BitDo Ultimate C','82CF · 10 步实拆与 24 组工业设计结构分析实践记录（设计分析为教学推演，模型按照片比例重建）。']
   for(const k of ids){
     if(!notes.has(k))continue
     const d=parts[k],l=lessons[k]
     md.push('## '+num(d.n)+' '+d.name+' · '+l.theme,'### '+l.title,l.principle,
       (boardEvidence(k)?'实拍 13、':'实拍 ')+num(proofPhotos[k]||d.photo)+' · '+l.observe,'取舍 · '+l.tradeoff,'练习 · '+l.practice,
       '### 我的实践记录',notes.get(k).trim().split(/\r?\n/).map(s=>'> '+s).join('\n'))
   }
   const url=URL.createObjectURL(new Blob([md.join('\n\n')+'\n'],{type:'text/markdown;charset=utf-8'}))
   const a=document.createElement('a')
   a.href=url;a.download='82CF-设计实践笔记.md';a.click()
   setTimeout(()=>URL.revokeObjectURL(url),30000)
 }
 function importText(markdown){
   const parsed=parseNotes(markdown)
   for(const [k,text] of parsed){
     notes.set(k,text);explored.add(k)
     try{host.localStorage.setItem(storeKey(k),text);local=true}catch{local=false}
   }
   saveExplored()
   if(active&&parsed.has(active))memo.value=notes.get(active)||''
   topicList(topic)
   $('#stats').textContent=parsed.size?'已导入 '+parsed.size+' 组零件笔记 · 共 '+notes.size+' 组':'未在文件中找到可导入的笔记'
   return parsed.size
 }
 const importInput=$('#importFile')
 if(importInput)importInput.onchange=async e=>{
   const file=e.target.files?.[0]
   e.target.value=''
   if(!file)return
   try{importText(await file.text())}
   catch{$('#stats').textContent='读取笔记文件失败'}
 }
 function heroThemes(){
   return '<div class="heroThemes" aria-label="四大设计专题">'+Object.entries(themes).map(([t,sub])=>{
     const group=ids.filter(k=>lessons[k].theme===t)
     const done=group.filter(k=>notes.has(k)||explored.has(k)).length
     return '<button class="themeCard" data-archive="'+t+'"><span><b>'+t+'</b><small>'+done+'/'+group.length+'</small></span><em>'+sub+'</em></button>'
   }).join('')+'</div>'
 }
 function prompt(step,id){
   const [k,summary]=examples[step],l=lessons[id]
   const target=l?id:k
   const done=notes.has(target)?'已记录':explored.has(target)?'已学':''
   return '<button class="question" data-learn="'+target+'" aria-controls="study"><span>'+
     icon('book')+(l?'打开设计讲解与实践':'本步设计要点')+'<em>'+lessons[target].theme+(done?' · '+done:'')+'</em>'+icon('arrow')+'</span><strong>'+
     (l?l.title:summary)+'</strong>'+(l?'<span class="why">'+l.principle+'</span>':'')+'</button>'
 }
 function renderOverview(){
   const pct=Math.round((explored.size/ids.length)*100)
   const notePct=Math.round((notes.size/ids.length)*100)
   const cards=Object.entries(themes).map(([t,sub])=>{
     const group=ids.filter(k=>lessons[k].theme===t)
     const done=group.filter(k=>notes.has(k)).length
     return '<button class="ovCard" data-topic="'+t+'"><div><strong>'+t+' · '+sub+'</strong><span>'+done+' / '+group.length+' 笔记</span></div><p>'+themeDigest[t]+'</p></button>'
   }).join('')
   $('#overview').innerHTML=
     '<div class="ovMeter"><div class="ovRow"><strong>研究样本：8BitDo Ultimate C (82CF)</strong><span>已学 '+explored.size+'/'+ids.length+' · 已记 '+notes.size+'/'+ids.length+'</span></div>'+
     '<div class="ovBar" aria-hidden="true"><i style="width:'+pct+'%"></i><b style="width:'+notePct+'%"></b></div>'+
     '<p class="ovSub">以 10 步实物拆解与 24 张实拍/显微照片为依据，按比例重建 24 组零件并提炼装配、手感、布局与反馈四类工业设计课题。</p></div>'+
     '<div class="ovGrid">'+cards+'</div>'+
     '<div class="ovBoundary"><strong>实测与推演边界</strong><p>实拍取证：双板架构、2×12 颗摇杆贴片 LED、非对称 6/4 层马达配重、T6 外壳螺钉与内部十字螺钉、3.5 mm CTIA 耳麦插座与 USB-C 位置。<br>教学推演：扳机扭簧落点参考同系列结构；摇杆 16° 倾角、环形追光与各组设计取舍分析用于原理演示，不替代厂家图纸或量产实测。</p></div>'
 }
 function topicList(name){
   topic=name
   syncTopics()
   const isOv=name==='总览'
   const ov=$('#overview')
   if(ov)ov.hidden=!isOv
   $('#prompt').hidden=isOv
   $('#method').hidden=isOv
   $('#lessons').hidden=isOv
   if(isOv){
     renderOverview()
   }else{
     $('#prompt').textContent=themes[topic]
     $('#method').textContent=methods[topic]
     const chosen=ids.filter(k=>lessons[k].theme===name)
     $('#lessons').innerHTML=chosen.map(k=>'<button data-entry="'+k+'"><span>'+num(parts[k].n)+'</span><div><small>'+
       parts[k].name+(notes.has(k)?' · 已记录':explored.has(k)?' · 已学':'')+'</small><strong>'+lessons[k].title+'</strong></div>'+icon('next')+'</button>').join('')
   }
   $('#stats').textContent=notes.size?'已记录 '+notes.size+' / '+ids.length+' 组实践笔记':'已探索 '+explored.size+' / '+ids.length+' 组结构 · 可点选专题进入练习'
   saveState()
 }
 function openBook(initial){
   hold()
   topicList(initial||'总览')
   book.showModal()
 }
 $('#subjects').innerHTML=['总览',...Object.keys(themes)].map(t=>'<button data-topic="'+t+'">'+t+'</button>').join('')
 syncTopics()
 function open(k,silent=false){
   const l=lessons[k],p=parts[k]
   if(!l||!p)return
   hold();active=k;topic=l.theme
   explored.add(k);saveExplored();syncHeaderProgress()
   $('#studyPart').textContent=num(p.n)+' '+p.name+'  /  '+l.theme
   $('#studyTitle').textContent=l.title
   for(const prop of ['principle','observe','tradeoff','practice'])$('#'+prop).textContent=l[prop]
   const spec=$('#studySpec')
   if(spec)spec.textContent='结构实测 · '+p.info
   $('#boardProof').hidden=!boardEvidence(k)
   $('#boardProof').onclick=()=>showPic(13)
   $('#proof span').textContent=(k==='main'?'后壳 ':boardEvidence(k)?'显微 ':'实拍 ')+num(proofPhotos[k]||p.photo)
   $('#proof').onclick=()=>showPic(proofPhotos[k]||p.photo)
   const pinBtn=$('#pinProof')
   if(pinBtn)pinBtn.onclick=()=>pinPic(proofPhotos[k]||p.photo)
   const demo=labAction[k]
   memo.placeholder={装配:'记录拆装顺序、定位方式与复装检查结果',手感:'记录改变的结构和按压、回弹的差异',布局:'标出固定位置和活动件需要的空间',反馈:'记录改变的条件和实际感受的差别'}[l.theme]
   $('#compare').innerHTML='<button data-compare="'+l.compare+'">'+icon('layers')+'对照'+parts[l.compare].name+icon('next')+'</button>'+
     (demo?'<button data-demo="'+demo[0]+'" data-focus="'+(demo[2]||'all')+'">'+icon('motion')+demo[1]+'</button>':'')
   const mateList=$('#studyMates')
   if(mateList){
     const adj=mates(k)
     mateList.innerHTML=adj.length?'<span class="matesLabel">相邻配合件</span><div class="mateLinks">'+adj.map(m=>'<button data-compare="'+m+'">'+num(parts[m].n)+' '+parts[m].name+'</button>').join('')+'</div>':''
   }
   memo.value=notes.get(k)||''
   saveState()
   study.hidden=false;$('#panel').inert=true;$('body').classList.add('studying')
   $('.folio').scrollTop=0
   $('#closeStudy').focus({preventScroll:true})
   if(!silent)onToggle(true)
 }
 function close(focus=false,silent=false){
   if(study.hidden)return
   study.hidden=true;$('#panel').inert=false;active=null;$('body').classList.remove('studying')
   if(focus)$('.question')?.focus({preventScroll:true})
   if(!silent)onToggle(false)
 }
 function click(b,id){
   const a=b.dataset
   if(b===$('#book'))openBook(lessons[id]?.theme||'总览')
   if('archive' in a)openBook(a.archive||'总览')
   if(a.topic)topicList(a.topic)
   if('import' in a)importInput?.click()
   if('export' in a)exportNotes()
   if(b===$('#closeStudy'))close(true)
   if(a.entry||a.learn||a.compare){
     const k=a.entry||a.learn||a.compare
     if(book.open)book.close()
     if(k!==id)choose(k)
     open(k)
   }
 }
 return {click,prompt,heroThemes,open,openBook,close,active:()=>!!active,importText}
}
