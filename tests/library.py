from flow import *
from hashlib import sha256
import json
def fixtures():
 pdf('sample.pdf','Exact solution for optimal navigation|with total cost restriction','EPL 76 (2011) 2220','Received 19 August 2007, Accepted 2008')
 doc=fitz.open();p=doc.new_page(width=610,height=802)
 p.insert_text((40,70),'Publisher Cover Page',fontsize=32)
 p.insert_text((40,205),'Downloaded from the institutional repository on January 9, 2026.',fontsize=12)
 p.insert_text((40,285),'Please scroll down for the original article.',fontsize=14)
 p.insert_text((40,410),'This copy is for research and teaching only.',fontsize=12)
 doc.insert_pdf(fitz.open(b/'sample.pdf'));doc.save(b/'wrapped.pdf')
 pdf('conflict.pdf','Navigation of brain networks','PNAS 116 (2019) 123','Published online December 28, 2018')
 pdf('article.pdf','The Strength of Weak Ties','Social Networks 1 (1978) 11','Received 1974 Accepted 1975')
 pdf('yearless.pdf','Finding a path in a temporal network','Physica A','Received 1996 | Accepted 1997')
def run():
 fixtures()
 with sync_playwright() as pw:
  br=browser(pw);p=br.new_page(viewport=dict(width=1410,height=940));p.set_default_timeout(11000)
  errors=[];p.on('pageerror',lambda e: errors.append(str(e)))
  goto(p,serve())
  def click(a):p.locator('[data-act='+a+']:visible').last.click()
  def until(expr):
   for _ in range(500):
    if p.evaluate("Boolean("+expr+")"):return
    p.wait_for_timeout(60)
   print(p.locator('body').inner_text()[-1200:],errors)
   raise AssertionError(expr)
  def snap(n):p.wait_for_timeout(400);p.screenshot(path=str(b/(n+'.png')))
  p.evaluate("""async()=>{const parent=await navigator.storage.getDirectory();window.disk=await parent.getDirectoryHandle('Research',{create:true});for(let s of ['网络导航','网络重构','AI4Math','统计物理','网络压缩'])await disk.getDirectoryHandle(s,{create:true});window.showDirectoryPicker=async()=>disk;}""")
  click('connect');until("root&&!scanning")
  p.locator('#pick').set_input_files([str(b/(name+'.pdf')) for name in ['wrapped','conflict','article','yearless']])
  until('!reading&&queue.length===4')
  print(p.evaluate('queue.map(x=>[x.pageNo,x.meta?.title,x.meta?.journal,x.meta?.date,x.meta?.author,x.meta?.conflict,x.note])'))
  assert p.evaluate("queue[0].pageNo===2&&queue[0].meta.date==='2011'&&queue[0].meta.title.endsWith('total cost restriction')&&queue[0].meta.author==='Alex Li'")
  assert p.evaluate("queue[1].meta.conflict&&queue[1].meta.date==='2019'&&!queue[3].meta.date")
  snap('two')
  click('pageBack');until('!working&&queue[0].pageNo===1');click('pageNext');until('!working&&queue[0].pageNo===2')
  for j in range(4):
   p.locator('#choices button').filter(has_text='网络导航').first.click()
   p.click('#confirmFile');until('!working&&all.length==='+str(j+1))
  print('multipage/date/author, manual switch, filing passed')
  p.locator('.folder').filter(has_text='网络导航').first.click()
  p.select_option('#paperOrder','yearNew');assert p.locator('#papers .ttl').first.inner_text()=='Navigation of brain networks'
  p.select_option('#paperOrder','yearOld');assert p.locator('#papers .ttl').first.inner_text()=='The Strength of Weak Ties'
  p.select_option('#paperOrder','authorAZ');snap('actualList')
  def paper(t):return p.locator('#papers .paper').filter(has_text=t).first
  paper('The Strength').click(button='right');snap('context')
  p.click('#context [data-choice="edit"]');until("document.querySelector('#applyPage')")
  p.fill('#editTitle','Chains of acquaintances in small worlds')
  p.fill('#editAuthor','Abel Brown');p.fill('#editJournal','Social Networks')
  p.fill('#editDate','1978-09');p.select_option('#editProject',label='统计物理')
  snap('editor')
  p.click('#editSave');until('!working&&!scanning&&!document.querySelector("#box").open')
  assert p.evaluate("projects.find(f=>f.name==='统计物理').files[0].name==='1978 - Social Networks - Chains of acquaintances in small worlds.pdf'")
  click('home');click('topics');p.fill('#findTopic','Brown');assert p.locator('#folderlist .paper').count()==1
  snap('finder');p.press('#findTopic','Enter')
  assert p.locator('#papers .paper').count()==1
  p.fill('#search','');until("!query")
  snap('actualHome')
  click('all');paper('Chains of').click(button='right');p.click('#context [data-choice="remove"]')
  p.click('#removeFile');until("all.length===3&&!working&&!scanning")
  click('trash');click('restore');p.select_option('#restoreTo',label='网络重构');p.click('#binGo');until("!working&&!scanning&&all.length===4")
  print('edit + move, context menu, author search in both places, trash + restore passed')
  paper('Chains of').locator('[data-act=editFile]').click();p.fill('#editName','Special_name.pdf');p.click('#editSave');until("!working&&all.some(f=>f.name==='Special_name.pdf')")
  assert '文件名待核对' in paper('Chains of').inner_text()
  click('home');click('issues')
  assert p.locator('#papers .paper').count()>=2 and '文件名待核对' in p.locator('#papers').inner_text()
  click('issues')
  p.locator('.folderline').filter(has_text='网络重构').locator('.topicpen').click();p.fill('#topicName','历史重构')
  p.click('#saveTopic')
  until("!working&&!scanning")
  print('directory rename status',p.locator('#box').inner_text()[:160])
  if p.locator('#box').is_visible():
   assert '桌面版' in p.locator('#box').inner_text()
   p.keyboard.press('Escape')
  else:assert p.evaluate("projects.some(p=>p.name==='历史重构')")
  p.evaluate("""async()=>{const d=await disk.getDirectoryHandle('网络导航'),o=await disk.getDirectoryHandle('导航理论',{create:true});for(const f of all.filter(f=>f.project==='网络导航')){await f.handle.move(o,f.name)}await disk.removeEntry('网络导航')}""")
  click('refresh');until("!scanning&&projects.some(p=>p.name==='导航理论')")
  p.fill('#search','chains');paper('Chains of').click(button='right');p.click('#context [data-choice="remove"]');p.click('#removeFile');until("!working&&all.length===3&&!scanning")
  click('trash');click('destroy');p.click('#binGo');until("!working&&!scanning&&!document.querySelector('#sub').open")
  click('trash');until("document.querySelector('#box').open && document.querySelector('#box').innerText.includes('空的')")
  assert p.evaluate("async()=>{for await(let x of (await disk.getDirectoryHandle('.PaperDrop-Trash')).values())return false;return true}")
  print('manual filename, warning, external folder rename, explicit permanent removal passed',errors)
  assert not errors
  br.close()
if __name__=='__main__':run()
