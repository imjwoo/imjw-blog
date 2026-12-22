import { copyFile, mkdir } from 'node:fs/promises';
const root = new URL('../public/ocr-runtime/1.31.1/', import.meta.url);
await mkdir(root, { recursive: true });
for (const file of ['ort.wasm.min.mjs', 'ort-wasm-simd-threaded.mjs', 'ort-wasm-simd-threaded.wasm']) {
  await copyFile(new URL(`../node_modules/onnxruntime-web/dist/${file}`, import.meta.url), new URL(file, root));
}
await copyFile(new URL('../node_modules/onnxruntime-web/README.md', import.meta.url), new URL('README.md', root));
