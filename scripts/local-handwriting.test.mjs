import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import * as ort from 'onnxruntime-web/wasm';
import { inkLines, lineTensor, decodeCTC } from '../public/handwriting-core.mjs';

function handwriting() {
  const width = 350, height = 230;
  const pixels = new Uint8ClampedArray(width * height * 4).fill(255);
  // Two hand-drawn stroke fixtures: 서버 then HI. No fonts or recognizer mocks.
  const strokes = [[60,20,30,75],[60,20,90,75],[120,20,120,85],[95,52,120,52],[180,20,180,85],[220,20,220,85],[180,20,220,20],[180,52,220,52],[180,85,220,85],[255,20,255,85],[230,52,255,52],[40,135,40,195],[80,135,80,195],[40,165,80,165],[120,135,160,135],[140,135,140,195],[120,195,160,195]];
  for (const [x1,y1,x2,y2] of strokes) {
    const steps = Math.ceil(Math.hypot(x2-x1,y2-y1)*2);
    for(let i=0;i<=steps;i++) for(let dy=-2;dy<=2;dy++) for(let dx=-2;dx<=2;dx++) {
      if(dx*dx+dy*dy>4) continue;
      const x=Math.round(x1+(x2-x1)*i/steps)+dx,y=Math.round(y1+(y2-y1)*i/steps)+dy;
      if(x<0||y<0||x>=width||y>=height)continue;
      const offset=(y*width+x)*4;pixels[offset]=pixels[offset+1]=pixels[offset+2]=0;
    }
  }
  return {pixels,width,height};
}

test('pinned browser WASM model actually reads Korean and English strokes in line order', async (t) => {
  const model = await readFile(new URL('../public/models/handwriting/korean.onnx',import.meta.url));
  const dictionary = await readFile(new URL('../public/models/handwriting/korean.txt',import.meta.url));
  assert.equal(createHash('sha256').update(model).digest('hex'),'30b50029ba534c22ee34b4a250f7cd79b6a74ff1439e6487835520710fbb314b');
  assert.equal(createHash('sha256').update(dictionary).digest('hex'),'94fc752de57272187764adaee70f02370ab6567feb9ea8ca0a03270835c707b1');
  const characters=['',...dictionary.toString().trimEnd().split(/\r?\n/),' '];
  ort.env.wasm.numThreads=1;
  const start=performance.now();
  const session=await ort.InferenceSession.create(new Uint8Array(model),{executionProviders:['wasm'],graphOptimizationLevel:'all'});
  try {
    const {pixels,width,height}=handwriting();
    const boxes=inkLines(pixels,width,height);assert.equal(boxes.length,2);
    const results=[];
    for(const box of boxes) {
      const input=lineTensor(pixels,width,height,box);
      const tensor=new ort.Tensor('float32',input.data,input.dims);
      const outputs=await session.run({[session.inputNames[0]]:tensor});const output=outputs[session.outputNames[0]];
      const result=decodeCTC(output.data,output.dims,characters);assert.ok(result.confidence>0.5);results.push(result.text);
      tensor.dispose();Object.values(outputs).forEach(value=>value.dispose());
    }
    assert.deepEqual(results,['서버','HI']);
    t.diagnostic(`Model creation + two lines: ${Math.round(performance.now()-start)} ms; process RSS ${Math.round(process.memoryUsage().rss/1024/1024)} MiB (Node test, not iPad measurement)`);
  } finally {await session.release();}
});

test('blank, oversized, excessive lines and very long lines fail before inference',()=>{
  assert.throws(()=>inkLines(new Uint8ClampedArray(4).fill(255),1,1),/찾지/);
  assert.throws(()=>inkLines(new Uint8ClampedArray(4),1601,1),/크기/);
  const pixels=new Uint8ClampedArray(100*4).fill(255);
  for(let y=0;y<100;y+=10)pixels[y*4]=0;
  assert.throws(()=>inkLines(pixels,1,100),/8줄/);
  assert.throws(()=>lineTensor(pixels,1,100,{left:0,top:0,width:1600,height:1}),/너무/);
});

test('CTC removes blank and repeated symbols while preserving letters after blanks',()=>{
  const characters=['','가','A'];const indices=[0,1,1,0,1,2,2,0];
  const data=Float32Array.from(indices.flatMap(index=>characters.map((_,i)=>i===index?0.98:0.01)));
  assert.equal(decodeCTC(data,[1,indices.length,3],characters).text,'가가A');
  assert.throws(()=>decodeCTC(data,[1,indices.length,4],characters),/사전/);
});

test('recognition transport stays local and retired cloud entrypoint cannot load provider handler',async()=>{
  const client=await readFile(new URL('../lib/studio/local-handwriting.ts',import.meta.url),'utf8');
  const picker=await readFile(new URL('../components/studio/handwriting-picker.tsx',import.meta.url),'utf8');
  const worker=await readFile(new URL('../public/handwriting-worker.mjs',import.meta.url),'utf8');
  const server=await readFile(new URL('../supabase/functions/recognize-handwriting/index.js',import.meta.url),'utf8');
  assert.doesNotMatch(client+picker+worker,/functions\.invoke|api\.openai|https:\/\//);
  assert.match(client,/worker\.terminate/);assert.match(worker,/numThreads = 1/);
  assert.doesNotMatch(server,/import |fetch\(|Deno\.env/);assert.match(server,/410/);
});
