// Only same-origin model/runtime downloads. The selected pixels stay in this browser.
export async function recognizeOnDevice(image: string, signal: AbortSignal, progress: (message: string) => void): Promise<string> {
  if (signal.aborted) throw new DOMException('Aborted', 'AbortError');
  const decoded = new window.Image();
  decoded.src = image;
  await decoded.decode();
  if (signal.aborted) throw new DOMException('Aborted', 'AbortError');
  const canvas = document.createElement('canvas');
  canvas.width = decoded.naturalWidth; canvas.height = decoded.naturalHeight;
  if (!canvas.width || !canvas.height || canvas.width > 1600 || canvas.height > 1600) throw new Error('필기 이미지 크기를 확인해주세요.');
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) throw new Error('이 브라우저에서 이미지를 읽을 수 없습니다.');
  context.fillStyle = '#fff'; context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(decoded, 0, 0);
  const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
  return new Promise((resolve, reject) => {
    const worker = new Worker('/handwriting-worker.mjs?v=1', { type: 'module' });
    const cleanup = () => { clearTimeout(timer); signal.removeEventListener('abort', abort); worker.terminate(); };
    const abort = () => { cleanup(); reject(new DOMException('Aborted', 'AbortError')); };
    const timer = setTimeout(() => { cleanup(); reject(new Error('인식이 오래 걸리고 있습니다. 연결 상태를 확인하고 한 단어만 선택해서 다시 시도해주세요.')); }, 150000);
    signal.addEventListener('abort', abort, { once: true });
    worker.onmessage = ({ data }) => {
      if (data.progress) { progress(data.progress); return; }
      cleanup();
      if (typeof data.text === 'string') resolve(data.text);
      else reject(new Error(data.error || '인식에 실패했습니다. 다시 시도해주세요.'));
    };
    worker.onerror = () => { cleanup(); reject(new Error('기기 내 인식을 시작하지 못했습니다. Safari를 최신 버전으로 업데이트한 뒤 다시 시도해주세요.')); };
    worker.postMessage({ pixels, width: canvas.width, height: canvas.height }, [pixels.buffer]);
  });
}
