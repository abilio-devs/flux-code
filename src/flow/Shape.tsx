import type { ShapeKind } from './layout';

/** Desenho da forma de cada tipo de bloco (cores vêm do CSS: .shape--io etc.). */
export function Shape({ shape, w, h, className = '' }: { shape: ShapeKind; w: number; h: number; className?: string }) {
  const cls = `shape shape--${shape} ${className}`;
  return (
    <svg className={cls} width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
      {shapeElement(shape, w, h)}
    </svg>
  );
}

function shapeElement(shape: ShapeKind, w: number, h: number) {
  switch (shape) {
    case 'terminal':
      return <rect x={1} y={1} width={w - 2} height={h - 2} rx={(h - 2) / 2} />;
    case 'process':
      return <rect x={1} y={1} width={w - 2} height={h - 2} rx={8} />;
    case 'io': {
      const k = Math.min(16, w * 0.12);
      return <polygon points={`${k + 1},1 ${w - 1},1 ${w - k - 1},${h - 1} 1,${h - 1}`} />;
    }
    case 'decision':
      return <polygon points={`${w / 2},1 ${w - 1},${h / 2} ${w / 2},${h - 1} 1,${h / 2}`} />;
    case 'loop': {
      const k = Math.min(18, w * 0.12);
      return <polygon points={`${k},1 ${w - k},1 ${w - 1},${h / 2} ${w - k},${h - 1} ${k},${h - 1} 1,${h / 2}`} />;
    }
  }
}
