const {ipcRenderer,contextBridge}=require('electron')
contextBridge.exposeInMainWorld('deck',{
 init:()=>ipcRenderer.sendSync('init'),
 save:data=>ipcRenderer.sendSync('save',data),
 link:url=>ipcRenderer.send('link',url)
})
