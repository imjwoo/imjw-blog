"use client";

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';
import { emptyInk, normalizedPoint, pdfLimits, readPdfInk, strokeHit, type InkStroke, type PdfInk, type PdfNote } from '@/lib/studio/pdf-notes';
import { loadPdfNote, savePdfNote } from '@/lib/studio/pdf-storage';
import { annotatedPdf, type PdfGeometry } from '@/lib/studio/pdf-export';
import { StudioDisplay } from './studio-display';
const runtime='/pdf-runtime/6.5.438/';
pdfjs.GlobalWorkerOptions.workerSrc=`${runtime}pdf.worker.min.mjs`;
function download(bytes:Uint8Array,name:string) {
  const url=URL.createObjectURL(new Blob([new Uint8Array(bytes)],{type:'application/pdf'}));
  const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),60000);
}
export default function PdfEditor({note,file,onClose}:{note:PdfNote|null;file:File|null;onClose:()=>void}) {
  const [title,setTitle]=useState(note?.title??file?.name.replace(/\.pdf$/i,'')??'PDF 노트');
  const [document,setDocument]=useState<pdfjs.PDFDocumentProxy|null>(null);
  const [page,setPage]=useState(1),[zoom,setZoom]=useState(1),[tool,setTool]=useState<'pen'|'highlight'|'eraser'|'hand'>('pen');
  const [color,setColor]=useState('#e54824'),[width,setWidth]=useState(2),[busy,setBusy]=useState(false),[ready,setReady]=useState(false),[message,setMessage]=useState('PDF를 준비하고 있습니다…');
  const [dirty,setDirty]=useState(false),[version,setVersion]=useState(0),[canvasSize,setCanvasSize]=useState({width:0,height:0,baseWidth:1});
  const current=useRef(note),source=useRef<Uint8Array|null>(null),ink=useRef<PdfInk>(emptyInk()),dirtyRef=useRef(false);
  const pdfCanvas=useRef<HTMLCanvasElement>(null),inkCanvas=useRef<HTMLCanvasElement>(null),scroll=useRef<HTMLDivElement>(null);
  const activeStroke=useRef<InkStroke|null>(null),activePointer=useRef<number|null>(null),penDown=useRef(false),blockedTouch=useRef(false),touches=useRef(new Map<number,{x:number;y:number}>());
  const undo=useRef<{page:number;strokes:InkStroke[]}[]>([]),redo=useRef<{page:number;strokes:InkStroke[]}[]>([]);
  const renderEpoch=useRef(0),editEpoch=useRef(0);
  const mark=()=>{dirtyRef.current=true;setDirty(true);editEpoch.current++;setVersion(v=>v+1);};
  useEffect(()=>{
    let active=true;let pdf:pdfjs.PDFDocumentProxy|undefined;let task:ReturnType<typeof pdfjs.getDocument>|undefined;
    void(async()=>{try {
      const data=note?await loadPdfNote(note):{source:new Uint8Array(await file!.arrayBuffer()),ink:emptyInk()};
      if(data.source.length>pdfLimits.bytes || new TextDecoder().decode(data.source.slice(0,1024)).indexOf('%PDF-')<0)throw new Error('20MB 이하의 PDF 파일을 선택해주세요.');
      if(!active)return;
      source.current=data.source;
      task=pdfjs.getDocument({data:data.source.slice(),cMapUrl:`${runtime}cmaps/`,cMapPacked:true,standardFontDataUrl:`${runtime}standard_fonts/`,wasmUrl:`${runtime}wasm/`,enableXfa:false});
      pdf=await task.promise;
      if(pdf.numPages>pdfLimits.pages)throw new Error('PDF는 100페이지까지 사용할 수 있습니다.');
      if(!active){await task.destroy();return;}
      ink.current=readPdfInk(data.ink,pdf.numPages);setDocument(pdf);setMessage('');
    }catch(error){if(active)setMessage(error instanceof Error && error.name==='PasswordException'?'암호가 설정된 PDF는 지원하지 않습니다. 암호 없는 사본을 올려주세요.':error instanceof Error?error.message:'PDF를 불러오지 못했습니다.');}})();
    return()=>{active=false;void task?.destroy();};
  },[note,file]);
  useEffect(()=>{const guard=(e:BeforeUnloadEvent)=>{if(dirtyRef.current){e.preventDefault();e.returnValue='';}};window.addEventListener('beforeunload',guard);return()=>window.removeEventListener('beforeunload',guard);},[]);
  useEffect(()=>{
    if(!document||!pdfCanvas.current||!scroll.current)return;
    let active=true;let render:ReturnType<pdfjs.PDFPageProxy['render']>|undefined;let timer:ReturnType<typeof setTimeout>|undefined;
    const paint=async()=>{
      const epoch=++renderEpoch.current;setReady(false);
      try{
        const pdfPage=await document.getPage(page);if(!active||epoch!==renderEpoch.current)return;
        const base=pdfPage.getViewport({scale:1});
        const displayed=Math.max(240,scroll.current!.clientWidth-32)*zoom;
        const scale=displayed/base.width,viewport=pdfPage.getViewport({scale});
        const ratio=Math.min(window.devicePixelRatio||1,2,Math.sqrt(6000000/(viewport.width*viewport.height)));
        const canvas=pdfCanvas.current!,ctx=canvas.getContext('2d')!;
        render?.cancel();if(render)await render.promise.catch(()=>{});
        if(!active||epoch!==renderEpoch.current)return;
        canvas.width=Math.ceil(viewport.width*ratio);canvas.height=Math.ceil(viewport.height*ratio);
        canvas.style.width=`${viewport.width}px`;canvas.style.height=`${viewport.height}px`;
        render=pdfPage.render({canvasContext:ctx,canvas,viewport,transform:[ratio,0,0,ratio,0,0]});
        await render.promise;
        if(active&&epoch===renderEpoch.current){setCanvasSize({width:viewport.width,height:viewport.height,baseWidth:base.width});setReady(true);}
      }catch(error){if(active && !(error instanceof Error && error.name==='RenderingCancelledException'))setMessage('페이지를 표시하지 못했습니다. 다시 열어주세요.');}
    };
    void paint();const resize=new ResizeObserver(()=>{clearTimeout(timer);timer=setTimeout(()=>void paint(),180);});resize.observe(scroll.current);
    return()=>{active=false;clearTimeout(timer);resize?.disconnect();render?.cancel();};
  },[document,page,zoom]);
  function paintInk() {
    const canvas=inkCanvas.current;if(!canvas||!canvasSize.width)return;
    const ratio=Math.min(window.devicePixelRatio||1,2,Math.sqrt(6000000/(canvasSize.width*canvasSize.height))),ctx=canvas.getContext('2d')!;
    if(canvas.width!==Math.ceil(canvasSize.width*ratio)||canvas.height!==Math.ceil(canvasSize.height*ratio)){canvas.width=Math.ceil(canvasSize.width*ratio);canvas.height=Math.ceil(canvasSize.height*ratio);}
    ctx.setTransform(ratio,0,0,ratio,0,0);ctx.clearRect(0,0,canvasSize.width,canvasSize.height);
    for(const s of [...(ink.current.pages[page]??[]),...(activeStroke.current?[activeStroke.current]:[])]) {
      ctx.beginPath();ctx.lineCap='round';ctx.lineJoin='round';ctx.strokeStyle=s.color;ctx.globalAlpha=s.opacity;ctx.lineWidth=s.width*canvasSize.width/canvasSize.baseWidth;
      s.points.forEach(([x,y],i)=>{if(i)ctx.lineTo(x*canvasSize.width,y*canvasSize.height);else ctx.moveTo(x*canvasSize.width,y*canvasSize.height);});
      if(s.points.length===1)ctx.lineTo(s.points[0][0]*canvasSize.width+0.01,s.points[0][1]*canvasSize.height);
      ctx.stroke();
    }ctx.globalAlpha=1;
  }
  useEffect(()=>{paintInk();},[canvasSize,page,version]); // eslint-disable-line react-hooks/exhaustive-deps
  const point=(e:ReactPointerEvent<HTMLCanvasElement>)=>{const r=e.currentTarget.getBoundingClientRect();return normalizedPoint(e.clientX-r.left,e.clientY-r.top,r.width,r.height);};
  function checkpoint(){undo.current.push({page,strokes:structuredClone(ink.current.pages[page]??[])});if(undo.current.length>50)undo.current.shift();redo.current=[];}
  function finish(e:ReactPointerEvent<HTMLCanvasElement>,cancel=false) {
    if(touches.current.delete(e.pointerId)){if(!touches.current.size)blockedTouch.current=false;return;}
    if(activePointer.current!==e.pointerId)return;
    if(activeStroke.current&&!cancel){const s=activeStroke.current;
      const next={version:1 as const,pages:{...ink.current.pages,[page]:[...(ink.current.pages[page]??[]),s]}};
      try {readPdfInk(next,document?.numPages??0);checkpoint();ink.current=next;mark();} catch(error){setMessage(error instanceof Error?error.message:'필기를 추가하지 못했습니다.');}
    }
    activeStroke.current=null;activePointer.current=null;penDown.current=false;paintInk();
  }
  async function save() {
    if(!source.current||!document)return;setBusy(true);setMessage('');const epoch=editEpoch.current;
    try {const checked=readPdfInk(structuredClone(ink.current),document.numPages);const saved=await savePdfNote(current.current,title,source.current,document.numPages,checked);current.current=saved;
      if(epoch===editEpoch.current){dirtyRef.current=false;setDirty(false);}setMessage(epoch===editEpoch.current?'PDF와 필기를 비공개로 저장했습니다.':'저장 중 추가된 필기는 다시 저장해주세요.');
    }catch(error){setMessage(error instanceof Error?error.message:'저장하지 못했습니다.');}finally{setBusy(false);}
  }
  async function exportPdf() {
    if(!source.current||!document)return;setBusy(true);setMessage('PDF를 만들고 있습니다…');
    try {const geometries:PdfGeometry[]=[];for(let i=1;i<=document.numPages;i++){const p=await document.getPage(i);const v=p.getViewport({scale:1});geometries.push({width:v.width,height:v.height,transform:v.transform});}
      const bytes=await annotatedPdf(source.current,structuredClone(ink.current),geometries);download(bytes,`${title||'PDF 노트'}-필기포함.pdf`);setMessage('필기를 포함한 PDF를 내려받았습니다. 작업실 보관은 저장 버튼을 눌러주세요.');
    }catch(error){setMessage(error instanceof Error?error.message:'PDF를 내보내지 못했습니다.');}finally{setBusy(false);}
  }
  return <div className="studio-surface fixed inset-0 z-[60] flex flex-col bg-stone-100 text-stone-900">
    <header className="flex shrink-0 flex-wrap items-center gap-2 border-b bg-white p-2">
      <button className="studio-button" disabled={busy} onClick={()=>{if(!dirtyRef.current||window.confirm('저장하지 않은 필기가 있습니다. 닫을까요?'))onClose();}}>← PDF 노트</button><StudioDisplay />
      <input aria-label="PDF 노트 제목" maxLength={200} disabled={busy} className="studio-field min-w-24 flex-1 rounded border p-2" value={title} onChange={e=>{setTitle(e.target.value);mark();}} />
      <span className="text-xs">{dirty||!current.current?'저장하지 않음':'저장됨'}</span>
      <button className="studio-button studio-primary" disabled={busy||!ready} onClick={()=>void save()}>{busy?'처리 중…':'PDF 노트 저장'}</button>
      <button className="studio-button" disabled={busy||!ready} onClick={()=>void exportPdf()}>필기 포함 PDF 다운로드</button>
    </header>
    <div className="flex shrink-0 flex-wrap items-center gap-2 border-b bg-white p-2">
      {([['pen','펜'],['highlight','형광펜'],['eraser','획 지우개'],['hand','이동']] as const).map(([id,label])=><button key={id} className={`studio-button ${tool===id?'studio-primary':''}`} aria-pressed={tool===id} disabled={busy} onClick={()=>setTool(id)}>{label}</button>)}
      <input type="color" aria-label="PDF 필기 색" value={color} onChange={e=>setColor(e.target.value)} className="h-9 w-10 bg-white" />
      <label className="flex items-center gap-2 text-xs">굵기<input aria-label="PDF 펜 굵기" type="range" min="0.5" max="5" step="0.5" value={width} onChange={e=>setWidth(Number(e.target.value))} className="w-20" />{width}</label>
      <button className="studio-button" disabled={busy||!undo.current.length} onClick={()=>{const entry=undo.current.pop()!;redo.current.push({page:entry.page,strokes:structuredClone(ink.current.pages[entry.page]??[])});ink.current.pages[entry.page]=entry.strokes;setPage(entry.page);mark();}}>실행 취소</button>
      <button className="studio-button" disabled={busy||!redo.current.length} onClick={()=>{const entry=redo.current.pop()!;undo.current.push({page:entry.page,strokes:structuredClone(ink.current.pages[entry.page]??[])});ink.current.pages[entry.page]=entry.strokes;setPage(entry.page);mark();}}>다시 실행</button>
      <button className="studio-button" disabled={busy||page<=1} onClick={()=>setPage(p=>p-1)}>이전 페이지</button><span className="text-sm">{page} / {document?.numPages??'…'}</span><button className="studio-button" disabled={busy||!document||page>=document.numPages} onClick={()=>setPage(p=>p+1)}>다음 페이지</button>
      <button className="studio-button" disabled={zoom<=0.5} aria-label="PDF 축소" onClick={()=>setZoom(z=>Math.max(0.5,z-0.25))}>−</button><span className="text-xs">{Math.round(zoom*100)}%</span><button className="studio-button" disabled={zoom>=3} aria-label="PDF 확대" onClick={()=>setZoom(z=>Math.min(3,z+0.25))}>＋</button>
    </div>
    {message?<div role="status" className="flex shrink-0 items-center justify-between gap-2 bg-orange-50 px-3 py-2 text-sm"><p>{message}</p><button aria-label="PDF 안내 닫기" onClick={()=>setMessage('')}>✕</button></div>:null}
    <p className="shrink-0 px-3 py-1 text-xs text-stone-500">펜으로 필기 · 손가락으로 화면 이동 · 지우개는 획 단위로 삭제 · 나만 볼 수 있는 비공개 노트</p>
    <div ref={scroll} className="min-h-0 flex-1 overflow-auto overscroll-contain p-4">
      <div className="relative mx-auto bg-white shadow" style={{width:canvasSize.width||'100%',height:canvasSize.height||undefined}}>
        <canvas ref={pdfCanvas} aria-label="PDF 원본 페이지" className="block" />
        <canvas ref={inkCanvas} aria-label="PDF 필기 영역" className="absolute left-0 top-0" style={{width:canvasSize.width,height:canvasSize.height,touchAction:'none',visibility:ready?'visible':'hidden',cursor:tool==='hand'?'grab':'crosshair'}}
          onPointerDown={e=>{if(!ready||busy)return;e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId);
            if(e.pointerType==='touch'||tool==='hand'){touches.current.set(e.pointerId,{x:e.clientX,y:e.clientY});if(penDown.current)blockedTouch.current=true;return;}
            if(activePointer.current!==null)return;activePointer.current=e.pointerId;penDown.current=e.pointerType==='pen';if(penDown.current&&touches.current.size)blockedTouch.current=true;
            const p=point(e);if(tool==='eraser'){checkpoint();ink.current.pages[page]=(ink.current.pages[page]??[]).filter(s=>!strokeHit(s,p,canvasSize.width,canvasSize.height));mark();return;}
            activeStroke.current={id:crypto.randomUUID(),color,width:(tool==='highlight'?width*6:width)*canvasSize.baseWidth/canvasSize.width,opacity:tool==='highlight'?0.25:1,points:[p]};paintInk();}}
          onPointerMove={e=>{const touch=touches.current.get(e.pointerId);if(touch){if(!penDown.current&&!blockedTouch.current&&scroll.current){scroll.current.scrollLeft+=touch.x-e.clientX;scroll.current.scrollTop+=touch.y-e.clientY;}touches.current.set(e.pointerId,{x:e.clientX,y:e.clientY});return;}
            if(activePointer.current!==e.pointerId)return;if(tool==='eraser'){ink.current.pages[page]=(ink.current.pages[page]??[]).filter(s=>!strokeHit(s,point(e),canvasSize.width,canvasSize.height));mark();return;}
            const stroke=activeStroke.current;if(stroke&&stroke.points.length<12000){stroke.points.push(point(e));paintInk();}}}
          onPointerUp={e=>finish(e)} onPointerCancel={e=>finish(e,true)} onLostPointerCapture={e=>finish(e,true)} />
        {!ready&&document?<p className="absolute inset-0 grid place-items-center bg-white/80">페이지를 불러오고 있습니다…</p>:null}
      </div>
    </div>
  </div>;
}
