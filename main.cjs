const {app,BrowserWindow,ipcMain,shell,dialog}=require('electron')
const fs=require('node:fs'),path=require('node:path')
const smoke=process.argv.includes('--smoke')
const root=app.isPackaged?path.resolve(process.resourcesPath,'../..'):__dirname
app.setName('Certdeck')
// Offscreen tests do not require the desktop GPU compositor.
if(smoke)app.disableHardwareAcceleration()
if(smoke) app.setPath('userData',fs.mkdtempSync(path.join(app.getPath('temp'),'certdeck-test-')))
const data=path.join(app.getPath('userData'),'progress.json')
if(!smoke&&!app.requestSingleInstanceLock()){app.quit()}
else app.whenReady().then(async()=>{
 const courses=require('./library.cjs')(path.join(root,'courses'))
 const links=new Set(courses.flatMap(c=>[c.url,c.guide,c.guide+'#page=8',...c.modules.flatMap(m=>m.links.map(x=>x[1]))]))
 const read=()=>fs.existsSync(data)?JSON.parse(fs.readFileSync(data,'utf8')):{}
 read()
 ipcMain.on('init',e=>{e.returnValue={courses,state:read(),data}})
 ipcMain.on('save',(e,v)=>{
  try{fs.writeFileSync(data+'.tmp',JSON.stringify(v),{flush:true});fs.renameSync(data+'.tmp',data);e.returnValue=true}
  catch(err){e.returnValue=err.message}
 })
 ipcMain.on('link',(_,url)=>{if(links.has(url)&&url.startsWith('https://'))shell.openExternal(url)})
 const win=new BrowserWindow({width:1400,height:940,minWidth:1000,minHeight:700,show:false,backgroundColor:'#f6f7fb',title:'Certdeck',icon:path.join(__dirname,'assets/icon.png'),webPreferences:{offscreen:smoke,preload:path.join(__dirname,'preload.cjs'),sandbox:true,contextIsolation:true,nodeIntegration:false}})
 win.removeMenu()
 win.webContents.setWindowOpenHandler(()=>({action:'deny'}))
 win.webContents.on('will-navigate',e=>e.preventDefault())
 app.on('second-instance',()=>{if(win.isMinimized())win.restore();win.show();win.focus()})
 await win.loadFile(path.join(__dirname,'index.html'))
 if(smoke){
   const capture=async name=>{
     for(let attempt=0;attempt<4;attempt++){
       await new Promise(r=>setTimeout(r,450))
       try{
         const frame=await win.webContents.capturePage()
         if(frame.isEmpty())throw Error('Empty frame')
         fs.writeFileSync(path.join(root,'work',name+'.png'),frame.resize({width:1120}).toPNG())
         return
       }catch(e){if(attempt===3)throw e}
     }
   }
   console.log('Loaded',root)
   await capture('home')
   const run=script=>win.webContents.executeJavaScript(script)
   await run(fs.readFileSync(path.join(root,'tests/smoke.js'),'utf8'))
   await capture('quiz')
   await win.loadFile(path.join(__dirname,'index.html'))
   await run("if(!document.querySelector('[data-do=resume]'))throw Error('resume after reload');document.querySelector('[data-do=resume]').click()")
   await run("if(!document.querySelector('.option'))throw Error('resume failed')")
   console.log('SMOKE PASS',read().active)
   app.exit(0)
 }else win.show()
}).catch(e=>{console.error(e);if(!smoke)dialog.showErrorBox('Certdeck',e.message);app.exit(1)})
app.on('window-all-closed',()=>app.quit())
