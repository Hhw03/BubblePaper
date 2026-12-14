"""Read a simulated 1.2 index containing a stale title and publication year."""
from flow import *
pdf('index.pdf','Transport dynamics of complex networks','PNAS 106 (2009) 123','Published March 2, 2009')
with sync_playwright() as pw:
 br=browser(pw);p=br.new_page();goto(p,serve())
 p.locator('#pick').evaluate("el=>el.onchange=null")
 p.locator('#pick').set_input_files(str(b/'index.pdf'))
 out=p.evaluate("""async()=>{
  const input=document.querySelector('#pick').files[0],parent=await navigator.storage.getDirectory();
  const disk=await parent.getDirectoryHandle('测试',{create:true}),dir=await disk.getDirectoryHandle('网络导航',{create:true});
  scope='migrating';root=saved=disk;demo=false;projects=[];all=[];
  const prev={title:'This paper will discuss the following types of pathways',date:'2005',journal:'PNAS',author:''};
  const name=suggest(prev,DEFAULT),handle=await dir.getFileHandle(name,{create:true}),out=await handle.createWritable();
  await out.write(input);await out.close();const file=await handle.getFile();
  await cache(['meta4',scope,'网络导航',name,file.size,file.lastModified],prev);
  const f={handle,name,time:file.lastModified,size:file.size,project:'网络导航'};
  await hydrate(f);await inspect(f);
  const row={...f,meta:null};await hydrate(row);
  const names=[{meta:{author:'Adam Zhao'}},{meta:{}},{meta:{author:'Susan Brown'}}];
  const result=[row.meta.author,row.meta.title===prev.title,row.meta.date,row.meta.checkTitle,row.meta.reviewYear,flag(row),
   displayOrder(names,'authorAZ')[0].meta.author,displayOrder(names,'authorZA')[0].meta.author,displayOrder(names,'authorZA')[2].meta.author||'',
   await hashOf(await handle.getFile())===await hashOf(input)];
  await dir.removeEntry(name);return result
 }""")
 print(out)
 assert out==['Alex Li',True,'2005',True,True,'标题待核对','Susan Brown','Adam Zhao','',True]
 br.close()
