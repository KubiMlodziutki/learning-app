const fs=require('node:fs'),path=require('node:path')
const copy=(a,b)=>fs.cpSync(a,b,{recursive:true})
fs.mkdirSync('work',{recursive:true})
fs.mkdirSync('assets',{recursive:true})
for(const family of ['inter','manrope']){
 for(const lang of ['latin','latin-ext']){
 const f=family+'-'+lang+'-wght-normal.woff2'
 copy('node_modules/@fontsource-variable/'+family+'/files/'+f,'assets/'+f)
 }
 copy('node_modules/@fontsource-variable/'+family+'/LICENSE','assets/'+family+'.txt')
}
copy('node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-400-normal.woff2','assets/mono.woff2')
copy('node_modules/@fontsource/jetbrains-mono/LICENSE','assets/mono.txt')
copy('node_modules/marked/lib/marked.umd.js','assets/marked.js')
const markedLicense=fs.readdirSync('node_modules/marked').find(x=>/^license/i.test(x))
if(markedLicense)copy('node_modules/marked/'+markedLicense,'assets/marked-license.md')
copy('node_modules/lucide-static/LICENSE','assets/icons-license.txt')
const icons={}
for(const name of 'layout-dashboard library book-open layers-3 list-checks graduation-cap settings arrow-right arrow-left chevron-right chevron-down check circle-check circle-x x zap clock-3 timer history bookmark bookmark-check search filter rotate-ccw target chart-no-axes-column database git-branch workflow shield-check bug blocks flask-conical boxes network files file-text external-link refresh-cw play pencil-line shuffle circle-help book-marked lightbulb triangle-alert cloud-off flag list-restart keyboard clipboard-list circle-dashed panel-left'.split(' ')){
 const f='node_modules/lucide-static/icons/'+name+'.svg'
 if(fs.existsSync(f))icons[name]=fs.readFileSync(f,'utf8').replace(/^[\s\S]*?<svg/,'<svg')
 else console.warn('Missing icon',name)
}
fs.writeFileSync('assets/icons.js','window.icons='+JSON.stringify(icons))
require('./practice.cjs')
require('./tests/check.cjs')
if(process.argv.includes('--prepare'))process.exit(0)
const dest='Certdeck/resources/app/'
copy('node_modules/electron/dist','Certdeck')
if(fs.existsSync('Certdeck/electron.exe'))fs.renameSync('Certdeck/electron.exe','Certdeck/Certdeck.exe')
for(const name of ['assets','package.json','main.cjs','library.cjs','preload.cjs','index.html','ui.js','core.js','style.css'])copy(name,dest+name)
console.log('Certdeck/Certdeck.exe')
