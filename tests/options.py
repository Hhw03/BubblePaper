from flow import *
with sync_playwright() as pw:
 br=browser(pw);p=br.new_page(viewport=dict(width=1320,height=840));p.set_default_timeout(5500)
 goto(p,serve())
 observed=[]
 def localmock(route):
  observed.append(route.request.url.split('/')[-1])
  if observed[-1]=='pull':
   assert route.request.method=='POST' and 'images' not in route.request.post_data
   route.fulfill(content_type='application/x-ndjson',body='{"status":"downloading","completed":10,"total":100}\n{"status":"success"}\n',headers={'Access-Control-Allow-Origin':'*'})
  else:
   route.fulfill(json={'models':[{'name':'longwayxu/xiaomi-ocr-0:bf16'}] if 'pull' in observed else []},headers={'Access-Control-Allow-Origin':'*'})
 p.route('http://127.0.0.1:11434/api/**',localmock)
 p.click('#settings');p.locator('#box details').first.locator('summary').click()
 p.click('[data-act=pull]');p.wait_for_timeout(750)
 print(observed,p.locator('#pullStatus').text_content());assert observed==['tags','pull','tags']
 assert '已安装' in p.locator('#pullStatus').text_content()
 p.fill('#format','{date} - {title}');p.click('[data-act=save]');p.locator('#box').wait_for(state='hidden');print('before',p.evaluate("async()=>[settings.format,await cache('settings')]"));p.reload();p.locator('.bubble').first.wait_for();print('after',p.evaluate('settings.format'))
 assert p.evaluate("settings.format==='{date} - {title}'")
 print('Model download protocol simulated and preference reload verified')
 br.close()
