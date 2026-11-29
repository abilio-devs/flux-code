import qrcode from 'qrcode-generator';
import { useEffect, useMemo, useState } from 'react';
import type { Program } from '../core/ast';
import { copyText } from '../clipboard';
import { encodeProgram, shareUrl } from '../core/share';
import { PanelHeader, Sheet } from '../editor/Sheet';

interface Props {
  program: Program;
  onClose(): void;
  onToast(text: string, tone?: 'ok' | 'err'): void;
}

/** Endereço do app sem o "#..." (no celular do colega, o link abre o app). */
function baseUrl(): string {
  return `${location.origin}${location.pathname}`;
}

const isLocal = () => ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);

/** Compartilhar: QR Code para mostrar na tela, e o link para mandar (WhatsApp etc.). */
export function ShareSheet({ program, onClose, onToast }: Props) {
  const [url, setUrl] = useState<string | null>(null);
  /** Copiar falhou: mostra o link num campo para o aluno selecionar com o dedo. */
  const [showLink, setShowLink] = useState(false);

  useEffect(() => {
    let alive = true;
    encodeProgram(program).then((code) => {
      if (alive) setUrl(shareUrl(baseUrl(), code));
    });
    return () => {
      alive = false;
    };
  }, [program]);

  const qr = useMemo(() => (url ? makeQr(url) : null), [url]);
  const canShare = typeof navigator.share === 'function';

  const share = async () => {
    if (!url) return;
    try {
      await navigator.share({ title: program.name, text: `Veja meu programa “${program.name}” no Flux Code:`, url });
    } catch {
      // o aluno fechou a janela de compartilhar: nada a fazer
    }
  };

  const copy = async () => {
    if (!url) return;
    if (await copyText(url)) {
      onToast('Link copiado!');
    } else {
      setShowLink(true);
      onToast('Não deu para copiar sozinho. Selecione o link e copie.', 'err');
    }
  };

  return (
    <Sheet label={`Compartilhar ${program.name}`} onClose={onClose}>
      <PanelHeader title="Compartilhar" onClose={onClose} />
      <div className="panel__body share">
        <p className="share__name">{program.name}</p>
        <div className="share__qr" aria-label="QR Code do programa" role="img">
          {!url && <span className="field__hint">Preparando…</span>}
          {qr === 'too-big' && <p className="field__hint">O programa é grande demais para um QR Code. Mande o link.</p>}
          {qr && qr !== 'too-big' && (
            <svg viewBox={`-4 -4 ${qr.size + 8} ${qr.size + 8}`} shapeRendering="crispEdges">
              <rect x={-4} y={-4} width={qr.size + 8} height={qr.size + 8} fill="#ffffff" />
              <path d={qr.path} fill="#000000" />
            </svg>
          )}
        </div>
        <p className="field__hint share__hint">Aponte a câmera de outro celular para o QR Code, ou mande o link. Quem abrir recebe uma cópia do programa.</p>
        {isLocal() && (
          <p className="status status--warn">O app ainda não foi publicado: este link só funciona neste computador.</p>
        )}
        {showLink && url && (
          <input
            className="input input--code share__link"
            readOnly
            value={url}
            aria-label="Link do programa"
            onFocus={(e) => e.currentTarget.select()}
          />
        )}
        <div className="share__buttons">
          {canShare && (
            <button type="button" className="btn btn--primary btn--block" onClick={share} disabled={!url}>
              Compartilhar…
            </button>
          )}
          <button type="button" className={`btn btn--block ${canShare ? 'btn--soft' : 'btn--primary'}`} onClick={copy} disabled={!url}>
            Copiar link
          </button>
          {!showLink && (
            <button type="button" className="btn btn--soft btn--block" onClick={() => setShowLink(true)} disabled={!url}>
              Mostrar o link
            </button>
          )}
        </div>
      </div>
    </Sheet>
  );
}

function makeQr(text: string): { size: number; path: string } | 'too-big' {
  try {
    const qr = qrcode(0, 'L');
    qr.addData(text, 'Byte');
    qr.make();
    const size = qr.getModuleCount();
    let path = '';
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) if (qr.isDark(y, x)) path += `M${x} ${y}h1v1h-1z`;
    }
    return { size, path };
  } catch {
    return 'too-big';
  }
}
