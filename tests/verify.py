from flow import *
import json
make()
with sync_playwright() as pw:
 br=browser(pw);p=br.new_page(viewport=dict(width=1280,height=840));goto(p);p.set_default_timeout(2500)
 def until(expr):
  for _ in range(1500):
   if p.evaluate("Boolean("+expr+")"):return
   p.wait_for_timeout(40)
  raise AssertionError(expr)
 # Exercise a real multi-file drop without granting any filesystem permissions.
 p.evaluate("""()=>{let inp=document.createElement('input');inp.id='test';inp.type='file';inp.multiple=true;document.body.append(inp)}""")
 p.locator('#test').set_input_files([str(b/'A.pdf'),str(b/'E.pdf'),str(b/'D.pdf')])
 p.evaluate("""()=>{const dt=new DataTransfer();for(let file of document.querySelector('#test').files)dt.items.add(file);
 document.dispatchEvent(new DragEvent('drop',{dataTransfer:dt,cancelable:true,bubbles:true}))}""")
 until("queue.length===3&&!reading");assert p.evaluate("queue[0].meta.date==='2025-01-08' && queue[1].meta.scanned && queue[2].meta.journal==='arXiv'")
 print("single-file HTML, PDF parsing, drag and drop OK",p.locator('body').inner_text()[-520:],p.evaluate('[queue[0].state,working,document.querySelector("#review").open]'))
 p.click('[data-act=clear]')
 p.click('[data-act=num]');assert '7篇' in p.locator('.bubble').first.text_content()
 p.click('[data-act=pct]');assert '70%' in p.locator('.bubble').first.text_content()
 print(p.evaluate("""()=>{let n=0;for(let size of [[260,310],[554,287],[750,330],[900,362]])for(let k=1;k<=23;k++){
 let data=Array.from({length:k},(_,j)=>1+((k-j)**2)%95).sort((a,b)=>b-a),[w,h]=size,pts=pack(data,w,h);
 for(let [i,{x,y,r}] of pts.entries()){
 if(x-r<-.001||y-r<-.001||x+r>w+.001||y+r>h+.001||Math.abs(r*r/pts[0].r**2-data[i]/data[0])>.000001)throw Error('out of bounds');
 for(let t of pts.slice(0,i))if(Math.hypot(x-t.x,y-t.y)<t.r+r-.0001)throw Error('collision');
 }
 n++}return n+' layouts verified'}"""))
 p.click('#float');p.wait_for_timeout(500)
 print('Browser PiP',p.evaluate('!!pip'),p.locator('#toast').text_content())
 if p.evaluate("!!pip"):p.click('#float')
 p.locator('#pick').set_input_files(str(b/'E.pdf'));until("queue.length&&!reading")
 def mock(route):
  data=json.loads(route.request.post_data);assert data['model']=='longwayxu/xiaomi-ocr-0:bf16' and len(data['images'])==1 and data['images'][0].startswith('iVBOR')
  route.fulfill(json={'response':'{"title":"Offline mock result","journal":"Physica A","publication_date":"May 2024","doi":"10.1234/example"}'},headers={'Access-Control-Allow-Origin':'*'})
 p.route('http://127.0.0.1:11434/api/generate',mock)
 p.click('[data-act=ocrNow]');until("!working");print('simulated OCR',p.evaluate('queue[0].meta'))
 assert p.input_value('#title')=='Offline mock result'
 p.click('[data-act=clear]')
 if Path('/usr/share/texmf/doc/fonts/lm/lm-info.pdf').exists():
  p.locator('#pick').set_input_files('/usr/share/texmf/doc/fonts/lm/lm-info.pdf');until("queue.length&&!reading")
  print('document',p.evaluate('queue[0].meta'))
 br.close()
