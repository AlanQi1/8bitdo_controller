import {parts} from './parts.js'
export const categories=[
 ['外壳与紧固','face back screws beamScrews mainBolts keyBolts'],
 ['按键与摇杆','caps rings sticks abxy dpad home menu rubberAB rubberD rubberM'],
 ['电路与排线','main key ffc'],
 ['扳机、肩键与马达','triggers bumper beam big small']
]
const links=[
 'face back screws','face back beam','back screws beam triggers',
 'sticks caps rings main face','abxy rubberAB main face','dpad rubberD main face',
 'home menu rubberM key face','key keyBolts face','main mainBolts face',
 'main key ffc','beam beamScrews face','beam triggers bumper key main',
 'big small main face'
].map(s=>s.split(' '))
export function mates(k){
 const closest={
  face:'back screws caps rings abxy dpad home menu',
  back:'face screws triggers beam big small',main:'sticks ffc mainBolts rubberAB rubberD',
  key:'keyBolts ffc menu home rubberM bumper',beam:'beamScrews triggers bumper key',
  triggers:'beam beamScrews main bumper',bumper:'beam key triggers'
 }
 return closest[k]?.split(' ')||links.find(a=>a.includes(k))?.filter(v=>v!==k)||[]
}
// Photo 02 shows the assembled rear. Later close-ups use the nearest 3D group.
const photoViews=[0,'back',1,2,3,5,6,7,8,'ffc','face',10,'main','main','key','key','big','small',4,'main','rings','sticks','key','main']
export function photoTarget(n){
 const target=photoViews[n-1]??0
 return {step:typeof target==='number'?target:parts[target].step,id:typeof target==='number'?null:target,
   view:[2,14,16].includes(n)?'back':[13,15,20,21,22,23,24].includes(n)?'front':null}
}
export const demos={joint:1,press:2,stick:6}
export const fasteners=['screws','keyBolts','mainBolts','beamScrews','beam']
export function readRoute(hash){
 const p=new URLSearchParams(hash.slice(1)),part=p.get('part'),demo=p.get('demo')
 const id=Object.hasOwn(demos,demo)?demo:Object.hasOwn(parts,part)?part:null
 const base=p.get('view')==='exploded'?10:0
 const n=/^(10|[0-9])$/.test(p.get('step'))?Number(p.get('step')):base
 const photo=Number(p.get('photo')),target=photoTarget(photo)
 const step=p.has('step')?n:demos[id]??parts[id]?.step??n
 return {step,id,photo:Number.isInteger(photo)&&photo>=1&&photo<=24&&target.step===step&&target.id===id?photo:null,
    socket:fasteners.includes(id)&&p.get('socket')==='1'&&p.get('fit')!=='1',
    lens:id==='press'&&['spring','switch','rear'].includes(p.get('lens'))?p.get('lens'):'all',
    cover:id==='press'&&p.get('cover')==='1',
    shell:id==='stick'&&p.get('shell')==='open',
    study:!!parts[id]&&p.get('study')==='1',
    xray:!id&&!n&&p.get('xray')==='1',context:!!parts[id]&&p.get('fit')==='1',
    preset:['front','back','top'].includes(p.get('side'))&&!demos[id]?p.get('side'):null}
}
export function makeRoute(step,id,lens,covered,xray,linked,preset,socket,photo,shell=false,studying=false){
 const p=new URLSearchParams()
 if(id){
   p.set(demos[id]?'demo':'part',id)
   if(step!==(demos[id]??parts[id].step))p.set('step',step)
   if(id==='press'&&lens!=='all')p.set('lens',lens)
   if(id==='press'&&covered)p.set('cover',1)
   if(id==='stick'&&shell)p.set('shell','open')
   if(parts[id]&&linked)p.set('fit',1)
   if(socket&&fasteners.includes(id))p.set('socket',1)
   if(parts[id]&&studying)p.set('study',1)
 }else if(step===10)p.set('view','exploded')
 else if(step)p.set('step',step)
 else if(xray)p.set('xray',1)
 if(preset&&!demos[id])p.set('side',preset)
 if(photo)p.set('photo',photo)
 return p.toString()?'#'+p:'#step=0'
}
