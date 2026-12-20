import type { Draft, Scene, Motif, Theme, Language, Layout } from '../../core/story';

type Pen = CanvasRenderingContext2D;
export const colors = {
  iris: ['#141e63', '#4136c3', '#8a61ff', '#9baaff', '#ff8ebc', '#5ff5f4'],
  mint: ['#022f40', '#076877', '#00b9a2', '#81eece', '#f7bd4c', '#b2f6d5'],
  peach: ['#471444', '#a02d69', '#fb7372', '#ffc287', '#ffd670', '#fbb9ff'],
};

function gradient(g: CanvasGradient, stops: string[]) {
  stops.forEach((v, i) => g.addColorStop(i / (stops.length - 1), v));
  return g;
}
function orb(p: Pen, x: number, y: number, r: number, a: string, b: string) {
  p.save();
  p.fillStyle = gradient(p.createRadialGradient(x - 0.42 * r, y - 0.5 * r, 0, x, y, r), [
    '#ffffff',
    a,
    b,
  ]);
  p.beginPath();
  p.arc(x, y, r, 0, Math.PI * 2);
  p.fill();
  p.restore();
}
function star(p: Pen, x: number, y: number, r: number, color: string) {
  p.save();
  p.translate(x, y);
  p.beginPath();
  p.moveTo(0, -r);
  for (let i = 0; i < 4; i++) {
    p.quadraticCurveTo(0.12 * r, -0.12 * r, r, 0);
    p.rotate(Math.PI / 2);
  }
  p.closePath();
  p.fillStyle = color;
  p.fill();
  p.restore();
}
function path(
  p: Pen,
  shape: string,
  fill: string | CanvasGradient,
  stroke?: string | CanvasGradient,
  width = 2
) {
  const part = new Path2D(shape);
  p.fillStyle = fill;
  p.fill(part);
  if (stroke) {
    p.lineWidth = width;
    p.strokeStyle = stroke;
    p.stroke(part);
  }
}

