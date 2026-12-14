"""Offline image OCR and manual rerun with an unrelated PDF property."""
from authors import *
src=fitz.open(fixture('Alex Li, Sarah Lee',91))
doc=fitz.open()
page=doc.new_page(width=610,height=802)
page.insert_image(page.rect,pixmap=src[0].get_pixmap(matrix=fitz.Matrix(2,2)))
doc.set_metadata({'author':'PrintOperator'})
doc.save(b/'scanned-property.pdf')
with sync_playwright() as pw:
 br=browser(pw);ctx=br.new_context(viewport=dict(width=1270,height=830));ctx.set_offline(True)
 p=ctx.new_page();p.set_default_timeout(14000);errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
 goto(p)
 p.locator('#pick').set_input_files(str(b/'scanned-property.pdf'))
 wait(p,"queue.length===1&&!reading")
 print('scan',p.evaluate('[queue[0].meta.author,queue[0].meta.authorSource,queue[0].trace.ocrLine,queue[0].trace.ocr,queue[0].trace.info.Author]'))
 assert p.input_value('#author')=='Alex Li'
 p.click('.reviewAccess [data-act=raw]')
 assert 'Alex Li' in p.input_value('#sourceText') and 'PrintOperator' not in p.input_value('#sourceText')
 p.click('[data-layer=info]');assert 'PrintOperator' in p.input_value('#sourceText')
 p.keyboard.press('Escape')
 p.fill('#author','My Revision')
 p.click('[data-act=rerun]');wait(p,'document.querySelector(".compareRow")')
 p.select_option('#range','builtin');wait(p,'document.querySelector(".compareRow")')
 assert 'Alex Li' in p.locator('.retryResult').inner_text() and not p.is_checked('#sub input[value=author]')
 p.click('#seeSource');assert 'Alex Li' in p.input_value('#sourceText')
 p.keyboard.press('Escape');p.keyboard.press('Escape')
 assert p.input_value('#author')=='My Revision'
 print('PASS image text, offline OCR fallback, raw output, force OCR, cancellation',errors);assert not errors
 br.close()
