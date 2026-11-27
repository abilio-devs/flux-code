// Gera os ícones PNG do PWA a partir do mesmo desenho de public/icone.svg.
// Sem dependências: rasteriza as formas e codifica o PNG com o zlib do Node.
// Uso: npm run icons
import { writeFileSync, mkdirSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

const AZUL = [0x24, 0x57, 0xd6, 255];
const BRANCO = [255, 255, 255, 255];
const LARANJA = [0xff, 0xb4, 0x6b, 255];

function dentroRetArredondado(x, y, x0, y0, x1, y1, r) {
  if (x < x0 || x > x1 || y < y0 || y > y1) return false;
  const cx = Math.min(Math.max(x, x0 + r), x1 - r);
  const cy = Math.min(Math.max(y, y0 + r), y1 - r);
  return (x - cx) ** 2 + (y - cy) ** 2 <= r * r;
}

function dentroLosango(x, y, cx, cy, mw, mh) {
  return Math.abs(x - cx) / mw + Math.abs(y - cy) / mh <= 1;
}

// Coordenadas no grid de 512, iguais às do SVG.
function corEm(x, y, maskable) {
  const fundo = maskable ? x >= 0 && x <= 512 && y >= 0 && y <= 512 : dentroRetArredondado(x, y, 0, 0, 512, 512, 112);
  if (!fundo) return null;
  if (dentroRetArredondado(x, y, 172, 100, 340, 156, 28)) return BRANCO;
  if (x >= 250 && x <= 262 && y >= 156 && y <= 196) return BRANCO;
  if (dentroLosango(x, y, 256, 256, 100, 60)) return LARANJA;
  if (x >= 250 && x <= 262 && y >= 316 && y <= 356) return BRANCO;
  if (dentroRetArredondado(x, y, 172, 356, 340, 412, 12)) return BRANCO;
  return AZUL;
}

function rasterizar(tamanho, maskable) {
  const AA = 4; // 4x4 amostras por pixel (anti-serrilhado)
  const escala = 512 / tamanho;
  const px = Buffer.alloc(tamanho * tamanho * 4);
  for (let py = 0; py < tamanho; py++) {
    for (let pxl = 0; pxl < tamanho; pxl++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let sy = 0; sy < AA; sy++) {
        for (let sx = 0; sx < AA; sx++) {
          const c = corEm((pxl + (sx + 0.5) / AA) * escala, (py + (sy + 0.5) / AA) * escala, maskable);
          if (c) { r += c[0]; g += c[1]; b += c[2]; a += 255; }
        }
      }
      const n = AA * AA;
      const i = (py * tamanho + pxl) * 4;
      // Cor média ponderada pela cobertura (alfa pré-multiplicado desfeito).
      px[i] = a ? Math.round((r * 255) / a) : 0;
      px[i + 1] = a ? Math.round((g * 255) / a) : 0;
      px[i + 2] = a ? Math.round((b * 255) / a) : 0;
      px[i + 3] = Math.round(a / n);
    }
  }
  return px;
}

const TABELA_CRC = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(buf) {
  let c = 0xffffffff;
  for (const byte of buf) c = TABELA_CRC[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function bloco(tipo, dados) {
  const tam = Buffer.alloc(4);
  tam.writeUInt32BE(dados.length);
  const corpo = Buffer.concat([Buffer.from(tipo, 'ascii'), dados]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(corpo));
  return Buffer.concat([tam, corpo, crc]);
}

function png(tamanho, rgba) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(tamanho, 0);
  ihdr.writeUInt32BE(tamanho, 4);
  ihdr[8] = 8; // bits por canal
  ihdr[9] = 6; // RGBA
  const linhas = Buffer.alloc((tamanho * 4 + 1) * tamanho);
  for (let y = 0; y < tamanho; y++) {
    linhas[y * (tamanho * 4 + 1)] = 0; // filtro: nenhum
    rgba.copy(linhas, y * (tamanho * 4 + 1) + 1, y * tamanho * 4, (y + 1) * tamanho * 4);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    bloco('IHDR', ihdr),
    bloco('IDAT', deflateSync(linhas)),
    bloco('IEND', Buffer.alloc(0)),
  ]);
}

mkdirSync('public', { recursive: true });
const saidas = [
  ['public/icone-192.png', 192, false],
  ['public/icone-512.png', 512, false],
  ['public/icone-maskable-512.png', 512, true],
];
for (const [arquivo, tamanho, maskable] of saidas) {
  writeFileSync(arquivo, png(tamanho, rasterizar(tamanho, maskable)));
  console.log('gerado', arquivo);
}
