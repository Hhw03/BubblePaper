// Worker assets are in the application itself. Idle eviction releases the WASM heap.
let offlineWorker=null,idleOCR,workChain=Promise.resolve();
function releaseOCR(){clearTimeout(idleOCR);offlineWorker?.terminate();offlineWorker=null}
function offlineRecognize(image){
 const job=workChain.then(()=>new Promise((resolve,reject)=>{
  clearTimeout(idleOCR);
  const cold=!offlineWorker;
  if(cold){
   const path=URL.createObjectURL(new Blob([toBytes(OCRPACK.code)],{type:'text/javascript'}));
   try{offlineWorker=new Worker(path)}finally{URL.revokeObjectURL(path)}
  }
  const fail=reason=>{clearTimeout(limit);releaseOCR();reject(Error(reason))};
  const limit=setTimeout(()=>fail('内置 OCR 超时'),90000);
  offlineWorker.onerror=e=>fail(e.message||'内置 OCR 启动失败');
  offlineWorker.onmessage=e=>{
   clearTimeout(limit);
   if(e.data.error)return fail(e.data.error);
   idleOCR=setTimeout(releaseOCR,60000);resolve(e.data)
  };
  const raw=toBytes(image.slice(image.indexOf(',')+1));
  offlineWorker.postMessage({image:raw.buffer,assets:cold?OCRPACK.data:null},[raw.buffer])
 }));
 workChain=job.catch(()=>{});return job
}
function parseScan(result,filename,trace={}){
 const lines=new Map(),bounds=new Map();let H=0;
 for(let row of result.tsv.split('\n')){
   let cols=row.split('\t');
   const [level,page,block,par,line,word,x,y,w,h,confidence]=cols.slice(0,11).map(Number);
   if(level===1){H=h;continue}
   if(level===4){bounds.set([page,block,par,line].join('.'),{h,y});continue}
   if(level!==5||!w||!h||confidence<12)continue;
   let key=[page,block,par,line].join('.');
   if(!lines.has(key))lines.set(key,[]);
   lines.get(key).push({s:clean(cols.slice(11).join(' ')),x,y,w,h,confidence});
 }
 const k=800/(H||1500),items=[];
 for(const [line,words] of lines){
  let s=words.map(w=>w.s).join(' ').replace(/(?<=\p{Script=Han}) +(?=\p{Script=Han})/gu,'').replace(/\s*([，。、：])\s*/gu,'$1').replace(/(\d)\s*([年月日])\s*/g,'$1$2').trim();
  // Keep word gaps separate from text. Only a byline may use a wide gap as a name separator.
  let nameText=words.map((w,i)=>{
   const prev=words[i-1];
   const split=i&&w.x-prev.x-prev.w>Math.max(6,.38*Math.min(w.h,prev.h))&&/\p{Script=Han}$/u.test(prev.s)&&/^\p{Script=Han}/u.test(w.s);
   return (split?'、':'')+w.s
  }).join(' ').replace(/(?<=\p{Script=Han}) +(?=\p{Script=Han})/gu,'');
  if(!s)continue;
  const chars=words.filter(t=>t.s.length>1||/\p{Script=Han}/u.test(t.s)),boxes=chars.length?chars:words;
  const heights=boxes.map(t=>t.h).sort((a,b)=>a-b);
  // TSV word boxes can lose descenders or stretch across adjacent glyphs.
  const boundsOfLine=bounds.get(line),typical=heights[Math.floor(heights.length*.65)];
  const trust=boundsOfLine&&boundsOfLine.h>.55*typical&&boundsOfLine.h<1.6*typical;
  const size=Math.round((trust?boundsOfLine.h:typical)*k*1.17);
  let last=trust?boundsOfLine.y+boundsOfLine.h:Math.max(...boxes.map(t=>t.y+t.h)),left=Math.min(...boxes.map(t=>t.x)),right=Math.max(...boxes.map(t=>t.x+t.w));
  items.push({str:s,nameText,transform:[size,0,0,size,left*k,800-last*k],height:size,width:(right-left)*k})
 }
 if(!items.length)throw Error('没有找到可读的文字');
 const proof={};
 const m=extract(items,800,{},filename,proof);
 m.authorSource=m.author?'ocr':'';
 trace.ocrLine=proof.line||'';trace.ocrAuthor=m.author||'';
 const visible=items.map(t=>t.str).join('\n');
 if(!m.journal)m.journal=visible.match(/(?:^|\n)([\u3400-\u9fff]{2,15}(?:学报|杂志|科学|研究|进展))(?=\s|第|\d|$)/m)?.[1]||'';
 if(!m.date&&m.journal&&!/received|accepted|downloaded|收稿|接收|投稿/i.test(visible)){
  const source=items.find(t=>t.str.includes(m.journal)&&/(?:19|20)\d\d/.test(t.str)&&!/收稿|接收|投稿/.test(t.str));
  if(source)m.date=parsedate(source.str);
 }
 if(m.title===titleFrom(filename)||!/[\p{L}]/u.test(m.title))m.title='';
 if(result.score<32&&!m.doi)throw Error('图片文字不清晰，建议手动核对');
 return m
}
function updateMeta(it,m,label){
 if(!m.title&&!m.journal&&!m.date&&!m.doi&&!m.author&&!it.trace?.modelLine)throw Error('未识别到标题或出处');
 let changed=false;
 for(let key of ['title','journal','date','doi','author']){
   if(it.edited?.has(key))continue;
   if(key==='author'&&!(m.authorSource==='ocr'&&it.trace?.ocrLine&&it.trace.ocrAuthor===m.author))continue;
   if(m[key]&&(!it.meta[key]||key==='title'&&it.meta.uncertain)){
    it.meta[key]=m[key];if(key==='author')it.meta.authorSource=m.authorSource;changed=true;
   }
 }
 it.note=label+(changed?' · 请核对结果':' · 已保留现有信息');
 // Scanned pages require individual review even if all fields look plausible.
 if(m.pageScore!==undefined){it.meta.pageScore=m.pageScore;it.meta.cover=m.cover}
 if(m.date&&m.date===it.meta.date){it.meta.dateHint=m.dateHint||'模型建议，请核对';it.meta.evidence=m.evidence||[];it.meta.conflict=m.conflict}
 it.meta.uncertain=it.meta.scanned||it.meta.conflict||(!m.title&&it.meta.uncertain);
 it.engine=label
}
async function scanVisible(it){
 if(!it.image)throw Error('无法预览该页');
 const result=await offlineRecognize(it.image);
 const trace=it.trace??={};
 // Keep transcribed words before confidence or field filtering. Never persist page text in the index.
 const raw=new Map;
 for(const row of result.tsv.split('\n')){
  const a=row.split('\t');if(a[0]!=='5'||!a[11])continue;
  let k=a.slice(1,5).join('/');if(!raw.has(k))raw.set(k,[]);
  raw.get(k).push(a.slice(11).join('\t'))
 }
 trace.ocr=[...raw.values()].map(line=>line.join(' ')).join('\n');
 if(!trace.ocr)throw Error('本页未识别出文字');
 return result
}
async function builtinOCR(it){
 if(!it.image)throw Error('无法预览该页');
 const result=await scanVisible(it);
 updateMeta(it,parseScan(result,it.name,it.trace),'内置中英文 OCR')
}
let portableReady=false;
const portableHost='http://127.0.0.1:47862',portableModel='PaperDrop-Xiaomi';
async function detectPortable(){
 if(!native)return false;
 try{
  const r=await bridge('model-state');
  return r.headers.get('X-Model')==='ready'||r.headers.get('X-Model')==='running'
 }catch{return false}
}
async function portableComplete(image,instruction){
 const start=await bridge('model-start');
 if(start.headers.get('X-Model')!=='running')throw Error('小米引擎未启动，请检查便携包');
 const key=start.headers.get('X-OCR-Key');
 if(!/^[a-f0-9]{32}$/.test(key||''))throw Error('本地识别会话未就绪');
 const headers={Authorization:'Bearer '+key,'Content-Type':'application/json'};
 let connected=false;
 for(let i=0;i<100;i++){
   try{
    const r=await fetch(portableHost+'/v1/models',{headers,redirect:'error',signal:AbortSignal.timeout(2500)});
    if(r.ok&&(await r.json()).data?.some(m=>m.id===portableModel)){connected=true;break}
    if(r.status===401||r.status===403)break
   }catch{}
   if(i%4===3&&(await bridge('model-state')).headers.get('X-Model')!=='running')throw Error('小米引擎已停止，请检查端口及模型文件');
   await new Promise(r=>setTimeout(r,500))
 }
 if(!connected)throw Error('小米引擎未就绪。请确认 47862 端口可用');
 const payload={model:portableModel,temperature:0,max_tokens:384,stream:false,chat_template_kwargs:{enable_thinking:false},
   messages:[{role:'user',content:[{type:'image_url',image_url:{url:image}},{type:'text',text:instruction}]}]};
 const r=await fetch(portableHost+'/v1/chat/completions',{method:'POST',headers,body:JSON.stringify(payload),redirect:'error',signal:AbortSignal.timeout(150000)});
 if(!r.ok)throw Error('小米模型未能解析该页');
 return (await r.json()).choices?.[0]?.message?.content||''
}
async function autoRead(it){
 await autoReadFields(it);
 if(!it.image||it.meta.author||it.meta.cover||!settings.builtin||it.trace?.ocr||
    it.edited?.has('author')||it.meta.manualKeys?.includes('author'))return;
 try{
  const result=await scanVisible(it);
  const candidate=parseScan(result,it.name,it.trace);
  if(candidate.author&&!candidate.cover&&candidate.title&&similarity(candidate.title,it.meta.title)>=.8){
   it.meta.author=candidate.author;
   it.meta.authorSource='ocr';
  }
 }catch{/* Keep the PDF fields when this optional byline pass has no evidence. */}
}
async function autoReadFields(it){
 const useXiaomi=settings.ocr||portableReady&&!settings.disablePortable;
 if(it.meta.conflict&&it.meta.date&&!it.meta.scanned)return;
 if(it.meta.cover&&it.meta.pageScore<16&&!it.meta.scanned&&!useXiaomi)return;
 const weak=it.meta.uncertain||!it.meta.date||!it.meta.journal;
 if(!it.image||!weak)return;
 if(useXiaomi){
  if(it.meta.scanned&&settings.builtin){
   try{await builtinOCR(it)}catch{}
  }
  try{await runOCR(it);return}catch{it.note='小米 OCR 未就绪，可在设置中检查'}
 }
 if(settings.builtin&&!it.trace?.ocr&&(it.meta.scanned||it.meta.uncertain)){
  try{await builtinOCR(it);if(useXiaomi)it.note='小米不可用，已改用内置 OCR · 请核对'}
  catch{it.note='未能可靠识别，请手动核对当前页'}
 }
}

