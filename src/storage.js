const toBytes=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const blobJS=s=>URL.createObjectURL(new Blob([toBytes(s)],{type:'text/javascript'}));
const pdfEngine=import(blobJS(LIBRARY)).then(p=>{p.GlobalWorkerOptions.workerSrc=blobJS(WORKER);return p});
class Resources{async fetch({filename}){if(!ASSETS[filename])throw Error('缺少 PDF 字体或解码器');return toBytes(ASSETS[filename])}}
const ollama='http://127.0.0.1:11434/api/',model='longwayxu/xiaomi-ocr-0:bf16';
async function checkModel(){
 const r=await fetch(ollama+'tags',{signal:AbortSignal.timeout(3500),redirect:'error'});return r.ok&&(await r.json()).models.some(m=>m.name===model||m.model===model)
}
async function getModelText(it){
 if(!it.image)throw Error('无法预览该页');
 const schema=JSON.stringify({title:'',journal:'',publication_date:'',doi:'',author_line:''});
 const prompt='<|im_start|>user\n[img-0]Extract key information in the image\n'+schema+'<|im_end|>\n<|im_start|>assistant\n<think>\n\n</think>\n\n';
 let s;
 const portable=portableReady&&!settings.disablePortable;
 if(portable)s=await portableComplete(it.image,'Extract key information in the image\n'+schema);
 else{
 const r=await fetch(ollama+'generate',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({model,prompt,images:[it.image.split(',')[1]],stream:false,raw:true,keep_alive:'2m',options:{temperature:0,num_predict:384,num_ctx:8192,stop:['<|im_end|>']}}),redirect:'error',signal:AbortSignal.timeout(100000)});
 if(!r.ok)throw Error('请在设置中检查小米 OCR');
 s=(await r.json()).response;
 }
 if(typeof s!=='string'||!s.trim())throw Error('模型未返回文字');
 const trace=it.trace??={};trace.modelLine='';trace.model=s;trace.modelEngine=portable?'小米 OCR · 便携版':'小米 OCR · Ollama';
 return s
}
async function runOCR(it){
 const s=await getModelText(it);
 const fields=JSON.parse(s.slice(s.indexOf('{'),s.lastIndexOf('}')+1));
 const txt=k=>typeof fields[k]==='string'&&!/^(unknown|n\/a|null|none|not provided)$/i.test(fields[k])?clean(fields[k]).slice(0,360):'';
 let m={title:txt('title'),journal:txt('journal'),date:parsedate(txt('publication_date')),doi:doiOf(txt('doi'))};
 // Model response is evidence for inspection, never sole authority for an author.
 it.trace.modelLine=txt('author_line')||txt('first_author');
 updateMeta(it,m,it.trace.modelEngine);
}
const db=new Promise(resolve=>{try{let req=indexedDB.open("PaperDrop-local",1);req.onupgradeneeded=()=>req.result.createObjectStore('data');req.onsuccess=()=>resolve(req.result);req.onerror=()=>resolve(null)}catch{resolve(null)}});
async function cache(k,val){
 const d=await db;if(!d)return;
 return new Promise(resolve=>{try{let s=d.transaction('data',val===undefined?'readonly':'readwrite').objectStore('data'),r=val===undefined?s.get(k):s.put(val,k);r.onsuccess=()=>resolve(r.result);r.onerror=()=>resolve()}catch{resolve()}})
}
const DEFAULT='{year} - {journal} - {title}';
let root=null,saved=null,projects=[],all=[],queue=[],undo=[],epoch=0,working=false,scanning=false;
const settings={viewer:'browser',format:DEFAULT,unit:'pct',ocr:false,ball:true,paperOrder:'latest',builtin:true,disablePortable:false};
const hashOf=async file=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await file.arrayBuffer())),v=>v.toString(16).padStart(2,'0')).join('');
let scope='',colorOrder=new Map;
const metaKey=f=>['meta6',scope,f.project,f.name,f.size,f.time];
async function inspect(f){
 if((f.meta&&!f.legacy)||!f.handle)return;
 if(!f.job)f.job=(async()=>{
  try{const r=await readPdf(await f.handle.getFile());const a=fromDisk(f.name);f.meta=r.meta;
   const old=f.legacy,original={...f.meta};
   const diskTitle=old?.title||a?.title;
   const checkTitle=!!(diskTitle&&!original.scanned&&!original.cover&&original.pageScore>=28&&norm(diskTitle).length>=12&&norm(original.title).length>=12&&similarity(diskTitle,original.title)<.45);
   if(a){if(a.title)f.meta.title=a.title;if(a.date){if(f.meta.date&&f.meta.date.slice(0,4)!==a.date.slice(0,4))f.meta.conflict=true;if(!f.meta.date?.startsWith(a.date))f.meta.date=a.date}if(a.journal)f.meta.journal=a.journal}
   if(old){
    const reviewYear=!!(old.date&&original.date&&old.date.slice(0,4)!==original.date.slice(0,4));
    f.meta={...f.meta,...old,author:old.author||original.author,doi:old.doi||original.doi,date:old.date||f.meta.date,journal:old.journal||f.meta.journal,page:original.page,manual:!!old.manual,reviewYear,conflict:reviewYear||original.conflict};
    const fromAttr=firstAuthor(r.trace?.info?.Author||'');
    const previous=clean(old.author),visible=clean(original.author);
    const matchesAttr=previous&&norm(previous)===norm(fromAttr);
    // 1.3 had only a document-level "manual" flag. Keep ambiguous overrides.
    if(previous&&norm(previous)!==norm(visible)){
     f.meta.previousAuthor=previous;
     if(matchesAttr||!old.manual){
      f.meta.author=visible;f.meta.authorSource=original.authorSource;
     }else{f.meta.author=previous;f.meta.authorSource='legacy'}
     f.meta.reviewAuthor=true
    }else{
     f.meta.author=previous||visible;f.meta.authorSource=original.authorSource;
    }
    delete f.legacy
   }
   if(checkTitle)f.meta.checkTitle=true;
   await remember(f)}
  catch{f.meta=f.meta||{title:titleFrom(f.name),uncertain:true};if(f.legacy&&f.meta.author){f.meta.authorSource='legacy';f.meta.reviewAuthor=true}delete f.legacy}
 })();await f.job
}
async function loadFolder(p){
 const folder=p.handle,files=[];
 for await(let e of folder.values())if(e.kind==='file'&&/\.pdf$/i.test(e.name)){
   try{const f=await e.getFile();files.push({name:f.name,project:p.name,handle:e,time:f.lastModified,size:f.size})}catch{p.skipped=true}
 }
 await Promise.all(files.map(hydrate));p.files=files;
}
function flatten(){all=projects.flatMap(p=>p.files).sort((a,b)=>b.time-a.time);projects.sort((a,b)=>b.files.length-a.files.length||a.name.localeCompare(b.name,'zh-CN'));projects.forEach((p,i)=>{
  p.id=i;
  if(!colorOrder.has(p.name))colorOrder.set(p.name,colorOrder.size);
  p.color=colorOrder.get(p.name)
 });if(!demo&&scope)cache(['colors',scope],[...colorOrder])}
