function pager(it){
 if(!it.total||it.total<2)return '<div class="sub">第 1 页</div>';
 const n=it.pageNo||1;
 return `<div class="page-turn"><button class="icon" data-act="pageBack" title="上一页" ${n<=1?'disabled':''}>${ic('ChevronLeft',16)}</button><span>第 ${n} / ${it.total} 页</span><button class="icon" data-act="pageNext" title="下一页" ${n>=it.total?'disabled':''}>${ic('ChevronRight',16)}</button></div>`
}

// Local index. A unique snapshot lets us follow a folder after an external rename.
const fold=x=>clean(x).toLocaleLowerCase().normalize('NFKD').replace(/\p{M}/gu,'');
const matches=(f,q)=>{const t=fold([f.project,f.name,f.meta?.title,f.meta?.author,f.meta?.reviewAuthor?f.meta?.previousAuthor:'',f.meta?.journal,f.meta?.date,f.meta?.doi].join(' '));return fold(q).split(/\s+/).every(s=>t.includes(s))};
const keyOf=f=>[f.size,f.time].join('/');
const trashName='.PaperDrop-Trash';
const safeName=s=>!!s&&!s.startsWith('.')&&!/[<>:"/\\|?*\x00-\x1f]|[. ]$/.test(s)&&! /^(con|aux|nul|prn|lpt\d|com\d)(\.|$)/i.test(s);
function fromDisk(name){
 const s=name.replace(/\.pdf$/i,'').replace(/ \(\d+\)$/,'');
 const p=s.split(/\s+-\s+/);
 if(settings.format!==DEFAULT||p.length<2)return null;
 const date=validDate(p[0])&&p[0]?p.shift():'';
 const journal=p.length>1?p.shift():'';
 if(!date&&!journal)return null;
 return {date,journal,title:p.join(' - ')}
}
function flag(f){
 if(demo)return '';
 if(!f.meta)return f.size>48*1024**2?'待核对':'';
 const expected=suggest(f.meta,settings.format);
 const matches=fold(f.name)===fold(expected)||fold(f.name.replace(/ \(\d+\)\.pdf$/i,'.pdf'))===fold(expected);
 if(f.meta.reviewAuthor)return '作者待核对';
 if(!matches)return '文件名待核对';
 if(f.meta.checkTitle)return '标题待核对';
 if(f.meta.conflict&&(!f.meta.manual||f.meta.reviewYear))return '年份待核对';
 if(!validDate(f.meta.date)||!f.meta.date&&settings.format.match(/\{(?:year|date)\}/i))return '缺少年份';
 if(!f.meta.journal&&settings.format.includes('{journal}'))return '缺少期刊';
 if(f.meta.uncertain&&!f.meta.manual)return '信息待核对';
 return ''
}
async function remember(f){
 await cache(metaKey(f),f.meta);
 if(scope&&f.meta?.manual)await cache(['edited6',scope,keyOf(f)],{name:f.name,project:f.project,hash:f.hash||'',meta:f.meta})
}
async function hydrate(f){
 let m=await cache(metaKey(f));
 if(m){f.meta=m;return}
 const edited=await cache(['edited6',scope,keyOf(f)]);
 if(edited&&edited.hash&&edited.hash===await hashOf(await f.handle.getFile())){
   f.hash=edited.hash;f.meta={...edited.meta};
   if(edited.name!==f.name){const a=fromDisk(f.name);if(a)Object.assign(f.meta,a)}
   await remember(f);return
 }
 let previous=await cache(['meta5',scope,f.project,f.name,f.size,f.time]);
 if(!previous){
  const changed=await cache(['edited',scope,keyOf(f)]);
  if(changed?.hash&&changed.hash===await hashOf(await f.handle.getFile())){
   previous={...changed.meta};f.hash=changed.hash;
   if(changed.name!==f.name)Object.assign(previous,fromDisk(f.name)||{})
  }
 }
 if(previous){
  f.legacy=previous;f.meta={...previous,authorSource:'legacy',reviewAuthor:!!previous.author};
  return
 }
 const old=await cache(['meta4',scope,f.project,f.name,f.size,f.time]);
 if(old&&suggest(old,settings.format)===f.name){f.legacy={...old,manual:true};f.meta={...old,manual:true,authorSource:'legacy',reviewAuthor:!!old.author}}
}
function reconcile(ps){
 if(demo||!projects.length)return;
 const before=projects.filter(p=>!ps.some(n=>p.name===n.name));
 const after=ps.filter(p=>!projects.some(o=>o.name===p.name));
 const sign=p=>p.files.map(f=>[f.name,keyOf(f)].join('/')).sort().join('|');
 for(const o of before){
   const news=after.filter(n=>sign(o)===sign(n));
   if(news.length!==1||before.filter(b=>sign(o)===sign(b)).length!==1||!o.files.length)continue;
   const p=news[0];if(colorOrder.has(o.name))colorOrder.set(p.name,colorOrder.get(o.name));
   if(focusTopic===o.name)focusTopic=p.name;
   for(const f of p.files){let old=o.files.find(q=>q.name===f.name);
    if(old?.meta&&!f.meta){f.meta=old.meta;f.hash=old.hash;remember(f)}
   }
 }
}
const toHex=s=>s.split('').map(c=>c.charCodeAt(0).toString(16).padStart(4,'0')).join('');
const fromHex=s=>(s?.match(/.{4}/g)||[]).map(c=>String.fromCharCode(parseInt(c,16))).join('');
async function desktop(action,...args){
 const res=await bridge(['fs',action,...args.map(toHex)].join('/'));
 const reply=res.headers.get('X-Paper'),detail=fromHex(res.headers.get('X-Value'));
 if(reply!=='ok')throw Error(detail||'桌面操作没有完成，请确认目录或刷新页面。');
 return detail
}
let linkedScope='',viewerLabel='';
async function linkWindows(){
 if(!native||!root)throw Error('请用 Windows 版打开并连接论文目录');
 if(linkedScope===scope)return;
 const token=crypto.randomUUID().replaceAll('-',''),name='.pd-'+token+'.tmp';
 const mark=await root.getFileHandle(name,{create:true});
 try{await desktop('bind',token);linkedScope=scope}
 finally{try{const f=await root.getFileHandle(name);if(await mark.isSameEntry(f)&&!(await f.getFile()).size)await root.removeEntry(name)}catch{}}
}
async function useViewer(f,mode=settings.viewer){
 if(native&&f.handle&&f.project&&mode&&mode!=='browser'){
  await verified(f);await linkWindows();
  return desktop(mode==='system'?'system':'reader',f.project,f.name)
 }
 return openPDF(f)
}
async function verified(f){
 const dir=await root.getDirectoryHandle(f.project),h=await dir.getFileHandle(f.name),file=await h.getFile();
 if(!await h.isSameEntry(f.handle)||file.size!==f.size||file.lastModified!==f.time)throw Error('文件已在外部改动，请刷新后再操作');
 return {dir,h,file}
}
async function changeFile(f,target,name,meta){
 if(!safeName(name)||name.length>240||!/^.+\.pdf$/i.test(name))throw Error('请使用合法的 PDF 文件名，长度不超过 240 个字符');
 const {dir,h,file}=await verified(f),to=await root.getDirectoryHandle(target);
 const moved=f.project!==target||name!==f.name;
 const hash=await hashOf(file);
 if(f.hash&&hash!==f.hash)throw Error('文件内容已变动，操作已取消');
 if(moved){
  const conflict=await exists(to,name);
  if(conflict)throw Error('目标中存在同名文件，请修改文件名。不会覆盖已有论文。');
  let done=false;
  if(native&&linkedScope===scope){
    await desktop('move',f.project,f.name,target,name);done=true
  }else if(typeof h.move==='function'){
    try{await h.move(to,name);done=true}catch(e){if(!['NotSupportedError','NotAllowedError','InvalidStateError','TypeError','InvalidModificationError'].includes(e.name))throw e}
  }
  if(!done){
   const dest=await to.getFileHandle(name,{create:true});
   if((await dest.getFile()).size!==0)throw Error('目标文件已变动，已停止');
   const w=await dest.createWritable({mode:'exclusive'});
   try{if((await dest.getFile()).size)throw Error('同名文件已出现');await w.write(file);await w.close()}catch(e){await w.abort().catch(()=>{});throw e}
   if(await hashOf(await dest.getFile())!==hash)throw Error('副本校验失败，保留了原文件');
   const fresh=await verified(f);if(await hashOf(fresh.file)!==hash)throw Error('原文件已改变，请手动核对两份文件');
   await dir.removeEntry(f.name)
  }
 }
 const handle=await to.getFileHandle(name),now=await handle.getFile();
 if(moved&&await hashOf(now)!==hash)throw Error('目标文件校验失败，请检查目录');
 const nf={name,project:target,handle,time:now.lastModified,size:now.size,hash,meta};
 await remember(nf);undo=undo.filter(u=>u.f.project!==f.project||u.f.name!==f.name);
 return nf
}
async function transaction(task){
 if(scanning||working)throw Error('正在处理目录，请稍后再试');
 working=true;epoch++;
 const modalEl=$('#box');modalEl.querySelector('.err')?.remove();
 modalEl.setAttribute('aria-busy','true');
 try{const message=await task();modalEl.close();$('#sub').close();if(message)notify(message)}
 finally{working=false;modalEl.removeAttribute('aria-busy');await scan(true)}
}
async function renameProject(p){
 const name=$('#topicName').value.trim();
 if(!safeName(name)||name.length>110)throw Error('课题名无效，请检查特殊符号或结尾的空格、句点');
 if(name===p.name)return $('#box').close();
 if(projects.some(t=>t!==p&&fold(t.name)===fold(name)))throw Error('已经有同名课题');
 await transaction(async()=>{
  const dir=await root.getDirectoryHandle(p.name);
  if(!await dir.isSameEntry(p.handle))throw Error('课题已变动，请刷新');
  const old=p.name;
  if(native){await linkWindows();await desktop('rename',old,name)}
  else{
   if(typeof dir.move!=='function')throw Error('请用桌面版改名，或在资源管理器中修改后刷新。');
   try{await dir.move(name)}catch{throw Error('当前浏览器不支持文件夹原位改名，请用桌面版操作。')}
  }
  colorOrder.set(name,p.color);if(focusTopic===old)focusTopic=name;
  if(pref===old)pref=name;
  queue.forEach(q=>{if(q.selected===old)q.selected=name});
  for(const f of p.files)if(f.meta)await remember({...f,project:name});
  undo=undo.filter(op=>op.f.project!==old);
  return '课题文件夹已改名为「'+name+'」'
 })
}
function projectEditor(p){
 if(!p||!p.handle)return notify('请先连接论文目录');
 modal('修改课题名',`<label class="field">课题文件夹<input id="topicName" maxlength="110" value="${esc(p.name)}"></label><p>将同步重命名硬盘中的文件夹，保留其中所有内容。首次操作时，请在 Windows 弹窗中选择同一个论文根目录「${esc(root.name)}」。</p><div class="actions">${btn('close','取消')}<button class="btn primary" id="saveTopic">同步改名</button></div>`);
 $('#saveTopic').onclick=()=>guard(()=>renameProject(p));$('#topicName').select()
}
async function removePaper(f){
 if(!f.meta||f.legacy)await inspect(f);
 modal('从课题移除',`<p class="filePath">${esc(f.project+' / '+f.name)}</p><p>这篇论文会移到论文根目录下的 .PaperDrop-Trash，可从「回收站」恢复。也可直接换到另一个课题。</p><div class="actions">${btn('close','取消')}<button class="btn" id="instead">移动课题</button><button id="removeFile" class="btn danger">移入回收站</button></div>`);
 $('#instead').onclick=()=>guard(()=>editPaper(f,true));
 $('#removeFile').onclick=()=>guard(()=>transaction(async()=>{
   const trash=await root.getDirectoryHandle(trashName,{create:true}),id=Date.now()+'-'+crypto.randomUUID().slice(0,8);
   const filename=id+' - '+f.name.slice(-190),record={project:f.project,name:f.name,meta:f.meta,stamp:Date.now(),file:filename};
   const side=await trash.getFileHandle(id+'.json',{create:true}),out=await side.createWritable();
   await out.write(JSON.stringify(record));await out.close();
   try{await changeFile(f,trashName,filename,f.meta)}
   catch(e){if(!await exists(trash,filename))await trash.removeEntry(id+'.json');throw e}
   return '已移入回收站，可在右上角恢复'
 }))
}
let lost=[];
async function trashDialog(){
 if(!root)return;
 lost=[];let d;try{d=await root.getDirectoryHandle(trashName)}catch(e){if(e.name!=='NotFoundError')throw e}
 if(d)for await(const h of d.values()){
  if(h.kind!=='file'||!/\.pdf$/i.test(h.name))continue;
  const id=h.name.split(' - ')[0],file=await h.getFile();let r={};
  if(/^\d+-[a-f0-9]+$/.test(id))try{r=JSON.parse(await (await (await d.getFileHandle(id+'.json')).getFile()).text())}catch{}
  lost.push({id,r,f:{name:h.name,handle:h,project:trashName,time:file.lastModified,size:file.size}})
 }
 lost.sort((a,b)=>(b.r.stamp||0)-(a.r.stamp||0));
 modal('论文回收站',lost.length?lost.map(({f,r},i)=>`<div class="binItem"><div><b>${esc(r.name||f.name)}</b><div class="sub">${esc(r.project||'未知课题')} · ${dateString(r.stamp||f.time)}</div></div><button class="link" data-act="restore" data-i="${i}">恢复</button><button class="link warn" data-act="destroy" data-i="${i}">永久删除</button></div>`).join(''):'<p>回收站是空的。移除的 PDF 会留在论文根目录下，直到你手动清空对应文件。</p>',{cls:'bin'})
}
function trashAction(i,remove){
 const {f,r,id}=lost[i];
 modal(remove?'永久删除这篇论文？':'恢复论文',`<p class="filePath">${esc(r.name||f.name)}</p>${remove?'<div class="alert">删除后无法通过 BubblePaper 恢复。仅删除回收站里的这一份。</div>':'<label class="field">恢复到<select id="restoreTo">'+projectOptions(r.project)+'</select></label>'}<div class="actions">${btn('close','取消')}<button class="btn ${remove?'danger':'primary'}" id="binGo">${remove?'确认永久删除':'确认恢复'}</button></div>`,{sub:true});
 $('#binGo').onclick=()=>guard(()=>transaction(async()=>{
  const {dir}=await verified(f);
  if(remove)await dir.removeEntry(f.name);
  else{
   if(!$('#restoreTo').value)throw Error('请先创建一个课题');
   await changeFile(f,$('#restoreTo').value,r.name||f.name,r.meta||{title:titleFrom(f.name)})
  }
  if(/^\d+-[a-f0-9]+$/.test(id))await dir.removeEntry(id+'.json').catch(()=>{});
  return remove?'已永久删除回收站中的文件':'论文已恢复'
 }))
}


function projectOptions(name){return projects.map(p=>`<option value="${esc(p.name)}" ${p.name===name?'selected':''}>${esc(p.name)}</option>`).join('')}
function fileMenu(f,x,y){
 if(!f?.handle)return notify('请先连接论文目录');
 const el=$('#context');
 if(el.matches(':popover-open'))el.hidePopover();
 // A context click can arrive before pointerup. Dismiss explicitly instead of losing the menu on release.
 const owner=$('dialog[open]')||document.body;
 if(el.parentNode!==owner)owner.append(el);
 el.innerHTML=[['open','打开论文','BookOpen'],['edit','编辑信息与文件名','FilePenLine'],['retry','重新识别','RefreshCw'],['move','移动到其他课题','FolderInput'],['remove','移入回收站','Trash2']].map(([k,t,icon])=>`<button data-choice="${k}" class="${k==='remove'?'warn':''}">${ic(icon,16)}${t}</button>`).join('');
 el.onclick=e=>{const v=e.target.closest('button')?.dataset.choice;if(!v)return;hideMenu();guard(()=>v==='open'?useViewer(f):v==='remove'?removePaper(f):editPaper(f,v==='move',v==='retry'))};
 if(!el.matches(':popover-open'))el.showPopover();
 el.style.left=Math.max(8,Math.min(x,innerWidth-el.offsetWidth-10))+'px';
 el.style.top=Math.max(8,Math.min(y,innerHeight-el.offsetHeight-10))+'px'
}
function hideMenu(){
 const m=$('#context');
 if(m?.matches(':popover-open'))m.hidePopover();
 if(m&&m.parentNode!==document.body)document.body.append(m)
}
document.addEventListener('pointerdown',e=>{if(!e.target.closest('#context'))hideMenu()},true);
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&$('#context')?.matches(':popover-open')){e.preventDefault();e.stopImmediatePropagation();hideMenu()}},true);
window.addEventListener('resize',hideMenu);
document.addEventListener('scroll',e=>{if(e.target!==$('#context'))hideMenu()},true);
document.addEventListener('contextmenu',e=>{
 const a=e.target.closest('.paper,.bubble,.folder');if(!a||demo)return;e.preventDefault();
 if(a.matches('.paper'))fileMenu(all[a.dataset.i],e.clientX,e.clientY);
 else if(a.dataset.act==='topic')projectEditor(projects[a.dataset.p])
});
document.addEventListener('keydown',e=>{const b=e.target.closest('.paper');if(b&&e.target===b&&(e.key==='Enter'||e.key===' ')){e.preventDefault();b.click()}});
async function editPaper(f,move=false,retry=false){
 if(!f?.handle)return notify('请先连接论文目录');
 if(!f.meta||f.legacy)await inspect(f);
 const data={...f.meta},diff=flag(f);
 let linked=false,readingPage=false,tmp=null;
 const body=`<div class="editorGrid"><div class="editorView" id="editPage"><span class="sub">正在读取 PDF…</span></div>
 <div class="fields">
 <div class="sub currentFile" title="${esc(f.name)}">${esc(f.project)} / ${esc(f.name)}</div>
 <label class="field">论文标题<textarea id="editTitle" rows="2" maxlength="500">${esc(data.title||'')}</textarea></label>
 <div class="twocol"><label class="field">期刊 / 会议<input id="editJournal" value="${esc(data.journal)}"></label>
 <label class="field">发表日期<input id="editDate" value="${esc(data.date)}" placeholder="YYYY 或 YYYY-MM-DD"></label></div>
 <div class="twocol"><label class="field">第一作者<input id="editAuthor" value="${esc(data.author)}"></label><label class="field">DOI<input id="editDoi" value="${esc(data.doi)}"></label></div>
 <div class="sourceLine"><span id="editHint">${esc(authorHint(data))}</span></div>
 <label class="field">所属课题<select id="editProject">${projectOptions(f.project)}</select></label>
 <div class="flex between filenameHead"><span>磁盘文件名</span><button id="useNaming" class="link">按规则生成</button></div>
 <input id="editName" value="${esc(f.name)}" maxlength="240" aria-label="PDF 文件名">
 <div id="editMsg" class="sub"></div></div></div>
 <div class="actions"><button id="editRemove" class="plain warn">${ic('Trash2',16)}移除</button><div class="spacer"></div>${btn('close','取消')}<button class="btn primary" id="editSave">保存并同步</button></div>`;
 modal(move?'移动论文':'编辑论文',body,{cls:'editor'});
 const input=$('#editName'),field=k=>$('#edit'+k[0].toUpperCase()+k.slice(1)),keys=['title','journal','date','author','doi'];
 const initial=suggest(data,settings.format);
 let custom=false;
 function sync(){
  const rule=suggest(data,settings.format);
  if(!custom&&linked)input.value=rule;
  let matches=fold(input.value)===fold(rule);
  $('#editMsg').textContent=!matches?'与命名规则不一致，可按规则生成或保留自定义名。':input.value!==f.name?'保存后会同步修改硬盘中的 PDF 文件名。':diff||'文件名符合命名规则。';
  $('#editMsg').classList.toggle('conflict',!matches)
 }
 for(const k of keys)field(k).oninput=e=>{data[k]=e.target.value;manualEdit(data,k);if(k==='author')$('#editHint').textContent=authorHint(data,tmp?.trace);if(suggest(data,settings.format)!==initial||k==='title')linked=true;sync()};
 input.oninput=()=>{custom=true;sync()};
 $('#useNaming').onclick=()=>{custom=false;linked=true;sync()};sync();
 $('#editRemove').onclick=()=>guard(()=>removePaper(f));
 $('#editSave').onclick=()=>guard(async()=>{
  if(readingPage)throw Error('请等待识别完成');
  const dest=$('#editProject').value,name=clean(input.value).replace(/\.pdf$/i,'')+'.pdf';
  for(const k of keys)data[k]=clean(field(k).value);
  if(!data.title)throw Error('标题不可为空');
  if(!validDate(data.date))throw Error('日期支持 YYYY、YYYY-MM、YYYY-MM-DD，也可以留空');
  Object.assign(data,{manual:true,reviewAuthor:false,uncertain:false,conflict:false,checkTitle:false,reviewYear:false,dateHint:'已人工核对',evidence:[]});
  await transaction(async()=>{
    await changeFile(f,dest,name,data);
    return dest===f.project?'论文信息已同步':'已移至「'+dest+'」'
  })
 });
 const side=$('#editPage');
 async function load(n,prepared){
  if(readingPage)return;
  readingPage=true;side.innerHTML='<span class="sub">正在读取页面…</span>';
  try{
   const file=prepared?.file||await f.handle.getFile(),r=prepared||await readPdf(file,true,n);
   if(!side.isConnected)return;
   tmp={...r,name:f.name,file};$('#editHint').textContent=authorHint(data,tmp.trace);
   side.innerHTML=`${r.image?'<img id="zoomPage" src="'+r.image+'" alt="论文预览">':''}${pager(tmp)}<div id="edNote" class="sub">${esc(r.meta.title)}${evidenceTip(r.meta)}</div><div class="reviewAccess"><button id="editTrace" class="link">${ic('FileText',16)}查看原文</button><button id="applyPage" class="btn soft">${ic('RefreshCw',16)}重新识别</button></div>`;
   side.querySelectorAll('[data-act]').forEach(b=>{let op=b.dataset.act;delete b.dataset.act;b.onclick=()=>guard(()=>load(tmp.pageNo+(op==='pageNext'?1:-1)))});
   if($('#zoomPage'))$('#zoomPage').onclick=()=>modal('第 '+r.pageNo+' 页','<img alt="页面" src="'+r.image+'">',{sub:true,cls:'zoom'});
   $('#editTrace').onclick=()=>openEvidence(tmp,data,(k,s)=>{const el=field(k);el.value=s;el.dispatchEvent(new Event('input'));el.focus()});
   $('#applyPage').onclick=()=>retryDialog(tmp,data,(result,selected)=>{
    if(!side.isConnected)return;
    applyFields(data,result.meta,selected);
    for(const key of selected)field(key).value=data[key];
    if(suggest(data,settings.format)!==initial)linked=true;
    sync();load(data.page,result)
   },async()=>(await verified(f)).file);
   if(retry){retry=false;$('#applyPage').click()}
  }catch{side.textContent='这份 PDF 暂时无法预览，仍可手动编辑。'}finally{readingPage=false}
 }
 if(move)$('#editProject').focus();else $('#editTitle').focus();load(data.page||0)
}
function allSearch(){
 modal('全部课题',`<label class="finder">${ic('Search',17)}<input id="findTopic" placeholder="搜索课题、论文、作者、期刊或 DOI" autofocus></label><div id="folderlist"></div><div class="flex between chooserFoot">${btn('new','新建课题','Plus','link')}${btn('all','查看全部论文','ArrowRight','link')}</div>`,{cls:'finderPanel'});
 function update(){
  const q=$('#findTopic').value.trim(),ps=projects.filter(p=>fold(p.name).includes(fold(q)));
  const papers=q?all.filter(f=>matches(f,q)):[];
  $('#folderlist').innerHTML=ps.map(folder).join('')+(q?`<div class="flex between minihead"><b>匹配论文 · ${papers.length}</b>${papers.length?btn('allMatches','显示全部','ArrowUpRight','link'):''}</div>${papers.slice(0,16).map(f=>paper(f,false)).join('')}`:'')+(!ps.length&&!papers.length?'<p>没有找到匹配内容</p>':'')
 }
 $('#findTopic').oninput=update;$('#findTopic').onkeydown=e=>{if(!e.isComposing&&e.key==='Enter'&&$('#findTopic').value.trim())transferQuery()};
 update();$('#findTopic').focus()
}
function transferQuery(){const q=$('#findTopic').value.trim();$('#box').close();$('#search').value=q;$('#search').dispatchEvent(new Event('input'))}
async function manageAct(a,b,p){
 const f=all[+b.dataset.i];
 switch(a){
 case 'renameTopic':projectEditor(p||projects.find(x=>x.name===focusTopic));break;
 case 'moreFile':{const r=b.getBoundingClientRect();fileMenu(f,r.right-195,r.bottom+3)}break;
 case 'editFile':await editPaper(f);break;
 case 'trash':await trashDialog();break;
 case 'restore':case 'destroy':trashAction(+b.dataset.i,a==='destroy');break;
 case 'allMatches':transferQuery();break;
 case 'readerPick':viewerLabel=await desktop('pick');$('#readerName').textContent=viewerLabel;$('#viewer').value='reader';break;
 case 'pageBack':case 'pageNext':{
   let it=queue[0];working=true;$('#review .spread').inert=true;
   try{await choosePage(it,it.pageNo+(a==='pageNext'?1:-1))}
   finally{working=false;showReview()}
 }break;
 }
}