// A one-page diagnostic, independent of the user's PDFs. The number is present
// only in the image. A connected endpoint alone is not proof of visual inference.
async function probePortable(button){
 const result=$('#probeResult');
 button.disabled=true;
 result.textContent='正在识别本机生成的测试图，首次加载可能较慢…';
 try{
  const c=document.createElement('canvas');c.width=1024;c.height=736;
  const g=c.getContext('2d'),number=String(1000+crypto.getRandomValues(new Uint32Array(1))[0]%9000);
  g.fillStyle='white';g.fillRect(0,0,c.width,c.height);g.fillStyle='#111';
  g.font='24px Arial';g.fillText('BubblePaper    /    OCR Test',72,74);
  g.font='bold 54px Arial';g.fillText('Network Study '+number,72,210);
  g.font='25px Arial';g.fillText('Alex Li',72,295);
  g.fillText('Journal of Complex Networks',72,347);g.fillText('Published 23 October 2024',72,393);
  const raw=await portableComplete(c.toDataURL('image/png'),'Extract key information in the image\n{"title":"","journal":"","publication_date":""}');
  const fields=JSON.parse(raw.slice(raw.indexOf('{'),raw.lastIndexOf('}')+1));
  const read=clean(fields.title);
  if(!/network\s*study/i.test(read)||!read.includes(number))throw Error('识别结果与测试图不符');
  result.textContent='小米 OCR 测试通过，已读出「'+read.slice(0,60)+'」。'
 }catch(e){
  result.textContent='测试未通过。'+(/小米|本地|会话|测试图/.test(e.message)?e.message:'请检查引擎与模型文件，或改用内置 OCR。')
 }finally{button.disabled=false}
}
