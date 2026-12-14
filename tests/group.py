from authors import *
from hashlib import sha256
names=['Nora Li, Wen Wang','Alex Wong, J. Hu','']
paths=[fixture(name,30+i) for i,name in enumerate(names)]
with sync_playwright() as pw:
 br=browser(pw);p=br.new_page(viewport=dict(width=1390,height=900));p.set_default_timeout(10000)
 errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
 goto(p,serve())
 p.locator('#pick').evaluate('e=>e.onchange=null');p.locator('#pick').set_input_files(paths)
 p.evaluate("""async()=>{
  let parent=await navigator.storage.getDirectory();window.disk=await parent.getDirectoryHandle('研究',{create:true});
  demo=false;scope='mytest';root=saved=disk;projects=[];all=[];
  const dir=await disk.getDirectoryHandle('网络导航',{create:true});
  const inputs=document.getElementById('pick').files;
  for(let i=0;i<inputs.length;i++){
   const title=['How information spreads','Navigation of graphs','Physics of networks'][i];
   const name='2019 - PNAS - '+title+'.pdf',h=await dir.getFileHandle(name,{create:true}),out=await h.createWritable();
   await out.write(inputs[i]);await out.close();
   const file=await h.getFile(),f={name,handle:h,project:dir.name,time:file.lastModified,size:file.size};
   const meta={title,author:i===1?'Manually Edited':'Old Guess',journal:'PNAS',date:'2019',authorSource:i===1?'manual':'pdf',manualKeys:i===1?['author']:[]};
   await cache(metaKey(f),meta);
  }
  await scan(true)
 }""")
 p.click('[data-act=all]')
 def restart():
  p.click('#retryAuthors');p.click('#runAuthors');wait(p,"document.querySelector('#authorResults input')")
 restart()
 assert p.locator('#authorResults input').count()==2
 assert p.locator('#authorResults input:checked').count()==1
 assert 'Nora Li' in p.locator('#authorResults .changed').filter(has=p.locator('input:checked')).inner_text()
 p.screenshot(path=str(b/'batchAuthors.png'))
 p.keyboard.press('Escape')
 assert p.evaluate("""async()=>{for(const f of all){if((await cache(metaKey(f))).author!==f.meta.author||f.meta.author==='Nora Li')return false}return true}""")
 restart();p.click('#runAuthors');wait(p,'!working&&!document.querySelector("#box").open')
 assert sorted(p.evaluate('all.map(f=>f.meta.author)'))==sorted(['Nora Li','Manually Edited','Old Guess'])
 actual=p.evaluate("""async()=>{await scan(true);return await Promise.all(all.map(async f=>[f.name,f.meta.author,await hashOf(await f.handle.getFile())]))}""")
 assert sorted(x[-1] for x in actual)==sorted(sha256(Path(f).read_bytes()).hexdigest() for f in paths)
 assert sorted(x[1] for x in actual)==sorted(['Nora Li','Manually Edited','Old Guess'])
 assert all(x[0].startswith('2019 - PNAS - ') for x in actual)
 print('PASS batch select, skip manual, skip blank, cancellation, persistence, bytes unchanged',actual)
 assert not errors,errors
 br.close()
