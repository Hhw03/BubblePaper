const clean=s=>String(s??'').normalize('NFKC').replace(/\u00ad/g,'').replace(/\s+/g,' ').trim();
const norm=s=>clean(s).toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
// Keep the underlying collection in modification order for the home screen and open actions.
const byName=new Intl.Collator('zh-CN',{sensitivity:'base',numeric:true});
const venueName=f=>clean(f.meta?.journal);
function displayOrder(files,order){
 if(order==='oldest')return files.slice().reverse();
 if(['yearNew','yearOld','authorAZ','authorZA'].includes(order)){
   const author=order.startsWith('author'),sign=['yearOld','authorAZ'].includes(order)?1:-1;
   const key=f=>author?authorOrder(f.meta):validDate(f.meta?.date)?f.meta?.date:'';
   return files.slice().sort((a,b)=>{
    let x=key(a),y=key(b);if(!x||!y)return Number(!x)-Number(!y);
    return sign*byName.compare(x,y)||byName.compare(a.meta?.title||a.name,b.meta?.title||b.name)
   })
 }
 if(order!=='venueAZ'&&order!=='venueZA')return files;
 const direction=order==='venueAZ'?1:-1;
 const rows=files.map(f=>({f,venue:venueName(f),date:clean(f.meta?.date)}));
 rows.sort((a,b)=>{
  if(!a.venue||!b.venue)return Number(!a.venue)-Number(!b.venue);
  const diff=byName.compare(a.venue,b.venue);
  if(diff)return direction*diff;
  // Parsed dates use YYYY, YYYY-MM or YYYY-MM-DD. Keep newest publications first.
  if(a.date!==b.date)return a.date>b.date?-1:1;
  return b.f.time-a.f.time;
 });
 return rows.map(row=>row.f)
}
const titleFrom=name=>name.replace(/\.pdf$/i,'').split(' - ').at(-1).replace(/_/g,' ');
const doiOf=s=>(s.match(/\b10\.\d{4,9}\/[-._;()/:A-Za-z0-9]+/i)?.[0]||'').replace(/[.,;]+$/,'');
const months='jan feb mar apr may jun jul aug sep oct nov dec'.split(' ');
function parsedate(str){
 str=clean(str);let m=str.match(/\b((?:18|19|20)\d\d)(?:[年./-](\d{1,2})(?:[月./-](\d{1,2}))?)?/);
 if(!m)return '';
 let [_,y,mo,d]=m;
 const a=str.slice(0,m.index).match(/(?:(\d{1,2})\s+)?([a-z]{3,9})\.?\s*(\d{1,2})?,?\s*$/i);
 if(a){const n=1+months.indexOf(a[2].toLowerCase().slice(0,3));if(n){mo=n;d=a[1]||a[3]}}
 if(!(mo>=1&&mo<=12))return y;
 let f=y+'-'+String(mo).padStart(2,'0');
 return d>0&&+d<=new Date(+y,+mo,0).getDate()?f+'-'+String(d).padStart(2,'0'):f;
}
const names='Nature Communications|Nature Machine Intelligence|Nature Computational Science|Nature Human Behaviour|Nature Physics|Nature Medicine|Nature Methods|Nature Reviews Physics|Nature Electronics|Scientific Reports|Science Advances|Science Robotics|PNAS Nexus|PNAS|Physical Review Letters|Physical Review Research|Physical Review E|Physical Review X|Physical Review A|Physics Reports|Physics Letters A|Physica A|Applied Network Science|Network Science|Journal of Complex Networks|Social Networks|EPJ Data Science|New Journal of Physics|PLOS Computational Biology|PLOS Biology|PLOS ONE|Proceedings of the National Academy of Sciences|IEEE Transactions on Knowledge and Data Engineering|IEEE Transactions on Network Science and Engineering|IEEE Transactions on Systems, Man, and Cybernetics: Systems|IEEE Access|Expert Systems with Applications|Information Sciences|Knowledge-Based Systems|Pattern Recognition|Chaos, Solitons & Fractals|Chaos|NeurIPS|ICML|ICLR|CVPR|AAAI|KDD|ACL|Social Networks|PRL|PRE|EPL|Nature|Science|Cell'.split('|');
function extract(items,h,meta={},filename='',trace=null){
 const rows=[];
 const entries=items.filter(t=>t.str?.trim()&&Math.abs(t.transform[1])<1).map(t=>({x:t.transform[4],y:h-t.transform[5],size:Math.abs(t.height)||Math.abs(t.transform[3]),w:t.width,s:t.str,nameText:t.nameText})).sort((a,b)=>a.y-b.y||a.x-b.x);
 for(const t of entries){
   let r=rows.at(-1);if(!r||Math.abs(r.y-t.y)>Math.max(2,.29*t.size))rows.push(r={y:t.y,chars:[],size:0});
   r.size=Math.max(r.size,t.size);r.chars.push(t)
 }
 for(const r of rows){let x=-1;r.raw=r.chars.sort((a,b)=>a.x-b.x).map(c=>{let pad=x>=0&&c.x>x+c.size*.16?' ':'';x=c.x+c.w;return pad+c.s}).join('');r.text=clean(r.raw)}
 if(trace)trace.pdf=rows.map(r=>r.raw).join('\n');
 const full=rows.map(r=>r.text).join('\n');
 const lines=rows.filter(r=>r.y<h*.45||r.y>h*.8).map(r=>r.text).filter(l=>l.length<170&&!/received|references/i.test(l));
 let journal='';
 const isJ=(name,l)=>new RegExp('(?:^|[|(\\s])'+name.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(?=\\b|$)','i').test(l);
 for(const j of names)if(lines.some(l=>isJ(j,l)&&(!/^(nature|science|cell|chaos|acl|network science|kdd)$/i.test(j)||new RegExp('^'+j+'\\s*(?:$|\\d|\\||vol|,|\\(|doi)','i').test(l)))){journal=j;break}
 if(!journal)journal=lines.map(l=>l.match(/^((?:(?:international |the |european |american )?journal of |IEEE Transactions on |ACM Transactions on )[a-z ,&:-]{4,85}?)(?:\s+\d+|\s+Vol\.?|$)/i)?.[1]).find(Boolean)||'';
 const arxiv=full.match(/\barXiv\s*:\s*(\d{2})(\d{2})\.\d{4,5}/i);
 const doi=doiOf(full)||doiOf(meta.Subject||'');
 let date='';
 for(const pat of [/(?:first published(?: online)?|published(?: electronically| online)?|publication date|date of publication|online publication|发布日期|出版日期|发表日期)\s*[:：,]?\s*([^\n]{4,28})/ig,/(?:available online|early access)\s*[:：]?\s*([^\n]{4,24})/ig]){
   for(const m of full.matchAll(pat)){date=parsedate(m[1].split(/received|accept|revis/i)[0]);if(date)break} if(date)break
 }
 if(!date&&journal){const l=lines.find(l=>isJ(journal,l)&&/(?:18|19|20)\d\d/.test(l)&&!/received|accept|revised|copyright|©/i.test(l));if(l)date=parsedate(l)}
 if(!journal&&arxiv){journal='arXiv';date=date||'20'+arxiv[1]+'-'+arxiv[2]}
 if(!journal&&/10\.48550\/arxiv/i.test(doi))journal='arXiv';
 const skip=t=>!t||t.length>360||/^(?:research (?:article|paper)|open access|original (?:research|article)|letter|article|review|brief communication|preprint|perspective|report|communication|short communication|full paper|abstract|editorial|technical note|contents lists .*|research|articles?|advance online publication|www\..*|journal homepage.*|https?:.*|doi\s*[:.].*|arxiv:.*|vol\..*|[0-9\W]+)$/i.test(t)&&!/\p{Script=Han}/u.test(t)||(journal&&norm(t)===norm(journal))||/@|received:|published online|issn|www\.|©/i.test(t);
 const candidates=[];
 for(let i=0;i<rows.length;i++){
  let r=rows[i];if(r.y>h*.80||r.size<7||skip(r.text))continue;
  let s=r.text,j=i;
  while(j<i+4&&rows[j+1]&&Math.abs(rows[j+1].size-r.size)<r.size*.09&&rows[j+1].y-rows[j].y<r.size*1.72&&!skip(rows[j+1].text))s+=(s.endsWith('-')?'':' ')+rows[++j].text;
  if(s.length<5||s.length>360)continue;
  const head=journal&&isJ(journal,r.text)&&(r.text.length<journal.length+15||/\d{4}/.test(r.text));
  let score= r.size*1.22+Math.min(s.length/10,6)-Math.abs(r.y/h-.23)*8-(head?25:0)-(s.split(',').length>=4?7:0)-((s.match(/\d/g)?.length||0)>7?8:0);
  if(i>0&&Math.abs(rows[i-1].size-r.size)<.4&&r.y-rows[i-1].y<r.size*1.6)score-=3;
  if((s.match(/\b[A-Z]\./g)||[]).length>1&&/ and |,/.test(s))score-=8;
  candidates.push({s,score,size:r.size})
 }
 candidates.sort((a,b)=>b.score-a.score);
 let title=candidates[0]?.s||'',mt=clean(meta.Title);
 if(mt&&mt.length>6&&mt.length<320&&!skip(mt)&&!/\.pdf|\.docx?|untitled|manuscript|microsoft word|template|^main$|^PII:|sciencedirect|[\\\/].*[\\\/]/i.test(mt)&&(!title||norm(full).includes(norm(mt))||norm(mt).includes(norm(title))))title=mt;
 const uncertain=!title||full.length<60||(!mt&&candidates[0]?.size<11)||/�/.test(title);
 return refinePage(rows,{title:title||titleFrom(filename),journal,date,doi,uncertain,scanned:full.length<24},meta,h,filename,trace);
}
function sanitize(t){
 t=clean(t).replace(/[<>:"/\\|?*\u0000-\u001f]/g,' ').replace(/\s+/g,' ').replace(/[. ]+$/,'').trim();
 if(/^(con|aux|prn|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(t))t='_'+t;
 return t.slice(0,180).replace(/[\uD800-\uDBFF]$/,'').replace(/[. ]+$/,'')
}
function suggest(m,format){
 const fields={year:m.date?.slice(0,4),date:m.date,journal:m.journal,author:m.author,title:m.title};
 const s=format.split(/\s+-\s+/).map(s=>s.replace(/\{(year|date|journal|author|title)\}/gi,(_,k)=>fields[k.toLowerCase()]||'').trim()).filter(Boolean).join(' - ');
 return (sanitize(s)||sanitize(m.title)||'未命名')+'.pdf'
}
const pairs=[['链路预测','link prediction link prediction'],['网络导航','network navigation routing'],['网络韧性','network resilience robustness'],['网络重构','network reconstruction'],['网络反演','network inference'],['最优停止','optimal stopping secretary problem'],['复杂网络','complex networks'],['数学证明','theorem proving formal proof'],['ai4math','mathematical reasoning theorem proving'],['ai for math','ai4math mathematical reasoning theorem proving'],['math4ai','theory machine learning'],['审稿','peer review'],['网络压缩','graph compression'],['时序网络','temporal networks']];
function words(s){
 s=clean(s).toLowerCase();s+=' '+pairs.filter(p=>s.includes(p[0])).map(p=>p[1]).join(' ');
 const tok=s.match(/[a-z][a-z0-9]+|[\u3400-\u9fff]+/g)||[];
 return tok.flatMap(t=>/^[\u3400-\u9fff]/.test(t)?Array.from({length:t.length-1},(_,i)=>t.slice(i,i+2)):/^(the|to|in|on|an|of|for|with|this|by|our|from|and|as|using|based|are|is|or|via|towards?|we|at|into|new|study|through|how|under|that|not|it|arxiv|pdf)$/.test(t)?[]:[t.length>5?t.replace(/s$/,''):t])
}
function recommend(meta,projects){
 const docs=projects.map(p=>[...words(p.name+' '+p.name+' '+p.name),...p.files.flatMap(f=>words(f.meta?.title||titleFrom(f.name)))]);
 const df=new Map;for(const d of docs)for(const w of new Set(d))df.set(w,(df.get(w)||0)+1);
 function vec(ws){
  let v=new Map;for(let w of ws)v.set(w,(v.get(w)||0)+1);
  let n=0;for(let [w,q] of v){let z=(1+Math.log(q))*(1+Math.log((1+docs.length)/(1+(df.get(w)||0))));v.set(w,z);n+=z*z}
  return [v,Math.sqrt(n)||1]
 }
 const [q,n]=vec(words(meta.title));
 return docs.map((d,i)=>{let [v,l]=vec(d),score=0;for(let [w,z] of q)score+=z*(v.get(w)||0);return {p:projects[i],score:score/n/l}}).sort((a,b)=>b.score-a.score)
}
function similarity(x,y){
 const a=norm(x),b=norm(y);if(!a||!b)return 0;if(a===b)return 1;
 if(Math.min(a.length,b.length)<10)return 0;
 const triples=s=>new Set(Array.from({length:s.length-2},(_,i)=>s.slice(i,i+3)));
 const l=triples(a),r=triples(b);return 2*[...l].filter(t=>r.has(t)).length/(l.size+r.size)
}
function duplicate(item,list){
 let best=null;
 for(let f of list){
   if(item===f)continue;
   if(f.hash&&item.hash===f.hash)return {f,type:'文件内容完全相同',level:3};
   if(item.meta.doi&&f.meta?.doi?.toLowerCase()===item.meta.doi.toLowerCase())best={f,type:'DOI 相同',level:2};
   else if(!best&&similarity(item.meta.title,f.meta?.title||titleFrom(f.name))>=.89)best={f,type:'标题相似',level:1}
 }
 return best
}
// Try several tangencies, optimize projected area without distorting radii.
function pack(counts,w,h,gap=13){
 const box=arr=>{let x1=Infinity,y1=Infinity,x2=-Infinity,y2=-Infinity;
 for(const a of arr){x1=Math.min(x1,a.x-a.r);x2=Math.max(x2,a.x+a.r);y1=Math.min(y1,a.y-a.r);y2=Math.max(y2,a.y+a.r)}
 return {x1,y1,dx:x2-x1,dy:y2-y1}};
 let best=[],quality=-Infinity;
 if(!counts.length)return [];
 for(let seed=0;seed<(counts.length<12?36:10);seed++){
   let used=[],g=gap*Math.sqrt(counts.reduce((s,c)=>s+c,0)*Math.PI/(w*h))*1.2;
   for(const r of counts.map(Math.sqrt)){
     let choices=[];if(!used.length)choices.push({x:0,y:0,r});
     for(let a of used){
       const dist=a.r+r+g,steps=used.length===1?1:20;
       for(let j=0;j<steps;j++){
         let theta=(seed*.1745329252+j*Math.PI*2/steps);
         choices.push({x:a.x+dist*Math.cos(theta),y:a.y+dist*Math.sin(theta),r})
       }
       for(let b of used){
         if(a===b)break;
         const dx=b.x-a.x,dy=b.y-a.y,l=Math.hypot(dx,dy),d=b.r+r+g;
         if(l>d+dist)continue;
         const u=(dist**2+l**2-d*d)/(2*l),v=Math.sqrt(Math.max(0,dist**2-u*u));
         for(let s of [-1,1])choices.push({x:a.x+(u*dx+s*v*dy)/l,y:a.y+(u*dy-s*v*dx)/l,r})
       }
     }
     let pick,low=Infinity;
     for(let c of choices){
       if(used.some(b=>(c.x-b.x)**2+(c.y-b.y)**2<(c.r+b.r+g)**2-1e-6))continue;
       let {x1,y1,dx,dy}=box([...used,c]);
       let v=Math.max(dx/w,dy/h)+.12*(dx/w+dy/h)+.15*Math.hypot((c.x-x1-dx/2)/w,(c.y-y1-dy/2)/h);
       if(v<low){low=v;pick=c}
     }
     used.push(pick)
   }
   let {x1,y1,dx,dy}=box(used),z=Math.min(w/dx,h/dy),q=z*(1-.08*Math.abs(dx*z/w-1)-.04*Math.abs(dy*z/h-1));
   if(used.length>1)q*=1-(used[1].x<0?.09:0)-(used[1].y>0?.018:0);
   if(q>quality){quality=q;best=used.map(c=>({x:(c.x-x1-dx/2)*z+w/2,y:(c.y-y1-dy/2)*z+h/2,r:c.r*z}))}
 }
 // For a dominant subject, place its smaller neighbours on two loose arcs.
 if(w/h>1.4&&counts.length>=2&&counts.length<=5&&counts[0]>=2*counts[1]){
   const r0=Math.sqrt(counts[0]),a=[{x:0,y:0,r:r0}],pad=r0*.135;
   for(let i=1;i<counts.length;i++){
     let r=Math.sqrt(counts[i]),sign=i%2===1?1:-1;
     let side=i+2<counts.length;
     let y=(i>2?(i===3?1:-1):i===1?-1:1)*(side||i>2?r+pad*.58:Math.min(r0*.25,r*.65));
     let x=Math.sqrt(Math.max(0,(r0+r+pad)**2-y**2));
     a.push({x:sign*x,y,r})
   }
   let {x1,y1,dx,dy}=box(a),z=Math.min(w/dx,h/dy);
   let ok=a.every((c,i)=>a.slice(0,i).every(b=>Math.hypot(c.x-b.x,c.y-b.y)>c.r+b.r+pad*.65));
   if(ok&&z*r0>=best[0].r*.94){
    const scaleX=Math.min(1.17,1+(w/z-dx)/dx);
    const stretched=a.map(c=>({...c,x:c.x*scaleX}));
    let bb=box(stretched);
    best=stretched.map(c=>({x:(c.x-bb.x1-bb.dx/2)*z+w/2,y:(c.y-y1-dy/2)*z+h/2,r:c.r*z}))
   }
 }
 return best
}
