// Rank physical pages independently. Evidence about publication is attached to the page.
const yearsOK=y=>/^(?:18|19|20)\d{2}$/.test(y)&&+y<=new Date().getFullYear()+2;
const validDate=d=>!d||(/^\d{4}(?:-\d{2}(?:-\d{2})?)?$/.test(d)&&yearsOK(d.slice(0,4))&&parsedate(d)===d);
const coverLine=/cover (?:sheet|page)|downloaded (?:from|by)|terms (?:of|and)|please (?:cite|scroll)|access provided|this article was|view (?:the )?article online|you may also like|recommended citation|copyright notice|repository copy|institutional repository|supplementary material|usage rights|conditions of use|rights reserved|封面|版权声明|免责声明|下载地址|本文链接/i;
const frontText=/^(?:abstract|摘要|摘 要|summary|keywords?|key words|关键词|pacs|introduction|引言|1[. ]+introduction)\b|^(?:摘要|摘\s*要|关键词|引言)/i;
const mast=/^(?:research (?:article|paper)|original article|article|review|letter|arxiv|open access|full paper|journal homepage|www\.|https?:|doi\b|volume\b|published|received|accepted|submitted|copyright|©|isbn|issn|accessed|proceedings of|第\s*\d+\s*卷|publication details)/i;
// Use the byline on the selected page. PDF /Author is a document property, never a byline.
function firstAuthor(s){
 let name=clean(s).replace(/^(?:by\s+|authors?\s*[:：]\s*|作者\s*[:：]\s*)/i,'');
 name=name.split(/\s+(?:and|&|et al\.?)\s*|\s*[;；、|•·]\s*/i)[0];
 name=name.replace(/\s*(?:[\[\(]?\d+(?:\s*[,–-]\s*\d+)*[\]\)]?|[*†‡§✉⁎⊕]+)(?:\s*[,*†‡§⁎✉])+.*$/u,'')
          .replace(/\s*(?:[\[\(]?\d+[\]\)]?|[*†‡§⁎✉])+(?=$|,)/gu,'');
 let parts=name.split(/\s*,\s*/);
 // A comma after a multi-word name separates authors. Keep "Family, Given" intact.
 if(parts.length>1)name=/\s|\p{Script=Han}/u.test(parts[0])||!parts[1]?parts[0]:parts[0]+', '+parts[1];
 return clean(name.replace(/\s+[a-f](?:,\s*[a-f])*$/u,'')).slice(0,100)
}
function authorOrder(m){
 const s=firstAuthor(m?.author||'');
 if(!s||/[,，\u3400-\u9fff]/.test(s))return s;
 const p=s.split(/\s+/);return [p.pop(),...p].join(' ')
}
const notPerson=/(?:\b(?:university|department|institute|school|laboratory|college|research|abstract|academy|received|published|accepted|revised|network[s]?|journal|division|introduction|faculty|corresponding|article|copyright|united|china|science[s]?|editor|group|author[s]?|association|supplementary|materials?|technology|communication|engineering|physics|mathematics|volume|vol|contents|information|press|proceedings|keywords?|review|open access|preprint|report|springer|elsevier|publisher|doi|data|study|international|address|affiliation|contact|funding|institute[s]?|laboratories|results|figures?|methods?|model[s]?|analysis|graphs?|prediction|theory|dynamics|center|centre|computer|computing|copyright|letter[s]?|communications|this|that|the|for|with|from|on|in|of|is|an|a new)\b|大学|期刊|摘要|关键词|方法|研究|学院|中心|学报|引言|日期|发表|出版|在线|收稿|录用|作者|基金|单位|实验室|编辑|通信|通讯|中国|链接|分类号|文献|分析|结果|讨论|附录|网络|科学|理论|系统|技术|信息|数据|目录|论文|本文|模型|来源|正文|图表|物理|数学)/iu;
function inferAuthor(s){
 if(!s||s.length>1200||/^(?:\d{4}|\[|doi\b|https?:)|@|https?:\/\/(?!orcid)/i.test(s))return '';
 // Some older PDF fonts draw the accent after its base letter.
 s=s.replace(/(\p{L})([´˜])/gu,(_,letter,mark)=>(letter+(mark==='´'?'\u0301':'\u0303')).normalize('NFC'));
 s=s.replace(/^\s*(?:by\s+|authors?\s*[:：]\s*|作者\s*[:：]\s*)/i,'')
   .replace(/(?:https?:\/\/)?orcid\.org\/.*|\borcid\b.*/i,'').replace(/[\u1d43\u1d47\u1d9c\u1d48\u1d49\u1da0]/gu,'');
 let name=firstAuthor(s);
 if(!name||name.length>69||notPerson.test(name)||/\d/.test(name))return '';
 if(/^[\u3400-\u9fff]{2,4}(?:\s+[\u3400-\u9fff]{2,4})*$/u.test(name))return name.split(/\s/)[0];
 if(/^[\u3400-\u9fff]\s+[\u3400-\u9fff]{1,2}$/.test(name))return name.replace(/\s+/g,'');
 let parts=name.split(/[\s,]+/);
 if(parts.length<2||parts.length>5||parts.at(-1).length<2&&parts.at(-1)!=='X')return '';
 const word=/^(?:\p{Lu}[\p{L}\p{M}.'’\-]*|(?:de|del|van|von|der|den|da|di|al|dos|la|le))$/u;
 return parts.every(w=>word.test(w))&&parts.some(w=>w.replace(/[^\p{L}]/gu,'').length>1)?name:''
}
function bylineFor(rows,top,cap,h,cover,matchedTitle,corroboratingRows=[]){
 if(!top||top.score<11||cover||top.j>=cap||top.i>20)return null;
 let j=top.j;
 if(matchedTitle){
  let found=false;
  outer:for(let start=0;start<Math.min(25,cap);start++){
   let t='';for(let k=start;k<Math.min(cap,start+5);k++){
    t+=norm(rows[k].text);if(t===norm(matchedTitle)){j=k;found=true;break outer}
   }
  }
  if(!found&&norm(top.title)!==norm(matchedTitle))return null;
 }
 const last=rows[j];
 for(let i=j+1;i<Math.min(j+4,cap);i++){
  const line=rows[i];
  let s=line.text,chars=line.chars||[];
  if(line.size<last.size*.85&&/^(?:[a-z]\b|ID|[0-9,.*†‡✉()\s])+$/u.test(s))continue;
  // A publisher sidebar may share the byline baseline. Require a physical gutter.
  if(/^(?:https?:\/\/doi\.org\/|doi:|received[: ]|accepted[: ])/i.test(s)){
   const split=chars.findIndex((c,k)=>{
    if(!k)return false;
    const prev=chars[k-1],doi=/^(?:https?:\/\/doi\.org\/|doi:\s*10\.)\S+$/i.test(prev.s.trim());
    return c.x-prev.x-prev.w>(doi ? .65 : 2)*line.size
   });
   if(split<0)break;
   chars=chars.slice(split);
   s=clean(chars.map(c=>c.s).join(' '));
  }
  if(line.y-last.y>h*.17||line.y>h*.68||mast.test(s)||coverLine.test(s))break;
  if(/^[\d\s,.*†‡()[\]§-]+$/u.test(s))continue;
  if(line.size>last.size*1.1)break;
  // A large gap on a shared baseline usually separates columns of author names.
  let col='',x=-1;
  for(const c of chars){
   if(x>=0&&c.x-x>1.65*line.size&&inferAuthor(col))break;
   if(x>=0&&c.x-x>.44*line.size&&/^[\u3400-\u9fff]{2,4}$/.test(col.trim())&&/^[\u3400-\u9fff]/.test(c.s))break;
   if(x>=0&&c.x-x>line.size*.16)col+=' ';
   if(c.size>=line.size*.71)col+=c.nameText||c.s;
   x=c.x+c.w
  }
  let name=inferAuthor(col||s);
  if(!name&&corroboratingRows.length&&/[,，&]|\band\b/.test(s)){
   // Confirm the spelling on this page before correcting a small-cap surname.
   const raw=firstAuthor(col||s),match=raw.match(/\s(\p{Ll}[\p{L}-]{2,})$/u);
   if(match){
    const surname=match[1],capital=surname[0].toUpperCase()+surname.slice(1);
    if(corroboratingRows.some(r=>r.text.split(/[^\p{L}-]+/u).includes(capital))){
     name=inferAuthor(raw.slice(0,-surname.length)+capital);
    }
   }
  }
  // Do not hop over a suspicious first row to take a later coauthor or an affiliation.
  if(!name)break;
  const rich=/[,，、*&†‡]|\band\b|\d|^by |^作者/iu.test(s);
  if(!rich&&top.score<15&&cap===rows.length)break;
  if(!rich&&line.size>=last.size*.99&&line.y-last.y<last.size*1.6)break;
  return {name,line:s}
 }
 return null
}
// Follow a visible title across baselines within its column; other-column prose may
// share those baselines. A document title can locate glyphs, never supply a byline.
function titleColumn(rows,title,h){
 const target=norm(title);
 if(target.length<12||target.length>340)return null;
 const head=rows.filter(r=>r.y<h*.55);
 for(const row of head){
  for(const first of row.chars){
   if(first.size<11||!norm(first.s)||!target.startsWith(norm(first.s)))continue;
   let text='',right=first.x,lastY=row.y,broken=false;
   for(const other of head){
    if(other.y<row.y)continue;
    if(other.y-lastY>first.size*2)break;
    for(const c of other.chars){
     if(c.x<first.x-3||Math.abs(c.size-first.size)>first.size*.12)continue;
     const part=norm(c.s);
     if(!part)continue;
     if(!target.startsWith(text+part)){broken=true;break}
     text+=part;right=Math.max(right,c.x+c.w);lastY=other.y;
     if(text===target)break;
    }
    if(broken)break;
    if(text===target){
     const adjacent=head.filter(r=>r.y>=row.y&&r.y<=lastY)
       .flatMap(r=>r.chars.filter(c=>c.x>right+first.size&&c.size<first.size*.8).map(c=>c.x));
     return {left:first.x-4,right:adjacent.length?Math.min(...adjacent)-2:Infinity,y:lastY,size:first.size};
    }
   }
  }
 }
 return null
}
function projectedRow(row,chars){
 let text='',end=-Infinity;
 for(const c of chars){
  if(text&&c.x-end>c.size*.16)text+=' ';
  text+=c.s;end=c.x+c.w;
 }
 return {chars,text:clean(text),y:row.y,size:Math.max(...chars.map(c=>c.size))};
}
function columnAuthor(rows,anchor,height){
 const header=[{text:'',y:anchor.y,size:anchor.size}];
 for(const row of rows){
  if(row.y<=anchor.y||row.y>anchor.y+.17*height)continue;
  const chars=row.chars.filter(c=>c.x>=anchor.left&&c.x<anchor.right);
  if(!chars.length)continue;
  header.push(projectedRow(row,chars));
 }
 return bylineFor(header,{i:0,j:0,score:20},header.length,height,false,'',rows);
}
// A signed short communication may put its signature between the last sentence
// and the bibliography. Require a single aligned signature, an affiliation and
// a numbered reference sequence within that same column.
function endSignature(rows,height){
 if(!rows.slice(0,8).some(r=>/\bbrief communications?\b|\bshort communications?\b/i.test(r.text)))return null;
 const matches=[];
 for(let i=1;i<rows.length;i++){
  const row=rows[i];
  if(row.y<height*.42)continue;
  for(let k=0;k<row.chars.length;k++){
   const c=row.chars[k],prev=row.chars[k-1];
   if(prev&&c.x-prev.x-prev.w<c.size)continue;
   const end=row.chars.findIndex((v,j)=>j>k&&v.x-row.chars[j-1].x-row.chars[j-1].w>c.size*1.7);
   const line=projectedRow(row,row.chars.slice(k,end<0?undefined:end));
   const name=inferAuthor(line.text);
   if(!name||name!==line.text)continue;
   const before=rows.slice(0,i).reverse().find(r=>r.y<row.y&&row.y-r.y<2*c.size&&r.chars.some(t=>Math.abs(t.x-c.x)<3));
   const prior=before?.chars.filter(t=>t.x>=c.x-3).map(t=>t.s).join('')||'';
   if(!/[.!?]\s*$/.test(prior)||/\b(?:corresponding author|correspondence|editor|acknowledgments?|contact person)\b/i.test(prior))continue;
   const aligned=rows.slice(i+1,i+12).filter(r=>r.y-row.y<7*c.size)
    .map(r=>r.chars.find(t=>Math.abs(t.x-c.x)<3)?.s.trim()).filter(Boolean);
   if(/^(?:department|school|institute|university|centre|center|laboratory)\b/i.test(aligned[0]||'')&&
      aligned.some(s=>/^1[.)]\s+\p{Lu}/u.test(s))&&aligned.some(s=>/^2[.)]\s+\p{Lu}/u.test(s)))matches.push({name,line:line.text});
  }
 }
 return matches.length===1?matches[0]:null
}
function refinePage(rows,base,meta,height,filename,trace){
 const r=rows.map(a=>({...a,text:clean(a.text)})).filter(a=>a.text);
 const lines=r.map(x=>x.text),body=lines.join('\n');
 const front=r.findIndex(a=>frontText.test(a.text));
 const cap=front<0?r.length:front;
 const cover=lines.filter(l=>coverLine.test(l)&&/cover (?:sheet|page)|please (?:cite|scroll)|repository copy|recommended citation|download details|view (?:the )?article online|institutional repository|conditions of use|封面|免责声明|下载地址/i.test(l)).length;
 const header=lines.slice(0,Math.min(17,cap)).join('\n');
 // An explicit journal/volume/date imprint identifies the containing issue.
 const imprint=r.filter(a=>a.y<height*.16||a.y>height*.85).map(a=>{
  const parts=a.text.split(/\s*\|\s*/);
  if(parts.length<3)return null;
  if(!/^vol(?:ume)?\.?\s*\d+$/i.test(parts[1]))return null;
  const journal=names.find(name=>norm(name)===norm(parts[0]));
  if(!journal)return null;
  const date=parsedate(parts[2]);
  return date&&validDate(date)?{journal,date,line:a.text}:null;
 }).find(Boolean);
 const alt=header.match(/(?:^|\n)(?:The )?(Social Networks|Physics Letters A|Physica A|Europhysics Letters|EPL|PRL|PRE|PNAS|Physical Review Letters|Nature Physics|Nature Communications|Science Advances|Nature|Science|Cell|[\u3400-\u9fff]{2,12}(?:学报|期刊|杂志|科学|研究|进展))(?=\s|[,(第\d]|$)/i);
 if(!base.journal&&alt)base.journal=alt[1];
 if(imprint)base.journal=imprint.journal;
 const candidates=[];
 for(let i=0;i<Math.min(r.length,28);i++){
  const a=r[i],t=a.text,y=a.y/height;
  if(!(y<.75)||i>=cap||mast.test(t)||t.length<3||coverLine.test(t)||/doi\.org|@[a-z]|^[\d\s.,:;()]+$|^to (?:cite|link)|^pages?\s+\d|^volume /i.test(t))continue;
  const journalHead=base.journal&&norm(t).startsWith(norm(base.journal))&&(t.length<base.journal.length+12||/\d{4}/.test(t));
  if(journalHead||/^(?:journal of |international journal of ).{0,100}\d\d/i.test(t))continue;
  let title=t,j=i;
  while(j+1<cap&&j-i<4){
   const next=r[j+1],s=next.text;
   if(Math.abs(next.size-a.size)>a.size*.14||next.y-r[j].y>a.size*1.84||mast.test(s)||coverLine.test(s)||s.includes('@')||s.length>210||inferAuthor(s)&&/[,*†]/.test(s))break;
   title+=(title.endsWith('-')||/[\u3400-\u9fff]$/.test(title)&&/^[\u3400-\u9fff]/.test(s)?'':' ')+s;j++
  }
  if(title.length>350||norm(title).length<4||!/\p{L}/u.test(title))continue;
  const follow=r[j+1]?.text||'';
  let score=Math.min(29,a.size*800/height)+Math.min(7,title.length/8)-Math.abs(.2-y)*8;
  if(/(university|department of|academy of|institution|^school of|^institute of|学院|大学|[。；]|[.;]\s+[A-Z]|,\s*(?:19|20)\d\d\b)/i.test(title))score-=16;
  if(/^(?:this |we |there |in this |it is |the present )/.test(title)||/; |^.\s+[a-z]{3,} .*[,;]/.test(title))score-=19;
  if(inferAuthor(t)&&/[,*†]| and /.test(t))score-=13;
  if(i&&Math.abs(r[i-1].size-a.size)<a.size*.10&&a.y-r[i-1].y<a.size*1.8)score-=5;
  if(inferAuthor(follow))score+=5;
  if(norm(meta?.Title)===norm(title))score+=8;
  candidates.push({title,score,j,i,size:a.size})
 }
 candidates.sort((a,b)=>b.score-a.score);
 const top=candidates[0],mt=clean(meta?.Title);
 const goodMeta=mt.length>=7&&mt.length<340&&!/microsoft word|untitled|\.pdf$|\.docx?$|template|^main$|copyright|cover page|^PII:|sciencedirect/i.test(mt)&&norm(body).includes(norm(mt));
 if(goodMeta)base.title=mt;
 else if(top&&top.score>=11)base.title=top.title;
 else if(!base.scanned&&(!top||front===0))base.title=titleFrom(filename);
 const isCover=cover>0&&(front<0||cover>1);
 let found=bylineFor(r,top,cap,height,isCover,goodMeta?mt:'');
 if(!found&&!isCover){
  const anchor=titleColumn(r,mt,height);
  if(anchor){
   base.title=mt;
   found=columnAuthor(r,anchor,height);
  }
  if(!found)found=endSignature(r,height);
 }
 base.author=found?.name||'';
 base.authorSource=found?'pdf':'';
 if(trace){trace.line=found?.line||'';trace.pdfAuthor=base.author}
 const evidence=[];
 function candidate(d,kind,weight,line){
  if(!d||!validDate(d))return;
  evidence.push({date:d,kind,weight,line:line.slice(0,145)})
 }
 if(imprint)candidate(imprint.date,'正式卷期',105,imprint.line);
 for(let i=0;i<lines.length;i++){
  const l=lines[i],y=r[i].y/height;
  if(!/(?:18|19|20)\d\d/.test(l)||/downloaded|accessed|retrieved|printed on|last updated|generated on|下载时间|访问日期/i.test(l))continue;
  const explicit=l.match(/(?:first published(?: online)?|published(?: electronically| online| in print)?|date of publication|publication date|online publication|available online|发布日期|出版日期|发表日期|在线发表|正式出版)\s*[:：,]?\s*(.{4,47})/i);
  if(explicit&&!/published (?:by|under)/i.test(explicit[0]))candidate(parsedate(explicit[1].split(/received|accept|revis/i)[0]),/online|在线|available/i.test(explicit[0])?'在线发表':'发表日期',/online|在线|available/i.test(explicit[0])?86:98,l);
  if(/received|accept|revised|submitted|submission|copyright|©|收稿|录用|修回|投稿|预印本|arxiv[: ]/i.test(l))continue;
  if((y<.26||y>.85)&&l.length<200){
   if(/(?:^|\s)\d{1,3}\.\s+\p{Lu}[\p{L}’-]+,/u.test(l))continue;
   let m=l.match(/[（(]\s*((?:18|19|20)\d{2})(?:\/\d{2})?\s*[）)]/);
   const venue=base.journal&&norm(l).includes(norm(base.journal));
   if(m&&(venue||/\bvol\.?|\d+\s*\(|\bpp?\.\s*\d|卷/i.test(l)))candidate(m[1],'卷期年份',94,l);
   if(venue||/\b(?:vol(?:ume)?\.?|issue)\s*\d+|第\s*\d+\s*卷|(?:19|20)\d{2}\s*年.+期/i.test(l)){
    const plain=l.replace(/(?:https?:\/\/|10\.\d{4,9}\/)\S*/gi,'').replace(/\b(?:18|19|20)\d\d\s*[-–]\s*\d{2,}\b/g,'');
    if(!/^\s*\[\d+\]|references/i.test(plain))candidate(parsedate(plain),'期刊或会议页眉',venue?90:78,l);
   }
  }
 }
 if(base.journal==='arXiv'&&base.date)candidate(base.date,'预印本编号',35,'arXiv');
 if(!evidence.length&&base.date&&!/received|accepted|downloaded|accessed|copyright|©|投稿|收稿|录用/i.test(body))candidate(base.date,'待核对',40,'');
 evidence.sort((a,b)=>b.weight-a.weight||b.date.length-a.date.length);
 const chosen=evidence[0],years=[...new Set(evidence.map(e=>e.date.slice(0,4)))];
 const precise=chosen&&evidence.find(e=>e.date.startsWith(chosen.date.slice(0,4))&&e.date.length>chosen.date.length&&e.weight>=85);
 base.date=precise?.date||chosen?.date||'';
 base.evidence=evidence.filter((e,i)=>evidence.findIndex(t=>t.date===e.date)===i).slice(0,4);
 base.conflict=years.length>1;
 base.dateHint=base.conflict?'年份有冲突，请核对':(precise||chosen)?.kind||'未找到可靠的发表日期';
 const quality=(top?Math.min(top.score,32):0)+(front>0?11:0)+(base.journal?3:0)+(base.date?3:0)+(base.doi?2:0)+(base.author?4:0)+(goodMeta?4:0)-(isCover?34:0)-(front===0?22:0)-(base.scanned?40:0)-(top?.size<11?9:0);
 base.pageScore=quality;base.cover=isCover;
 base.uncertain=base.conflict||base.scanned||!top||quality<20||isCover||chosen?.weight<60;
 return base
}
async function readPdf(file,preview=false,selected=0){
 if(file.size>180*1024**2||!file.size)throw Error('单篇文件须为 1 至 180 MB 以内的非空 PDF');
 const engine=await pdfEngine,task=engine.getDocument({data:new Uint8Array(await file.arrayBuffer()),isEvalSupported:false,BinaryDataFactory:Resources,useWorkerFetch:false,useSystemFonts:true,maxImageSize:24e6,verbosity:0});
 try{
  const doc=await task.promise,info=await doc.getMetadata().catch(()=>null),total=doc.numPages;
  const from=selected?Math.max(1,Math.min(selected,total)):1,limit=selected?from:Math.min(3,total);
  const pages=[];
  for(let i=from;i<=limit;i++){
    const page=await doc.getPage(i),v=page.getViewport({scale:1}),content=await page.getTextContent().catch(()=>({items:[]}));
    const props=info?.info||{};
    const trace={info:Object.fromEntries(['Author','Title','Creator','Producer','Subject','CreationDate','ModDate'].map(k=>[k,typeof props[k]==='string'?props[k]:''])),page:i};
    const meta=extract(content.items,v.height,props,file.name,trace);meta.page=i;
    pages.push({page,meta,v,trace});
  }
  const first=pages[0];
  let best=first;
  for(const p of pages.slice(1)){
   if(p.meta.pageScore>best.meta.pageScore+6&&p.meta.pageScore>=23&&(!first.meta.scanned||p.meta.pageScore>=34||p.meta.journal&&p.meta.author))best=p
  }
  const {page,meta,v}=best;
  let image='';
  if(preview)try{
    const viewport=page.getViewport({scale:1536/Math.max(v.width,v.height)}),c=document.createElement('canvas');
    c.width=Math.max(32,Math.round(viewport.width/32)*32);c.height=Math.max(32,Math.round(viewport.height/32)*32);
    const ctx=c.getContext('2d');ctx.scale(c.width/viewport.width,c.height/viewport.height);
    await page.render({canvasContext:ctx,viewport}).promise;
    image=c.toDataURL('image/png');c.width=c.height=0
  }catch{}
  return {meta,image,total,pageNo:meta.page,trace:best.trace}
 }finally{await task.destroy()}
}
function markManual(it){it.meta.manual=true;it.meta.uncertain=!!it.meta.scanned}
async function choosePage(it,n){
 const f=it.file||await it.handle.getFile(),r=await readPdf(f,true,n);
 const tmp={...r,name:f.name,file:f};
 await autoRead(tmp);
 for(let k of it.edited||[])tmp.meta[k]=it.meta[k];
 if(it.edited?.has('author'))tmp.meta.authorSource=it.meta.authorSource;
 tmp.meta.manualKeys=[...it.edited||[]];
 Object.assign(it,{...r,meta:tmp.meta,note:tmp.note||'',engine:tmp.engine});
}
function evidenceTip(m){
 const a=m.evidence||[];
 const text=m.dateHint||(m.date?'':'请核对年份');
 return text?`<div class="date-note ${m.conflict?'conflict':''}" title="${esc(a.map(e=>e.kind+' · '+e.line).join('\n'))}">${esc(text)}${m.conflict?'　'+a.map(e=>esc(e.date)+' '+esc(e.kind)).join(' / '):''}</div>`:''
}
