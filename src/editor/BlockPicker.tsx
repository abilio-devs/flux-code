import type { StatementKind } from '../core/ast';
import { Shape } from '../flow/Shape';
import { BLOCK_INFO, BLOCK_ORDER } from './blocks';
import { Sheet } from './Sheet';

/** Painel "Inserir bloco": todos os tipos de bloco em cartões. */
export function BlockPicker({ onPick, onClose, exclude = [] }: { onPick(kind: StatementKind): void; onClose(): void; exclude?: readonly StatementKind[] }) {
  return (
    <Sheet label="Inserir bloco" onClose={onClose}>
      <div className="panel__intro">
        <h2>Inserir bloco</h2>
        <p>Escolha o que o programa vai fazer neste ponto.</p>
      </div>
      <div className="picker">
        {BLOCK_ORDER.filter((k) => !exclude.includes(k)).map((kind) => {
          const info = BLOCK_INFO[kind];
          return (
            <button key={kind} type="button" className="picker__card" onClick={() => onPick(kind)}>
              <Shape shape={info.shape} w={46} h={24} className="shape--mini" />
              <span className="picker__name">{info.name}</span>
              <span className="picker__desc">{info.description}</span>
            </button>
          );
        })}
      </div>
      <button type="button" className="btn btn--soft btn--block" onClick={onClose}>
        Cancelar
      </button>
    </Sheet>
  );
}
