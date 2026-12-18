const express = require('express')
const multer = require('multer')
const sharp = require('sharp')
const yazl = require('yazl')
const fs = require('node:fs')
const path = require('node:path')
const os = require('node:os')
const { randomUUID } = require('node:crypto')

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pixelpress-'))
const cleanup = () => fs.rmSync(dir, { recursive: true, force: true })
process.on('exit', cleanup)
process.on('SIGINT', () => process.exit())
process.on('SIGTERM', () => process.exit())
const app = express()
const upload = multer({ limits:{files:1,fileSize:256*1024*1024}})
const outputs = new Map()
function discard(id) {
  if (outputs.delete(id)) fs.rmSync(path.join(dir,id), {force:true})
}
setInterval(() => {
  for (const [id,time] of outputs) if(Date.now()-time>24*3600000) discard(id)
},3600000).unref()

app.use((req,res,next) => {
  if(req.hostname !== '127.0.0.1' || (req.headers.origin && req.headers.origin !== 'http://'+req.headers.host)) return res.sendStatus(403)
  res.set('Content-Security-Policy',"default-src 'self'; img-src 'self' blob:; frame-ancestors 'none'; object-src 'none'")
  res.set('Cache-Control','no-store')
  next()
})
app.use(express.static(path.join(__dirname,'public')))
app.use('/icons',express.static(path.join(__dirname,'node_modules/lucide-static/icons')))
app.get('/inter.woff2',(_,res)=>res.sendFile(path.join(__dirname,'node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2')))
app.post('/convert',upload.single('image'),async(req,res)=>{
  if(!req.file) return res.sendStatus(400)
  const id=randomUUID(), dest=path.join(dir,id)
  try {
    const source=sharp(req.file.buffer,{animated:true,limitInputPixels:100000000})
    const meta=await source.metadata()
    if(!['png','jpeg','gif','tiff','webp','svg','heif'].includes(meta.format)) throw Error()
    if(meta.pages>1 && !['gif','webp'].includes(meta.format)) return res.status(422).send('Unsupported multi-page image')
    if(meta.format==='png' && req.file.buffer.includes(Buffer.from('acTL'))) return res.status(422).send('Animated PNG is unsupported')
    if(meta.width>16383 || (meta.pageHeight||meta.height)>16383) return res.status(422).send('Exceeds WebP dimension limit')
    const quality=Math.min(100,Math.max(1,parseInt(req.query.quality)||90))
    if(!meta.pages || meta.pages===1) source.autoOrient()
    const info=await source.webp({lossless:req.query.mode!=='optimized',quality,alphaQuality:100,smartSubsample:true,effort:5}).toFile(dest)
    outputs.set(id,Date.now())
    res.json({id,size:info.size})
  } catch {
    fs.rmSync(dest,{force:true})
    res.status(422).send('Unsupported, damaged or oversized image')
  }
})
app.get('/file/:id',(req,res)=>{
  if(!outputs.has(req.params.id)) return res.sendStatus(404)
  res.type('image/webp').sendFile(path.join(dir,req.params.id))
})
app.use(express.json({limit:'4mb'}))
app.post('/clear',(req,res)=>{
  if(Array.isArray(req.body)) req.body.forEach(discard)
  res.sendStatus(204)
})
app.post('/zip',(req,res)=>{
  if(!Array.isArray(req.body)||!req.body.length||req.body.some(f=>!outputs.has(f?.id)||typeof f.name!=='string'||/[\\/:]/.test(f.name)||!f.name.endsWith('.webp'))) return res.sendStatus(400)
  const zip=new yazl.ZipFile()
  zip.on('error',()=>res.destroy())
  res.attachment('PixelPress.zip')
  zip.outputStream.pipe(res)
  for(const f of req.body) zip.addFile(path.join(dir,f.id),f.name,{compress:false})
  zip.end()
})
app.use((err,req,res,next)=>res.headersSent ? next(err) : res.status(400).send(err.code==='LIMIT_FILE_SIZE'?'File exceeds 256 MB':'Invalid request'))
module.exports=app
if(require.main===module){
  const server=app.listen(0,'127.0.0.1',()=>{
    const url='http://127.0.0.1:'+server.address().port
    console.log('PixelPress is running at '+url+'\nKeep this window open. Press Ctrl+C to stop.')
    if(process.argv.includes('--open')) require('node:child_process').execFile('rundll32.exe',['url.dll,FileProtocolHandler',url])
  })
}

