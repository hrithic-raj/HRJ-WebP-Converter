const {test}=require('node:test')
const assert=require('node:assert/strict')
const sharp=require('sharp')
const app=require('./server')
test('92 mixed sources preserve decoded pixels and download together',async t=>{
 const server=app.listen(0,'127.0.0.1')
 await require('node:events').once(server,'listening')
 t.after(()=>server.close())
 const base='http://127.0.0.1:'+server.address().port
 async function convert(input,query=''){
  const body=new FormData()
  body.append('image',new Blob([input]),'test.png')
  return fetch(base+'/convert'+query,{method:'POST',body})
 }
 const files=[]
 const raw=b=>sharp(b).ensureAlpha().raw().toBuffer()
 for(let i=0;i<92;i++){
  const format=['png','jpeg','tiff','gif','avif','webp'][i%6]
  const input=await sharp({create:{width:128+i,height:96,channels:4,background:{r:50+i,g:78,b:180,alpha:0.7}}}).toFormat(format).toBuffer()
  const res=await convert(input)
  assert.equal(res.status,200,format)
  const {id,size}=await res.json()
  const output=Buffer.from(await (await fetch(base+'/file/'+id)).arrayBuffer())
  assert.equal(output.length,size)
  assert.equal(output.toString('ascii',8,12),'WEBP')
  assert.deepEqual(await raw(output),await raw(input))
  files.push({name:i+'.webp',id})
 }
 const zip=Buffer.from(await (await fetch(base+'/zip',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(files)})).arrayBuffer())
 assert.equal(zip.readUInt32LE(0),0x04034b50)
 assert.equal(zip.readUInt16LE(zip.lastIndexOf(Buffer.from('504b0506','hex'))+10),92)
 assert.equal((await convert('bad image')).status,422)
 assert.equal((await convert('<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"><circle r="10"/></svg>','?mode=optimized&quality=88')).status,200)
})
