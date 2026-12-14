const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ic=(name,size=18,cls='')=>`<svg width="${size}" height="${size}" class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name]}</svg>`;
const btn=(id,text,icon='',cls='btn',title='')=>`<button data-act="${id}" title="${esc(title)}" class="${cls}">${icon?ic(icon):''}${text}</button>`;
const palette=[
 ['#cce6ff','#86bdff','#679aff','#102f67','#4c8ef4','#e8f2ff'],
 ['#e7dfff','#c2afff','#ab91fc','#3f2679','#9972f2','#f1ebff'],
 ['#c8f7ec','#7ddfc4','#52cdb0','#07544a','#2fb794','#dff8f2'],
 ['#ffe8c6','#ffc887','#ffa76e','#803a14','#f39647','#fff2e1'],
 ['#ffe0e6','#ffa6c6','#fe86b0','#781e43','#ec7096','#ffedf4'],
 ['#e4f5b4','#b7dd74','#9ace63','#34571e','#80b838','#f2f9e5'],
 ['#cceff7','#81d8ed','#4bc1dc','#13516b','#39aecf','#e4f8fb'],
 ['#fff0ac','#ffdf73','#fbc44c','#75480b','#dda52b','#fff8df']
];
const colors=i=>['light','mid','base','ink','solid','pale'].map((k,j)=>'--'+k+':'+palette[i%palette.length][j]).join(';');
const percent=n=>n>0&&100*n/all.length<.1?'<0.1':String(Math.round(1000*n/(all.length||1))/10);
const native=location.hostname==='127.0.0.1'&&/^\/[a-f0-9]{32}\/$/.test(location.pathname);
let demo=true,query='',focusTopic='',fullList=false,issueOnly=false,toastTimer,workIndex=0,previewMode=0;
const exampleTitles=['Link prediction in complex networks: A survey','Predicting missing links in temporal networks','Structural similarity and link prediction','Link prediction with graph neural networks','Learning from the topology of evolving networks','Community structure and missing links','Predicting links across different networks','Formal theorem proving with language models','Navigation in complex networks','Optimal stopping with a sliding window'];
function example(many=false){
 demo=true;colorOrder=new Map;focusTopic='';query='';fullList=false;issueOnly=false;$('#search').value='';
 let k=0;projects=(many?[42,25,16,11,8,6,5,3,2,1]:[7,1,1,1]).map((n,j)=>{
  const name=['Link Prediction','AI for Math','网络导航','最优停止','网络重构','Math4AI','审稿机制','网络韧性','时序网络','知识图谱'][j];
  return {name,files:Array.from({length:n},(_,i)=>{
    const idx=many?[0,7,8,9][j]:k;
    const title=exampleTitles[idx]&&i===0?exampleTitles[idx]:many?name+' · 示例论文 '+(i+1):exampleTitles[k];
    let time=Date.now()-((many?i*11+j:[0,3,5,7,8,9,10,1,2,4][k])+.001)*86400000;k++;
    return {name:title+'.pdf',time,project:name,meta:{title,journal:['Physics Reports','arXiv','Nature Physics','Journal of Applied Probability'][j]||'示例',date:String(2026-(i%5))}}
  })}
 });flatten();
 // Keep color order deterministic for equal-size sample folders.
 projects.sort((a,b)=>b.files.length-a.files.length||exampleTitles.indexOf(a.files[0].meta.title)-exampleTitles.indexOf(b.files[0].meta.title));projects.forEach((p,i)=>p.id=p.color=i);
 render()
}
function notify(text,action,label='撤销'){
 let el=$('#toast');el.textContent=text;if(action){let b=document.createElement('button');b.textContent=label;b.onclick=()=>{el.className='';guard(action)};el.append(b)}
 el.className='on';clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.className='',action?9500:4800)
}
function errorText(e){return e.name==='NotAllowedError'?'请重新连接并授权论文目录':e.name==='NotFoundError'?'目录或文件已移动，请刷新':e.message||String(e)}
async function guard(fn){try{return await fn()}catch(e){if(e.name==='AbortError')return;let d=$$('dialog[open]').at(-1);if(d){let el=d.querySelector('.err');if(!el){el=document.createElement('div');el.className='err alert';d.prepend(el)}el.textContent=errorText(e);d.scrollTop=0}else notify(errorText(e))}}
function modal(title,body,options={}){
 hideMenu();const d=$(options.sub?'#sub':'#box');d.className=options.cls||'';
 d.innerHTML=`<div class="flex between"><h2>${esc(title)}</h2>${btn('close','','X','icon','关闭')}</div>${body}`;
 if(!d.open)d.showModal()
}
let observer=new ResizeObserver(()=>drawCloud());
function drawCloud(){
 const el=$('#cloud');if(!el||!all.length)return;
 let p=projects.filter(p=>p.files.length),count=all.length;
 if(p.length>23)p=[...p.slice(0,22),{id:22,name:'其余 '+(p.length-22)+' 个课题',files:{length:p.slice(22).reduce((s,t)=>s+t.files.length,0)},more:true}];
 let w=el.clientWidth,h=el.clientHeight;if(!w||!h)return;
 let layout=pack(p.map(t=>t.files.length),w-12,h-12,p.length>12?9:15);
 el.innerHTML=p.map((t,i)=>{
   let {x,y,r}=layout[i],d=r*2,n=t.files.length;
   const val=settings.unit==='pct'?percent(n):n,unit=settings.unit==='pct'?'%':'篇';
   const size=Math.min(62,d*.203,d*1.20/(String(val).length+1.2)),small=Math.min(21,Math.max(11.5,d*.097));
   const wrap=d>83&&d*.85>=small*(t.name.replace(/[^\x00-\xff]/g,'00').length*.55);
   return `<button aria-label="${esc(t.name)}，${n} 篇，${esc(percent(n))}%" title="${esc(t.name)} · ${n} 篇 · ${esc(percent(n))}%" class="bubble" data-p="${t.id}" data-act="${t.more?'topics':'topic'}" style="${colors(t.color??t.id)};width:${d}px;height:${d}px;left:${6+x-r}px;top:${6+y-r}px;--large:${size}px;--small:${small}px;animation-delay:${Math.min(i*40,220)}ms">
   ${wrap?' <span class="topic cut">'+esc(t.name)+'</span>':''}${d>52&&size>=12?'<strong>'+esc(val)+'<span>'+unit+'</span></strong>':''}${d>210?'<span class="n">'+(settings.unit==='pct'?n+' 篇论文':esc(percent(n))+'%')+'</span>':''}</button>`
 }).join('')
}
function folderButton(p){
 const n=p.files.length;return `<button class="folder" data-p="${p.id}" data-act="topic" style="${colors(p.color??p.id)}" title="${esc(p.name)} · ${esc(percent(n))}%"><div class="ico">${ic('Folder',21)}</div><div class="lab"><div class="flex between"><b class="cut">${esc(p.name)}</b><div class="count">${n} 篇</div></div><div class="track"><div style="width:${100*n/(all.length||1)}%"></div></div></div></button>`
}
function folder(p){
 if(!p.handle)return folderButton(p);
 return `<div class="folderline">${folderButton(p)}<button class="icon topicpen" data-act="renameTopic" data-p="${p.id}" aria-label="修改课题名" title="修改课题名">${ic('PencilLine',15)}</button></div>`
}
function dateString(t){const d=new Date(t),now=new Date();let since=Math.round((Date.UTC(now.getFullYear(),now.getMonth(),now.getDate())-Date.UTC(d.getFullYear(),d.getMonth(),d.getDate()))/86400000);return since===0?'今天':since===1?'昨天':d.toLocaleDateString('zh-CN')}
const orderOptions=[
 ['latest','修改时间 · 最新优先'],['oldest','修改时间 · 最早优先'],
 ['venueAZ','期刊 / 会议 · A → Z'],['venueZA','期刊 / 会议 · Z → A'],
 ['yearNew','发表年份 · 新 → 旧'],['yearOld','发表年份 · 旧 → 新'],
 ['authorAZ','第一作者 · A → Z'],['authorZA','第一作者 · Z → A']
];
function sortControl(){
 return `<label class="paper-sort" title="按发表日期、第一作者、期刊或修改时间排序。空项排在最后。">
  ${ic('ArrowDownWideNarrow',16)}
  <select id="paperOrder" aria-label="论文排序方式">${orderOptions.map(([key,label])=>`<option value="${key}"${settings.paperOrder===key?' selected':''}>${label}</option>`).join('')}</select>
  ${ic('ChevronDown',15)}</label>`
}
function paperRows(list,home,term){
 const byVenue=!home&&['venueAZ','venueZA'].includes(settings.paperOrder);
 const visible=home?list.slice(0,5):displayOrder(list,settings.paperOrder);
 return visible.map(f=>paper(f,byVenue)).join('')||'<div class="empty">'+(issueOnly?'没有待核对的论文':term?'没有找到匹配的论文':'这个课题还没有论文')+'</div>'
}
function paper(f,byVenue){
 const p=projects.find(p=>p.name===f.project);
 const venue=venueName(f)||(byVenue?'未识别期刊 / 会议':'');
 const year=f.meta?.date?.slice(0,4);
 const idx=all.indexOf(f),issue=flag(f);
 const subtitle=[venue?'<span class="venue-highlight">'+esc(venue)+'</span>':'',esc(year),esc(f.meta?.author)].filter(Boolean).join('<i>·</i>')||esc(f.name);
 const act=f.handle?`<div class="filetools"><button data-act="editFile" data-i="${idx}" title="编辑论文和文件名" class="icon">${ic('PencilLine',16)}</button><button data-act="moreFile" data-i="${idx}" title="更多操作" class="icon">${ic('Ellipsis',18)}</button></div>`:'<span class="filetools muted">'+ic('ArrowUpRight',17)+'</span>';
 return `<div tabindex="0" role="button" class="paper" data-act="open" data-i="${idx}" title="${esc(f.project+' / '+f.name)}"><span class="pdf">PDF</span><div style="min-width:0"><span class="ttl cut">${esc(f.meta?.title||titleFrom(f.name))}</span><span class="sub cut metadata">${subtitle}${issue?' <span class="issue">'+esc(issue)+'</span>':''}</span></div><span class="tag" style="${colors(p?.color??p?.id??0)}"><i class="dot"></i><span class="cut">${esc(f.project)}</span></span><time class="sub" title="文件修改时间">${dateString(f.time)}</time>${act}</div>`
}
function render(){
 observer.disconnect();$('#trash').hidden=!root;$('#trash').innerHTML=ic('Trash2',17);
 $('#root').innerHTML=ic('FolderOpen',18)+'<span class="cut">'+esc(root?.name||saved?.name||'连接论文目录')+'</span>'+ic('ChevronDown',15);
 $('#float').classList.toggle('on',native?settings.ball:!!pip);$('#float').innerHTML=ic('PictureInPicture2',18)+'<span>悬浮球</span>';
 const home=!focusTopic&&!query&&!fullList&&!issueOnly;
 if(!demo&&focusTopic&&!projects.some(p=>p.name===focusTopic)){focusTopic='';return render()}
 const term=query.toLowerCase();
 const baseList=all.filter(f=>(!focusTopic||f.project===focusTopic)&&(!term||matches(f,term)));
 const pending=baseList.filter(flag),list=issueOnly?pending:baseList;
 const ps=projects.filter(p=>fold(p.name).includes(fold(term)));
 $('#main').innerHTML=(demo?`<div class="guide"><span>${saved?'上次的目录需要重新授权。':'这是示例视图。'}连接论文目录后，每个子文件夹都会显示为一个课题。</span><div class="row">${btn('demo',previewMode?'10 篇示例':'更多课题','','link')}${btn('connect',saved?'重新授权':'选择目录','FolderOpen','btn primary')}</div></div>`:'')+
 `<div class="flex between heading"><div style="min-width:0">${home?'':btn('home','课题总览','ChevronLeft','link')}<div class="flex titleLine"><h1 class="cut">${esc(issueOnly?'待核对论文':query?'搜索结果':focusTopic|| (fullList?'全部论文':'我的课题'))}</h1>${focusTopic&&!demo?btn('renameTopic','','PencilLine','icon','修改课题文件夹名'):''}</div><div class="sub row">${home?projects.length+' 个课题 <span class="sep">/</span> ':''}${list.length} 篇论文 ${issueOnly?btn('issues','取消筛选','X','uncounted'):pending.length?btn('issues',pending.length+' 篇待核对','','uncounted','只显示需要核对的论文'):''}<span class="sep">·</span> 拖入 PDF 归档</div></div>
 <div class="tools">${!demo?btn('refresh','','RefreshCw','icon','重新扫描目录'):''}${undo.length?btn('undo','','Undo2','icon','撤销最近一次归档'):''}${queue.length?btn('review','待归档 '+queue.length,'Files','btn soft'):''}${btn('new','新建课题','Plus')}${btn('import','导入论文','Upload','btn primary')}</div></div>`+
 (home?`<section class="overview"><div class="panel chart"><div class="bar"><h3>论文分布</h3><div class="tabs">${['pct','num'].map((k,i)=>btn(k,i?'篇数':'占比','',k===settings.unit?'active':'')).join('')}</div></div>
 ${all.length?'<div id="cloud"></div>':`<div class="empty">${ic('Files',46)}<h3>把第一篇论文拖进来</h3>归档后，气泡会按每个课题的论文数量显示。${btn('import','选择 PDF','Upload','btn soft')}</div>`}</div>
 <div class="panel topics"><div class="bar"><h3>课题文件夹</h3>${btn('topics','全部 '+projects.length,'ChevronRight','link')}</div><div class="topiclist">${projects.map(folder).join('')||'<div class="empty">还没有课题</div>'}</div><div class="foot">${btn('new','新建课题','FolderPlus','link')}<span>${demo?'示例数据':'本地目录'}</span></div></div></section>`:'')+
 (term&&ps.length?'<div class="flex wrap">'+ps.map(p=>`<button data-act="topic" data-p="${p.id}" class="btn">${ic('Folder')}${esc(p.name)}</button>`).join('')+'</div>':'')+
 `<div class="flex between recent"><h2>${home?'最近更新':'论文列表'}</h2>${home?btn('all','查看全部','ArrowUpRight','link'):(!demo&&list.length?'<div class="listActions"><button id="retryAuthors" class="btn" title="重新识别当前列表的第一作者">'+ic('ScanText',15)+'重新识别作者</button>'+sortControl()+'</div>':sortControl())}</div>
 <section class="panel" id="papers">${!home?'<div class="tableline"><span>论文与出版信息</span><span>所属课题</span><span>修改时间</span><span></span></div>':''}${paperRows(list,home,term)}</section>`;
 if($('#retryAuthors'))$('#retryAuthors').onclick=()=>batchAuthors(list);
 if(!home)$('#paperOrder').onchange=e=>{
   settings.paperOrder=e.target.value;
   const line=$('#papers .tableline');$('#papers').innerHTML=paperRows(list,false,term);if(line)$('#papers').prepend(line);
   cache('settings',settings)
 };
 if($('#cloud')){drawCloud();observer.observe($('#cloud'))}
}
function homePage(){focusTopic='';query='';fullList=false;issueOnly=false;$('#search').value='';render();window.scrollTo(0,0)}
function showSettings(){
 modal('偏好设置 · BibblePaper 1.3.4',`<div class="field">论文根目录</div><div class="flex between"><b class="cut">${esc(root?.name||'尚未连接')}</b>${btn('change','更换目录','FolderOpen','link')}</div>
 ${native?`<label class="field">打开已归档 PDF 的方式<select id="viewer"><option value="browser">在浏览器中打开</option><option value="system">Windows 默认 PDF 阅读器</option><option value="reader">指定桌面阅读器</option></select></label><div class="flex between"><span id="readerName" class="sub">${esc(viewerLabel||'首次使用需选定阅读器')}</span>${btn('readerPick','选择应用程序','BookOpen','link')}</div>`:'<p class="sub">独立网页使用浏览器打开 PDF。桌面版可选本地阅读器。</p>'}
 <label class="field">文件名格式<input id="format" value="${esc(settings.format)}"></label>
 <div class="sub" style="margin:8px 0">可用字段为 {year}、{date}、{journal}、{author}、{title}。用「 - 」连接，空字段自动略过。</div>
 ${btn('default','恢复默认格式','','link')}<div class="ocr-zone">
 <div class="flex between"><h3>离线识别</h3><span class="badge">中英文模型已内置</span></div>
 <label class="flex"><input type="checkbox" id="embedded" ${settings.builtin?'checked':''}>扫描件自动使用内置 OCR</label>
 <div class="sub">Tesseract 支持英文和简体中文，首次使用无需联网。</div>
 <div class="ocr-xiaomi"><b>小米 OCR</b><span>${portableReady?'便携模型文件已找到':'选配'}</span></div>
 ${portableReady?'<label class="flex"><input type="checkbox" id="localai" '+(!settings.disablePortable?'checked':'')+'>优先使用同目录的小米模型</label><div class="row">'+btn('probe','测试小米 OCR','ScanText','link')+'<span class="sub" id="probeResult" role="status">使用测试图，不读取你的论文。</span></div>' :'<div class="sub">未检测到便携模型。Windows 版请将原有的 engine 和 models 文件夹与 BibblePaper.exe 放在同一目录。</div>'}
 <label class="flex"><input type="checkbox" id="ocr" ${settings.ocr?'checked':''}>使用另装的 Ollama 补全信息</label>
 <div class="sub">如启用便携版，优先使用便携模型。只在本机处理候选页面。</div></div>
 <details><summary>配置小米 OCR 的 Ollama 版本</summary><p>安装 Ollama 后，联网下载一次模型，之后保持本地服务开启，可断网使用。</p><code>ollama pull ${model}</code><br>${btn('check','检查本机模型','ScanText','link')}<small id="checked"></small><p>也可以在本机 Ollama 已启动时点击下面的按钮。仅本次下载需要联网，不会发送论文。</p><button data-act="pull" class="btn soft">联网下载模型（约 1.8 GB）</button><div id="pullStatus" class="sub" style="margin-top:8px"></div></details>
 <details><summary>目录、查重与撤销</summary><p>只统计根目录下每个非隐藏一级课题文件夹内的 PDF。只复制归档，不移动原文件。推荐基于标题与课题名的 TF-IDF 匹配。文件内容、DOI、标题分开检查。撤销仅移除本次会话归档且未改动的副本。</p><p>当前程序为离线版 1.3。快捷键 Ctrl + K 搜索，Esc 关闭。${native?'右击悬浮球或托盘图标可退出桌面程序。':'浏览器的画中画窗口用作悬浮入口，关闭主窗口时结束。'}</p></details>
 <div class="actions">${btn('close','取消')}${btn('save','保存设置','','btn primary')}</div>`)
 if($('#viewer'))$('#viewer').value=settings.viewer;showPull()
}
function topicDialog(){return allSearch()}
async function newTopic(){
 if(!root){if($('#box').open)$('#box').close();await connect();if(!root)return}
 modal('新建课题',`<label class="field">在「${esc(root.name)}」下创建文件夹<input id="newName" maxlength="100" placeholder="例如，网络演化" autofocus></label><div class="actions">${btn('close','取消')}${btn('create',$('#review').open?'创建并选中':'创建课题','','btn primary')}</div>`,{sub:true});
 $('#newName').onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)$('[data-act=create]').click()}
}
let pref='',pip=null,reading=false;
async function enqueue(files){
 files=[...files].filter(f=>/\.pdf$/i.test(f.name));if(!files.length)return notify('请选择 PDF 文件');
 if(!queue.length)pref=demo?'':focusTopic;
 for(let file of files)queue.push({file,name:file.name,state:'waiting'});
 render();if(!$('#review').open||queue.length===files.length)showReview();else if(queue.length>1&&queue[0].state==='ready'&&!$('[data-act=batch]')&&!working)showReview();processQueue()
}
async function processQueue(){
 if(reading)return;reading=true;
 try{
  while(queue.some(it=>it.state==='waiting')){
   let it=queue.find(x=>x.state==='waiting');it.state='reading';
   try{
     if(it.file.size>180*1024**2||!it.file.size)throw Error('仅处理单篇 180 MB 以内的非空 PDF');
     if(!new TextDecoder().decode(await it.file.slice(0,1024).arrayBuffer()).includes('%PDF-'))throw Error('文件不是有效的 PDF');
     it.hash=await hashOf(it.file);
     try{Object.assign(it,await readPdf(it.file,true))}
     catch{it.meta={title:titleFrom(it.name),journal:'',date:'',doi:'',uncertain:true};it.note='PDF 无法解析，请检查加密状态或手动填写'}
     if(it.meta.scanned)it.note='扫描件或文字层不可读，请核对标题';
     if(it.image&&(it.meta.scanned||it.meta.uncertain||!it.meta.journal||!it.meta.date||!it.meta.author&&settings.builtin)){
       if((settings.ocr||portableReady&&!settings.disablePortable||settings.builtin&&it.meta.uncertain)&&it===queue[0]&&$('#review').open){
        it.note=portableReady&&!settings.disablePortable||settings.ocr?'正在本机运行小米 OCR…':'正在用内置中英文 OCR 分析论文…';
        showReview();it.note='';
       }
       await resolvePages(it,()=>queue.includes(it))
     }
     it.state='ready';it.dupe=await findDupe(it,queue.slice(0,queue.indexOf(it)));
   }catch(e){it.state='error';it.note=errorText(e)}
   if(it!==queue[0]&&it.image&&queue.indexOf(it)>2)it.image='';
   if($('#review').open&&!working){if(queue[0]===it)showReview();else progress()}
  }
 }finally{reading=false;progress()}
}
function progress(){
 const el=$('#progress');if(el)el.textContent='待归档 '+queue.length+' 篇 · 已分析 '+queue.filter(it=>it.state==='ready').length+' 篇';
 const batch=$('[data-act=batch]');if(batch)batch.disabled=reading||working;
}
function showReview(){
 const d=$('#review'),it=queue[0];if(!it){d.close();render();background(epoch);return}
 d.innerHTML=`<div class="flex"><h2>归档论文</h2><div class="sub" id="progress"></div><div class="spacer"></div>${btn('close','','X','icon','稍后继续')}</div>`;
 const head=d.innerHTML;
 if(it.state!=='ready'){
  d.innerHTML=head+`<div class="empty">${it.state==='error'?ic('CircleAlert',36):ic('LoaderCircle',32,'spin')}<b style="overflow-wrap:anywhere">${esc(it.name)}</b>${esc(it.note||'正在比较前 3 页…')}${btn('skip','跳过本篇')}</div>`;
 }else{
  const m=it.meta;
  it.dupe=duplicate(it,demo?[]:all);
  d.innerHTML=head+`<div class="spread"><section class="viewer">
   ${it.image?`<img id="page1" data-act="zoom" src="${it.image}" alt="论文预览，点击放大">`:ic('FileText',65)}
   ${pager(it)}<span class="cut sub">${esc(it.name)}</span><div class="reviewAccess">${btn('source','打开 PDF','ArrowUpRight','link')}${btn('raw','查看原文','FileText','link')}${btn('rerun','重新识别','RefreshCw','btn soft')}</div></section>
   <section class="info"><div class="flex between"><span class="badge">${ic('ScanText',15)}${esc(it.note||(m.uncertain?'信息可能不完整，请核对':'已读取论文'))}</span>${it.image?'<div class="row ocr-tools">'+btn('builtinNow','内置 OCR','ScanText','link')+btn('ocrNow','小米 OCR','Sparkles','link')+'</div>':''}</div>
   <div id="dup"></div>
   <label class="field">论文标题<textarea id="title" rows="2" maxlength="500">${esc(m.title)}</textarea></label>
   <div class="twocol"><label class="field">期刊 / 会议<input id="journal" placeholder="可留空" value="${esc(m.journal)}"></label><label class="field">发表日期<input id="date" placeholder="YYYY 或 YYYY-MM-DD" value="${esc(m.date)}"></label></div>${evidenceTip(m)}
   <div class="twocol"><label class="field">第一作者<input placeholder="未确认，可手动填写"  id="author" value="${esc(m.author)}"></label><label class="field">DOI<input id="doi" value="${esc(m.doi)}"></label></div><div class="sourceLine"><span id="sourceHint">${esc(authorHint(m,it.trace))}</span>${btn('raw','查看来源','FileText','link')}</div>
   <div class="filename"><div class="sub">归档文件名</div><b id="suggest"></b></div>
   <div class="target"><div class="flex between"><b>选择归档课题</b>${root?btn('new','新建课题','Plus','link'):''}</div>
   ${root?`${projects.length>6?'<input id="filter" placeholder="筛选课题…" autocomplete="off">':''}<div id="choices"></div>`:btn('connect','先选择论文目录','FolderOpen','btn primary')}</div>
   <div id="reviewmsg" class="sub" style="margin-top:10px"></div>
   </section></div><div class="bottom"><div class="row">${btn('skip','跳过本篇','','plain')}${queue.length>1?btn('next','稍后处理','ChevronRight','plain'):''}</div><div class="row">${queue.length>1&&root?btn('batch','批量放入同一课题','Files'):''}${btn('clear','取消本批','','plain')}<button id="confirmFile" data-act="confirmFile" class="btn primary" disabled>确认归档</button></div></div>`;
  for(const key of ['title','journal','date','author','doi'])$('#'+key).oninput=e=>{m[key]=e.target.value;manualEdit(m,key);(it.edited??=new Set()).add(key);if(key==='author')$('#sourceHint').textContent=authorHint(m,it.trace);choices()};
  if($('#filter'))$('#filter').oninput=choices;choices();
  if(!it.image&&!it.previewTried){it.previewTried=true;readPdf(it.file,true,it.pageNo).then(v=>{it.image=v.image;if(v.image&&it===queue[0]&&d.open&&!working)showReview()}).catch(()=>{})}
 }
 if(!d.open)d.showModal();d.scrollTop=0;progress()
}
function choices(){
 let it=queue[0],m=it.meta,dup=it.dupe=duplicate(it,demo?[]:all);$('#suggest').textContent=suggest(m,settings.format);
 $('#dup').innerHTML=dup?`<div class="alert"><strong>${esc(dup.type)} · ${esc(dup.f.project)}</strong><br>${esc(dup.f.name)}<br>${btn('existing','查看已有论文','','link')}${btn('skip','跳过本篇','','link')}</div>`:'';
 const chosen=root&&projects.find(p=>p.name===it.selected);
 const confirm=$('#confirmFile');
 confirm.disabled=!chosen||!clean(m.title);
 confirm.title=!root?'请先连接论文根目录':!chosen?'请选择一个课题':!clean(m.title)?'请先填写标题':'复制到「'+chosen.name+'」';
 $('#reviewmsg').textContent=confirm.disabled?confirm.title:'将复制到「'+chosen.name+'」'+(dup?'，重复项会再次确认。':'，保留原文件。');
 if(!$('#choices'))return;
 const term=$('#filter')?.value.toLowerCase()||'';
 let sorted=recommend(m,projects).filter(({p})=>fold(p.name).includes(fold(term)));let top=sorted[0]?.score>.045?sorted[0].p:null;
 sorted.sort((a,b)=>Number(b.p.name===pref)-Number(a.p.name===pref));
 $('#choices').innerHTML=sorted.map(({p,score})=>`<button data-act="file" data-p="${p.id}" aria-pressed="${chosen===p}" class="btn ${p===top||p.name===pref?'soft':''}" style="${colors(p.color??p.id)}">${chosen===p?'✓ ':p===top?ic('Sparkles',14)+'推荐 · ':'<i class="dot"></i>'}<span class="cut">${esc(p.name)}</span></button>`).join('')||'<small>暂无匹配课题，可以新建一个。</small>'
}
async function fileOne(p,keep=false){
 if(working||scanning)return;if(!validDate(queue[0].meta.date))throw Error('请核对发表日期，支持 YYYY、YYYY-MM、YYYY-MM-DD 或留空');working=true;
 const it=queue[0];let done=false;
 try{
   $('#reviewmsg').textContent='正在校验内容与已有论文…';
   $('#review').querySelector('.info').inert=true;
   const dup=await findDupe(it,[],true);
   if(dup&&!keep){
    modal('确认保留副本',`<div class="alert">${dup.type} · ${esc(dup.f.project)}<br>${esc(dup.f.name)}</div><p>仍将此文件复制到「${esc(p.name)}」吗？如有重名将自动追加序号。</p><div class="actions">${btn('close','返回')}${btn('existing','查看已有文件')}<button class="btn primary" data-act="keep" data-p="${p.id}">保留两份</button></div>`);it.dupe=dup;return
   }
   await archive(it,p);queue.shift();done=true;pref=p.name
 }finally{
  working=false;
  if(done){render();showReview();if(!queue.length)notify('已归档至「'+p.name+'」',undoLast)}
  else{$('#review .info').inert=false;choices()}
 }
}
async function batchDialog(){
 const ready=queue.filter(q=>q.state==='ready');
 if(!ready.length)return;
 modal('批量归档',`<p>共 ${queue.length} 篇。确认后只处理标题、日期与期刊齐全且没有重复提示的论文，其余留在队列中逐篇核对。</p>
 <label class="field">目标课题<select id="dest">${projects.map(p=>`<option value="${p.id}">${esc(p.name)}</option>`).join('')}</select></label><details><summary>检查全部文件名</summary>${ready.map(q=>'<p>'+esc(suggest(q.meta,settings.format))+'</p>').join('')}</details>
 <div class="actions">${btn('close','取消')}${projects.length?btn('applybatch','开始归档','','btn primary'):btn('new','新建课题','Plus')}</div>`)
}
async function batch(p){
 if(working||reading||scanning)return;working=true;let done=0,n=queue.length;
 $('#box').innerHTML='<h2>正在归档</h2><p id="stat">正在检查文件…</p>';
 try{
  for(let it of [...queue]){
    if(it.state!=='ready'||it.meta.uncertain||!it.meta.date||!it.meta.journal||!clean(it.meta.title))continue;
    if(await findDupe(it,[],true))continue;
    try{await archive(it,p);queue.splice(queue.indexOf(it),1);done++;$('#stat').textContent='已归档 '+done+' / '+n}catch(e){it.note=errorText(e);break}
  }
 }finally{
  working=false;$('#box').close();render();showReview();const s='已归档 '+done+' 篇，'+queue.length+' 篇留待核对';
  if($('#reviewmsg'))$('#reviewmsg').textContent=s;else notify(s,done?undoLast:null,'撤销上篇')
 }
}
async function openPDF(f){
 if(!f.handle&&!f.file)return notify('示例仅演示布局，连接目录后可打开实际论文');
 let file=f.file||await f.handle.getFile();
 const url=URL.createObjectURL(new Blob([file],{type:'application/pdf'}));window.open(url,'_blank','noopener,noreferrer');setTimeout(()=>URL.revokeObjectURL(url),90000)
}
async function toggleFloat(){
 if(native){settings.ball=!settings.ball;await bridge(settings.ball?'show':'hide');await cache('settings',settings);render();return}
 if(pip){pip.close();return}
 if(!window.documentPictureInPicture)throw Error('此浏览器不支持画中画，请使用 Windows 桌面版或新版 Edge / Chrome');
 pip=await documentPictureInPicture.requestWindow({width:236,height:152});
 const doc=pip.document;doc.title='BibblePaper';doc.body.style='margin:0;display:grid;place-items:center;background:#f4f8ff;height:100vh;font:14px sans-serif;color:#214684;cursor:pointer';
 doc.body.innerHTML=`<div style="text-align:center;pointer-events:none"><div style="width:66px;height:66px;background:linear-gradient(150deg,#def1ff,#a3c6ff);border-radius:50%;display:grid;place-items:center;margin:0 auto 10px"><img width="40" src="${$('#brand img').src}"></div>拖入 PDF</div>`;
 doc.body.onclick=()=>{window.focus();$('#pick').click()};
 doc.ondragover=e=>{e.preventDefault();doc.body.style.background='#dfebff'};
 doc.ondrop=e=>{e.preventDefault();doc.body.style.background='#f4f8ff';window.focus();enqueue(e.dataTransfer.files)};
 pip.addEventListener('pagehide',()=>{pip=null;render()},{once:true});render()
}
const bridge=async cmd=>{let r=await fetch('./'+cmd,{cache:'no-store',redirect:'error'});if(!r.ok)throw Error('桌面连接已关闭，请重新打开 BibblePaper');return r};
async function receive(){
 try{
  const res=await bridge('next');
  if(res.headers.has('X-Ball')&&(res.headers.get('X-Ball')==='1')!==settings.ball){
    settings.ball=res.headers.get('X-Ball')==='1';$('#float').classList.toggle('on',settings.ball);cache('settings',settings)
  }
  if(res.status===200){
   const name=decodeURIComponent(res.headers.get('X-Name')||'paper.pdf');
   const bytes=await res.blob();
   if(bytes.size){await enqueue([new File([bytes],name,{type:'application/pdf'})]);await bridge('ack')}
  }
 }catch{}finally{setTimeout(receive,800)}
}
async function act(b){
 let a=b.dataset.act,p=projects[+b.dataset.p],dlg=b.closest('dialog');
 if(working)return;
 switch(a){
 default:return manageAct(a,b,p);
 case 'home':homePage();break;
 case 'close':dlg.close();break;
 case 'connect':await connect();break;
 case 'change':$('#box').close();await connect(true);break;
 case 'demo':example(previewMode=1-previewMode);break;
 case 'import':$('#pick').click();break;
 case 'pct':case 'num':settings.unit=a;render();await cache('settings',settings);break;
 case 'refresh':await scan(true);notify('已重新读取目录');break;
 case 'issues':issueOnly=!issueOnly;render();window.scrollTo(0,0);break;
 case 'topic':dlg?.close();issueOnly=false;focusTopic=p.name;query='';$('#search').value='';render();window.scrollTo(0,0);break;
 case 'topics':topicDialog();break;
 case 'all':dlg?.close();issueOnly=false;query=focusTopic=$('#search').value='';fullList=true;render();window.scrollTo(0,0);break;
 case 'open':await useViewer(all[b.dataset.i]);break;
 case 'default':$('#format').value=DEFAULT;break;
 case 'probe':await probePortable(b);break;
 case 'pull':await pullModel();break;
 case 'check':$('#checked').textContent='检查中…';try{$('#checked').textContent=await checkModel()?'已找到本地模型':'尚未下载对应模型'}catch{$('#checked').textContent='未连接，请先启动本地 Ollama'}break;
 case 'save':if(!/\{title\}/i.test($('#format').value))throw Error('命名规则必须保留 {title}');if($('#viewer')){if($('#viewer').value==='reader'&&!viewerLabel)throw Error('请先选择 PDF 阅读器应用程序');settings.viewer=$('#viewer').value}settings.format=$('#format').value;settings.builtin=$('#embedded').checked;settings.ocr=$('#ocr').checked;if($('#localai'))settings.disablePortable=!$('#localai').checked;await cache('settings',settings);dlg.close();render();break;
 case 'new':if(dlg?.id==='box')dlg.close();await newTopic();break;
 case 'create':{b.disabled=true;try{let t=await createFolder($('#newName').value);dlg.close();if($('#review').open){pref=t.name;queue[0].selected=t.name;showReview()}else notify('已创建「'+t.name+'」')}finally{b.disabled=false}}break;
 case 'source':await openPDF(queue[0]);break;
 case 'existing':await useViewer(queue[0].dupe.f);break;
 case 'review':showReview();break;
 case 'skip':queue.shift();render();showReview();break;
 case 'next':queue.push(queue.shift());showReview();break;
 case 'clear':queue=[];showReview();break;
 case 'undo':await undoLast();break;
 case 'raw':{
  const it=queue[0];openEvidence(it,it.meta,(k,s)=>{const el=$('#'+k);el.value=s;el.dispatchEvent(new Event('input'));el.focus()})
 }break;
 case 'rerun':{
  const it=queue[0];
  retryDialog(it,it.meta,(r,keys)=>{
   if(queue[0]!==it)return;
   applyFields(it.meta,r.meta,keys);
   for(let k of keys)(it.edited??=new Set()).add(k);
   Object.assign(it,{trace:r.trace,pageNo:r.pageNo,image:r.image,total:r.total,note:'已应用所选字段，请核对',engine:r.engine});showReview()
  })
 }break;
 case 'zoom':modal('论文预览','<img alt="当前页预览" src="'+queue[0].image+'">',{cls:'zoom'});break;
 case 'file':if(root&&p){queue[0].selected=p.name;choices()}break;
 case 'confirmFile':{
  const it=queue[0],chosen=projects.find(p=>p.name===it?.selected);
  if(root&&chosen&&it.state==='ready'&&clean(it.meta.title))await fileOne(chosen)
 }break;
 case 'keep':dlg.close();await fileOne(p,true);break;
 case 'batch':await batchDialog();break;
 case 'applybatch':await batch(projects[+$('#dest').value]);break;
 case 'builtinNow':case 'ocrNow':{
  const item=queue[0],builtin=a==='builtinNow';working=true;
  const msg=$('#reviewmsg');msg.textContent=builtin?'正在离线识别当前页…':'正在调用本地小米 OCR…';$('#review .info').inert=true;
  try{if(builtin)await builtinOCR(item);else await runOCR(item);showReview()}
  catch{if(item.trace?.model||item.trace?.ocr){item.note='部分信息无法解析，请查看原文';showReview()}else msg.textContent=builtin?'未能识别清晰信息，请手动核对。':'小米 OCR 不可用。可点“内置 OCR”，或在设置中检查小米模型。'}
  finally{working=false;$('#review .info').inert=false;progress()}
 }break
 }
}
document.addEventListener('click',e=>{let b=e.target.closest('[data-act]');if(b)guard(()=>act(b))});
for(let d of $$('dialog'))d.oncancel=e=>{if(working)e.preventDefault()};
$('#brand').onclick=homePage;$('#root').onclick=()=>guard(()=>root?showSettings():connect());
$('#settings').innerHTML=ic('Settings2',21);$('#settings').onclick=showSettings;
$('#float').onclick=()=>guard(toggleFloat);$('#searchicon').innerHTML=ic('Search',17);
window.addEventListener('beforeunload',e=>{if(queue.length||working||pullJob){e.preventDefault();e.returnValue=''}});
$('#search').oninput=e=>{query=e.target.value.trim();focusTopic='';fullList=false;issueOnly=false;render()};
document.onkeydown=e=>{if($('dialog[open]'))return;if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();$('#search').focus()}if(e.key==='Escape')homePage()};
$('#pick').onchange=e=>{enqueue(e.target.files);e.target.value=''};
$('#dropmsg').innerHTML=ic('Files',49)+'松开鼠标，识别论文';
let overTimer;
document.ondragover=e=>{e.preventDefault();if(!e.dataTransfer.types.includes('Files'))return;e.dataTransfer.dropEffect='copy';document.body.classList.add('drag');clearTimeout(overTimer);overTimer=setTimeout(()=>document.body.classList.remove('drag'),230)};
document.ondrop=e=>{e.preventDefault();document.body.classList.remove('drag');enqueue(e.dataTransfer.files)};
function light(e,enable){
 let b=e.target.closest('[data-p]');if(!b||!b.matches('.folder,.bubble')||(e.relatedTarget instanceof Node&&b.contains(e.relatedTarget)))return;
 if(b.matches('.bubble')&&b.clientWidth<150){
  b.querySelector('.bubbletip')?.remove();
  if(enable){
   const t=document.createElement('div');t.className='bubbletip';
   t.textContent=b.title;t.style.bottom=b.offsetTop<40?'auto':'calc(100% + 9px)';if(b.offsetTop<40)t.style.top='calc(100% + 9px)';
   b.append(t);
   const edge=b.closest('.chart').getBoundingClientRect(),rect=t.getBoundingClientRect();
   t.style.translate=Math.max(edge.left+8-rect.left,Math.min(0,edge.right-8-rect.right))+'px 0'
  }
 }
 for(let t of $$('.folder,.bubble')){let same=t.dataset.p===b.dataset.p;t.classList.toggle('lit',enable&&same);t.classList.toggle('dim',enable&&!same)}
}
document.onmouseover=e=>light(e,true);document.onmouseout=e=>light(e,false);
window.addEventListener('focus',()=>{if(!queue.length&&root&&!$('dialog[open]'))guard(()=>scan())});
setInterval(()=>{if(!document.hidden&&!queue.length&&root&&!$('dialog[open]')&&!scanning&&document.hasFocus())scan().catch(()=>{})},28000);
async function start(){
 Object.assign(settings,await cache('settings')||{});saved=await cache('folder');scope=await cache('scope')||'';colorOrder=new Map(await cache(['colors',scope])||[]);
 portableReady=await detectPortable();if(native)viewerLabel=await desktop('viewer').catch(()=>'');
 if(saved&&await saved.queryPermission({mode:'readwrite'}).catch(()=>false)==='granted'){root=saved;demo=false;try{await scan(true)}catch{root=null;example()}}else example();
 if(native){document.title='BibblePaper · 桌面课题库';if(!settings.ball)await bridge('hide').catch(()=>{});receive()}
}
guard(start);
