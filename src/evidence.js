// Volatile page data. Nothing in trace is included in a saved paper or the local search index.
const fieldLabels={title:'论文标题',journal:'期刊 / 会议',date:'发表日期',author:'第一作者',doi:'DOI'};
const sourceName=m=>({manual:'手动填写',pdf:'PDF 署名行',ocr:'内置 OCR 署名行',legacy:'旧版记录，待核对'})[m?.authorSource]||(m?.author?'原有记录':'未确认署名');
function authorHint(m,trace){
 let origin=sourceName(m),different=trace?.info?.Author&&norm(firstAuthor(trace.info.Author))!==norm(m.author);
 if(different)origin+=' · 文件属性未采用';
 if(m.reviewAuthor&&m.previousAuthor)origin+=' · 旧值 '+m.previousAuthor;
 return origin
}
function manualEdit(m,k){
 m.manualKeys=[...new Set([...(m.manualKeys||[]),k])];
 if(k==='author'){m.authorSource='manual';m.reviewAuthor=false}
}
function openEvidence(it,current,put){
 const t=it.trace??={},d=$('#proof');
 const tabNames={pdf:'PDF 文字',ocr:'内置 OCR',model:'小米返回',info:'文件属性'};
 const tip={pdf:'当前页的文字层，按版面分行。多栏、上下标可能错位。',ocr:'图像识别得到的词，按行拼接。低置信度的词也会显示。',model:'小米模型的原始回复，可能有遗漏或推测。作者不会仅凭模型回复填入。',info:'文件属性由生成 PDF 的软件写入。Author 可能是制作者，不参与第一作者判断。'};
 let tab=t.pdf?.trim()?'pdf':t.ocr?'ocr':t.model?'model':'pdf';
 const page=it.pageNo||1;
 const info=Object.entries(t.info||{}).map(([k,v])=>k+' = '+(v||'（空）')).join('\n');
 const lines=()=>[['当前第一作者',current.author||'未填写'],['来源',sourceName(current)],['PDF 署名行',t.line||'没有可靠的署名行'],['文件属性 Author',t.info?.Author||'（空）'],...(t.ocrLine?[['OCR 署名行',t.ocrLine]]:[]),...(t.modelLine?[['小米返回的署名',t.modelLine]]:[]),...(current.previousAuthor?[['升级前的记录',current.previousAuthor]]:[])];
 d.className='sourcePanel';
 d.innerHTML=`<div class="flex between"><h2>识别原文 <small>第 ${page} 页</small></h2>${btn('close','','X','icon','关闭')}</div>
 <div class="origin"></div>
 <div class="sourceTabs">${Object.entries(tabNames).map(([k,v])=>`<button data-layer="${k}">${v}</button>`).join('')}</div>
 <p class="sourceHelp"></p>
 <textarea id="sourceText" readonly spellcheck="false" aria-label="当前来源的文字"></textarea>
 <div class="flex between sourceFooter"><div class="sub" role="status" id="copyNote"></div><button id="fetchText" class="link"></button></div>
 <div class="actions">${put?'<button id="setAuthor" class="btn">填入第一作者</button><button id="setTitle" class="btn">填入标题</button>':''}<div class="spacer"></div><button class="btn" id="copySlice">复制选中</button><button class="btn primary" id="copyText">${ic('Copy',16)}复制全部</button></div>`;
 const area=$('#sourceText'),note=$('#copyNote'),fetch=$('#fetchText');
 function value(){return area.value.slice(area.selectionStart,area.selectionEnd)}
 function sync(){
  if(!area.isConnected)return;
  const v=value();
  $('#copyText').disabled=!area.value;$('#copySlice').disabled=!v;
  if(put){
   $('#setAuthor').disabled=!v.trim()||v.length>120;
   $('#setTitle').disabled=!v.trim()||v.length>500;
  }
  note.textContent=v?'已选 '+v.length+' 字':area.value?'共 '+area.value.length+' 字 · 可选中文字复制'+(put?'或填入':''):'当前来源暂无文字'
 }
 let busy=false;
 function display(){
  d.querySelector('.origin').innerHTML=lines().map(([a,b])=>`<div><span>${esc(a)}</span><b>${esc(b)}</b></div>`).join('');
  d.querySelectorAll('[data-layer]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.layer===tab));
  d.querySelector('.sourceHelp').textContent=tip[tab];
  area.value=(tab==='info'?info:t[tab])||'';area.setSelectionRange(0,0);area.scrollTop=0;
  area.placeholder=({pdf:'本页没有可用的文字层。可切到「内置 OCR」识别这页图片。',ocr:'尚未对当前页运行内置 OCR。点击下方「识别当前页文字」。',model:'当前页没有小米返回记录。可按需在本机运行小米 OCR。',info:'未读取到文件属性。'})[tab];
  fetch.hidden=!['ocr','model'].includes(tab)||!it.image;
  fetch.disabled=busy;fetch.textContent=busy?'正在本机识别…':tab==='ocr'?'识别当前页文字':'运行小米 OCR';
  sync()
 }
 d.querySelectorAll('[data-layer]').forEach(b=>b.onclick=()=>{tab=b.dataset.layer;display()});
 area.onselect=area.onkeyup=area.onmouseup=area.onselectionchange=sync;
 fetch.onclick=async()=>{
  if(busy)return;
  const k=tab;busy=true;display();
  let failure='';
  try{
   if(k==='ocr'){
    const r=await scanVisible(it);
    try{parseScan(r,it.name,t)}catch{}
   }else await getModelText(it)
  }catch(e){failure=k==='model'?'小米 OCR 无法运行，请检查本机模型。':errorText(e)}
  finally{
   busy=false;
   if(d.open&&area.isConnected){display();if(failure)note.textContent=failure}
  }
 };
 async function copy(part){
  const text=part?value():area.value;
  if(!text)return;
  try{await navigator.clipboard.writeText(text)}
  catch{
   area.focus();if(!part)area.select();
   let ok=false;try{ok=document.execCommand('copy')}catch{}
   if(!ok){note.textContent='剪贴板暂不可用，按 Ctrl+C 复制选中文字';return}
  }
  note.textContent='已复制 '+text.length+' 字'
 }
 $('#copyText').onclick=()=>copy(false);$('#copySlice').onclick=()=>copy(true);
 if(put)for(let [id,k] of [['#setAuthor','author'],['#setTitle','title']])$(id).onclick=()=>{
  const s=clean(value());if(!s)return;
  d.close();put(k,s)
 };
 d.onclose=()=>{if(!d.open){d.replaceChildren();d.onclose=null}};
 display();d.showModal()
}

// Shared by an initial import and a fresh multi-page run. Keep page text and image together.
async function resolvePages(it,active=()=>true){
 await autoRead(it);
 if(it.total>1&&(settings.builtin||portableReady&&!settings.disablePortable||settings.ocr)&&it.pageNo===1&&(it.meta.scanned||it.meta.cover||it.meta.uncertain)&&(!it.meta.pageScore||it.meta.pageScore<36||it.meta.cover)){
  for(let n=2;n<=Math.min(3,it.total)&&active();n++)try{
   const v=await readPdf(it.file,true,n);
   if(!v.meta.scanned&&!v.meta.cover&&v.meta.pageScore<22)continue;
   const other={...v,file:it.file,name:it.name};await autoRead(other);
   if(other.meta.pageScore>it.meta.pageScore+5&&other.meta.pageScore>=22||it.meta.cover&&other.meta.pageScore>18&&!other.meta.cover){
    Object.assign(it,v,{meta:other.meta,trace:other.trace,note:other.note||'',engine:other.engine});
    if(it.meta.pageScore>=35)break
   }
  }catch{}
 }
}
function applyFields(dst,candidate,keys){
 for(let k of keys){
  dst[k]=candidate[k];
  if(k==='author'){dst.authorSource=candidate.authorSource;dst.reviewAuthor=false}
  if(k==='date'){for(let attr of ['dateHint','evidence','conflict'])dst[attr]=candidate[attr]}
 }
 dst.page=candidate.page;
}
function retryDialog(it,current,apply,getFile=()=>Promise.resolve(it.file)){
 const page=it.pageNo||1;
 modal('重新识别',`<div class="retryControls"><label>识别范围<select id="range">
 <option value="auto">重新分析前 3 页</option><option value="page">当前第 ${page} 页</option>
 <option value="builtin">当前页 · 强制内置 OCR</option><option value="xiaomi">当前页 · 调用小米 OCR</option></select></label>
 <button class="btn soft" id="again">${ic('RefreshCw',15)}再次识别</button></div>
 <div class="retryResult"></div>
 <div class="actions"><button class="link" id="seeSource">${ic('FileText',16)}查看原文</button><div class="spacer"></div>${btn('close','取消')}<button class="btn primary" id="takeFields">应用所选</button></div>`,{sub:true,cls:'retryPanel'});
 const dialog=$('#sub'),range=$('#range'),res=dialog.querySelector('.retryResult'),take=$('#takeFields'),source=$('#seeSource'),again=$('#again');
 if(page!==1||it.total===1)range.value='page';
 let fresh;
 const active=()=>res.isConnected&&dialog.open;
 function check(){take.disabled=!res.querySelector('input:checked')}
 async function read(){
  const mode=range.value;
  fresh=null;take.disabled=true;again.disabled=true;range.disabled=true;source.disabled=true;
  res.innerHTML='<div class="retryWait">'+ic('LoaderCircle',19,'spin')+'正在重新读取 PDF…</div>';
  try{
   const file=await getFile();
   const r=await readPdf(file,true,mode==='auto'?0:page);
   if(!active())return;
   fresh={...r,file,name:file.name};
   let note='';
   if(mode==='auto')await resolvePages(fresh,active);
   else if(mode==='page')await autoRead(fresh);
   else if(mode==='builtin'){
    // Explicitly rerun from pixels, independent of the previous cached fields.
    try{
     const result=await scanVisible(fresh),m=parseScan(result,file.name,fresh.trace);
     fresh.meta={...m,page,scanned:true,uncertain:true};fresh.engine='内置中英文 OCR'
    }catch(e){note=errorText(e)+'。本次仅显示文字层。'}
   }else{
    try{await runOCR(fresh)}
    catch{note=fresh.trace?.model?'小米返回内容无法解析，请查看原文。':'小米 OCR 无法运行。本次仅显示文字层。'}
   }
   if(!active())return;
   const m=fresh.meta;
   if(m.title===titleFrom(file.name)&&m.uncertain&&!fresh.trace.pdf?.includes(m.title))m.title='';
   const locked=new Set(current.manualKeys||[]);
   const rows=Object.keys(fieldLabels).map(k=>{
    const v=clean(m[k]),prev=clean(current[k]);
    const changed=!!v&&v!==prev;
    const safe=changed&&!locked.has(k)&&!(k==='date'&&m.conflict)&&!(k==='author'&&current.authorSource==='manual');
    return `<label class="compareRow ${changed?'changed':''}"><input type="checkbox" value="${k}" ${changed?'':'disabled'} ${safe?'checked':''}><span>${fieldLabels[k]}${locked.has(k)?'<small>手动修改</small>':''}</span><span>${esc(prev)||'—'}</span><b>${esc(v)||'未识别'}</b></label>`;
   }).join('');
   res.innerHTML=`<p>第 ${fresh.pageNo} 页 · ${esc(fresh.engine||'PDF 文字层')}　第一作者 · ${esc(sourceName(m))}</p>
   <div class="compareRow legend"><span></span><span>字段</span><span>当前内容</span><span>本次识别</span></div>${rows}
   ${evidenceTip(m)}<p class="sub">${esc(note||fresh.note||'')} 只将勾选项填入表单。未识别的字段不会清空原值。</p>`;
   if(!res.querySelector('input:not(:disabled)'))res.insertAdjacentHTML('beforeend','<div class="sub">没有可替换的新值。可切换识别范围，或查看并复制原文。</div>');
   res.onchange=check;check();source.disabled=false
  }catch(e){if(active())res.innerHTML='<p class="alert">'+esc(errorText(e))+'</p>'}
  finally{if(active()){again.disabled=false;range.disabled=false}}
 }
 range.onchange=again.onclick=read;
 source.onclick=()=>openEvidence(fresh,fresh.meta);
 take.onclick=()=>{
  const keys=[...res.querySelectorAll('input:checked')].map(c=>c.value);
  if(!fresh||!keys.length)return;
  dialog.close();apply(fresh,keys)
 };
 read()
}

// Re-read only the first author for one list. Never rename files in a batch.
function batchAuthors(list){
 if(!root||!list.length||working||scanning)return;
 const rows=[...list],canUse=()=>dialog.open&&container.isConnected;
 modal('批量重新识别作者',`<p>本次范围为当前列表的 ${rows.length} 篇论文。检查前三页的标题下方署名，不采用 PDF 文件属性。只更新选中的作者索引，保留文件名与其他字段。</p>
 <label class="flex batchOption"><input type="checkbox" id="scanAuthors" ${settings.builtin?'checked':''}>对扫描页使用内置 OCR，耗时较长</label>
 <div id="authorResults"></div><div class="actions"><span class="sub" id="authorProgress" role="status"></span><div class="spacer"></div>${btn('close','取消')}<button class="btn primary" id="runAuthors">开始识别</button></div>`,{cls:'retryPanel'});
 const dialog=$('#box'),container=$('#authorResults'),hint=$('#authorProgress'),action=$('#runAuthors'),opt=$('#scanAuthors');
 const found=[];
 function count(){const n=container.querySelectorAll('input:checked').length;action.disabled=!n;action.textContent='确认所选 '+n+' 篇'}
 async function run(){
  if(working||scanning)return;
  action.disabled=true;opt.disabled=true;action.textContent='识别中…';
  let missing=0,same=0;
  for(let i=0;i<rows.length&&canUse();i++){
   const f=rows[i];hint.textContent='正在读取 '+(i+1)+' / '+rows.length;
   try{
    if(f.legacy||!f.meta)await inspect(f);
    if(!canUse())return;
    const {file}=await verified(f);
    let r=await readPdf(file,false);
    if(opt.checked&&r.meta.scanned){
     for(let j=1;j<=Math.min(3,r.total)&&canUse();j++){
      let probe={...await readPdf(file,true,j),file,name:f.name};
      if(probe.meta.scanned)try{await builtinOCR(probe)}catch{}
      if(probe.meta.author&&!probe.meta.cover){r=probe;break}
     }
    }
    const existing=f.meta||{},was=existing.reviewAuthor?existing.previousAuthor||existing.author:existing.author;
    if(!r.meta.author){missing++;continue}
    if(!existing.reviewAuthor&&existing.author===r.meta.author){same++;continue}
    const manual=existing.manualKeys?.includes('author')||['legacy','manual'].includes(existing.authorSource)||r.meta.authorSource==='ocr';
    found.push({f,was,name:r.meta.author,origin:r.meta.authorSource,page:r.pageNo,manual,raw:r.trace.ocrLine||r.trace.line||''})
   }catch{missing++}
  }
  if(!canUse())return;
  hint.textContent=found.length+' 篇可核对，'+same+' 篇相同，'+missing+' 篇未确认';
  if(!found.length){action.textContent='没有可更新项';return}
  container.innerHTML=`<div class="compareRow legend"><span></span><span>论文与署名行</span><span>原记录</span><span>本次识别</span></div>`+found.map(({f,was,name,page,raw,manual},i)=>`<label class="compareRow changed"><input type="checkbox" value="${i}" ${manual?'':'checked'}><span>${esc(f.meta?.title||f.name)}<small>第 ${page} 页 · ${esc(raw)}</small></span><span>${esc(was)||'—'}${manual?'<small>请手动核对</small>':''}</span><b>${esc(name)}</b></label>`).join('');
  container.onchange=count;count();action.onclick=()=>guard(save)
 }
 async function save(){
  if(working||scanning||!canUse())return;
  const choices=[...container.querySelectorAll('input:checked')].map(el=>found[+el.value]);
  working=true;action.disabled=true;dialog.inert=true;let saved=0;
  try{
   for(const {f,name,origin,page} of choices){
    try{
     const {file}=await verified(f);
     const digest=await hashOf(file);if(f.hash&&digest!==f.hash)continue;f.hash=digest;
     const updated={...f.meta,author:name,authorSource:origin,page,reviewAuthor:false,manual:true,manualKeys:[...new Set([...(f.meta?.manualKeys||[]),'author'])]};
     await remember({...f,meta:updated});
     const rec=await cache(metaKey(f));if(rec?.author!==name||rec?.reviewAuthor)continue;
     f.meta=updated;saved++
    }catch{}
   }
  }finally{dialog.inert=false;working=false;dialog.close();render();notify('已核对 '+saved+' 篇作者'+(saved<choices.length?'，另有 '+(choices.length-saved)+' 篇未保存，请刷新后重试':'，文件名未改动'))}
 }
 action.onclick=()=>guard(run)
}
