from flow import *
import subprocess
import urllib.request
make()
subprocess.run('gcc -ffunction-sections -fdata-sections -Wl,--gc-sections -fshort-wchar -fno-pie -no-pie -O1 tests/native.c build/assets.o -o build/testhost'.split(),check=True)
host=subprocess.Popen(['build/testhost'],stdout=subprocess.PIPE,text=True)
try:
 url=host.stdout.readline().strip()
 assert urllib.request.urlopen(url+'model-state').headers['X-Model']=='missing'
 assert 'X-OCR-Key' not in urllib.request.urlopen(url+'model-start').headers
 assert urllib.request.urlopen(url).read()==(b/'BubblePaper.html').read_bytes()
 try: urllib.request.urlopen(url+'invalid');raise AssertionError()
 except urllib.error.HTTPError as e:assert e.code==404
 with sync_playwright() as pw:
  br=browser(pw);p=br.new_page(viewport=dict(width=1270,height=850));goto(p,url)
  p.locator('#title').wait_for(timeout=30000);print(p.evaluate('[native,queue[0]?.name,queue[0]?.meta?.title,reading,queue.length]'))
  assert p.evaluate("native&&queue[0].name==='论文测试 A.pdf'&&queue[0].meta.date==='2025-01-08'&&queue.length===1")
  assert p.evaluate("viewerLabel==='TestPDF.exe'")
  def code(s):return ''.join('%04x'%ord(c) for c in s)
  assert urllib.request.urlopen(url+'fs/rename/'+code('网络导航')+'/'+code('成本导航')).headers['X-Paper']=='ok'
  for n in ['../ABC','..','A:','A'+chr(92)+'B','a/b','a"b']:
   assert urllib.request.urlopen(url+'fs/rename/'+code(n)+'/'+code('测试')).headers['X-Paper']=='error'
  p.keyboard.press('Escape');p.click('#float');p.wait_for_timeout(150)
  assert urllib.request.urlopen(url+'next').headers['X-Ball']=='0'
  p.click('#float');p.wait_for_timeout(150)
  assert urllib.request.urlopen(url+'next').headers['X-Ball']=='1'
  print('loopback UI, Unicode PDF, ack, show, hide passed')
  br.close()
finally:host.terminate();host.wait()

import os,json
host=subprocess.Popen(['build/testhost'],env=dict(os.environ,TEST_PORTABLE='1'),stdout=subprocess.PIPE,text=True)
try:
 url=host.stdout.readline().strip()
 h=urllib.request.urlopen(url+'model-state').headers
 assert h['X-Model']=='ready' and 'X-OCR-Key' not in h
 with sync_playwright() as pw:
  br=browser(pw);p=br.new_page(viewport=dict(width=1270,height=850))
  observed=[]
  def mock(route):
   req=route.request
   assert req.headers['authorization']=='Bearer 0123456789abcdef0123456789abcdef'
   observed.append(req.url.rsplit('/',1)[-1])
   if observed[-1]=='models':reply={'data':[{'id':'PaperDrop-Xiaomi'}]}
   else:
    body=json.loads(req.post_data)
    assert body['model']=='PaperDrop-Xiaomi' and body['messages'][0]['content'][0]['image_url']['url'].startswith('data:image/png;base64,')
    reply={'choices':[{'message':{'content':json.dumps({'title':'Change this title','first_author':'Mock Author','publication_date':'2025-01-08'})}}]}
   route.fulfill(json=reply,headers={'Access-Control-Allow-Origin':'*'})
  p.route('http://127.0.0.1:47862/**',mock)
  goto(p,url)
  p.locator('#title').wait_for(timeout=30000)
  assert p.evaluate("native&&portableReady&&!settings.disablePortable") and not observed
  p.fill('#title','My manual title')
  p.click('[data-act=ocrNow]')
  for _ in range(160):
   if p.evaluate('!working'):break
   p.wait_for_timeout(50)
  assert observed==['models','completions'] and p.input_value('#title')=='My manual title' and p.input_value('#author')=='Alex Li' and p.evaluate("queue[0].engine==='小米 OCR · 便携版'")
  h=urllib.request.urlopen(url+'model-state').headers
  assert h['X-Model']=='running' and 'X-OCR-Key' not in h
  assert 'X-OCR-Key' not in urllib.request.urlopen(url+'next').headers
  p.keyboard.press('Escape');p.click('#settings');p.click('[data-act=probe]')
  for _ in range(160):
   if not p.locator('[data-act=probe]').is_disabled():break
   p.wait_for_timeout(50)
  assert '测试未通过' in p.locator('#probeResult').inner_text() # reject plausible but wrong metadata
  assert observed==['models','completions']*2
  print('Diagnostic rejects an incorrect synthetic title')
  print('Portable detection, lazy start, key scoping, mock image extraction, edited title retained')
  br.close()
finally:host.terminate();host.wait()

