export const pdfLimits = { bytes: 20 * 1024 * 1024, pages: 100, points: 200000, strokes: 10000 };
export type InkStroke = { id: string; color: string; width: number; opacity: number; points: [number, number][] };
export type PdfInk = { version: 1; pages: Record<string, InkStroke[]> };
export type PdfNote = { id: string; user_id: string; title: string; source_path: string; annotation_path: string; page_count: number; revision: number; updated_at: string; archived_at: string | null };
export function emptyInk(): PdfInk { return {version:1,pages:{}}; }
export function readPdfInk(value: unknown, pageCount: number): PdfInk {
  if (!value || typeof value!=='object' || !('version' in value) || value.version!==1 || !('pages' in value) || !value.pages || typeof value.pages!=='object' || Array.isArray(value.pages)) throw new Error('필기 파일 형식을 확인해주세요.');
  let points=0, strokes=0;
  const pages: PdfInk['pages']={};
  for(const [page,items] of Object.entries(value.pages)) {
    if(!/^\d+$/.test(page) || Number(page)<1 || Number(page)>pageCount || !Array.isArray(items)) throw new Error('필기 페이지가 맞지 않습니다.');
    pages[page]=items.map((s: InkStroke)=>{
      if(!s || typeof s.id!=='string' || s.id.length>100 || !/^#[0-9a-f]{6}$/i.test(s.color) || !Number.isFinite(s.width) || s.width<=0 || s.width>100 || ![1,0.25].includes(s.opacity) || !Array.isArray(s.points) || !s.points.length) throw new Error('필기 데이터를 확인해주세요.');
      for(const p of s.points) if(!Array.isArray(p)||p.length!==2||p.some(n=>typeof n!=='number'||!Number.isFinite(n)||n<0||n>1)) throw new Error('필기 좌표를 확인해주세요.');
      points+=s.points.length;strokes++;
      if(points>pdfLimits.points || strokes>pdfLimits.strokes)throw new Error('필기가 너무 많습니다. PDF를 나눠 사용해주세요.');
      return {id:s.id,color:s.color,width:s.width,opacity:s.opacity,points:s.points.map(p=>[p[0],p[1]])};
    });
  }
  return {version:1,pages};
}
export function normalizedPoint(x:number,y:number,width:number,height:number): [number,number] {return [Math.max(0,Math.min(1,x/width)),Math.max(0,Math.min(1,y/height))];}
export function strokeHit(stroke:InkStroke,p:[number,number],width:number,height:number,radius=12) {
  const distance=(a:[number,number],b:[number,number])=>{
    const ax=a[0]*width,ay=a[1]*height,bx=b[0]*width,by=b[1]*height,px=p[0]*width,py=p[1]*height;
    const length=(bx-ax)**2+(by-ay)**2;
    const t=length?Math.max(0,Math.min(1,((px-ax)*(bx-ax)+(py-ay)*(by-ay))/length)):0;
    return Math.hypot(px-ax-t*(bx-ax),py-ay-t*(by-ay));
  };
  return stroke.points.some((point,i)=>distance(point,stroke.points[Math.max(0,i-1)])<=radius);
}
