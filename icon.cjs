const {crc32,deflateSync}=require('node:zlib'),fs=require('node:fs')
const word=x=>{const b=Buffer.alloc(4);b.writeUInt32BE(x);return b}
function chunk(t,data){
 const b=Buffer.concat([Buffer.from(t),data])
 return Buffer.concat([word(data.length),b,word(crc32(b))])
}
const rows=Buffer.alloc(256*1025)
for(let y=0;y<256;y++)for(let x=0;x<256;x++){
 const d=Math.abs(x-128),r=Math.hypot(Math.max(0,d-70),Math.max(0,Math.abs(y-128)-70))
 let col=r<55?[101,77,235,255]:[0,0,0,0]
 for(let j=2;j>=0;j--){
   const diamond=d*.55+Math.abs(y-83-j*44)
   if(diamond<57)col=[101,77,235,255]
   if(diamond<46)col=[255-j*40,255-j*46,255,255]
 }
 rows.set(col,y*1025+1+x*4)
}
const png=Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',Buffer.concat([word(256),word(256),Buffer.from([8,6,0,0,0])])),chunk('IDAT',deflateSync(rows)),chunk('IEND',Buffer.alloc(0))])
fs.writeFileSync('assets/icon.png',png)
const header=Buffer.from('00000100010000000000010020000000000016000000','hex')
header.writeUInt32LE(png.length,14)
fs.writeFileSync('assets/icon.ico',Buffer.concat([header,png]))
