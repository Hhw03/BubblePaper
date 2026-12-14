from flow import *
import time
def setup():
 make()
 pdf('venue.pdf','Link Prediction Based on Graph Neural Networks','NeurIPS 2018','Published December 2018')
 for f in ['A','B','venue']:
  src=fitz.open(b/(f+'.pdf'));out=fitz.open();p=out.new_page(width=610,height=802)
  p.insert_image(p.rect,pixmap=src[0].get_pixmap(matrix=fitz.Matrix(2,2)))
  out.save(b/('scan'+f+'.pdf'),deflate=True);assert not out[0].get_text().strip()
 doc=fitz.open();p=doc.new_page(width=610,height=802)
 p.insert_font(fontname='Noto',fontfile='/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc')
 def line(y,s,size):p.insert_text((50,y),s,fontname='Noto',fontsize=size)
 line(45,'计算机学报  2024 年',13);line(126,'复杂网络中的链路预测方法',23)
 line(175,'李明  王建华',12);line(214,'发表日期 2024年10月23日',11)
 line(251,'摘要',15);line(285,'本文讨论复杂网络中的链路预测问题。',12)
 line(309,'我们比较多种网络结构和预测方法。',12)
 out=fitz.open();s=out.new_page(width=610,height=802)
 s.insert_image(s.rect,pixmap=p.get_pixmap(matrix=fitz.Matrix(2,2)));out.save(b/'chinese.pdf',deflate=True)
 assert not out[0].get_text().strip()
if __name__=='__main__':
 setup()
 with sync_playwright() as pw:
  br=browser(pw);p=br.new_page(viewport=dict(width=1360,height=910));p.set_default_timeout(12000)
  requests=[]
  p.on('request',lambda r: requests.append(r.url) if r.url.startswith('http') else None)
  p.context.set_offline(True)
  goto(p)
  p.evaluate("""()=>{let fn=offlineRecognize;window.res=[];offlineRecognize=async data=>{const r=await fn(data);res.push(r);return r}}""")
  st=time.time()
  p.locator('#pick').set_input_files([str(b/x) for x in ['scanvenue.pdf','scanA.pdf','scanB.pdf','chinese.pdf']])
  for _ in range(1200):
   if p.evaluate('queue.length===4&&!reading'):break
   p.wait_for_timeout(100)
  print('seconds',time.time()-st, 'network',requests)
  results=p.evaluate('queue.map(it=>[it.name,it.engine,it.meta,it.note])');print(results)
  (b/'ocrtext.json').write_text(str(p.evaluate("res.map(r=>r.tsv.substring(0,1750))")),encoding='utf8')
  p.screenshot(path=str(b/'scan.png'))
  p.click('[data-act=clear]');p.click('#settings');p.wait_for_timeout(270);p.screenshot(path=str(b/'prefs.png'))
  br.close()
  assert not requests
  assert all(r[1]=='内置中英文 OCR' for r in results)
  assert results[0][2]['title']=='Link Prediction Based on Graph Neural Networks'
  assert results[0][2]['journal']=='NeurIPS' and results[0][2]['date'].startswith('2018')
  assert results[1][2]['date']=='2025-01-08'
  assert results[2][2]['journal']=='Nature Communications'
  assert results[3][2]['title']=='复杂网络中的链路预测方法'


  assert results[1][2]['title']=='Link prediction in temporal networks with partial observations'
  assert results[3][2]['date']=='2024-10-23'
  assert results[3][2]['journal']=='计算机学报'