async function scan(force=false){
 if(!root||scanning||working)return;
 scanning=true;let rev=++epoch;
 try{
  const ps=[];
  for await(let d of root.values())if(d.kind==='directory'&&!d.name.startsWith('.')){
   let p={name:d.name,handle:d,files:[]};try{await loadFolder(p)}catch{p.skipped=true}ps.push(p)
  }
  if(rev!==epoch)return;
  let changed=force||JSON.stringify(ps.map(p=>[p.name,p.files.map(f=>[f.name,f.time,f.size]).sort()]).sort())!==JSON.stringify(projects.map(p=>[p.name,p.files.map(f=>[f.name,f.time,f.size]).sort()]).sort());
  if(changed){if(!force||scope===linkedScope||root===saved)reconcile(ps);projects=ps;flatten();render();if(ps.some(p=>p.skipped))notify('部分目录或文件无法读取，统计可能不完整')}
  background(rev)
 }finally{scanning=false}
}
async function background(rev){
 let dirty=false;
 for(const f of all){
   if(rev!==epoch||working||queue.length)break;
   if((!f.meta||f.legacy)&&f.handle&&f.size<48*1024**2){await inspect(f);dirty=true;await new Promise(r=>setTimeout(r,55))}
 }
 if(dirty&&rev===epoch&&!queue.length&&!working&&!document.hidden){render();$('#findTopic')?.dispatchEvent(new Event('input'))}
}
async function connect(newFolder=false){
 if(working||scanning)return;
 if(!window.showDirectoryPicker)throw Error('请使用电脑版新版 Edge 或 Chrome 打开');
 let dir=!newFolder&&saved?saved:await showDirectoryPicker({id:'paperdrop',mode:'readwrite'});
 if(await dir.requestPermission({mode:'readwrite'})!=='granted')throw Error('请授予论文目录读写权限');
 const prev=root,oldScope=scope,oldColors=colorOrder;linkedScope='';
 if(!saved||!await saved.isSameEntry(dir).catch(()=>false))scope=crypto.randomUUID();
 colorOrder=new Map(await cache(['colors',scope])||[]);root=dir;demo=false;
 try{await scan(true)}catch(e){root=prev;scope=oldScope;colorOrder=oldColors;demo=!root;throw e}
 saved=dir;await cache('folder',dir);await cache('scope',scope);undo=[];focusTopic='';issueOnly=fullList=false;demo=false;query='';$('#search').value='';render();
 if(queue.length)showReview()
}
async function createFolder(name){
 name=clean(name);if(!name||name.length>100||sanitize(name)!==name||name.startsWith('.'))throw Error('请使用有效的文件夹名，不能包含 / : * ? 等特殊字符');
 if(projects.some(p=>p.name.toLowerCase()===name.toLowerCase()))throw Error('已经有同名课题了');
 const d=await root.getDirectoryHandle(name,{create:true}),p={name:d.name,handle:d,files:[]};await loadFolder(p);
 projects.push(p);flatten();render();return p
}
async function findDupe(it,extra=[],deep=false){
 let same=all.filter(f=>f.size===it.file.size);
 for(let f of same)if(f.handle)try{
  let file=await f.handle.getFile();if(!f.hash||deep)f.hash=await hashOf(file)
 }catch{}
 if(deep){
  let rest=all.filter(f=>!f.meta&&f.size<=48*1024**2),n=0;
  if(rest.length&&it.meta.doi)for(let f of rest){
   if(n%10===0){const info=$('#stat')||$('#reviewmsg');if(info)info.textContent='首次建立本地索引 · '+n+' / '+rest.length}
   await inspect(f);n++
  }
 }
 return duplicate(it,[...(demo?[]:all),...extra])
}
async function exists(folder,name){
 try{return await folder.getFileHandle(name)}catch(e){if(e.name==='NotFoundError')return null;throw e}
}
async function archive(it,p){
 if(!root||!p.handle)throw Error('请先选择真实课题');
 const folder=await root.getDirectoryHandle(p.name);
 if(!await folder.isSameEntry(p.handle))throw Error('课题目录已变化，请刷新后重试');
 if(!clean(it.meta.title))throw Error('请填写标题');
 let name=suggest(it.meta,settings.format),base=name.slice(0,-4),i=1;
 while(await exists(folder,name)){name=base+' ('+(++i)+').pdf'}
 let target=await folder.getFileHandle(name,{create:true});
 if((await target.getFile()).size)throw Error('同名文件已出现，请重试');
 const out=await target.createWritable({keepExistingData:true,mode:'exclusive'});
 try{
  if((await target.getFile()).size)throw Error('文件已被其他程序修改');
  await out.write(it.file);await out.close();
 }catch(e){try{await out.abort()}catch{}throw e}
 const file=await target.getFile();if(file.size!==it.file.size||await hashOf(file)!==it.hash)throw Error('写入后校验失败，请检查目标文件');
 const f={project:p.name,handle:target,hash:it.hash,meta:{...it.meta,manual:true,manualKeys:[...it.edited||[]]},time:file.lastModified,name,size:file.size};
 p.files.push(f);flatten();undo.push({folder,f});await remember(f);return f
}
async function undoLast(){
 if(!undo.length||working)return;
 const {folder,f}=undo.at(-1);working=true;
 try{
   const dir=await root.getDirectoryHandle(f.project);
   if(!await dir.isSameEntry(folder))throw Error('课题目录已经改变，未删除文件');
   const current=await dir.getFileHandle(f.name),file=await current.getFile();
   if(!await current.isSameEntry(f.handle)||f.time!==file.lastModified||f.hash!==await hashOf(file))throw Error('文件已变动，已取消撤销');
   await dir.removeEntry(f.name);undo.pop();notify('已撤销本次归档，原文件仍在原处')
 }finally{working=false;await scan(true);if(queue.length&&$('#review').open)showReview()}
}

