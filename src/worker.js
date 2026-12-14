// Runs as a dedicated worker beside TesseractCore. It never requests a URL.
let ready;
async function inflate(s){
 const buf=Uint8Array.from(atob(s),c=>c.charCodeAt(0));
 const stream=new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'));
 return new Uint8Array(await new Response(stream).arrayBuffer());
}
async function init(assets){
 const T=await TesseractCore({wasmBinary:await inflate(assets.wasm),printErr:()=>{}});
 for(let lang of ['eng','chi_sim'])T.FS.writeFile('/'+lang+'.traineddata',await inflate(assets[lang]));
 T.FS.writeFile('/paper.cfg','user_defined_dpi 170\n');
 const api=new T.TessBaseAPI();
 if(api.Init(null,'eng+chi_sim',1,'/paper.cfg')!==0)throw Error('OCR 模型加载失败');
 api.SetVariable('tessedit_pageseg_mode','3');
 return {T,api}
}
self.onmessage=async e=>{
 try{
  const {T,api}=await (ready??=init(e.data.assets));
  T.FS.writeFile('/input',new Uint8Array(e.data.image));
  try{
   if(api.SetImageFile(1,0)===1)throw Error('无法读取首页');
   api.Recognize(null);
   const tsv=api.GetTSVText();
   self.postMessage({tsv,score:api.MeanTextConf()})
  }finally{api.Clear();T.FS.unlink('/input')}
 }catch(err){self.postMessage({error:err.message||'OCR 运行失败'})}
};
