const {marked}=require('marked'),fs=require('node:fs')
const course=require('./library.cjs')('courses').find(c=>c.id==='dbt')
const num=n=>String(n+1).padStart(2,'0')
const html=`<!DOCTYPE html><html lang="pl"><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>dbt Analytics Engineering • podręcznik Certdeck</title>
<style>
*{box-sizing:border-box}html{scroll-padding-top:20px}body{margin:0;background:#f6f7fc;color:#212339;font:17px/1.76 "Segoe UI",sans-serif}
nav{position:fixed;inset:0 auto 0 0;background:#1a1b2d;padding:30px 24px;color:white;width:285px;overflow:auto}nav strong{font-size:23px}
nav a{font-size:14px;display:block;text-decoration:none;color:#c5c6e0;line-height:1.4;padding:5px 0}
nav a:hover{color:white;text-decoration:underline}nav a.module{font-weight:bold;font-size:16px;margin-top:22px;color:#d4cbff}
main{margin-left:285px;padding:35px}section,header{background:white;border-radius:20px;margin:0 auto 28px;max-width:950px;padding:clamp(24px,5vw,70px)}
header{background:#5642cb;color:white}header a{color:white}a{color:#5441cc}h1,h2,h3{letter-spacing:-.03em;line-height:1.22}h1{font-size:36px;margin-top:14px}h2{font-size:26px;margin-top:45px;padding-top:22px;border-top:1px solid #e3e3ed}h3{font-size:20px;margin-top:32px}
code{font: .89em/1.6 Consolas,monospace;color:#4f34b4;background:#f1eeff;padding:2px 4px;overflow-wrap:anywhere}pre{background:#202338;padding:18px;border-radius:10px;white-space:pre-wrap}pre code{color:white;background:transparent}blockquote{margin:18px 0;border-left:4px solid #816fff;background:#f5f2ff;padding:1px 18px}
table{width:100%;border-collapse:collapse;font-size:15px}th,td{text-align:left;padding:9px;border:1px solid #e0dfeb}small{font-weight:bold;letter-spacing:.08em}footer a{display:inline-block;margin:0 12px 0 0;font-size:15px}
@media(max-width:870px){nav{position:relative;width:auto}nav a:not(.module){display:none}main{margin:0;padding:12px}section{overflow:auto}}
@media print{body{font-size:11pt;background:white}main{margin:0;padding:0}nav{display:none}section,header{padding:0;color:black;background:white;break-before:page}header a,pre code{color:black}pre{background:#eee}h1,h2,h3{break-after:avoid}tr,pre,blockquote{break-inside:avoid}a{color:black}}
</style><nav><strong>Certdeck</strong>${course.modules.map((m,i)=>`<a class="module" href="#${m.id}">${num(i)} · ${m.title}</a>${m.lessons.map((l,j)=>`<a href="#${m.id}-${j}">${l.title}</a>`).join('')}`).join('')}</nav><main>
<header><small>PODRĘCZNIK · DBT CORE 1.11</small><h1>dbt Analytics Engineering</h1>
<p>7 modułów · 32 lekcje · SQL, YAML i Python</p><p>Przed przeczytaniem rozwiązania zapisz własną prognozę wyniku. W aplikacji wybierz quiz z tego samego modułu. Do wyszukiwania w całym podręczniku użyj Ctrl + F.</p>
<p>Na egzaminie masz 120 minut na 65 pytań. Próg wynosi 65%. W przewodniku od strony 8 znajdziesz oficjalne przykłady.</p>
<a href="${course.url}">Informacje o egzaminie</a> · <a href="${course.guide}#page=8">Przewodnik dbt Labs</a></header>
${course.modules.map((m,i)=>`<section id="${m.id}"><small>MODUŁ ${num(i)}</small><h1>${m.title}</h1><p>${m.en}</p>${m.lessons.map((l,j)=>`<h2 id="${m.id}-${j}">${i+1}.${j+1} · ${l.title}</h2>${marked.parse(l.body)}`).join('')}<footer><h3>Dokumentacja dbt</h3>${m.links.map(([t,url])=>`<a href="${url}">${t}</a>`).join('')}</footer></section>`).join('')}
</main></html>`
if((html.match(/<h2 id=/g)||[]).length!==32 || html.includes('undefined</'))throw Error('handbook')
fs.writeFileSync('work/dbt-podrecznik.html',html)
