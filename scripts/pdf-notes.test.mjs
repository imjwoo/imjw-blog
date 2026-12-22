import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,writeFile,mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import ts from 'typescript';
import {PDFDocument,degrees,StandardFonts} from 'pdf-lib';
const runtime=await mkdtemp(path.join(process.cwd(),'.pdf-test-runtime-'));
for(const name of ['pdf-notes','pdf-export']) {
 const text=await readFile(new URL(`../lib/studio/${name}.ts`,import.meta.url),'utf8');
 const output=ts.transpileModule(text,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText.replace("'./pdf-notes'","'./pdf-notes.mjs'");
 await writeFile(path.join(runtime,`${name}.mjs`),output);
}
const {readPdfInk,normalizedPoint,strokeHit}=await import(pathToFileURL(path.join(runtime,'pdf-notes.mjs')));
const {pdfPoint,annotatedPdf}=await import(pathToFileURL(path.join(runtime,'pdf-export.mjs')));
const stroke={id:'fixture-ink',color:'#e54824',width:3,opacity:1,points:[[0.1,0.2],[0.8,0.2]]};
test.after(async()=>rm(runtime,{recursive:true,force:true}));

test('PDF ink validates pages, coordinates, bounded counts, styles and metadata',()=>{
 const ink={version:1,pages:{1:[stroke]}};
 assert.deepEqual(readPdfInk(JSON.parse(JSON.stringify(ink)),2),ink);
 for(const patch of [{color:'url(remote)'},{width:Infinity},{width:0},{opacity:0.5},{points:[[NaN,0]]},{points:[[2,0]]},{points:[]}])assert.throws(()=>readPdfInk({version:1,pages:{1:[{...stroke,...patch}]}},2));
 assert.throws(()=>readPdfInk({version:1,pages:{3:[stroke]}},2));
 assert.throws(()=>readPdfInk({version:1,pages:{1:[{...stroke,points:Array(200001).fill([0,0])}]}},2));
});

test('annotation coordinates survive zoom and eraser checks whole segments',()=>{
 assert.deepEqual(normalizedPoint(200,100,400,200),[0.5,0.5]);
 assert.deepEqual(normalizedPoint(400,200,800,400),[0.5,0.5]);
 assert.deepEqual(normalizedPoint(-50,500,400,200),[0,1]);
 assert.equal(strokeHit(stroke,[0.5,0.2],600,800),true);
 assert.equal(strokeHit(stroke,[0.5,0.9],600,800),false);
});

test('PDF coordinate transform handles upright, crop offsets and rotated pages',()=>{
 assert.deepEqual(pdfPoint(0.25,0.2,{width:600,height:800,transform:[1,0,0,-1,0,800]}),[150,640]);
 assert.deepEqual(pdfPoint(0,0,{width:400,height:600,transform:[1,0,0,-1,-50,650]}),[50,650]);
 assert.deepEqual(pdfPoint(0.25,0.2,{width:800,height:600,transform:[0,1,1,0,0,0]}),[120,200]);
});

test('export preserves original page sizes, rotations and original bytes while adding ink',async()=>{
 const pdf=await PDFDocument.create();const font=await pdf.embedFont(StandardFonts.Helvetica);
 const first=pdf.addPage([600,800]);first.drawText('PRIVATE PDF NOTE - PAGE 1',{x:40,y:740,font,size:20});
 const second=pdf.addPage([400,600]);second.setRotation(degrees(90));second.drawText('ROTATED PAGE 2',{x:40,y:500,font,size:18});
 const source=await pdf.save(),copy=source.slice();
 const geometries=[{width:600,height:800,transform:[1,0,0,-1,0,800]},{width:600,height:400,transform:[0,1,1,0,0,0]}];
 const result=await annotatedPdf(source,{version:1,pages:{1:[stroke],2:[{...stroke,opacity:0.25,color:'#ffff00',width:20}]}},geometries);
 assert.deepEqual(source,copy);const restored=await PDFDocument.load(result);assert.equal(restored.getPageCount(),2);assert.equal(restored.getPage(1).getRotation().angle,90);assert.equal(restored.getPage(0).getWidth(),600);
 if(process.env.PDF_VISUAL_FIXTURE==='1') {await writeFile(path.join(tmpdir(),'imjw-pdf-original.pdf'),source);await writeFile(path.join(tmpdir(),'imjw-pdf-annotated.pdf'),result);}
});
