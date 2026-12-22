import { PDFDocument, rgb, LineCapStyle } from 'pdf-lib';
import { readPdfInk, type PdfInk } from './pdf-notes';
export type PdfGeometry={width:number;height:number;transform:number[]};
export function pdfPoint(x:number,y:number,geometry:PdfGeometry):[number,number] {
  const [a,b,c,d,e,f]=geometry.transform,det=a*d-b*c;
  if(!Number.isFinite(det)||Math.abs(det)<0.00001)throw new Error('PDF 페이지 좌표를 확인해주세요.');
  const px=x*geometry.width-e,py=y*geometry.height-f;
  return [(d*px-c*py)/det,(-b*px+a*py)/det];
}
export async function annotatedPdf(source:Uint8Array,ink:PdfInk,geometries:PdfGeometry[]) {
  const document=await PDFDocument.load(source.slice());
  const checked=readPdfInk(ink,document.getPageCount());
  if(geometries.length!==document.getPageCount())throw new Error('PDF 페이지 수가 맞지 않습니다.');
  for(const [number,strokes] of Object.entries(checked.pages)) {
    const page=document.getPage(Number(number)-1),geometry=geometries[Number(number)-1];
    for(const stroke of strokes) {
      const points=stroke.points.map(([x,y])=>pdfPoint(x,y,geometry));
      if(points.length===1)points.push([points[0][0]+0.01,points[0][1]]);
      const path=points.map(([x,y],i)=>`${i?'L':'M'} ${x.toFixed(4)} ${(-y).toFixed(4)}`).join(' ');
      const hex=stroke.color.slice(1);
      page.drawSvgPath(path,{x:0,y:0,borderColor:rgb(parseInt(hex.slice(0,2),16)/255,parseInt(hex.slice(2,4),16)/255,parseInt(hex.slice(4,6),16)/255),borderWidth:stroke.width/Math.sqrt(Math.abs(geometry.transform[0]*geometry.transform[3]-geometry.transform[1]*geometry.transform[2])),borderOpacity:stroke.opacity,borderLineCap:LineCapStyle.Round});
    }
  }
  return document.save();
}
