"""Synthetic PDFs with the same document creator and different printed authors."""
from flow import *
import json
authors=[
 ('Alex Li, Sarah Lee and Lucas Chen','Alex Li'),
 ('Muhan Zhang and Yixin Chen','Muhan Zhang'),
 ('ALEX ZHAO AND MEI WANG','ALEX ZHAO'),
 ('J. R. Smith1,2,*, Mei Wang3','J. R. Smith'),
 ('Alice de Vries, Bob Li','Alice de Vries'),
 ('Department of Mathematics',''),
 ('Corresponding Author: Jane Doe',''),
 ('',''),
 ('PrintOperator',''),
 ('Robin Xu, Lin Zhao','Robin Xu'),
 ('李明，张伟，王华','李明'),
 ('王 小明，陈静','王小明'),
 ('Muhan Zhang                        Yixin Chen','Muhan Zhang'),
]
def fixture(name,idx):
 d=fitz.open();p=d.new_page(width=610,height=802)
 def line(y,text,size=11):
  if any(ord(c)>255 for c in text):
   p.insert_text((50,y),text,fontsize=size,fontname='china-s')
  else:p.insert_text((50,y),text,fontsize=size)
 line(36,'PNAS 116 (2019) 123',12);line(109,'How information spreads in a social graph',20)
 if name:line(165,name,12)
 line(195,'Institute of Network Science, Department of Mathematics',10)
 line(232,'Published March 4, 2019',10);line(270,'Abstract',13)
 line(309,'We study the temporal ordering of links and follow paths in several networks.',10)
 line(340,'A reference to an unrelated scientist is never a byline.',10)
 d.set_metadata({'author':'PrintOperator','creator':'Mock print driver'})
 filename=b/('byline'+str(idx)+'.pdf');d.save(filename)
 return str(filename)
def wait(p,js):
 for _ in range(500):
  if p.evaluate('Boolean('+js+')'):return
  p.wait_for_timeout(60)
 raise AssertionError(js+' '+p.locator('body').inner_text()[-500:])
