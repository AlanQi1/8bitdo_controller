const fs=require('fs'), {build}=require('esbuild')
const {createHash}=require('node:crypto')
const version=bytes=>createHash('sha256').update(bytes).digest('hex').slice(0,16)
const filename=i=>String(i+1).padStart(2,'0')+'.webp'
// A repository checkout reuses the published WebPs without the private photo directory.
const image=(local,folder,i)=>fs.readFileSync(fs.existsSync(local)?local:'../public/assets/teardown/'+folder+'/'+filename(i))
;(async()=>{
fs.mkdirSync('check',{recursive:true})
require('node:child_process').execFileSync(process.execPath,['src/webmesh.mjs'],{stdio:'inherit'})
const packed=fs.readFileSync('check/packed.bin')
const thumbs=Array.from({length:24},(_,i)=>image('ref/thumb/'+filename(i),'thumbs',i))
const photos=Array.from({length:24},(_,i)=>image('ref/'+filename(i),'pics',i))
const cover=['hero','blow','sheet'].map((k,i)=>image('check/'+k+'.webp','covers',i))
let js=(await build({entryPoints:['src/app.js'],bundle:true,write:false,minify:true,legalComments:'inline',target:['chrome105','safari16','firefox110'],format:'iife',define:{__PHOTOS__:'self.pics82',__COVER__:'self.covers82',__MESH__:'self.packed82',__THUMBS__:'self.thumbs82'}})).outputFiles[0].text
const css=['src/style.css','src/extras.css','src/gallery.css','src/field.css']
  .filter((file,i)=>i===0||fs.existsSync(file)).map(file=>fs.readFileSync(file,'utf8')).join('\n')
const html=fs.readFileSync('src/index.html','utf8').replace('/*STYLE*/',()=>css)
const notice=['node_modules/three/LICENSE','node_modules/three/examples/fonts/LICENSE'].map(p=>fs.readFileSync(p,'utf8')).join('\n')
// The same bundle runs from a file:// copy and from the Vite public directory.
// Version URLs per file so a model change also invalidates its script URL.
const site='check/site'
for(const folder of ['pics','covers','thumbs'])fs.mkdirSync(site+'/public/assets/teardown/'+folder,{recursive:true})
fs.mkdirSync(site+'/public/teardown',{recursive:true})
const icon=fs.readFileSync('src/favicon.svg')
fs.writeFileSync(site+'/public/favicon.svg',icon)
fs.copyFileSync('src/favicon.ico',site+'/public/favicon.ico')
fs.copyFileSync('src/share.jpg',site+'/public/assets/teardown/share.jpg')
function asset(name,bytes){
  const path='assets/teardown/'+name
  fs.writeFileSync(site+'/public/'+path,bytes)
  return './'+path+'?v='+version(bytes)
}
function bundle(online){
  const images=(folder,files)=>JSON.stringify(files.map((bytes,i)=>online?
    asset(folder+'/'+filename(i),bytes):'data:image/webp;base64,'+bytes.toString('base64')))
  const model=online?{url:asset('model.82cf.deflate',packed),bytes:packed.length}:packed.toString('base64')
  return '/*! '+notice+' */\nself.pics82='+images('pics',photos)+';self.covers82='+images('covers',cover)+
    ';self.thumbs82='+images('thumbs',thumbs)+';self.packed82='+JSON.stringify(model)+';'+js
}
const script=bundle(false)
const online=bundle(true)
fs.writeFileSync(site+'/public/teardown/app.js',online)
const entry='<script src="./teardown/app.js?v='+version(online)+'" defer></script>'
if(!html.includes('<script>/*SCRIPT*/</script>'))throw Error('Missing app script placeholder')
const web=html.replace('./favicon.svg','./favicon.svg?v='+version(icon))
fs.writeFileSync(site+'/index.html',web.replace('<script>/*SCRIPT*/</script>',entry))
fs.mkdirSync('dist',{recursive:true})
const {parts,steps}=await import('./src/parts.js')
const quote=x=>/[,"\r\n]/.test(x)?'"'+String(x).replaceAll('"','""')+'"':x
const dataRows=Object.values(parts).map(d=>[d.n,d.name,d.id,d.photo,steps[d.step][0],d.info].map(quote).join(','))
fs.writeFileSync('dist/零件索引.csv','\ufeff编号,组名,模型节点,参考照片,拆解阶段,结构说明\r\n'+dataRows.join('\r\n')+'\r\n')
fs.writeFileSync('check/parts.json',JSON.stringify(parts,null,2))
const offline=html.replace(/^<meta (?:property="og:|name="twitter:)[^\n]*\n/gm,'')
  .replace('./favicon.svg','data:image/svg+xml;base64,'+icon.toString('base64'))
fs.writeFileSync('dist/index.html',offline.replace('/*SCRIPT*/',()=>script.replace(/<\/script/gi,'<\\/script')))
fs.mkdirSync('public-site/dist',{recursive:true})
fs.copyFileSync('dist/index.html','public-site/dist/index.html')
fs.writeFileSync('dist/Third-party-licenses.txt',notice)
console.log('Offline page:',fs.statSync('dist/index.html').size,js.length)
console.log('Vite site:',site,'external JS bytes:',Buffer.byteLength(online))
})()
