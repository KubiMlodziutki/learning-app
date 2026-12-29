function practice(){
const out=[], used=new Set()
function pack(mid,target,templates){
 const offsets=templates.map(()=>0)
 let n=0
 while(n<target)for(let k=0;k<templates.length&&n<target;k++){
  const i=offsets[k]++,family=mid+'-lab'+(k+1)
  if(i>=100)throw Error('not enough distinct prompts '+family)
  const [lesson,prompt,answer,distractors,why]=templates[k](i)
  if(used.has(prompt))continue
  const good=[answer].flat().map(String)
  const choices=[...new Set([...good,...distractors.map(String)])].slice(0,4)
  if(choices.length<4)throw Error(prompt+' '+choices.join(','))
  used.add(prompt)
  out.push({id:family+'-'+(i+1),mid,family,lesson:lesson-1,prompt,key:good.map((_,j)=>j),choices,why})
  n++
 }
}
const range=n=>Array.from({length:n},(_,i)=>i)
const at=(s,i)=>s.split(' ')[i%s.split(' ').length]
const fmt=a=>[...new Set(a)].sort().join(', ')||'None'
const nums=(a,...near)=>[...new Set([...near,a+1,a-1,a+2,a+3,a+4])].filter(x=>x>=0)
const opts=(a)=>range(1<<a.length).map(mask=>fmt(a.filter((_,k)=>mask&(1<<k))))

const graph=i=>{
 const names=['A','B','C','D','E','F']
 const edges=[[0,1],[1,2],[2,3],[4,2],[3,5],...[[],[[4,1]],[[0,4]],[[4,5]],[[1,5]],[[0,3]],[[1,4]],[[0,5],[4,3]]][i%8]]
 const desc=(arr,up,depth=9)=>{
  let seen=[...arr]
  for(let n=0;n<depth;n++)seen=[...new Set([...seen,...edges.filter(e=>seen.includes(e[+up])).map(e=>e[1-(+up)])])]
  return seen
 }
 const render=a=>fmt(a.map(x=>names[x]))
 return {txt:edges.map(([a,b])=>names[a]+' → '+names[b]).join(', '),names,desc,render}
}
const graphQuestion=mode=>i=>{
 const {txt,names,desc,render}=graph(i)
 const start=(Math.floor(i/8)+(mode===1?2:1))%5, a=[start],name=names[start]
 const sets=[desc(a,false),desc(a,true),desc(a,false,1),desc(a,true,1),desc(desc(a,false),true),[...desc(a,true),...desc(a,false)],desc(a,true,2),desc(a,false,2)]
 const op=[name+'+','+'+name,name+'+1','1+'+name,'@'+name,'+'+name+'+','2+'+name,name+'+2']
 const j=[ [0,2,7],[1,3,6],[4,5] ][mode][i%[3,3,2][mode]]
 const answer=render(sets[j])
 return [5,`Model graph: ${txt}.\nWhich models does dbt ls -s ${op[j]} --resource-type model select?`,answer,[...sets.map(render),...opts(names)],`Zacznij od ${name}. ${['Plus z prawej dodaje potomków, liczba ogranicza głębokość.','Plus z lewej dodaje przodków do wskazanej głębokości lub wszystkich przy braku liczby.',j===4?'@ dołącza potomków i wymaganych przez nich przodków.':'Plusy po obu stronach dodają przodków i potomków punktu startu.'][mode]} Wynik to ${answer}.`]
}
pack('models',253,[
 graphQuestion(0),graphQuestion(1),graphQuestion(2),
 i=>{
  const a=['A','B','C','D','E'],b=a.filter((_,k)=>(i+2*k)%5<3),d=a.filter((_,k)=>(Math.floor(i/5)+k)%5<3),j=i%3
  const result=fmt([b.filter(x=>d.includes(x)),[...b,...d],b.filter(x=>!d.includes(x))][j])
  return [5,`The daily tag covers ${fmt(b)}. The pii tag covers ${fmt(d)}. No other nodes are tagged.\nWhich models match --select ${['tag:daily,tag:pii','"tag:daily tag:pii"','tag:daily --exclude tag:pii'][j]}?`,result,[fmt(b),fmt(d),fmt(a),...opts(a)],`${['Przecinek zachowuje wspólne elementy','Spacja łączy zbiory','exclude odejmuje drugi zbiór od pierwszego'][j]}. Wynik to ${result}.`]
 },
 i=>{
  const n=20+i*3, cmp=i%2?'>':'>=',delta=i%4,rows=[n-4,n-2,n-1,n,n+2],keep=rows.filter(x=>cmp==='>'?x>n-delta:x>=n-delta)
  return [6,`The maximum seq in {{ this }} is ${n}. Input seq values are ${rows.join(', ')}.\nWhich rows survive WHERE seq ${cmp} (SELECT max(seq) FROM {{ this }}) - ${delta}?`,fmt(keep),range(5).map(j=>fmt(rows.slice(j))),`Granica wynosi ${n-delta}. Operator ${cmp} ${cmp==='>'?'wyklucza':'obejmuje'} samą granicę. Pozostają ${fmt(keep)}.`]
 },
 i=>{
  const old=12+i,changed=i%5+1,fresh=i%4+2,mode=i%2?'merge':'append',n=old+fresh+(mode==='append'?changed:0)
  return [7,`An incremental ${mode} starts with ${old} rows. A single batch contains ${changed} existing IDs with corrections and ${fresh} new IDs. IDs are distinct within the batch. ${mode==='merge'?'Merge matches on ID.':'No input filter is applied.'} How many rows remain?`,n,nums(n,old,old+changed+fresh,old+fresh,changed+fresh),`${mode==='merge'?'Scalanie aktualizuje dopasowane wiersze. Dodaj tylko nowe ID.':'Dopisanie zachowuje poprzednie rekordy i dodaje również korekty.'} Wynik to ${n}.`]
 },
 i=>{
  const n=i+2,counts=[i%4,1+(i%3),2+(i%4)],left=i%2===0,arr=counts.map(x=>left?Math.max(1,x):x),total=arr.reduce((s,k,j)=>s+(n+j)*k,0)
  return [2,`Orders have totals ${n}, ${n+1}, ${n+2} respectively and ${counts.join(', ')} matching payment rows. A ${left?'LEFT':'INNER'} JOIN starts from orders. What is sum(orders.total) after the join?`,total,nums(total,3*n+3,total+n,total-n),`Liczba powtórzeń każdego zamówienia to ${arr.join(', ')}. ${left?'LEFT zachowuje także wiersz bez dopasowania.':'INNER pomija brak dopasowań.'} Suma po połączeniu wynosi ${total}.`]
 },
 i=>{
  const list=['basic','basic','plus','gold','gold','plus'],flags=[1,2,2,2,3,4],a=range(5).map(j=>(i+1)>>j&1),check=i%3,rows=list.map((_,j)=>[list[(j+i)%6],flags[(j*2+i)%6]]).filter((_,j)=>j===0||a[j-1])
  const keep=rows.filter((r,j)=>!j||r.some((v,k)=>(check===2||check===k)&&v!==rows[j-1][k])).length
  return [8,`For one key, a check snapshot observes these (plan, region) pairs in order:\n${rows.map(r=>'('+r.join(', ')+')').join(' → ')}.\nWith check_cols: [${['plan','region','plan, region'][check]}], how many versions exist including the initial row?`,keep,nums(keep,rows.length,1,2,3),`Policz pierwszy stan i każdą kolejną zmianę obserwowanych pól względem poprzedniego pomiaru. Liczba wersji wynosi ${keep}.`]
 },
 i=>{
  const d=3+i,e=d+5,k=[d-1,d,d+2,e,e+1][i%5],v=k<d?'Bronze':k<e?'Silver':'Gold'
  return [8,`A customer's January snapshot history starts on day 1 (Bronze), changes at midnight on day ${d} (Silver) and at midnight on day ${e} (Gold). Which plan applies at 00:00 on day ${k} with half-open intervals?`,v,['Bronze','Silver','Gold','Two plans match'],`Początek przedziału wchodzi do nowej wersji. Koniec poprzedniej jest wyłączny. Dzień ${k} należy do ${v}.`]
 },
 i=>{
  const start=1+i,end=start+2+i%7,h=i%3===0,n=(end-start)*(h?24:1)
  return [7,`A microbatch backfill has explicit UTC bounds March ${start} 00:00 inclusive to March ${end} 00:00 exclusive. With batch_size='${h?'hour':'day'}', how many complete event-time batches are in the requested interval?`,n,nums(n,end-start+1,n+(h?24:1),n-(h?24:1)),`Długość przedziału to ${end-start} dni. ${h?'Każdy dzień zawiera tu 24 godziny.':'Przetwarzasz po jednej partii dziennie.'} Razem ${n}.`]
 },
 i=>{
  const a=at('analysts sales ops audit',i),b=at('finance growth crm bi legal',Math.floor(i/2)),add=i%2
  return [4,`Inherited grants: {select: [${a}]}. A model sets grants: {${add?'+':''}select: [${b}]} in its config. Which roles are listed for SELECT after inheritance?`,fmt(add?[a,b]:[b]),opts([a,b]),`${add?'Prefiks + przy przywileju rozszerza listę ról.':'Zwykły klucz select zastępuje wcześniejszą listę.'} Ostatecznie ${fmt(add?[a,b]:[b])}.`]
 },
 i=>{
  const a=at('dev ci qa sandbox',i),b=at('core marts staging export rollups',Math.floor(i/4)),alias=at('revenue people payments',i),s=a+'_'+b+'.'+alias
  return [4,`target.schema is ${a}. Model fct_data has +schema: ${b} in its folder and alias: ${alias}. With default schema generation, which schema.identifier is built?`,s,[b+'.'+alias,a+'.'+alias,a+'_'+b+'.fct_data',b+'.fct_data'],`Połącz schemat celu i własną nazwę podkreśleniem. Użyj aliasu zamiast nazwy pliku. Powstaje ${s}.`]
 },
 i=>{
  const types=['table','view','incremental','ephemeral'],vals=[types[i%4],i%3?types[(i+1)%4]:null,i%4>=2?types[(i+2)%4]:null,i%5===0?types[(i+3)%4]:null]
  return [4,`A SQL model inherits these materialized settings (dash means absent).\nProject: ${vals[0]}, folder: ${vals[1]||'-'}, model YAML: ${vals[2]||'-'}, SQL config(): ${vals[3]||'-'}.\nWhich materialization wins?`,vals.filter(Boolean).at(-1),types,`Idź od projektu przez folder i YAML do pliku modelu. Ostatnie obecne ustawienie to ${vals.filter(Boolean).at(-1)}.`]
 },
 i=>{
  const col=at('amount fee total cost',i),n=Math.floor(i/4)+1,neg=i%2?'-':'+'
  return [2,`Macro: {% macro adjust(x, n=0) %}{{ x }} ${neg} {{ n }}{% endmacro %}\nWhat SQL does {{ adjust('${col}', ${n}) }} emit?`,col+' '+neg+' '+n,[col+' '+neg+' 0',"'"+col+"' "+neg+' '+n,'x '+neg+' n'],`Parametry Jinja przyjmują tekst ${col} i liczbę ${n}. Wstawiany tekst staje się nazwą kolumny. Jawna liczba zastępuje domyślne zero.`]
 },
 i=>{
  const t=at('table view missing',i),refresh=!!(i%2),override=[null,false,true][Math.floor(i/6)%3],eff=override??refresh,yes=t==='table'&&!eff
  const ret=`${yes?'true':'false'} / ${eff?'on':'off'}`
  return [6,`An incremental model's target is ${t==='missing'?'missing':'a '+t}. CLI --full-refresh: ${refresh}. Model full_refresh config: ${override??'unset'}.\nWhat are is_incremental() and the effective full-refresh setting?`,ret,['true / off','true / on','false / off','false / on'],`Jawne full_refresh w konfiguracji jest nadrzędne wobec flagi. Gałąź przyrostowa wymaga istniejącej tabeli i wyłączonej przebudowy. Wynik to ${ret}.`]
 },
 i=>{
  const n=2+i%4,s=1+Math.floor(i/4)%3,refs=range(n+s).map(j=>'raw.'+at('erp crm pay',j%s)+'.t'+(1+j)),cnt=refs.length
  return [1,`A migration groups raw dependencies by database and schema. Queries read ${[...refs,refs[i%cnt]].join(', ')}. How many source groups and table entries are needed?`,s+' / '+cnt,[s+' / '+(cnt+1),cnt+' / '+cnt,'1 / '+(cnt+1),'1 / '+cnt,'2 / '+(cnt+2)],`Zlicz unikalne pary baza–schemat (${s}) oraz osobne tabele (${cnt}). Powtórzenie jednej tabeli nie wymaga kolejnej definicji.`]
 }
])

pack('govern',76,[
 i=>{
 const high=3+i%4,latest=1+Math.floor(i/4)%3,pin=1+(i+1)%high
 return [3,`Model orders publishes versions 1 through ${high}. latest_version is ${latest}.\nWhich versions do ref('orders') and ref('orders', v=${pin}) resolve to, respectively?`,latest+' / '+pin,[high+' / '+pin,latest+' / '+latest,pin+' / '+latest,'1 / '+high,high+' / '+high,'Compilation error','1 / 1'],`Wywołanie bez argumentu wybiera latest_version (${latest}). Przypięte wybiera v${pin}.`]
 },
 i=>{
 const names=['id','net','city','tax'],a=names.filter((_,k)=>(i+2)>>k&1),exclude=names.filter((_,k)=>(i+5)>>k&1),keep=names.filter(x=>!exclude.includes(x))
 return [3,`Base columns: id, net, city, tax. Version 1 uses include: all and exclude: [${fmt(exclude.length?exclude:a)}], then declares legacy_id. Which columns remain in v1?`,fmt([...(exclude.length?keep:names.filter(x=>!a.includes(x))),'legacy_id']),[fmt(names),fmt([...names,'legacy_id']),fmt([...exclude,'legacy_id']),fmt(keep),...opts(names)],`Od listy podstawowej odejmij pola z exclude i dołącz legacy_id. Kolejność na liście odpowiedzi nie ma znaczenia.`]
 },
 i=>{
 const roles=['private','protected','public'],one=i%3,two=Math.floor(i/3)%3,group=i<9?'risk':'sales',allowed=[one,two].map(n=>n>0||group==='risk'),ans=fmt(['risk_a','risk_b'].filter((_,j)=>allowed[j]))
 return [2,`In a single project, group risk owns risk_a (${roles[one]}) and risk_b (${roles[two]}). A consumer in group ${group} references both. Which refs are allowed by model access alone?`,ans,opts(['risk_a','risk_b']),`private wymaga zgodności grupy. protected oraz public dopuszczają odwołania w tym samym projekcie. Dozwolone odwołania to ${ans}.`]
 },
 i=>{
 const cols=['id','city','net','tax'],selected=cols.filter((_,j)=>(i+1)>>j&1),diff=cols.filter(x=>!selected.includes(x))
 return [1,`Contract: id, city, net, tax. A revised SELECT returns ${[...selected].reverse().join(', ')} in the correct types. Which columns are missing from the result?`,fmt(diff),[fmt(selected),...opts(cols).reverse()],`Kontrakt porównuje zbiory nazw bez względu na kolejność. Brakujące kolumny to ${fmt(diff)}.`]
 },
 i=>{
 const vals=['A1','A2','B1','B2'],rows=[vals[i%4],vals[(i+1)%4],vals[(Math.floor(i/4)+2)%4]],dup=idx=>new Set(rows.map(r=>idx<2?r[idx]:r)).size<3
 return [2,`Each code is a pair (shop letter, invoice digit). The model contains ${rows.join(', ')}. Which proposed uniqueness rule is actually satisfied?`,!dup(2)?'The pair only':'None of these keys',['Shop alone','Invoice digit alone','The pair only','None of these keys'],`Trzy rekordy mają tylko dwa możliwe sklepy i dwie cyfry. Sprawdź więc pełne pary. Liczba różnych par to ${new Set(rows).size}.`]
 },
 i=>{
 const z=['integer','varchar','date','boolean'],a=i%4,b=Math.floor(i/4)%4
 return [1,`The contract declares order_id integer and active boolean. The query returns order_id ${z[a]} and active ${z[b]}. Assume distinct normalized types with no implicit aliases. Which fields violate the contract?`,fmt([a!==0?'order_id':'',b!==3?'active':''].filter(Boolean)),opts(['order_id','active']),`Porównaj każdy typ z deklaracją. order_id ${a===0?'pasuje':'ma inny typ'}, active ${b===3?'pasuje':'ma inny typ'}.`]
 }
])
pack('debug',115,[
 i=>{
 const a=10+i*3,k=i%3,j=i%4+2,phases=['raw','staged','joined','final'],vals=range(4).map(n=>n>k?a*j:a)
 return [2,`Each stage should preserve the number of orders. Counts by CTE:\n${phases.map((p,n)=>p+' = '+vals[n]).join(' → ')}.\nWhich CTE first breaks that invariant?`,phases[k+1],phases,`Pierwsza zmiana z ${a} na ${a*j} występuje w ${phases[k+1]}. Zacznij analizę od tego etapu.`]
 },
 i=>{
 const t=['4','8','12','16'],env=i%3?t[(i+2)%4]:null,cli=i%2?t[(i+1)%4]:null
 return [3,`For a numeric global option supported at all three levels, project flags specify ${t[i%4]}, its environment variable is ${env||'unset'} and the explicit CLI override is ${cli||'absent'}. What value wins?`,cli||env||t[i%4],t,`Dla ustawienia obsługiwanego na tych poziomach szukaj kolejno CLI, zmiennej środowiskowej i projektu. Wygrywa ${cli||env||t[i%4]}.`]
 },
 i=>{
 const a=3+i,b=a*2,c=a+1,pr=i%3?b:null,cli=i%2?c:null
 return [3,`SQL contains {{ var('days', ${a}) }}. Project vars.days is ${pr??'unset'} and --vars ${cli?'sets days to '+cli:'is absent'}. Which value is rendered?`,cli??pr??a,[a,b,c,'Undefined variable'],`Parametr CLI ma pierwszeństwo, potem obowiązuje wartość projektu, a na końcu domyślna w var. Wynik wynosi ${cli??pr??a}.`]
 },
 i=>{
 const names=['stg','clean','join','rollup'].map(x=>x+'_'+at('pay geo sales users',Math.floor(i/4))),k=i%4
 return [1,`A single branch reports:\n${names.map((n,j)=>(j<k?'OK':j===k?'Database Error':'SKIP')+' '+n).join('\n')}\nWhich node should you investigate for the root SQL error?`,names[k],names,`Pierwszym rzeczywistym błędem w tej gałęzi jest ${names[k]}. OK oznacza zakończenie, SKIP konsekwencję wcześniejszej awarii.`]
 },
 i=>{
 const a=at('crm erp ads web',i),b=at('events visits orders people',Math.floor(i/4)),schema='raw_'+a,table='v2_'+b
 return [2,`A source has name: ${a}, schema: ${schema}. Its table has name: ${b}, identifier: ${table}. A hard-coded ref failed. Which Jinja call matches this declaration?`,`source('${a}', '${b}')`,[`source('${schema}', '${b}')`,`source('${a}', '${table}')`,`ref('${table}')`],`W source użyj logicznych nazw ${a} oraz ${b}. schema i identifier służą do rozstrzygania położenia fizycznego.`]
 },
 i=>{
 const base=20+i*10,j=i%3,k=2+i%4,d=[base,base,base,base].map((x,n)=>n<=j?x:x-k)
 return [2,`A reviewer expects no lost keys. Distinct IDs after successive transformations:\nrename: ${d[0]}, filter: ${d[1]}, inner join: ${d[2]}, qualify: ${d[3]}.\nWhich step first drops keys and how many?`,['filter','inner join','qualify'][j]+' / '+k,['filter / '+k,'inner join / '+k,'qualify / '+k,'No keys lost'],`Różnica między pierwszą niższą liczbą a ${base} wynosi ${k}. Sprawdź warunek odpowiedzialny za ten spadek.`]
 },
 i=>{
 const k=i%4,n=at('amount customer_id booked_at status',Math.floor(i/4)),items=['Invalid identifier '+n,'Compilation Error: macro clean_'+n+' is undefined','Parsing Error: columns for '+n+' must be a list','Failure in test not_null_orders_'+n+' (6 results)']
 const opts=['Compare rendered SQL with warehouse columns','Resolve the macro definition or package','Correct the structure of the properties YAML','Investigate the six violating records']
 return [1,`A job produces this diagnostic:\n${items[k]}\nWhich first investigation most directly addresses it?`,opts[k],opts,['Baza zgłasza nieznany identyfikator. Sprawdź SQL i kolumny.','Kompilator nie znajduje definicji makra. Sprawdź nazwę i zależności.','Struktura YAML musi spełniać wymagania dbt.','Uruchomiony test wykrył sześć naruszeń reguły.'][k]]
 },
 i=>{
 const a=at('id price amount region',i),b=at('orders customers refunds payments',Math.floor(i/4)),c=at('o c r p',Math.floor(i/4))
 return [2,`The compiled statement says SELECT ${c}.${a} FROM ${b} AS ${c}. The engine reports invalid identifier ${c}.${a}. The only available fields are raw_${a}, loaded_at and source_file. Which projection restores the intended output name?`,`${c}.raw_${a} AS ${a}`,[`${c}.${a} AS raw_${a}`,`raw_${c}.${a}`,`${c}.source_file AS raw_${a}`],`Użyj istniejącej kolumny raw_${a} z aliasu ${c}, a nazwę wyjściową nadaj przez AS ${a}.`]
 },
 i=>{
 const n=2+i,m=3+i%5,expected=n*m,k=i%3,counts=[expected,expected,expected,expected].map((x,j)=>j>k?x+n:x)
 return [4,`Your regression fixture has ${n} orders of ${m} USD. A first incorrect sum appears somewhere in this chain:\ninput ${counts[0]}, staged ${counts[1]}, enriched ${counts[2]}, mart ${counts[3]}.\nWhere should you first assert the expected sum to isolate the introduced defect?`,['staged','enriched','mart'][k],['staged','enriched','mart','Only the final dashboard'],`Oczekiwana suma to ${expected}. Pierwsze odejście od niej pojawia się na etapie ${['staged','enriched','mart'][k]}.`]
 }
])


pack('pipes',82,[
 i=>{
 const a=4+i,b=3+(i*3)%11,c=2+i%4,d=1+i%3,t=Math.max(a,b)+c+d
 return [2,`A and B take ${a} and ${b} minutes and start together. C waits for both and takes ${c} minutes. Its test takes ${d} more. Ignoring overhead, what is the shortest possible elapsed time in minutes?`,t,nums(t,a+b+c+d,Math.min(a,b)+c+d,Math.max(a,b)+c),`Ścieżka krytyczna obejmuje dłuższą gałąź, C i test. max(${a}, ${b}) + ${c} + ${d} = ${t}.`]
 },
 i=>{
 const count=5+i,threads=2+i%3,t=3+i%4,ans=Math.ceil(count/threads)*t
 return [2,`A job has ${count} independent models, each taking ${t} minutes. Exactly ${threads} threads are available, with no warehouse bottleneck. How many whole minutes until all models finish?`,ans,nums(ans,t*count,Math.floor(count/threads)*t,ans+t),`Potrzeba ${Math.ceil(count/threads)} tur, w tym ostatniej być może niepełnej. Każda trwa ${t} min.`]
 },
 i=>{
 const {names,txt,desc,render}=graph(i),k=i%5,blocked=desc([k],false).filter(j=>j!==k)
 return [1,`All models are selected. DAG: ${txt}. Model ${names[k]} errors during materialization. With standard behavior and no fail-fast, which OTHER models must be skipped?`,render(blocked),[render(desc([k],false)),render(desc([k],true)),render(desc([k],false,1).filter(j=>j!==k)),...opts(names)],`Przejdź wszystkie wychodzące krawędzie od ${names[k]}. Sam węzeł ma status błędu. Pominięci potomkowie to ${render(blocked)}.`]
 },
 i=>{
 const set=['C','D','E','F'],parents=set.map((_,k)=>['A','B','AB'][(k*(1+Math.floor(i/4))+i+Number(k===i%4))%3]),blocked=fmt(set.filter((_,k)=>parents[k]==='AB'))
 return [1,`Independent parents A and B have a failing two-parent relationships test (error severity). Each child reads only the inputs shown:\n${set.map((x,k)=>x+' ← '+parents[k].split('').join(' and ')).join(', ')}.\nWhich children are blocked by this test during build?`,blocked,[fmt(set),fmt(set.filter((_,k)=>parents[k].includes('A'))),fmt(set.filter((_,k)=>parents[k].includes('B'))),...opts(set)],`Gdy rodzice są niezależni, ten test blokuje dzieci zależne od obu. Tutaj warunek spełnia zbiór ${blocked}.`]
 },
 i=>{
 const exists=!!(i&1),supported=!!(i&2),table=!!(i&4),refresh=!!(i&8),a=['Keep the existing object','Create a zero-copy table clone','Create a pointer view','Create an ephemeral CTE'],k=exists&&!refresh?0:supported&&table?1:2
 return [3,`dbt clone runs with a valid state and required grants. Zero-copy table cloning supported: ${supported}. Source object: ${table?'table':'view'}. Target already exists: ${exists}. --full-refresh: ${refresh}. Pointer views are supported. What is expected?`,a[k],a,['Bez pełnego odświeżenia istniejący obiekt zostaje zachowany.','Źródłem jest tabela na platformie obsługującej klonowanie i można utworzyć cel.','Gdy nie da się sklonować tabeli, poprawnie dostępna relacja może posłużyć jako źródło widoku.'][k]]
 },
 i=>{
 const a=10+i,b=a-3-i%4,c=2+i%3,d=a-b+tweak(i)
 function tweak(j){return j%4+1}
 const gain=Math.max(a,b)+c-(Math.max(a-d,b)+c)
 return [2,`Parallel branches take ${a} and ${b} minutes before a shared ${c}-minute model. An optimization saves ${d} minutes on the first branch. How many minutes does the whole job save?`,gain,nums(gain,d,a-b,0,b),`Po zmianie ogranicza Cię wolniejsza z gałęzi (${a-d} i ${b}). Część wspólna nie zmienia czasu. Oszczędność to ${a} − ${Math.max(a-d,b)} = ${gain}.`]
 }
])
pack('tests',127,[
 i=>{
 const x=i%6+1,n=[0,x,x+1,x+3,x+4][i%5],warn=!!(i%2),e=x+3,status=!warn&&n>e?'Error':n>x?'Warning':'Pass'
 return [3,`A data test returns ${n} failure rows. severity: ${warn?'warn':'error'}, warn_if: "> ${x}", error_if: "> ${e}". No global escalation is active. What is the outcome?`,status,['Error','Warning','Pass','Skipped'],`${warn?'Pomiń error_if.':'Najpierw oceń warunek błędu.'} Liczba ${n} ${n>x?'przekracza':'nie przekracza'} próg ostrzeżenia ${x}. Wynik to ${status}.`]
 },
 i=>{
 const a=[null,1,1,2,2,2,3,4],list=range(6).map((_,k)=>a[(k*i+Math.floor(i/2)+k*k+1)%8]),dup=fmt(list.filter((x,j)=>x&&list.indexOf(x)!==j))
 return [1,`A column contains [${list.map(v=>v??'NULL').join(', ')}]. Which non-null key groups does the standard unique data test return?`,dup,[fmt(list.filter(Boolean)),'NULL',...opts([1,2,3,4])],`Pomiń NULL, pogrupuj pozostałe wartości i zachowaj wyłącznie grupy z liczbą wystąpień większą niż jeden. Otrzymasz ${dup}.`]
 },
 i=>{
 const child=[1,2,3,4,5].filter((x,j)=>x!==i%5+1),par=[1,2,3,4,5].filter((x,j)=>((i+3)>>j)&1)
 const failed=fmt(child.filter(k=>!par.includes(k)))
 return [1,`Child keys are NULL, ${fmt(child)}. Parent keys are ${fmt(par)}. Which child values violate the default relationships test alone?`,failed,[fmt(child),'NULL',fmt(par),...opts(child)],`Nieobowiązkowe NULL pomiń. Spośród kluczy dziecka odrzuć te obecne w zbiorze rodzica. Pozostają ${failed}.`]
 },
 i=>{
 const codes=['A','B','C','D','E'],allowed=codes.filter((_,k)=>(i+2)>>k&1),vals=codes.filter((_,k)=>k!==i%5),failed=fmt(vals.filter(x=>!allowed.includes(x)))
 return [1,`Column values: ${fmt(vals)}, NULL. The accepted_values list is [${fmt(allowed)}]. Which codes are flagged by this test alone?`,failed,[fmt(vals),fmt(allowed),'NULL',...opts(vals)],`Porównaj niepuste wartości z dozwoloną listą. Poza listą są ${failed}. Braki kontroluj osobno.`]
 },
 i=>{
 const x=i+2,amts=[x-2,x-1,x,x+1],gte=i%2,ans=amts.filter(n=>gte?n>=x:n>x).map(String)
 return [4,`A fixture contains amounts ${amts.join(', ')}. The tested CASE marks an amount as premium when amount ${gte?'>=':'>'} ${x}. Which inputs should be premium in expect.rows?`,ans,amts.filter(n=>!ans.includes(String(n))),`Granica to ${x}. Znak ${gte?'>= obejmuje również próg':'> wymaga wartości większej od progu'}. Wyniki spełniające warunek to ${ans.join(', ')}.`]
 },
 i=>{
 const a=['A','B','C','D'],parents=[['B'],['A','B'],['C','B'],['D','B']],s=['B',...['A','C','D'].filter((_,k)=>((Math.floor(i/3)+1)>>k&1))],mode=at('eager buildable cautious',i)
 const include=parents.map((par,j)=>par.every(x=>mode==='eager'||s.includes(x)||(mode==='buildable'&&x==='A'))?'T'+(j+1):null).filter(Boolean)
 return [5,`A → B. C and D are independent. T1 tests B, T2 tests A+B, T3 tests C+B, T4 tests D+B. Selected models: ${fmt(s)}. Which tests are indirectly included in ${mode} mode?`,fmt(include),[fmt(['T1','T2','T3','T4']),'T1, T2','T1',...opts(['T1','T2','T3','T4']).reverse()],`${{eager:'Wystarczy B jako wspólny wybrany rodzic.',buildable:'Dolicz A jako przodka B, potem wymagaj dostępności wszystkich rodziców testu.',cautious:'Każdy rodzic musi być wybrany wprost.'}[mode]} Wynik to ${fmt(include)}.`]
 },
 i=>{
 const x=5+i,n=x*2+2,lim=x-(i%3),e=x-1,res=lim>e?'Error':'Warning'
 return [3,`A test finds ${n} violations before limit: ${lim}. It uses default row counting, severity: error, error_if: "> ${e}" and warn_if: "> 0". Which measured count and outcome follow?`,lim+' / '+res,[n+' / Error',lim+' / '+(res==='Error'?'Warning':'Error'),'0 / Pass'],`Limit zmniejsza mierzony wynik do ${lim}. Próg błędu wymaga więcej niż ${e}, więc status to ${res}.`]
 },
 i=>{
 const limit=2+i%4,vals=range(4).map(j=>i+1+j*2),observed=vals.map((n,j)=>n+((i+2*j)%7)),ans=fmt(range(4).filter(j=>observed[j]-vals[j]>limit).map(j=>'O'+(j+1)))
 return [2,`A singular test uses WHERE refunded - paid > ${limit}.\n${vals.map((v,j)=>'O'+(j+1)+' paid '+v+', refunded '+observed[j]).join('\n')}\nWhich order IDs does the test return?`,ans,opts(['O1','O2','O3','O4']).reverse(),`Różnice po kolei to ${observed.map((n,j)=>n-vals[j]).join(', ')}. Zachowaj przekroczenia powyżej ${limit}. Wynik to ${ans}.`]
 },
 i=>{
 const max=12+i,src=[max-2,max,max+1,max+2],incr=i%3!==0,equal=i%2,keep=incr?src.slice(equal?1:2):src
 return [4,`The unit test overrides is_incremental to ${incr}. The this fixture has max(seq) = ${max} and the source provides ${src.join(', ')}. Only the incremental branch filters seq ${equal?'>=':'>'} max(seq from this). Which seq values belong in expect?`,fmt(keep),[...range(4).map(k=>fmt(src.slice(k))),fmt(src.slice(0,2))],`${incr?'Zastosuj filtr do nowych wejść.':'W pełnym wariancie filtr znika.'} Oceniaj wiersze z zapytania. Oczekuj ${fmt(keep)}.`]
 }
])


pack('external',72,[
 i=>{
 const w=30+(i%4)*15,err=w+45,age=[w-5,w+5,err-5,err+5,err+30][i%5],t=720-age,stamp=Math.floor(t/60)+':'+String(t%60).padStart(2,'0'),ans=age>err?'Error':age>w?'Warning':'Pass'
 return [1,`At 12:00 UTC, the latest ingested_at value is ${stamp} UTC today. warn_after is ${w} minutes and error_after is ${err} minutes. What is the freshness status?`,ans,['Pass','Warning','Error','Not evaluated'],`Od załadunku upłynęło ${age} min. Porównaj ten wiek z ${w} i ${err} min. Otrzymasz ${ans}.`]
 },
 i=>{
 const w=i%4+1,e=w+3,ow=2+Math.floor(i/4),off=i%5===0,age=ow+0.5
 const actualAge=age+(i%3-1)*3,realAge=Math.max(.5,actualAge)
 return [1,`Source defaults: warn after ${w} h, error after ${e} h. A table overrides freshness with ${off?'null':`warn after ${ow} h and error after ${ow+2} h`}. The newest load is ${realAge} h old. What happens for this table?`,off?'Not checked':realAge>ow+2?'Error':realAge>ow?'Warning':'Pass',['Pass','Warning','Error','Not checked'],off?'Jawne null wyłącza odziedziczoną kontrolę.':`Na tabeli obowiązują jej własne progi ${ow} oraz ${ow+2} h. Porównaj je z wiekiem ${realAge} h.`]
 },
 i=>{
 const ages=[i+6,3*i+2,2*i+1,20+i],min=Math.min(...ages)
 return [1,`The non-null load timestamps in a table correspond to ages of ${ages.join(', ')} minutes. No freshness filter is applied. What age in minutes is compared with the thresholds?`,min,nums(min,Math.max(...ages),Math.round(ages.reduce((s,n)=>s+n,0)/4),ages[0]),`MAX czasu załadunku odpowiada najmniejszemu wiekowi. Najświeższy wiersz ma ${min} min.`]
 },
 i=>{
 const {txt,render,desc}=graph(i),j=(i+1)%5
 return [3,`Model graph: ${txt}. An exposure depends only on ${'ABCDEF'[j]}. Which models (excluding the exposure itself) are ancestors of the exposure?`,render(desc([j],true)),[render(desc([j],false)),render([j]),render(desc([j],true,1)),...opts('ABCDEF'.split('')).reverse()],`Do bezpośredniego wejścia dołącz wszystkie jego źródła modelowe idąc wstecz. Wynik to ${render(desc([j],true))}.`]
 },
 i=>{
 const a=20+i*3,b=i%4?i+1:0,c=i%8+1,d=5+i%4,good=fmt([c<=d?'Freshness':'',!b?'Volume':''].filter(Boolean))
 return [2,`A daily file should contain ${a} rows. The table contains ${a-b}. The most recent load was ${c} minutes ago with a freshness error threshold of ${d} minutes and no warning threshold. Which controls pass: freshness and exact volume reconciliation?`,good,opts(['Freshness','Volume']),`Wiek ${c} min ${c<=d?'mieści się w progu':'przekracza próg'} ${d} min. Rozbieżność wolumenu wynosi ${b}. Świeżość i kompletność to osobne kontrole.`]
 }
])
pack('state',65,[
 i=>{
 const {txt,render,desc}=graph(i),j=i%5,k=i%2,ans=render(desc([j],!!k))
 return [2,`Every node existed before. Only model ${'ABCDEF'[j]} has a changed SQL body. DAG: ${txt}. Which models match ${k?'+state:modified':'state:modified+'}?`,ans,[render([j]),render(desc([j],!k)),render(desc([j],!!k,1)),...opts('ABCDEF'.split('')).reverse()],`Zacznij od ${'ABCDEF'[j]}. Plus ${k?'z lewej dołącza przodków':'z prawej dołącza potomków'}. Wynik to ${ans}.`]
 },
 i=>{
 const local=!!(i&1),favor=!!(i&2),selected=!!(i&4),defer=!!(i&8),remote=defer&&!selected&&(!local||favor)
 return [3,`A view is read via ref from a selected child. Parent selected for this build: ${selected}. Local copy before build: ${local}. --defer: ${defer}. Favor-state preference: ${favor}. A valid state relation exists. Assume selected parents build successfully. How does the reference resolve?`,remote?'State relation':local||selected?'Local relation':'Local name, missing object',['State relation','Local relation','Local name, missing object','Inline ephemeral CTE'],`${selected?'Wybrany rodzic zostanie zbudowany lokalnie.':!defer?'Odroczenie jest wyłączone. Rozwiązanie lokalnej nazwy może wskazać brakujący obiekt.':remote?'Niewybrany rodzic użyje stanu ze względu na brak lokalnej kopii lub pierwszeństwo manifestu.':'Istniejąca kopia lokalna ma domyślne pierwszeństwo.'}`]
 },
 i=>{
 const names=['A','B','C','D'],a=names.filter((_,k)=>(i+1)>>k&1),b=names.filter(x=>!a.includes(x)),chg=b.slice(0,1),mode=at('new modified old unmodified',i)
 const result=fmt(({new:a,modified:[...a,...chg],old:b,unmodified:b.slice(1)})[mode])
 return [1,`The current project has models A, B, C, D. The reference manifest contains ${fmt(b)}. Among previously existing models, only ${fmt(chg)} changed. Which models match state:${mode}?`,result,[fmt(a),fmt(b),fmt(chg),fmt([...a,...chg]),fmt(b.slice(1)),...opts(names)],`Nowe modele to ${fmt(a)}, poprzednio obecne to ${fmt(b)}, zmienione spośród istniejących to ${fmt(chg)}. Dla state:${mode} wynik to ${result}.`]
 },
 i=>{
 const a=10+i*2,b=a+i%4-1,err=3+i%3,t=b+2+i%4,ans=fmt([b>a?'Fresher':'',t-b>err?'Stale':''].filter(Boolean))
 return [2,`All times are UTC minutes after 08:00. Prior max_loaded_at was minute ${a}, current max_loaded_at is minute ${b}, checked at minute ${t}. error_after is ${err} minutes. Which labels apply: Fresher (advanced vs prior) and Stale (exceeds error threshold)?`,ans,opts(['Fresher','Stale']),`Przesunięcie dostawy wynosi ${b-a} min. Wiek przy kontroli to ${t-b} min. Oceniaj osobno zmianę i przekroczenie progu ${err} min.`]
 },
 i=>{
 const {txt,render,desc}=graph(i),j=i%5,r=render(desc([j],false))
 return [4,`All nodes were selected in the previous run. Graph: ${txt}. ${'ABCDEF'[j]} errored and only its descendants were skipped. Other nodes succeeded. After a transient issue is resolved, which models need retrying?`,r,[render(desc([j],false).filter(x=>x!==j)),render([j]),render(desc([j],true)),...opts('ABCDEF'.split('')).reverse()],`Wznów błędny węzeł oraz pominiętych potomków. Udani niezależni rodzice nie wymagają ponowienia. Zbiór to ${r}.`]
 }
])

// PACKS
return out
}
require('node:fs').writeFileSync('courses/dbt/practice.json',JSON.stringify(practice(),null,2)+'\n')
require('./icon.cjs')
