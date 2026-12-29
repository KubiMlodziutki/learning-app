'use strict'
const $=s=>document.querySelector(s), {shuffle,correct,exam,pick}=engine
const {courses,state,data}=deck.init()
let c,p,all,byId,weights,page='home',current,section,kind='',filter='',query='',status='',limit=40,toastId
const main=$('main'),dlg=$('dialog')
function course(id){
 c=courses.find(x=>x.id===id)||courses[0]
 state.active=c.id
 p=state[c.id]??={answers:{},read:{},history:[],stars:{}}
 all=c.modules.flatMap(m=>m.questions)
 byId=Object.fromEntries(all.map(x=>[x.id,x]))
 weights=p.weights||c.modules.map(m=>m.weight)
 if(p.session?.ids.some(id=>!byId[id]))delete p.session
 if(p.place&&!mod(p.place.id)?.lessons[p.place.i])delete p.place
 kind=filter=query=status=''
}
const mod=id=>c.modules.find(m=>m.id===id)
course(state.active)
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const ico=n=>icons[n]||''
const pct=(n,d)=>d?Math.round(n*100/d):0
const num=n=>String(n).padStart(2,'0')
const idx=m=>c.modules.indexOf(m)
const pill=(m)=>`<span class="icon tone${idx(m)%7}">${ico(m.icon)}</span>`
const done=arr=>arr.filter(q=>p.answers[q.id]?.ok).length
const seen=m=>m.lessons.filter((_,i)=>p.read[m.id+i]).length
const line=(n,d)=>`<div class="bar"><i style="width:${n/d*100}%"></i></div>`
const action=(a,label,cls='btn',value='')=>`<button class="${cls}" data-do="${a}" data-id="${esc(value)}">${label}</button>`
const link=(text,url)=>action('link',esc(text)+ico('external-link'),'link',url)
const nav=[['home','Pulpit','layout-dashboard'],['modules','Moduły','library'],['bank','Bank pytań','list-checks'],['exam','Egzamin próbny','graduation-cap'],['history','Wyniki','chart-no-axes-column'],['settings','Ustawienia','settings']]
function save(){
 const r=deck.save(state)
 if(r!==true)alert('Nie udało się zapisać postępu. '+r)
}
function toast(s){clearTimeout(toastId);$('#toast').textContent=s;$('#toast').className='on';toastId=setTimeout(()=>$('#toast').className='',2400)}
function modal(title,body){
 dlg.innerHTML=`<div class="row"><h2>${esc(title)}</h2>${action('close',ico('x'),'plain')}</div>${body}`
 if(!dlg.open)dlg.showModal()
}
function ask(t,b,a,id=''){modal(t,`<p>${esc(b)}</p><div class="actions">${action('close','Anuluj','btn outline')}${action(a,'Potwierdź','btn',id)}</div>`)}
function side(){
 const active=page==='lesson'?'modules':page==='result'?'history':page
 $('aside').innerHTML=`<div class="brand"><svg viewBox="0 0 34 36" fill="none"><path fill="#8270ff" d="M1 23 17 14 33 23 17 33Z"/><path fill="#b7aaff" stroke="#181925" stroke-width="2.5" d="M0 17 17 7 34 17 17 27Z"/><path fill="#f3f0ff" stroke="#181925" stroke-width="2.5" d="M0 11 17 1 34 11 17 21Z"/></svg>Certdeck</div>
 <div class="navlabel">NAUKA</div>${nav.map(([key,t,i],k)=>(k===5?'<div class="spacer"></div>':'')+action('go',ico(i)+t,'nav '+(key===active?'active':''),key)).join('')}
 <div class="profile"><span>K</span><div><strong>Kuba</strong><small><b></b>Tryb offline</small></div></div>`
}
function go(key){
 page=key;side()
 const t=nav.find(x=>x[0]===key)?.[1]
 main.innerHTML=`<div class="wrap">${t?`<header class="row"><h1>${t}</h1>${action('switch','<i class="dbt">✳</i>'+esc(c.name)+ico('chevron-down'),'course')}</header>`:''}<div id="view"></div></div>`
 $('#view').innerHTML=({home,modules:modulesPage,bank,exam:examPage,settings,history:historyPage,lesson,quiz,result})[key]()
 main.scrollTop=0
 if(key==='bank')list()
 if(key==='quiz')tick()
}
function resumeBtn(){
 return p.session?action('resume',ico('play')+'Wznów sesję','btn white'):action('continue',(p.place?'Kontynuuj naukę':'Rozpocznij naukę')+ico('arrow-right'),'btn white')
}
function home(){
 const n=done(all),bad=all.filter(q=>p.answers[q.id]&&!p.answers[q.id].ok).length
 const per=n===all.length?100:Math.floor(n*100/all.length)
 return `<section class="hero"><div class="eyebrow"><span>CERTYFIKAT</span><em></em>${esc(c.version)}</div>
 <h1>${esc(c.name)}</h1><div class="meta">${ico('book-open')}${c.modules.length} modułów <em></em> ${all.length} pytań <em></em> Próg ${c.pass}%</div>
 ${resumeBtn()}</section>
 <div class="dash"><div><div class="row title"><h2>Moduły kursu</h2>${action('go','Zobacz wszystkie '+ico('arrow-right'),'link','modules')}</div>
 <section class="card rows">${c.modules.map(m=>moduleRow(m)).join('')}</section></div>
 <div class="stack"><section class="card pad"><div class="row"><h2>Twój postęp</h2>${ico('target')}</div>
 <div class="ring" style="--pct:${n/all.length*360}deg"><div><strong>${per}%</strong><small>opanowano</small></div></div>
 ${[['Opanowane',n],['Do powtórki',bad],['Bez odpowiedzi',all.length-n-bad]].map(([t,k],j)=>`<div class="row count"><span><i class="dot d${j}"></i>${t}</span><b>${k}</b></div>`).join('')}</section>
 <section class="card pad quick"><h2>${ico('zap')}Szybki quiz</h2><p>10 pytań z różnych modułów</p>${action('quick','Rozpocznij quiz '+ico('arrow-right'),'btn wide')}</section></div></div>`
}
function moduleRow(m,full=false){
 let n=done(m.questions)
 return `<div class="module">${action('open',pill(m)+`<div class="grow"><small>MODUŁ ${num(idx(m)+1)}</small><b>${esc(m.title)}</b>${full?`<small>${seen(m)} z ${m.lessons.length} lekcji przeczytanych · ${weights[idx(m)]}% treningu</small>`:''}</div><div class="meter"><span>${n} / ${m.questions.length} pytań</span>${line(n,m.questions.length)}</div>`+(full?'':ico('chevron-right')),'modulebtn',m.id)}${full?action('choose','Quiz '+ico('play'),'btn soft',m.id):''}</div>`
}
function pending(){
 let s=p.session
 return s?`<div class="notice row"><div>${esc(s.title)} · ${Object.keys(s.answers).length} / ${s.ids.length} odpowiedzi</div>${action('resume','Wznów sesję')}</div>`:''
}
function modulesPage(){
 return pending()+`<section class="card rows">${c.modules.map(m=>moduleRow(m,true)).join('')}</section>`
}
function lesson(){
 const m=current,l=m.lessons[section]
 return `<div class="row title">${action('go',ico('arrow-left')+'Moduły','link','modules')}${action('choose',ico('play')+'Quiz z modułu','btn',m.id)}</div>
 <div class="reading"><section class="card pad toc"><small>MODUŁ ${num(idx(m)+1)}</small><h2>${esc(m.title)}</h2>${line(seen(m),m.lessons.length)}
 ${m.lessons.map((x,i)=>action('lesson',ico(p.read[m.id+i]?'circle-check':'circle-dashed')+esc(x.title),'tocitem '+(i===section?'selected':''),i)).join('')}
 <hr><small>MATERIAŁY ŹRÓDŁOWE</small>${m.links.map(([t,url])=>link(t,url)).join('')}</section>
 <article class="card"><small>LEKCJA ${section+1} Z ${m.lessons.length}</small><h1>${esc(l.title)}</h1>${marked.parse(l.body)}
 <hr><div class="row">${action('toggleRead',ico('check')+(p.read[m.id+section]?'Przeczytano ✓':'Oznacz jako przeczytaną'),'link')}${action('nextLesson',(section===m.lessons.length-1?'Przejdź do quizu':'Dalej')+ico('arrow-right'))}</div></article></div>`
}
function read(m,i){current=m;section=i;p.place={id:m.id,i};save();go('lesson')}
function choose(m){
 const left=m.questions.filter(q=>!p.answers[q.id]?.ok).length
 modal(m.title,`<p>Wybierz zakres. W pytaniach wielokrotnego wyboru ocena pojawi się po zaznaczeniu wskazanej liczby opcji.</p><div class="stack">${[10,20,'all','left'].map((k,i)=>k==='left'&&!left?'':action('moduleQuiz',['10 losowych pytań','20 losowych pytań','Cały moduł · '+m.questions.length,'Nieopanowane · '+left][i],'btn '+(i?'soft':''),m.id+':'+k)).join('')}</div>`)
}
function bank(){
 return `<section class="card pad"><div class="tools"><label>${ico('search')}<input id="q" placeholder="Szukaj w pytaniach i odpowiedziach…" value="${esc(query)}"></label><select id="mod"><option value="">Wszystkie moduły</option>${c.modules.map(m=>`<option value="${m.id}" ${filter===m.id?'selected':''}>${esc(m.title)}</option>`).join('')}</select><select id="kind">${['Każdy typ','Pytania autorskie','Warianty ćwiczeń','Wielokrotny wybór'].map((t,i)=>`<option value="${i}" ${+kind===i?'selected':''}>${t}</option>`).join('')}</select></div>
 <div class="row flex"><div class="tabs">${['Wszystkie','Opanowane','Nieopanowane','Błędne','Zapisane'].map((t,i)=>action('status',t,'tab '+(+status===i?'selected':''),i)).join('')}</div>${action('filtered',ico('play')+'Ćwicz wybór','btn')}</div>
 <div id="items"></div></section>`
}
function filtered(){
 return all.filter(q=>[true,!q.id.includes('-lab'),q.id.includes('-lab'),q.key.length>1][+kind]&&(!filter||filter===q.mid)&&[true,p.answers[q.id]?.ok,!p.answers[q.id]?.ok,p.answers[q.id]&&!p.answers[q.id].ok,p.stars[q.id]][+status]&&[q.id,q.prompt,...q.choices].join(' ').toLowerCase().includes(query.trim().toLowerCase()))
}
function star(q){return action('star',ico(p.stars[q.id]?'bookmark-check':'bookmark'),'plain '+(p.stars[q.id]?'violet':''),q.id)}
function list(){
 const arr=filtered()
 $('#items').innerHTML=`<p>${arr.length} z ${all.length} pytań · Kliknij pytanie, aby je przećwiczyć. Kliknij status, aby go zmienić.</p>`+arr.slice(0,limit).map(q=>{
 const a=p.answers[q.id]
 return `<div class="item">${star(q)}${action('one',`<small>${esc(mod(q.mid).title)} · ${esc(q.id)}</small>`+esc(q.prompt),'question',q.id)}${action('master',a?.ok?'Opanowane':a?'Do powtórki':'Nieopanowane','tag '+(a?.ok?'good':a?'bad':''),q.id)}</div>`
 }).join('')+(arr.length>limit?action('more','Pokaż więcej','btn soft wide'):'')
}
function examPage(){
 return pending()+`<div class="twocol">${[[100,0,'Trening rozszerzony'],[c.size,c.minutes,'Symulacja egzaminu']].map(([n,min,t],k)=>`<section class="card pad"><span class="icon tone${k}">${ico(k?'timer':'graduation-cap')}</span><h2>${t}</h2><h1>${n} pytań</h1><p>${min?min+' min · sprawdzenie na końcu':'Bez limitu czasu · ocena od razu'}</p>${action('exam',k?'Uruchom symulację':'Rozpocznij trening','btn '+(k?'soft':''),min)}</section>`).join('')}</div>
 <section class="card pad"><div class="row"><h2>Proporcje pytań</h2>${action('go','Zmień wagi','link','settings')}</div><p>${esc(c.notes)}</p>${c.modules.map((m,i)=>`<div class="row weight"><span>${esc(m.title)}</span><b>${weights[i]}%</b></div>`).join('')}<hr>${link('Strona egzaminu',c.url)} ${link('Study Guide',c.guide)}</section>
 ${c.sample? `<section class="card pad gap"><h2>Przykłady z przewodnika</h2><p>Oryginalne przykłady dbt Labs znajdziesz w przewodniku od strony 8. Poniższy zestaw to 10 autorskich pytań na te same tematy. Bank nie zawiera zweryfikowanej kopii zadań z właściwego egzaminu.</p><div class="row">${link('Otwórz przykłady dbt Labs',c.guide+'#page=8')}${action('sample','Ćwicz 10 tematów')}</div></section>`:''}`
}
function settings(){
 return `<section class="card pad"><h2>Wagi treningowe</h2><p>Szacunkowy udział modułów w obu trybach egzaminu. Ustaw łącznie 100%.</p>${c.modules.map((m,i)=>`<label class="row weight">${esc(m.title)}<span><input type="number" min="1" max="100" value="${weights[i]}"> %</span></label>`).join('')}<div class="actions">${action('default','Przywróć domyślne','link')}${action('weights','Zapisz wagi')}</div></section>
 <section class="card pad gap"><h2>Dane na tym komputerze</h2><p>Postęp zapisuje się po każdej odpowiedzi w pliku <code>${esc(data)}</code>. Reset dotyczy tylko kursu ${esc(c.name)}.</p>
 <div class="row">${action('wipe','Wyzeruj opanowanie pytań','btn outline')}${action('erase','Usuń cały postęp','btn danger')}</div></section>`
}
let proposal
function start(arr,title,min=0){
 if(!arr.length)return toast('Brak pytań dla tych filtrów')
 proposal=()=>{
 const ids=arr.map(q=>q.id)
 p.session={title,ids,orders:ids.map(()=>shuffle([0,1,2,3])),answers:{},i:0,sel:[],end:min?Date.now()+min*60000:0}
 save();go('quiz')
 }
 if(p.session) ask('Zastąpić bieżącą sesję?','Zaliczone pytania treningowe pozostaną w banku. Niedokończona sesja zostanie zamknięta.','replace')
 else proposal()
}
function answer(q,a){p.answers[q.id]={ok:correct(q,a)}}
function choices(q,order,sel,locked){
 return order.map((k,i)=>action('option',`<b>${'ABCD'[i]}</b><span>${esc(q.choices[k])}</span>`+(locked&&q.key.includes(k)?ico('circle-check'):sel.includes(k)?ico(locked?'circle-x':'check'):''),'option '+(locked?(q.key.includes(k)?'good':sel.includes(k)?'bad':'locked'):sel.includes(k)?'chosen':''),k)).join('')
}
function feedback(q,a){
 let ok=correct(q,a)
 return `<div class="feedback ${ok?'good':'bad'}"><b>${ok?'Dobrze!':a?.length?'Błędna odpowiedź':'Brak odpowiedzi'}</b><div>${esc(q.why)}</div></div>`
}
function quiz(){
 let s=p.session,i=s.i,q=byId[s.ids[i]],a=s.answers[q.id],locked=!s.end&&!!a
 return `<div class="quiz"><div class="row"><div>${action('go',ico('arrow-left')+'Wróć do pulpitu','link','home')}</div><b id="timer">${s.end?'':'Trening'}</b>${action('stop','Zakończ','btn outline')}</div>
 <div class="row title"><h2>${esc(s.title)}</h2><b>${i+1} / ${s.ids.length}</b></div>${line(i+1,s.ids.length)}
 <section class="card pad gap"><div class="row"><small>${esc(mod(q.mid).title)}</small>${star(q)}</div><h2 lang="en" class="prompt">${esc(q.prompt)}</h2><p>Choose ${q.key.length===1?'one answer':q.key.length+' answers'}.</p>
 ${choices(q,s.orders[i],a||s.sel,locked)}${locked?feedback(q,a):''}
 <div class="row foot">${i?action('prev',ico('arrow-left')+'Wstecz','btn outline'):'<span></span>'}
 ${s.end||locked?action('next',(i===s.ids.length-1?'Zobacz wynik':'Dalej')+ico('arrow-right')):`<small>Wybrano ${s.sel.length} / ${q.key.length}</small>`}</div></section>
 ${s.end?`<section class="card pad gap"><b>Odpowiedzi · ${Object.keys(s.answers).length} / ${s.ids.length}</b><div class="nums">${s.ids.map((id,j)=>action('jump',j+1,'tab '+(s.answers[id]?'selected ':'')+(i===j?'here':''),j)).join('')}</div></section>`:''}</div>`
}
function tick(){
 const s=p.session
 if(!s?.end)return
 const sec=Math.ceil((s.end-Date.now())/1000)
 if(sec<=0){dlg.close();finish();toast('Czas minął. Wynik został zapisany.')}
 else if($('#timer'))$('#timer').textContent=num(Math.floor(sec/60))+':'+num(sec%60)
}
setInterval(tick,1000)
function move(i){
 const s=p.session;s.i=i;s.sel=s.answers[s.ids[i]]||[];save();go('quiz')
}
function respond(k){
 let s=p.session,q=byId[s.ids[s.i]]
 if(s.end&&Date.now()>=s.end)return tick()
 if(s.answers[q.id]&&!s.end)return
 if(s.sel.includes(k))s.sel=s.sel.filter(x=>x!==k)
 else if(s.sel.length===q.key.length)s.sel=[k]
 else s.sel=[...s.sel,k]
 if(s.sel.length===q.key.length){
   s.answers[q.id]=s.sel
   if(!s.end)answer(q,s.sel)
 }else delete s.answers[q.id]
 save();$('#view').innerHTML=quiz();tick()
 if($('.feedback'))$('.foot').scrollIntoView({block:'nearest'})
}
let record
function stop(){
 const s=p.session
 if(!s.end&&s.ids.length===Object.keys(s.answers).length)return finish()
 const blank=s.ids.length-Object.keys(s.answers).length
 ask('Zakończyć sesję?',s.end?'Pytania bez odpowiedzi ('+blank+') otrzymają 0 punktów.':'Wynik obejmie tylko udzielone odpowiedzi. Aby wznowić później, wróć do pulpitu.','finish')
}
function finish(){
 const s=p.session,ids=s.ids.filter(id=>s.end||s.answers[id])
 if(s.end)for(const id of ids)if(s.answers[id])answer(byId[id],s.answers[id])
 delete p.session
 if(!ids.length){save();return go('home')}
 record={ids,title:s.title,date:Date.now(),answers:s.answers,score:ids.filter(id=>correct(byId[id],s.answers[id])).length,timed:!!s.end}
 p.history.unshift(record);save();go('result')
}
function historyPage(){
 return pending()+`<section class="card pad"><h2>Historia sesji</h2>${p.history.map((r,i)=>action('record',`<div><b>${esc(r.title)}</b><small>${new Date(r.date).toLocaleString('pl-PL')}</small></div><b>${r.score} / ${r.ids.length} · ${pct(r.score,r.ids.length)}%</b>`,'hist row',i)).join('')||'<p>Tutaj znajdziesz wyniki ukończonych quizów i egzaminów.</p>'+action('go','Wybierz moduł','btn','modules')}</section>`
}
const missed=()=>record.ids.map(id=>byId[id]).filter(q=>q&&!correct(q,record.answers[q.id]))
function result(){
 const r=record,bad=missed()
 return `<div class="quiz">${action('go',ico('arrow-left')+'Historia','link','history')}<section class="card pad gap"><h2>${esc(r.title)}</h2>
 <h1>${pct(r.score,r.ids.length)}% · ${r.score} / ${r.ids.length}</h1>
 ${r.timed?`<p>${r.score/r.ids.length*100>=c.pass?'Próg osiągnięty':'Poniżej progu'} (${c.pass}%)</p>`:''}
 ${c.modules.map(m=>{const qs=r.ids.map(id=>byId[id]).filter(q=>q?.mid===m.id);return qs.length?`<div class="row weight">${esc(m.title)}<b>${qs.filter(q=>correct(q,r.answers[q.id])).length} / ${qs.length}</b></div>`:''}).join('')}
 <div class="actions">${bad.length?action('mistakes',ico('rotate-ccw')+'Powtórz błędy · '+bad.length):action('go','Wróć do modułów','btn','modules')}</div></section>
 <h2>Omówienie odpowiedzi</h2>${r.ids.map((id,i)=>{const q=byId[id];if(!q)return '';const a=r.answers[id]||[]
 return `<details class="card pad"><summary><span class="${correct(q,a)?'yes':'no'}">${correct(q,a)?'✓':'✗'} ${i+1}.</span> ${esc(q.prompt)}</summary><p>Twój wybór · ${esc(a.map(k=>q.choices[k]).join(' / ')||'—')}</p><b>Poprawnie · ${esc(q.key.map(k=>q.choices[k]).join(' / '))}</b>${feedback(q,a)}${action('explain','Otwórz lekcję '+ico('arrow-right'),'link',id)}</details>`}).join('')}</div>`
}
document.addEventListener('click',e=>{
 const b=e.target.closest('button[data-do]');if(!b)return
 const a=b.dataset.do,v=b.dataset.id,m=mod(v),q=byId[v],s=p.session
 if(dlg.contains(b))dlg.close()
 switch(a){
 case 'go':go(v);break
 case 'link':deck.link(v);break
 case 'switch':modal('Twoje kursy',courses.map(x=>action('course',esc(x.name)+' · '+esc(x.version)+(x===c?ico('check'):''),'btn soft wide',x.id)).join(''));break
 case 'course':course(v);save();go('home');break
 case 'continue':read(mod(p.place?.id)||c.modules[0],p.place?.i||0);break
 case 'open':read(m,p.place?.id===v?p.place.i:0);break
 case 'lesson':read(current,+v);break
 case 'explain':read(mod(q.mid),q.lesson);break
 case 'toggleRead':p.read[current.id+section]=!p.read[current.id+section];save();{const y=main.scrollTop;go('lesson');main.scrollTop=y}break
 case 'nextLesson':p.read[current.id+section]=true;save();if(section+1<current.lessons.length)read(current,section+1);else choose(current);break
 case 'choose':choose(m);break
 case 'moduleQuiz':{let [id,n]=v.split(':'),mm=mod(id),arr=mm.questions;if(n==='left')arr=arr.filter(x=>!p.answers[x.id]?.ok);start(pick(arr,+n||arr.length,p.answers),mm.title)}break
 case 'sample':start(c.sample.map(id=>byId[id]),'Tematy z przewodnika');break
 case 'quick':start(pick(all,10,p.answers),'Szybki quiz');break
 case 'exam':start(exam(c,+v?c.size:100,weights),+v?'Symulacja egzaminu':'Trening rozszerzony',+v);break
 case 'replace':proposal();break
 case 'resume':go('quiz');break
 case 'star':p.stars[v]=!p.stars[v];save();if(page==='bank')list();else b.outerHTML=star(q);break
 case 'status':status=v;limit=40;go('bank');break
 case 'more':limit+=40;list();break
 case 'master':if(p.answers[v]?.ok)delete p.answers[v];else p.answers[v]={ok:true};save();list();break
 case 'one':start([q],'Bank pytań');break
 case 'filtered':start(pick(filtered(),all.length,p.answers),'Wybrane pytania');break
 case 'option':respond(+v);break
 case 'next':if(s.i+1<s.ids.length)move(s.i+1);else stop();break
 case 'prev':move(s.i-1);break
 case 'jump':move(+v);break
 case 'stop':stop();break
 case 'finish':finish();break
 case 'record':record=p.history[+v];go('result');break
 case 'mistakes':start(shuffle(missed()),'Powtórka błędów');break
 case 'default':delete p.weights;weights=c.modules.map(m=>m.weight);save();go('settings');break
 case 'weights':{
 const vals=Array.from(document.querySelectorAll('input[type=number]'),el=>+el.value)
 if(vals.reduce((a,b)=>a+b,0)!==100||vals.some((k,i)=>!Number.isInteger(k)||k<1||k>c.modules[i].questions.length))return toast('Ustaw całkowite wagi od 1 do liczby pytań w dziale. Suma musi wynosić 100%.')
 p.weights=weights=vals;save();toast('Zapisano wagi');break}
 case 'wipe':ask('Wyzerować opanowanie?','Wszystkie pytania wrócą do puli bez odpowiedzi. Zachowasz historię, zapisane pytania i przeczytane lekcje.','reset');break
 case 'erase':ask('Usunąć postęp kursu?','Usuniesz też historię sesji, bieżący quiz, zakładki, wagi i postęp w lekcjach. Tej zmiany nie można cofnąć.','reset','full');break
 case 'reset':if(v){delete state[c.id];course(c.id)}else p.answers={};save();go('home');toast('Postęp wyzerowany');break
 }
})
document.addEventListener('input',e=>{
 if(e.target.id==='q')query=e.target.value
 else if(e.target.id==='mod')filter=e.target.value
 else if(e.target.id==='kind')kind=e.target.value
 else return
 limit=40;list()
})
document.addEventListener('keydown',e=>{
 if(dlg.open||page!=='quiz'||e.ctrlKey||e.altKey||e.repeat)return
 let i='abcd'.indexOf(e.key.toLowerCase())
 if(i>=0)respond(p.session.orders[p.session.i][i])
 if(e.key==='ArrowRight')$('[data-do=next]')?.click()
 if(e.key==='ArrowLeft')$('[data-do=prev]')?.click()
})
go('home')
tick()
