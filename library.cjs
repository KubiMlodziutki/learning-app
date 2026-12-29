const fs=require('node:fs'),path=require('node:path')
function readCourses(root){
 return fs.readdirSync(root,{withFileTypes:true}).filter(x=>x.isDirectory()&&fs.existsSync(path.join(root,x.name,'course.json'))).map(x=>{
 const dir=path.join(root,x.name),read=name=>fs.readFileSync(path.join(dir,name),'utf8').trim()
 const course=JSON.parse(read('course.json'))
 course.id=x.name
 for(const m of course.modules){
   m.lessons=read(m.id+'.md').split(/^## /m).filter(Boolean).map(section=>{
    const [title,...lines]=section.trim().split(/\r?\n/)
    return {title,body:lines.join('\n').trim()}
   })
   m.questions=read(m.id+'.txt').split(/\r?\n/).filter(Boolean).map(line=>{
     const [code,prompt,...rest]=line.split('|').map(s=>s.trim())
     if(rest.length!==5) throw Error(m.id+' '+line)
     const [slug,lesson,count]=code.split('.'),key=Array.from({length:Number(count||1)},(_,i)=>i)
     return {id:m.id+'-'+slug,lesson:+lesson-1,prompt:prompt.replaceAll('~','\n'),choices:rest.slice(0,4),key,why:rest[4],family:slug,mid:m.id}
   })
 }
 if(fs.existsSync(path.join(dir,'practice.json'))){
   for(const item of JSON.parse(read('practice.json')))course.modules.find(m=>m.id===item.mid).questions.push(item)
 }
 return course
 })
}
module.exports=readCourses
