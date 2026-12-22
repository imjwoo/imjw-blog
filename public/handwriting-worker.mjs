import * as ort from './ocr-runtime/1.31.1/ort.wasm.min.mjs';
import { inkLines, lineTensor, decodeCTC } from './handwriting-core.mjs';
ort.env.wasm.numThreads = 1; // iPad: no SharedArrayBuffer/COOP/COEP requirement.
ort.env.wasm.proxy = false;
ort.env.wasm.wasmPaths = new URL('./ocr-runtime/1.31.1/', import.meta.url).href;
self.onmessage = async ({ data: { pixels, width, height } }) => {
  let session;
  try {
    const lines = inkLines(pixels, width, height);
    self.postMessage({ progress: '인식 모델을 준비하고 있어요. 처음에는 약 29MB를 내려받습니다.' });
    const dictionary = await fetch('/models/handwriting/korean.txt');
    if (!dictionary.ok) throw new Error('글자 사전을 내려받지 못했습니다. 인터넷 연결을 확인해주세요.');
    const characters = ['', ...(await dictionary.text()).trimEnd().split(/\r?\n/), ' '];
    session = await ort.InferenceSession.create('/models/handwriting/korean.onnx', { executionProviders: ['wasm'], graphOptimizationLevel: 'all' });
    const results = [];
    for (let i = 0; i < lines.length; i++) {
      self.postMessage({ progress: `기기에서 글씨 인식 중… ${i + 1}/${lines.length}` });
      const input = lineTensor(pixels, width, height, lines[i]);
      const tensor = new ort.Tensor('float32', input.data, input.dims);
      const output = await session.run({ [session.inputNames[0]]: tensor });
      const result = output[session.outputNames[0]];
      const decoded = decodeCTC(result.data, result.dims, characters);
      tensor.dispose();
      for (const value of Object.values(output)) value.dispose();
      if (!decoded.text || decoded.confidence < 0.3) throw new Error('글씨를 확실히 읽지 못했습니다. 한 단어나 한 줄만 선택해서 다시 시도해주세요.');
      results.push(decoded.text);
    }
    self.postMessage({ text: results.join('\n') });
  } catch (error) {
    self.postMessage({ error: error instanceof Error && !/wasm|backend|session|memory/i.test(error.message) ? error.message : '이 기기에서 인식을 실행하지 못했습니다. 다른 탭을 닫고 Safari를 최신 버전으로 업데이트한 뒤 다시 시도해주세요.' });
  } finally { await session?.release(); }
};
