"""Check paper-order controls against a mix of edited and missing metadata."""
from flow import serve, sync_playwright, browser, goto, b

with sync_playwright() as pw:
 br=browser(pw)
 for mode,url in [('standalone',None),('hosted',serve())]:
  p=br.new_page(viewport=dict(width=1360,height=920))
  p.set_default_timeout(6000)
  errors=[]
  p.on('pageerror',lambda e:errors.append(e))
  goto(p,url)
  p.locator('.bubble').first.wait_for()
  p.evaluate("""()=>{
   const venues=[['NeurIPS','2018','Link Prediction Based on Graph Neural Networks'],
    ['Physical Review E','2021','Predicting missing links in networks'],
    ['','2026','A preprint about missing links'],
    ['ICML','2024','Learning to predict links with limited observations'],
    ['neurips','2025-02','Transfer learning for link prediction'],
    ['  NeurIPS ','2025-12','Prediction on evolving graphs'],
    ['Nature','2010','The structure of scientific networks']];
   const project=projects.find(p=>p.name==='Link Prediction');
   project.files.forEach((f,i)=>{let [journal,date,title]=venues[i];f.meta={title,journal,date};f.time=Date.now()-i*86400000});
   flatten();render()
  }""")
  home=p.locator('#papers .ttl').all_inner_texts()
  p.locator('.folder').filter(has_text='Link Prediction').first.click()
  order=p.get_by_role('combobox',name='论文排序方式')
  titles=lambda:p.locator('#papers .ttl').all_inner_texts()
  initial=titles()
  assert order.input_value()=='latest' and len(initial)==7
  order.select_option("venueAZ")
  assert titles()==[initial[i] for i in [3,6,5,4,0,1,2]],titles()
  assert '未识别期刊 / 会议' in p.locator('.paper').last.inner_text()
  assert p.evaluate("Array.from(document.querySelectorAll('.paper')).every(row=>row.querySelector('.ttl').textContent===all[row.dataset.i].meta.title)")
  if mode=='standalone':p.screenshot(path=str(b/'sort.png'))
  order.select_option("venueZA")
  assert titles()==[initial[i] for i in [1,5,4,0,6,3,2]]
  order.select_option('oldest');assert titles()==initial[::-1]
  order.select_option('latest');assert titles()==initial
  order.select_option('venueAZ')
  p.locator('[data-act=home]').click()
  assert p.locator('#papers .ttl').all_inner_texts()==home
  p.locator('[data-act=all]').click()
  assert order.input_value()=='venueAZ'
  assert len(titles())==10
  p.fill('#search','NeurIPS')
  assert titles()==[initial[i] for i in [5,4,0]]
  p.fill('#search','this text matches no paper')
  assert len(titles())==0 and order.input_value()=='venueAZ'
  p.set_viewport_size(dict(width=360,height=720))
  assert order.bounding_box()['x']+order.bounding_box()['width']<=360
  p.evaluate("async()=>await cache('settings')")
  p.reload()
  p.locator('[data-act=all]').click()
  assert order.input_value()=='venueAZ'
  assert p.evaluate("""() => displayOrder([{meta:{journal:'数学学报'}},{meta:{journal:'物理学报'}},{meta:{journal:'期刊 10'}},{meta:{journal:'期刊 2'}},{meta:{journal:' '}},{}],'venueAZ').map(venueName)""")==['期刊 2','期刊 10','数学学报','物理学报','','']
  print(mode,'sort checks passed',errors)
  assert not errors
  p.close()
 br.close()
