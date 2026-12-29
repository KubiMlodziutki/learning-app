const assert=require('node:assert/strict')
const courses=require('../library.cjs')('courses'),{exam,correct,shuffle}=require('../core.js')
for(const course of courses){
 const ms=course.modules,weights=ms.map(m=>m.weight),all=ms.flatMap(m=>m.questions)
 console.log(course.name,all.length,'questions',all.filter(q=>q.key.length>1).length,'multiple choice',ms.reduce((n,m)=>n+m.lessons.length,0),'lessons')
 assert.equal(weights.reduce((a,b)=>a+b),100)
 for(const key of ['id','prompt'])assert.equal(new Set(all.map(q=>q[key])).size,all.length,key)
 for(const m of ms){
  console.log(m.id,m.questions.length)
  if(course.sample)assert.ok(course.sample.every(id=>all.some(q=>q.id===id)))
  const mastered=m.questions.slice(1).map(q=>[q.id,{ok:true}])
  assert.equal(require('../core.js').pick(m.questions,1,Object.fromEntries(mastered))[0].id,m.questions[0].id)
  assert.ok(m.lessons.length&&m.questions.length>=m.weight)
  for(const l of m.lessons){
   assert.ok(l.title&&l.body.length>250,l.title)
   assert.equal((l.body.match(/^```/gm)||[]).length%2,0)
  }
  for(const q of m.questions){
   assert.ok(m.lessons[q.lesson]&&q.prompt&&q.why&&q.choices.every(Boolean),q.id)
   assert.equal(q.choices.length,4)
   assert.equal(new Set(q.choices.map(t=>t.toLowerCase().trim())).size,4,q.id)
   assert.ok(q.key.length>=1&&q.key.length<4&&q.key.every(i=>i>=0&&i<4))
   assert.ok(correct(q,shuffle(q.key)))
   assert.ok(!correct(q,q.key.slice(1)))
   assert.ok(!correct(q,[...q.key,3]))
  }
 }
 for(const n of [100,course.size]){
  const serials=new Set()
  for(let trial=0;trial<250;trial++){
   const questions=exam(course,n,weights)
   assert.equal(new Set(questions.map(q=>q.id)).size,n)
   serials.add(questions.map(q=>q.id).join('/'))
   ms.forEach((m,k)=>{
    const from=questions.filter(q=>q.mid===m.id)
    assert.ok(Math.abs(from.length-n*m.weight/100)<1)
    if(new Set(m.questions.map(q=>q.family)).size>=from.length)assert.equal(new Set(from.map(q=>q.family)).size,from.length)
   })
  }
  assert.equal(serials.size,250)
 }
}
console.log('VALIDATION PASS')
