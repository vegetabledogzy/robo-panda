// Optional release step with sharp 0.34.5. Keep upstream JPEGs for source
// attribution and fallback. Keep the dense PCB colour map at 1k and its auxiliary maps at 512.
const sharp=require('sharp')
const {readdirSync,statSync}=require('node:fs')
const {join}=require('node:path')
const dir=join(__dirname,'textures')
async function build(){
 let original=0,packed=0
 for(const file of readdirSync(dir).filter(n=>n.endsWith('.jpg')).sort()){
  const src=join(dir,file),dst=src.replace(/\.jpg$/,'.webp')
  const {width,height}=await sharp(src).metadata()
  const board=file.startsWith('board_'),size=board&&!file.includes('diff')?512:width
  const info=await sharp(src).resize(size).webp({quality:board?(size===512?81:88):file.includes('nor_gl')?90:file.includes('_arm')?88:86,effort:5,smartSubsample:true}).toFile(dst)
  if(info.width!==size||info.height!==Math.round(size*height/width))throw Error('Size mismatch '+file)
  original+=statSync(src).size;packed+=info.size
  console.log(file,info.width,info.height,statSync(src).size,info.size)
 }
 console.log(original,'bytes of source maps →',packed,'bytes for delivery')
}
build().catch(e=>{console.error(e);process.exitCode=1})
