from check import *
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from functools import partial
import threading,fitz
def pdf(name,title,journal='',date='',doi='',scan=False,tag=''):
 d=fitz.open();p=d.new_page(width=610,height=802)
 def line(y,s,font=11,bold=False):
  p.insert_text((48,y),s,fontsize=font,fontname='hebo' if bold else 'helv',color=(.13,.19,.25))
 line(38,journal,13,True);line(55,doi,9)
 p.draw_line((48,64),(563,64),color=(.15,.35,.7),width=1.3)
 line(90,'RESEARCH ARTICLE',10)
 for i,t in enumerate(title.split('|')):line(123+i*25,t,19,True)
 line(183,'Alex Li, Sarah Lee and Lucas Chen',11)
 line(205,'Institute of Network Science, Department of Mathematics',10)
 line(242,'Received 21 March 2021   |   Accepted 17 May 2023',10)
 line(258,date,10)
 line(300,'Abstract',13,True)
 for i,t in enumerate(['How does the structure of a network inform predictions of future links? Here we study','the role of time ordering in networks. This document is a test fixture for offline PDF','extraction and local filing. No experimental result is reported.']):
  line(323+i*15,t,11)
 line(403,'1   Introduction',13,True)
 line(430,'This is an example page generated for the BubblePaper test suite. '+tag,10)
 if scan:
  pix=p.get_pixmap();d=fitz.open();p=d.new_page();p.insert_image(p.rect,pixmap=pix)
 d.save(str(b/name))
def make():
 pdf('A.pdf','Link prediction in temporal networks|with partial observations','Physica A 651 (2025) 129882','Published online 8 January 2025','https://doi.org/10.1234/sample.2025')
 pdf('B.pdf','Optimal stopping with a finite horizon','Nature Communications','Published: 12 April 2024','doi:10.1234/sample.2024')
 pdf('C.pdf','A revised proof for optimal stopping','Nature Communications','Published: 12 April 2024','doi:10.1234/sample.2024')
 pdf('D.pdf','Network navigation and routing','arXiv:2602.00001v2')
 pdf('E.pdf','Handwritten recognition',scan=True)
 pdf('F.pdf','Online decisions on a dynamic graph')
 pdf('G.pdf','Link prediction in temporal networks|with partial observations','Physica A 651 (2025) 129882','Published online 8 January 2025',tag='Version 2')
def serve():
 s=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(b)))
 threading.Thread(target=s.serve_forever,daemon=True).start()
 return 'http://127.0.0.1:'+str(s.server_port)+'/BubblePaper.html'
if __name__=='__main__':
 make()
 with sync_playwright() as pw:
  br=browser(pw);p=br.new_page(viewport=dict(width=1360,height=920));p.set_default_timeout(8000)
  goto(p,serve())
  p.evaluate("""async()=>{const parent=await navigator.storage.getDirectory();const store=await parent.getDirectoryHandle('Research',{create:true});for(let s of ['链路预测','AI4Math','最优停止'])await store.getDirectoryHandle(s,{create:true});window.showDirectoryPicker=async()=>store;}""")
  def click(a):p.locator('[data-act='+a+']:visible').last.click()
  def until(s):
   for _ in range(1400):
    if p.evaluate("Boolean("+s+")"):return
    p.wait_for_timeout(50)
   raise AssertionError((s,p.locator("body").inner_text()[-500:]))
  def load(*names):
   p.locator('#pick').set_input_files([str(b/(n+'.pdf')) for n in names]);until("!reading"); print('LOAD',p.evaluate('queue.map(i=>[i.state,i.meta?.title,i.meta?.date,i.meta?.journal,i.meta?.uncertain,i.note,i.dupe?.type])'))
  click('connect');until("!demo");click('new');p.fill('#newName','网络导航');click('create');until("projects.length===4");print('root ready')
  load('A','B','C','D','E','F')
  print(p.evaluate('queue[0].meta'))
  p.wait_for_timeout(450);p.screenshot(path=str(b/'review.png'))
  assert p.evaluate("queue[0].meta.date==='2025-01-08' && queue[0].meta.title.endsWith('partial observations')")
  assert '链路预测' in p.locator('#choices button').first.inner_text()
  assert p.locator('#confirmFile').is_disabled()
  p.locator('#choices button').first.click();assert p.evaluate('all.length===0&&!working')
  assert p.locator('#confirmFile').is_enabled() and p.locator('#choices [aria-pressed=true]').count()==1
  p.screenshot(path=str(b/'selected.png'))
  click('confirmFile');until('all.length===1&&!working')
  assert p.locator('#confirmFile').is_disabled()
  click('batch');p.select_option('#dest',label="最优停止");click('applybatch');until('!working')
  print('BATCH',p.evaluate("[all.map(f=>f.name),queue.map(i=>i.name)]"))
  assert p.evaluate('all.length===3 && queue.length===3 && queue[0].dupe.level===2')
  click('clear');load('A');assert p.evaluate("queue[0].dupe.level===3")
  p.locator('#choices button').first.click();click('confirmFile');until("document.querySelector('#box').open");click('keep');until('!working&&all.length===4')
  assert p.evaluate("all.some(f=>f.name.endsWith(' (2).pdf'))")
  click('undo');until('all.length===3&&!scanning');load('G');assert p.evaluate('queue[0].dupe.level===1')
  click('clear');p.fill('#search','temporal');assert p.locator('.paper').count()==1;p.fill('#search','')
  p.locator('.bubble').first.click();assert p.locator('.paper').count()==2;click('home')
  p.evaluate("""async()=>{let f=undo.at(-1).f;let w=await f.handle.createWritable();await w.write('changed');await w.close()}""")
  click('undo');until('!working&&!scanning');assert p.evaluate("all.length===3 && all.some(f=>f.size===7)")
  print('guarded undo ok');p.reload();until('root&&all.length===3');print('reopened',p.evaluate('root.name'))
  br.close()