def go():
 fs=[fixture(a,i) for i,(a,_) in enumerate(authors)]
 with sync_playwright() as pw:
  br=browser(pw);ctx=br.new_context(viewport=dict(width=1340,height=920),permissions=['clipboard-write','clipboard-read'])
  p=ctx.new_page();errors=[];p.on('pageerror',lambda e: errors.append(str(e)))
  goto(p,serve());p.set_default_timeout(15000)
  def snap(s):p.wait_for_timeout(280);p.screenshot(path=str(b/(s+'.png')))
  p.evaluate("""async()=>{const parent=await navigator.storage.getDirectory();window.disk=await parent.getDirectoryHandle('Research',{create:true});await disk.getDirectoryHandle('网络重构',{create:true});window.showDirectoryPicker=async()=>disk;}""")
  p.click('[data-act=connect]');wait(p,'root&&!scanning')
  p.locator('#pick').set_input_files(fs);wait(p,'!reading&&queue.length==='+str(len(fs)))
  rows=p.evaluate("queue.map(x=>[x.meta.author,x.trace.line,x.meta.title,x.trace.info.Author,x.meta.authorSource])")
  for (a,v),r in zip(authors,rows):print('PASS' if r[0]==v else 'FAIL',a,'=>',r)
  assert all(x[3]=='PrintOperator' and x[0]!='PrintOperator' for x in rows)
  assert all(x[0]==a[1] for x,a in zip(rows,authors))
  snap('authorReview')
  p.click('.reviewAccess [data-act=raw]');snap('rawText')
  raw=p.input_value('#sourceText');assert 'Alex Li, Sarah Lee' in raw and 'PrintOperator' not in raw
  p.click('#copyText');wait(p,"document.querySelector('#copyNote').innerText.includes('已复制')")
  assert p.evaluate('navigator.clipboard.readText()').replace('\r','')==raw
  p.click('[data-layer=info]');assert 'Author = PrintOperator' in p.input_value('#sourceText')
  p.click('[data-layer=pdf]')
  p.locator('#sourceText').evaluate("el=>{el.focus();let k=el.value.indexOf('Sarah Lee');el.setSelectionRange(k,k+9);el.dispatchEvent(new Event('select'))}")
  p.click('#copySlice');assert p.evaluate('navigator.clipboard.readText()')=='Sarah Lee'
  p.click('#setAuthor');assert p.input_value('#author')=='Sarah Lee'
  print('Raw PDF, property, clipboard and fill passed')
  p.fill('#title','User supplied title')
  p.click('[data-act=rerun]');wait(p,"document.querySelector('.compareRow.changed')")
  snap('compare')
  assert not p.is_checked('#sub input[value=author]') and not p.is_checked('#sub input[value=title]')
  p.select_option('#range','auto');wait(p,"document.querySelector('.compareRow.changed')")
  p.check('#sub input[value=author]');p.click('#takeFields')
  assert p.input_value('#author')=='Alex Li' and p.input_value('#title')=='User supplied title'
  print('Selectively rerun 3 pages, manual protection passed')
  p.route('http://127.0.0.1:11434/api/generate',lambda r:r.fulfill(json={'response':json.dumps({'first_author':'Wrong Name','title':'Invented Title','author_line':'Wrong Person'})},headers={'Access-Control-Allow-Origin':'*'}))
  p.click('[data-act=ocrNow]');wait(p,'!working')
  assert p.input_value('#author')=='Alex Li' and p.input_value('#title')=='User supplied title'
  p.click('.reviewAccess [data-act=raw]');p.click('[data-layer=model]');assert 'Wrong Person' in p.input_value('#sourceText')
  p.keyboard.press('Escape')
  p.click('#choices button');p.click('#confirmFile');wait(p,'all.length===1&&!working')
  p.click('[data-act=clear]')
  assert p.evaluate('!all[0].meta.trace && !all[0].meta.pdf')
  p.locator('.paper').first.click(button='right');p.click('[data-choice=retry]');wait(p,'document.querySelector(".compareRow.changed")')
  assert not p.is_checked('#sub input[value=title]') and p.input_value('#editTitle')=='User supplied title'
  p.check('#sub input[value=title]');p.click('#takeFields')
  assert p.input_value('#editTitle')=='How information spreads in a social graph'
  assert p.evaluate("all[0].meta.title==='User supplied title'")
  p.click('#editTrace');assert 'Alex Li' in p.input_value('#sourceText');p.keyboard.press('Escape')
  p.click('#editSave');wait(p,"!working&&!scanning&&all[0].meta.title.startsWith('How information')")
  print('Separate model output, archived right-click, re-read without modifying disk until save passed')
  result=p.evaluate("""async()=>{
   const dir=await disk.getDirectoryHandle('网络重构'),item=all[0],file=await item.handle.getFile(),hash=await hashOf(file);
   const ans=[];
   for(let [idx,prior] of ['PrintOperator','Anna Chen'].entries()){
    const name='2019 - PNAS - Test author migration '+idx+'.pdf',handle=await dir.getFileHandle(name,{create:true}),w=await handle.createWritable();await w.write(file);await w.close();
    const info=await handle.getFile(),f={time:info.lastModified,size:info.size,name,handle,project:'网络重构'};
    await cache(['meta5',scope,f.project,name,f.size,f.time],{title:'Test author migration '+idx,date:'2019',journal:'PNAS',manual:true,author:prior});
    await hydrate(f);await inspect(f);const saved=await cache(metaKey(f));
    ans.push([saved.author,saved.previousAuthor,saved.reviewAuthor,hash===await hashOf(await handle.getFile()),!!saved.trace]);
    await dir.removeEntry(name)
   }
   return ans
  }""")
  print('migration',result)
  assert result==[['Alex Li','PrintOperator',True,True,False],['Anna Chen','Anna Chen',True,True,False]]
  assert not errors,errors
  br.close()
if __name__=='__main__':go()