function drawSymbol(p: Pen, motif: Motif, theme: Theme) {
  const [, dark, accent, light, pink, blue] = colors[theme];
  const porcelain = gradient(p.createLinearGradient(-150, -120, 140, 165), [
    '#ffffff',
    '#eef1ff',
    light,
  ]);
  const ink = gradient(p.createLinearGradient(0, -140, 40, 130), [light, accent, dark]);
  p.lineCap = 'round';
  p.lineJoin = 'round';
  p.save();
  p.translate(0, 193);
  p.scale(1, 0.15);
  p.fillStyle = gradient(p.createRadialGradient(0, 0, 6, 0, 0, 210), ['#0c0b625c', '#180b5000']);
  p.fillRect(-220, -220, 440, 440);
  p.restore();
  p.save();
  p.rotate(-0.16);
  p.shadowColor = '#13094366';
  p.shadowOffsetY = 17;
  p.shadowBlur = 38;
  if (motif === 'bag') {
    path(
      p,
      'M-140 -90 L74 -90 L148 -58 L176 140 Q178 154 164 160 L117 171 L-158 171 Q-184 171 -181 144 Z',
      ink
    );
    p.shadowColor = 'transparent';
    path(p, 'M-139 -89 L89 -89 L143 -63 L-104 -63 Z', dark);
    path(
      p,
      'M86 -85 L144 -64 L176 137 Q178 152 165 159 L112 172 Z',
      gradient(p.createLinearGradient(80, 0, 160, 20), [light, accent])
    );
    path(p, 'M116 -58 L115 154 L160 152 Z', dark + '66');
    path(
      p,
      'M-142 -76 Q-140 -90 -128 -90 L76 -90 Q88 -90 89 -74 L122 150 Q124 170 107 171 L-162 171 Q-184 171 -181 144 Z',
      porcelain,
      '#ffffffaa',
      3
    );
    for (const x of [-92, 37]) orb(p, x, -36, 12, light, dark);
    p.shadowColor = '#37379070';
    p.shadowOffsetY = 7;
    p.shadowBlur = 6;
    path(p, 'M-92 -36 L-92 -103 C-92 -218 37 -218 37 -103 L37 -36', 'transparent', '#211971', 18);
    p.shadowColor = 'transparent';
    path(p, 'M-95 -38 L-95 -104 C-95 -216 34 -216 34 -104 L34 -38', 'transparent', light, 5);
    path(p, 'M-78 49 Q-35 108 22 48', 'transparent', dark, 12);
    p.save();
    p.translate(109, 14);
    p.rotate(0.48);
    path(
      p,
      'M-32 -54 L0 -84 L32 -54 Q39 -47 39 -34 L39 41 Q39 54 25 54 L-26 54 Q-39 54 -39 41 L-39 -35 Q-39 -46 -32 -54Z',
      gradient(p.createLinearGradient(0, -75, 38, 51), ['#fff2e4', pink, '#fc5b96'])
    );
    orb(p, 0, -49, 7, dark, accent);
    star(p, 0, 7, 26, '#fff');
    p.restore();
  } else if (motif === 'cart') {
    path(p, 'M-182 -118 H-141 Q-130 -118 -126 -99 L-76 87 H125', 'transparent', porcelain, 22);
    path(p, 'M-117 -71 H166 Q179 -71 174 -52 L140 30 Q137 44 120 44 H-84Z', porcelain, '#ffffff90', 3);
    p.shadowColor = 'transparent';
    for (const x of [-45, 20, 85]) path(p, 'M' + x + ' -40 v50', 'transparent', accent, 12);
    for (const x of [-43, 88]) {
      orb(p, x, 134, 30, light, dark);
      orb(p, x, 134, 13, '#fff', light);
    }
    orb(p, 114, -91, 57, '#fff9dd', pink);
    path(p, 'M94 -91 h40 M114 -111 v40', 'transparent', dark, 11);
  } else if (motif === 'box') {
    path(p, 'M-155 -83 L-3 -148 L155 -83 L155 96 L-4 171 L-155 96Z', porcelain, 'white');
    p.shadowColor = 'transparent';
    path(p, 'M-4 -18L155 -83V96L-4 171Z', ink);
    path(p, 'M-155 -83L-3 -148L155 -83L-4 -18Z', '#fff');
    path(p, 'M-96 -110L59 -43L59 141L93 125L93 -57L-63 -124Z', pink);
    path(p, 'M-95 -57L62 -121L92 -109L-63 -44L-63 141L-95 125Z', pink);
    path(p, 'M-145 -79L-4 -17L147 -78', 'transparent', '#ffffff7a', 4);
  } else {
    orb(p, 0, 0, 163, '#ffffff', light);
    p.shadowColor = 'transparent';
    p.beginPath();
    p.arc(0, 0, 137, 0, Math.PI * 2);
    p.lineWidth = 5;
    p.strokeStyle = '#ffffffbd';
    p.stroke();
    if (motif === 'done') path(p, 'M-75 -3L-23 51L85 -53', 'transparent', dark, 29);
    else {
      star(p, -12, 9, 94, dark);
      star(p, 61, -66, 40, pink);
    }
  }
  p.restore();
  orb(p, -173, -140, 28, blue, accent);
  orb(p, 163, 139, 25, pink, dark);
  star(p, 171, -140, 39, '#fff');
  star(p, -208, 92, 22, blue);
  star(p, 121, -201, 15, '#fff');
}

function lines(p: Pen, text: string, width: number, initial: number, weight: number, max: number) {
  for (let size = initial; size >= 12; size -= 2) {
    p.font = weight + ' ' + size + 'px "Open Sans", sans-serif';
    const result: string[] = [];
    let current = '';
    for (const word of text.trim().split(/\s+/)) {
      const next = current ? current + ' ' + word : word;
      if (p.measureText(next).width > width && current) {
        result.push(current);
        current = '';
      }
      if (p.measureText(word).width > width) {
        for (const letter of word) {
          if (p.measureText(current + letter).width > width) {
            result.push(current);
            current = '';
          }
          current += letter;
        }
      } else current = current ? current + ' ' + word : word;
    }
    result.push(current);
    if (result.length <= max || size === 12) return { result, size };
  }
  throw new Error('font');
}

