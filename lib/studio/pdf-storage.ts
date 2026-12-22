import { getStudioClient } from './client';
import { emptyInk, pdfLimits, readPdfInk, type PdfInk, type PdfNote } from './pdf-notes';
const bucket='studio-pdf-notes';
export async function savePdfNote(previous:PdfNote|null,title:string,source:Uint8Array,pageCount:number,ink:PdfInk) {
  const client=getStudioClient();if(!client)throw new Error('작업실 연결을 확인해주세요.');
  if(!title.trim()||title.trim().length>200)throw new Error('제목을 1~200자로 입력해주세요.');
  if(source.byteLength>pdfLimits.bytes||pageCount<1||pageCount>pdfLimits.pages)throw new Error('PDF는 20MB, 100페이지까지 저장할 수 있습니다.');
  const annotations=new Blob([JSON.stringify(readPdfInk(ink,pageCount))],{type:'application/json'});
  if(annotations.size>8*1024*1024)throw new Error('필기 파일이 너무 큽니다. PDF를 나눠 사용해주세요.');
  const {data:{user},error:authError}=await client.auth.getUser();if(authError||!user)throw new Error('다시 로그인해주세요.');
  const id=previous?.id??crypto.randomUUID();const prefix=`${user.id}/${id}/${crypto.randomUUID()}`;
  const sourcePath=previous?.source_path??`${prefix}.pdf`,annotationPath=`${prefix}.json`;
  const uploaded:string[]=[];let commitAttempted=false;
  try {
    if(!previous){const {error}=await client.storage.from(bucket).upload(sourcePath,new Blob([new Uint8Array(source)],{type:'application/pdf'}));if(error)throw error;uploaded.push(sourcePath);}
    const {error:uploadError}=await client.storage.from(bucket).upload(annotationPath,annotations);if(uploadError)throw uploadError;uploaded.push(annotationPath);
    const row={id,user_id:user.id,title:title.trim(),source_path:sourcePath,annotation_path:annotationPath,page_count:pageCount,revision:(previous?.revision??0)+1,updated_at:new Date().toISOString()};
    commitAttempted=true;
    const query=previous?client.from('studio_pdf_notes').update(row).eq('id',id).eq('revision',previous.revision).is('archived_at',null):client.from('studio_pdf_notes').insert(row);
    const {data,error}=await query.select().maybeSingle();if(error)throw error;if(!data)throw new Error('다른 기기에서 수정되었습니다. 필기 포함 PDF를 내려받고 최신 노트를 다시 열어주세요.');
    return data as PdfNote;
  }catch(error){if(!commitAttempted&&uploaded.length)await client.storage.from(bucket).remove(uploaded);throw error;}
}
export async function loadPdfNote(note:PdfNote) {
  const client=getStudioClient();if(!client)throw new Error('작업실 연결을 확인해주세요.');
  const results=await Promise.all([client.storage.from(bucket).download(note.source_path),client.storage.from(bucket).download(note.annotation_path)]);
  if(results.some(r=>r.error||!r.data))throw new Error('PDF 노트를 불러오지 못했습니다. 연결을 확인해주세요.');
  const source=new Uint8Array(await results[0].data!.arrayBuffer());
  const ink=readPdfInk(await results[1].data!.text().then(JSON.parse),note.page_count);
  return {source,ink};
}
export { emptyInk };
