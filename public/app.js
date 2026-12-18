const $=id=>document.getElementById(id)
const queue=[]
let busy=false, finished=false
function icon(el,name){el.style.maskImage='url(/icons/'+name+'.svg)'}
document.querySelectorAll('i').forEach(i=>icon(i,i.dataset.icon))
$('theme').onclick=()=>{
 const dark=document.documentElement.classList.toggle('dark')
 icon($('theme').firstChild,dark?'sun':'moon')
}
const bytes=n=>n<1024?n+' B':n<1048576?(n/1024).toFixed(1)+' KB':(n/1048576).toFixed(2)+' MB'
const delta=(a,b)=>a===b?'same size':Math.abs((1-b/a)*100).toFixed(1)+'% '+(b>a?'larger':'smaller')
function post(url,body,keepalive=false){
 return fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),keepalive})
}
function release(items){
 const ids=items.filter(q=>q.id).map(q=>q.id)
 if(ids.length) post('/clear',ids,true).catch(()=>{})
}
window.addEventListener('pagehide',e=>{if(!e.persisted) release(queue)})
function refresh(){
 const done=queue.filter(q=>q.id)
 const total=queue.length
 $('count').textContent=total
 $('empty').hidden=!!total
 $('clear').disabled=$('convert').disabled=busy||!total
 for(const id of ['browse','folder','options']) $(id).disabled=busy
 $('convert').lastChild.textContent=busy?'Converting…':finished?'Convert again':total?'Convert '+total+' to WebP':'Convert to WebP'
 $('summary').hidden=!total
 $('zip').hidden=!done.length||busy
 const sum=(items,fn)=>items.reduce((n,q)=>n+fn(q),0)
 const a=sum(done,q=>q.file.size), b=sum(done,q=>q.size)
 const errors=queue.filter(q=>q.error).length
 $('summary').firstChild.textContent=busy?(done.length+errors)+' / '+total+' processed':done.length?done.length+' converted · '+bytes(a)+' → '+bytes(b)+' ('+delta(a,b)+')'+(errors?' · '+errors+' failed':''):errors?errors+' failed':bytes(sum(queue,q=>q.file.size))+' queued'
}
function action(tag,title,symbol){
 const el=document.createElement(tag)
 el.title=title
 el.setAttribute('aria-label',title)
 icon(el.appendChild(document.createElement('i')),symbol)
 return el
}
function render(q){
 const row=q.row
 row.replaceChildren()
 const name=document.createElement('div')
 name.className='name'
 name.textContent=q.file.webkitRelativePath||q.file.name
 name.appendChild(document.createElement('small')).textContent=bytes(q.file.size)+(q.id?' → '+q.name:'')
 const status=document.createElement('span')
 status.textContent=q.id?bytes(q.size)+' · '+delta(q.file.size,q.size):q.error||(q.active?'Converting…':'Ready')
 status.className=q.error||q.size>q.file.size?'warn':q.id?'saved':''
 row.append(name,status)
 if(q.id){
  const link=action('a','Download '+q.name,'download')
  link.href='/file/'+q.id
  link.download=q.name
  row.append(link)
 }
 if(!busy){
  const remove=action('button','Remove '+q.file.name,'x')
  remove.onclick=()=>{
   release([q]);queue.splice(queue.indexOf(q),1);row.remove()
   if(!queue.length) finished=false
   refresh()
  }
  row.append(remove)
 }
}
function add(files,folder=false){
 if(busy)return
 for(const file of files){
  if(folder&&!file.type.startsWith('image/')&&!/\.(png|jpe?g|gif|tiff?|svg|avif|webp)$/i.test(file.name)) continue
  const row=document.createElement('div')
  row.className='row'
  $('rows').append(row)
  const q={file,row}
  queue.push(q);render(q)
 }
 finished=false
 refresh()
}
for(const [button,input] of [['browse','files'],['folder','directory']]){
 $(button).onclick=()=>$(input).click()
 $(input).onchange=e=>{add(e.target.files,input==='directory');e.target.value=''}
}
window.ondragover=e=>{e.preventDefault();$('drop').classList.add('over')}
window.ondragleave=e=>{if(!e.relatedTarget)$('drop').classList.remove('over')}
window.ondrop=e=>{e.preventDefault();$('drop').classList.remove('over');add(e.dataTransfer.files)}
$('clear').onclick=()=>{
 release(queue);queue.length=0;$('rows').replaceChildren();finished=false;refresh()
}
const mode=()=>document.querySelector('input:checked').value
$('options').oninput=()=>{
 $('qualityBox').hidden=mode()==='lossless'
 $('value').textContent=$('quality').value
}
$('convert').onclick=async()=>{
 busy=true
 release(queue)
 const names=new Set()
 for(const q of queue){
  q.id=q.error=q.size=null
  const stem=q.file.name.replace(/\.[^.]*$/,'').replace(/[\\/:*?"<>|]/g,'_').slice(0,140)||'image'
  q.name=stem+'.webp'
  for(let i=2;names.has(q.name.toLowerCase());i++)q.name=stem+'-'+i+'.webp'
  names.add(q.name.toLowerCase())
  render(q)
 }
 refresh()
 const pending=queue.values()
 async function worker(){
  for(const q of pending){
   q.active=true;render(q)
   const body=new FormData()
   body.append('image',q.file)
   try{
    const res=await fetch('/convert?mode='+mode()+'&quality='+$('quality').value,{method:'POST',body})
    if(!res.ok) q.error=await res.text()
    else Object.assign(q,await res.json())
   }catch{q.error='Cannot reach local converter'}
   q.active=false;render(q);refresh()
  }
 }
 await Promise.all([worker(),worker()])
 busy=false;finished=true;queue.forEach(render);refresh()
}
$('zip').onclick=async()=>{
 busy=true;refresh()
 $('summary').firstChild.textContent='Preparing ZIP…'
 let failed=false
 try{
  const res=await post('/zip',queue.filter(q=>q.id).map(({name,id})=>({name,id})))
  if(!res.ok)throw Error()
  const link=document.createElement('a')
  link.href=URL.createObjectURL(await res.blob())
  link.download='PixelPress.zip';link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),60000)
 }catch{failed=true}
 busy=false;refresh()
 if(failed)$('summary').firstChild.textContent='ZIP unavailable. Try converting again.'
}
