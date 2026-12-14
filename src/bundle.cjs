const fs=require('fs'),path=require('path');
const reader=f=>fs.readFileSync('src/'+f,'utf8');
const pdf=path.dirname(require.resolve('pdfjs-dist/package.json')),lucide=require('lucide');
const assets={},base64=f=>fs.readFileSync(f).toString('base64');
const license=[fs.readFileSync(path.join(pdf,'LICENSE'),'utf8'),fs.readFileSync(path.resolve(path.dirname(require.resolve('lucide')),'../../LICENSE'),'utf8')];
for(let dir of ['cmaps','standard_fonts','wasm'])for(let f of fs.readdirSync(path.join(pdf,dir))){
 let p=path.join(pdf,dir,f);if(f.startsWith('LICENSE'))license.push(fs.readFileSync(p,'utf8'));else assets[f]=base64(p)
}
const tess=path.dirname(require.resolve('tesseract.js-core/package.json'));
const zipped=f=>require("zlib").gzipSync(fs.readFileSync(f),{level:9}).toString('base64');
const ocrpack={code:Buffer.from(fs.readFileSync(path.join(tess,'tesseract-core-lstm.js'),'utf8')+'\n'+reader('worker.js')).toString('base64'),data:{wasm:zipped(path.join(tess,'tesseract-core-lstm.wasm')),eng:zipped('model/eng.traineddata'),chi_sim:zipped('model/chi_sim.traineddata')}};
license.push("Tesseract.js-core 7.0.0 and tessdata_fast (English and Simplified Chinese). Apache 2.0. Copyright Hewlett Packard Company, Google Inc. and Tesseract contributors. https://github.com/tesseract-ocr/tessdata_fast",fs.readFileSync(path.join(tess,'LICENSE'),'utf8'));
fs.writeFileSync('build/NOTICE.txt',license.join('\n\n'));
let icons={};for(let n of 'Copy ClipboardCheck Folder FolderOpen FolderPlus PictureInPicture2 Settings2 Plus ArrowUpRight Search Upload Files FileText ChevronDown ChevronRight ChevronLeft X Sparkles ScanText Undo2 LoaderCircle CircleAlert RefreshCw ArrowDownWideNarrow Ellipsis PencilLine FolderInput Trash2 RotateCcw BookOpen Check CircleCheck ArrowRight FilePenLine Maximize2 Library Info CalendarDays'.split(' ')){
 icons[n]=lucide.icons[n].map(([name,a])=>'<'+name+' '+Object.entries(a).map(([k,v])=>k+'="'+v+'"').join(' ')+'/>').join('')
}
let fields={OCRPACK:JSON.stringify(ocrpack),OCR:reader('ocr.js'),CSS:reader('style.css'),ICONS:JSON.stringify(icons),ASSETS:JSON.stringify(assets),PDF:JSON.stringify(base64(path.join(pdf,'legacy/build/pdf.min.mjs'))),WORKER:JSON.stringify(base64(path.join(pdf,'legacy/build/pdf.worker.min.mjs'))),CORE:reader('core.js'),STORAGE:reader('storage.js'),UI:[reader('smart.js'),reader('manage.js'),reader('evidence.js'),reader('app.js')].join('\n'),LOGO:base64('src/logo.svg')};
let html=reader('base.html').replace(/@@([A-Z]+)/g,(_,n)=>fields[n]);
fs.writeFileSync('build/BubblePaper.html',html+'\n<!--\n'+license.join('\n').replace(/--/g,'- -')+'\n-->\n')
