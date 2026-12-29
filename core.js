(function(){
function shuffle(a){
 a=[...a]
 for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}
 return a
}
function quotas(total,weights){
 const sum=weights.reduce((a,b)=>a+b,0)
 const exact=weights.map(w=>total*w/sum), q=exact.map(Math.floor)
 const order=shuffle(q.map((_,i)=>i)).sort((a,b)=>(exact[b]-q[b])-(exact[a]-q[a]))
 for(let i=0,k=total-q.reduce((a,b)=>a+b,0);i<k;i++) q[order[i]]++
 return q
}
const correct=(q,ids)=>ids?.length===q.key.length&&q.key.every(i=>ids.includes(i))
function pick(pool,n,progress={}){
 // Exhaust unseen and missed items before revisiting mastered items.
 if(pool.some(q=>progress[q.id]?.ok)){
   const remaining=pool.filter(q=>!progress[q.id]?.ok)
   const result=pick(remaining,n)
   return result.length<n?result.concat(pick(pool.filter(q=>progress[q.id]?.ok),n-result.length)):result
 }
 const groups=new Map()
 for(const q of shuffle(pool)){
   const group=q.mid+'/'+q.family
   if(!groups.has(group)) groups.set(group,[])
   groups.get(group).push(q)
 }
 const out=[]
 // Draw at most one variant from each family per pass.
 while(groups.size&&out.length<n){
   for(const [k,a] of shuffle(groups)){
     out.push(a.pop())
     if(!a.length)groups.delete(k)
     if(out.length===n)break
   }
 }
 return out
}
function exam(course,n,weights){
 const counts=quotas(n,weights)
 return shuffle(course.modules.flatMap((m,i)=>pick(m.questions,counts[i])))
}
const api={shuffle,quotas,correct,pick,exam}
if(typeof module!=='undefined')module.exports=api
else window.engine=api
})()
