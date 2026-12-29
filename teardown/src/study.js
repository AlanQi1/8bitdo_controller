import {parts} from './parts.js'
import {lessons} from './lessons.js'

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
const methods={
 装配:'画一张装配树。先连起可独立测试的零件，再标出连接各组的紧固件，倒推拆装顺序。',
 手感:'从指尖画到触点，标出每个支点和回弹件。只改变一处，比较按下和松开的感受。',
 布局:'先圈出手指、接口和螺柱的位置，再叠上活动件的运动范围，找出可用空间。',
 反馈:'沿着光、声音或振动的传递路径，找出信号源、中间介质和使用者能感知的位置。'
}
const labAction={screws:['joint','试卡扣'],back:['joint','试卡扣'],face:['joint','试卡扣'],bumper:['press','看副板微动','switch'],beam:['press','试按四键'],triggers:['press','看回位簧','spring'],key:['press','看副板微动','switch'],caps:['stick','试摇杆'],sticks:['stick','试摇杆'],rings:['stick','试摇杆']}
const proofPhotos={main:3,key:16,rings:21,sticks:22,face:1,beamScrews:4}
const boardEvidence=k=>k==='rings'||k==='sticks'||k==='main'
const num=n=>String(n).padStart(2,'0')
const ids=Object.keys(parts)
const storeKey=k=>'82cf.design.v1.'+k

export function createStudy({$,all,icon,hold,choose,showPic,host}){
 const study=$('#study'),book=$('#handbook'),memo=$('#memo'),notes=new Map()
 let topic='装配',active=null,local=true
 try{
   for(const k of ids){
     const text=host.localStorage.getItem(storeKey(k))
     if(text?.trim())notes.set(k,text)
   }
 }catch{local=false}
 function saveState(){
   $('#saved').textContent=!local?'仅本次打开有效，请导出':notes.has(active)?'已存到本机':'仅保存在本机'
   for(const el of all('[data-export]'))el.disabled=notes.size===0
 }
 memo.oninput=()=>{
   if(!active)return
   const text=memo.value
   if(text.trim())notes.set(active,text)
   else notes.delete(active)
   try{
     if(text.trim())host.localStorage.setItem(storeKey(active),text)
     else host.localStorage.removeItem(storeKey(active))
     local=true
   }catch{local=false}
   saveState()
 }
 function exportNotes(){
   if(!notes.size)return
   const md=['# 拆解学习与实践 · 8BitDo Ultimate C','82CF · 设计分析为教学推演，模型按照片比例重建。']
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
 function prompt(step,id){
   const [k,summary]=examples[step],l=lessons[id]
   const target=l?id:k
   return '<button class="question" data-learn="'+target+'" aria-controls="study"><span>'+
     icon('book')+(l?'设计讲解':'设计观察')+'<em>'+lessons[target].theme+'</em>'+icon('arrow')+'</span><strong>'+
     (l?l.title:summary)+'</strong>'+(l?'<span class="why">'+l.principle+'</span>':'')+'</button>'
 }
 function topicList(name){
   topic=name
   for(const b of all('[data-topic]'))b.setAttribute('aria-pressed',b.dataset.topic===name)
   $('#prompt').textContent=themes[topic]
   $('#method').textContent=methods[topic]
   const chosen=ids.filter(k=>lessons[k].theme===name)
   $('#lessons').innerHTML=chosen.map(k=>'<button data-entry="'+k+'"><span>'+num(parts[k].n)+'</span><div><small>'+
     parts[k].name+(notes.has(k)?' · 已记录':'')+'</small><strong>'+lessons[k].title+'</strong></div>'+icon('next')+'</button>').join('')
   $('#stats').textContent=notes.size?'已记录 '+notes.size+' 组零件':'选一组零件，查看设计与验证方法'
   saveState()
 }
 $('#subjects').innerHTML=Object.keys(themes).map(t=>'<button data-topic="'+t+'">'+t+'</button>').join('')
 function open(k){
   const l=lessons[k],p=parts[k]
   if(!l||!p)return
   hold();active=k;topic=l.theme
   $('#studyPart').textContent=p.name+'  /  '+l.theme
   $('#studyTitle').textContent=l.title
   for(const prop of ['principle','observe','tradeoff','practice'])$('#'+prop).textContent=l[prop]
   $('#boardProof').hidden=!boardEvidence(k)
   $('#boardProof').onclick=()=>showPic(13)
   $('#proof span').textContent=(k==='main'?'后壳 ':boardEvidence(k)?'显微 ':'实拍 ')+num(proofPhotos[k]||p.photo)
   $('#proof').onclick=()=>showPic(proofPhotos[k]||p.photo)
   const demo=labAction[k]
   memo.placeholder={装配:'记录拆装顺序、定位方式与复装检查结果',手感:'记录改变的结构和按压、回弹的差异',布局:'标出固定位置和活动件需要的空间',反馈:'记录改变的条件和实际感受的差别'}[l.theme]
   $('#compare').innerHTML='<button data-compare="'+l.compare+'">'+icon('layers')+'对照'+parts[l.compare].name+icon('next')+'</button>'+
     (demo?'<button data-demo="'+demo[0]+'" data-focus="'+(demo[2]||'all')+'">'+icon('motion')+demo[1]+'</button>':'')
   memo.value=notes.get(k)||''
   saveState()
   study.hidden=false;$('#panel').inert=true;$('body').classList.add('studying')
   $('.folio').scrollTop=0
   $('#closeStudy').focus({preventScroll:true})
 }
 function close(focus=false){
   if(study.hidden)return
   study.hidden=true;$('#panel').inert=false;active=null;$('body').classList.remove('studying')
   if(focus)$('.question')?.focus({preventScroll:true})
 }
 function click(b,id){
   const a=b.dataset
   if(b===$('#book')){
     hold();topicList(lessons[id]?.theme||topic);book.showModal()
   }
   if(a.topic)topicList(a.topic)
   if('export' in a)exportNotes()
   if(b===$('#closeStudy'))close(true)
   if(a.entry||a.learn||a.compare){
     const k=a.entry||a.learn||a.compare
     if(book.open)book.close()
     if(k!==id)choose(k)
     if(a.compare||a.entry||k===id)open(k)
   }
 }
 return {click,prompt,open,close,active:()=>!!active}
}
