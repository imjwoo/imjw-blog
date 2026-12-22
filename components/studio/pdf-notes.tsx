"use client";
import dynamic from 'next/dynamic';
import { useCallback, useEffect, useRef, useState } from 'react';
import { getStudioClient } from '@/lib/studio/client';
import { pdfLimits, type PdfNote } from '@/lib/studio/pdf-notes';
const PdfEditor=dynamic(()=>import('./pdf-editor'),{ssr:false,loading:()=> <p className="fixed inset-0 z-[60] grid place-items-center bg-white">PDF 도구를 준비하고 있습니다…</p>});
export function PdfNotes() {
  const [notes,setNotes]=useState<PdfNote[]>([]),[editor,setEditor]=useState<{note:PdfNote|null;file:File|null}|null>(null);
  const [busy,setBusy]=useState(false),[message,setMessage]=useState(''),[archive,setArchive]=useState(false);
  const upload=useRef<HTMLInputElement>(null);
  const refresh=useCallback(async()=>{setBusy(true);setMessage('');try{
    const client=getStudioClient()!;let query=client.from('studio_pdf_notes').select('*').order('updated_at',{ascending:false});
    query=archive?query.not('archived_at','is',null):query.is('archived_at',null);
    const {data,error}=await query;if(error)throw error;setNotes(data as PdfNote[]);
  }catch{setMessage('PDF 노트 목록을 불러오지 못했습니다. 새로고침해주세요.');}finally{setBusy(false);}},[archive]);
  useEffect(()=>{void refresh();},[refresh]);
  async function toggleArchive(note:PdfNote) {
    setBusy(true);setMessage('');try{
      const {data,error}=await getStudioClient()!.from('studio_pdf_notes').update({archived_at:archive?null:new Date().toISOString(),revision:note.revision+1,updated_at:new Date().toISOString()}).eq('id',note.id).eq('revision',note.revision).select('id').maybeSingle();
      if(error||!data)throw new Error('다른 기기에서 수정되었습니다. 목록을 새로고침해주세요.');await refresh();
    }catch(error){setMessage(error instanceof Error?error.message:'변경하지 못했습니다.');}finally{setBusy(false);}
  }
  return <section aria-label="내 PDF 노트" className="space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-2xl font-semibold">{archive?'PDF 보관함':'내 PDF 노트'}</h2><p className="mt-2 text-sm leading-7 text-stone-500">나만 보는 PDF 위에 펜으로 메모하고, 필기 포함 PDF로 내려받으세요. PDF당 20MB · 100페이지까지.</p></div>
      <div className="flex flex-wrap gap-2"><button className="studio-button" disabled={busy} onClick={()=>void refresh()}>PDF 목록 새로고침</button><button className="studio-button" disabled={busy} onClick={()=>setArchive(a=>!a)}>{archive?'내 PDF 노트로':'보관함'}</button><button className="studio-button studio-primary" disabled={busy} onClick={()=>upload.current?.click()}>＋ PDF 올리기</button></div>
    </div>
    <input ref={upload} type="file" accept="application/pdf,.pdf" aria-label="PDF 파일 선택" className="sr-only" onChange={e=>{const file=e.target.files?.[0];e.target.value='';if(!file)return;if(file.size>pdfLimits.bytes){setMessage('PDF는 20MB 이하로 올려주세요.');return;}setEditor({note:null,file});}} />
    {message?<p role="alert" className="rounded bg-orange-100 p-4 text-sm">{message}</p>:null}
    {!notes.length?<p className="rounded-xl border border-dashed p-10 text-center text-stone-500">{busy?'PDF 목록을 불러오는 중…':archive?'보관한 PDF가 없습니다.':'PDF를 올리고 첫 메모를 남겨보세요.'}</p>:<div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{notes.map(note=><article key={note.id} className="space-y-3 rounded-xl border bg-white p-5"><p className="text-xs tracking-wider text-orange-700">비공개 PDF 노트</p><h3 className="break-words font-semibold">{note.title}</h3><p className="text-xs text-stone-500">{note.page_count}페이지 · 버전 {note.revision} · {new Date(note.updated_at).toLocaleString('ko-KR')}</p><div className="flex gap-2">{!archive?<button className="studio-button" disabled={busy} aria-label={`${note.title} PDF 열기`} onClick={()=>setEditor({note,file:null})}>열기 · 필기</button>:null}<button className="studio-button" disabled={busy} aria-label={`${note.title} ${archive?'복원':'보관'}`} onClick={()=>void toggleArchive(note)}>{archive?'복원':'보관'}</button></div></article>)}</div>}
    {editor?<PdfEditor key={editor.note?.id??'upload'} note={editor.note} file={editor.file} onClose={()=>{setEditor(null);void refresh();}} />:null}
  </section>;
}
