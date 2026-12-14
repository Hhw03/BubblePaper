from pathlib import Path
from playwright.sync_api import sync_playwright
import os,sys
b=Path('build').resolve()
def browser(pw):
 return pw.chromium.launch(executable_path=os.getenv('CHROME') or ('/tmp/chromium' if Path('/tmp/chromium').exists() else None),headless=True,args=['--no-sandbox','--disable-gpu','--disable-dev-shm-usage'])
def goto(p,url=None):
 p.on('pageerror',lambda e: print("PAGEERROR",e))
 p.on('console',lambda m:print(m.type,m.text[:200]) if m.type in ['error','warning'] else None)
 p.goto(url or (b/'BibblePaper.html').as_uri());p.wait_for_timeout(800)
if __name__=='__main__':
 with sync_playwright() as pw:
  br=browser(pw)
  p=br.new_page(viewport=dict(width=1360,height=920))
  goto(p)
  print(p.evaluate('[typeof showDirectoryPicker,typeof documentPictureInPicture,typeof navigator.storage.getDirectory]'))
  print(p.locator('body').inner_text()[:380])
  p.screenshot(path=str(b/'demo.png'))
  p.locator('[data-act=demo]').click();p.wait_for_timeout(650);p.screenshot(path=str(b/'more.png'))
  p.set_viewport_size({'width':960,'height':740});p.wait_for_timeout(650);p.screenshot(path=str(b/'small.png'))
  assert p.locator('.bubble').count()==10
  br.close()