export function paint(
  canvas: HTMLCanvasElement,
  scene: Scene,
  lang: Language,
  layout: Layout,
  theme: Theme,
  index: number,
  count: number
) {
  const vertical = layout === '9x16';
  const w = (canvas.width = vertical ? 720 : 1280),
    h = (canvas.height = vertical ? 1280 : 720);
  const p = canvas.getContext('2d', { alpha: false });
  if (!p) throw new Error('Canvas unavailable');
  const colorset = colors[theme];
  const x = vertical ? 360 : 948,
    y = vertical ? 399 : 351;
  p.fillStyle = gradient(p.createLinearGradient(0, h, w, 0), colorset.slice(0, 3));
  p.fillRect(0, 0, w, h);
  p.fillStyle = gradient(p.createRadialGradient(x, y, 28, x, y, 552), [
    colorset[3] + 'bb',
    colorset[2] + '33',
    colorset[1] + '00',
  ]);
  p.fillRect(0, 0, w, h);
  p.save();
  p.translate(x, y);
  for (const [i, r] of [247, 309, 401, 492].entries()) {
    p.beginPath();
    p.arc(0, 0, r, 0, 2 * Math.PI);
    p.lineWidth = 1.5;
    p.strokeStyle = '#ffffff2e';
    p.stroke();
    if (!i) {
      p.fillStyle = '#ffffff10';
      p.fill();
    }
  }
  drawSymbol(p, scene.motif, theme);
  p.restore();
  const copy = scene[lang];
  const margin = vertical ? 58 : 86,
    width = vertical ? 604 : 544;
  const head = lines(p, copy.heading, width, vertical ? 72 : 78, 800, 3);
  const desc = lines(p, copy.text, width, vertical ? 34 : 33, 500, 3);
  p.fillStyle = '#ffffff';
  p.textBaseline = 'top';
  const top = vertical
    ? 704
    : 360 - (head.size * 1.14 * head.result.length + desc.size * 1.45 * desc.result.length + 32) / 2;
  p.font = '700 25px "Open Sans", sans-serif';
  p.fillText(String(index + 1).padStart(2, '0'), margin, 56);
  p.fillStyle = '#ffffff50';
  p.fillRect(margin + 49, 71, 107, 4);
  p.fillStyle = '#fff';
  p.fillRect(margin + 49, 71, (107 * (index + 1)) / count, 4);
  p.fillText(String(count).padStart(2, '0'), margin + 175, 56);
  p.font = '800 ' + head.size + 'px "Open Sans", sans-serif';
  head.result.forEach((s, i) => p.fillText(s, margin, top + i * head.size * 1.14));
  p.font = '500 ' + desc.size + 'px "Open Sans", sans-serif';
  p.fillStyle = '#f0f3ff';
  desc.result.forEach((s, i) =>
    p.fillText(s, margin, top + head.size * 1.14 * head.result.length + 32 + i * desc.size * 1.45)
  );
}

export async function fontsReady() {
  await Promise.all(
    [500, 700, 800].map((w) => document.fonts.load(w + ' 48px "Open Sans"', 'Тест Studio'))
  );
}

export async function frames(d: Draft, lang: Language) {
  await fontsReady();
  const canvas = document.createElement('canvas');
  const parts: Blob[] = [];
  for (const [i, scene] of d.scenes.entries()) {
    paint(canvas, scene, lang, d.layout, d.theme, i, d.scenes.length);
    const pixels = canvas.getContext('2d')?.getImageData(0, 0, canvas.width, canvas.height);
    if (!pixels) throw new Error('Missing pixels');
    parts.push(new Blob([pixels.data]));
  }
  return new Blob(parts, { type: 'application/octet-stream' });
}
