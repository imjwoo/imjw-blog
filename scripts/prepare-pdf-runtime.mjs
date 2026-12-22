import { cp, mkdir } from 'node:fs/promises';
const source=new URL('../node_modules/pdfjs-dist/',import.meta.url);
const target=new URL('../public/pdf-runtime/6.5.438/',import.meta.url);
await mkdir(target,{recursive:true});
for(const name of ['legacy/build/pdf.worker.min.mjs','cmaps','standard_fonts','wasm','LICENSE']) await cp(new URL(name,source),new URL(name==='legacy/build/pdf.worker.min.mjs'?'pdf.worker.min.mjs':name,target),{recursive:true});
