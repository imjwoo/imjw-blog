// The recognizer accepts one horizontal text line. Blank rows separate lines.
export function inkLines(pixels, width, height) {
  if (width < 1 || height < 1 || width > 1600 || height > 1600 || pixels.length !== width * height * 4) throw new Error('필기 이미지 크기를 확인해주세요.');
  const rows = [];
  for (let y = 0; y < height; y++) {
    let ink = false;
    for (let x = 0; x < width; x++) {
      const p = (y * width + x) * 4;
      if (pixels[p + 3] > 32 && Math.min(pixels[p], pixels[p + 1], pixels[p + 2]) < 220) { ink = true; break; }
    }
    if (ink) rows.push(y);
  }
  if (!rows.length) throw new Error('글씨를 찾지 못했습니다. 글자 부분을 선택해주세요.');
  const runs = [];
  let start = rows[0], end = start;
  for (const y of rows.slice(1)) {
    // Close tiny gaps within letters, but preserve whitespace between text lines.
    if (y - end > Math.max(4, Math.round(height * 0.012))) { runs.push([start, end]); start = y; }
    end = y;
  }
  runs.push([start, end]);
  if (runs.length > 8) throw new Error('한 번에 8줄까지 인식할 수 있습니다. 필기를 나눠 선택해주세요.');
  return runs.map(([top, bottom]) => {
    let left = width, right = -1;
    for (let y = top; y <= bottom; y++) for (let x = 0; x < width; x++) {
      const p = (y * width + x) * 4;
      if (pixels[p + 3] > 32 && Math.min(pixels[p], pixels[p + 1], pixels[p + 2]) < 220) { left = Math.min(left, x); right = Math.max(right, x); }
    }
    const pad = Math.max(2, Math.round((bottom - top + 1) * 0.08));
    return { left: left - pad, top: top - pad, width: right - left + 1 + pad * 2, height: bottom - top + 1 + pad * 2 };
  });
}

// RapidOCR-compatible BGR, height 48, aspect ratio preserved, range [-1, 1].
export function lineTensor(pixels, imageWidth, imageHeight, box) {
  const width = Math.max(8, Math.ceil(48 * box.width / box.height));
  if (width > 1536) throw new Error('한 줄이 너무 깁니다. 짧게 나눠 선택해주세요.');
  const data = new Float32Array(3 * 48 * width);
  const value = (x, y, c) => {
    if (x < 0 || y < 0 || x >= imageWidth || y >= imageHeight) return 255;
    const p = (y * imageWidth + x) * 4, a = pixels[p + 3] / 255;
    return pixels[p + c] * a + 255 * (1 - a);
  };
  for (let y = 0; y < 48; y++) for (let x = 0; x < width; x++) {
    const sx = box.left + (x + 0.5) * box.width / width - 0.5;
    const sy = box.top + (y + 0.5) * box.height / 48 - 0.5;
    const ix = Math.floor(sx), iy = Math.floor(sy), dx = sx - ix, dy = sy - iy;
    for (let c = 0; c < 3; c++) {
      const v = value(ix, iy, 2 - c) * (1 - dx) * (1 - dy) + value(ix + 1, iy, 2 - c) * dx * (1 - dy) + value(ix, iy + 1, 2 - c) * (1 - dx) * dy + value(ix + 1, iy + 1, 2 - c) * dx * dy;
      data[c * 48 * width + y * width + x] = v / 127.5 - 1;
    }
  }
  return { data, dims: [1, 3, 48, width] };
}

export function decodeCTC(data, dims, characters) {
  const [batch, steps, classes] = dims;
  if (batch !== 1 || classes !== characters.length || data.length !== steps * classes) throw new Error('인식 모델과 글자 사전이 맞지 않습니다.');
  let previous = 0, text = '', confidence = 0, count = 0;
  for (let t = 0; t < steps; t++) {
    let index = 0;
    for (let c = 1; c < classes; c++) if (data[t * classes + c] > data[t * classes + index]) index = c;
    if (index !== 0 && index !== previous) { text += characters[index]; confidence += data[t * classes + index]; count++; }
    previous = index;
  }
  return { text: text.trim(), confidence: count ? confidence / count : 0 };
}