// Explicit opt-in only. Ollama downloads the weights; no document is in this request.
let pullJob=null,pullStatus='';
function showPull(){
 let e=$('#pullStatus'),b=$('[data-act=pull]');
 if(e)e.textContent=pullStatus;
 if(b){b.disabled=!!pullJob;b.textContent=pullJob?'正在下载…':'联网下载模型（约 1.8 GB）'}
}
async function pullModel(){
 if(pullJob)return;
 pullJob=new AbortController();pullStatus='正在连接本机 Ollama…';showPull();
 try{
  if(await checkModel()){pullStatus='模型已经安装。';return}
  let res=await fetch(ollama+'pull',{method:'POST',redirect:'error',headers:{'Content-Type':'application/json'},body:JSON.stringify({model,stream:true}),signal:pullJob.signal});
  if(!res.ok||!res.body)throw Error();
  let last='',reader=res.body.pipeThrough(new TextDecoderStream()).getReader();
  while(true){
   let {value,done}=await reader.read();last+=value||'';
   const lines=last.split('\n');last=done?'':lines.pop();
   for(const line of lines){
    if(!line.trim())continue;
    let data=JSON.parse(line);if(data.error)throw Error(data.error);
    pullStatus=data.total?'当前分层已下载 '+Math.round((data.completed||0)/data.total*100)+'%':'正在下载并校验模型…';showPull()
   }
   if(done)break
  }
  pullStatus=await checkModel()?'已安装。勾选自动识别并保存即可启用。':'下载结束，请检查本机模型。'
 }catch{pullStatus='未能完成下载。请确认 Ollama 已运行并可联网，或使用上面的命令。'}
 finally{pullJob=null;showPull()}
}
