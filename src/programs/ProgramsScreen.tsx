import { useEffect, useRef, useState } from 'react';
import { walkStatements, type Program } from '../core/ast';
import { EXAMPLES, type Example } from '../core/examples';
import { PanelHeader, Sheet } from '../editor/Sheet';
import type { ProgramStore, StoredProgram } from '../storage/programs';
import { RenameSheet } from './RenameSheet';
import './programs.css';

interface Props {
  store: ProgramStore;
  currentId: string | null;
  onBack: (() => void) | null;
  onOpen(record: StoredProgram): void;
  onNew(): void;
  onOpenExample(example: Example): void;
  onShare(program: Program): void;
  onRename(record: StoredProgram, name: string): Promise<void>;
  onDuplicate(record: StoredProgram): Promise<void>;
  onDelete(record: StoredProgram): Promise<void>;
  /** Baixa um arquivo com todos os programas. */
  onBackup(): Promise<void>;
  /** Lê um arquivo de backup e acrescenta os programas (não apaga nenhum). */
  onRestore(file: File): Promise<void>;
}

type Panel = { kind: 'none' } | { kind: 'menu'; rec: StoredProgram } | { kind: 'rename'; rec: StoredProgram } | { kind: 'delete'; rec: StoredProgram };

export function blockCount(p: Program): number {
  return [...walkStatements(p.body)].length;
}

/** "agora há pouco", "hoje, 14:30", "ontem, 09:10" ou a data. */
export function whenText(ts: number, now = Date.now()): string {
  const d = new Date(ts);
  const today = new Date(now);
  const yesterday = new Date(now - 86_400_000);
  const time = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  if (now - ts >= 0 && now - ts < 60_000) return 'agora há pouco';
  if (d.toDateString() === today.toDateString()) return `hoje, ${time}`;
  if (d.toDateString() === yesterday.toDateString()) return `ontem, ${time}`;
  return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: d.getFullYear() === today.getFullYear() ? undefined : 'numeric' });
}

/** Tela "Meus programas": abrir, criar, renomear, duplicar, compartilhar, apagar e exemplos. */
export function ProgramsScreen(props: Props) {
  const { store, currentId, onBack } = props;
  const [records, setRecords] = useState<StoredProgram[] | null>(null);
  const [panel, setPanel] = useState<Panel>({ kind: 'none' });
  const [version, setVersion] = useState(0);
  const reload = () => setVersion((v) => v + 1);
  const close = () => setPanel({ kind: 'none' });
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let alive = true;
    store.list().then((list) => {
      if (alive) setRecords(list);
    });
    return () => {
      alive = false;
    };
  }, [store, version]);

  return (
    <div className="programs">
      <header className="topbar">
        {onBack && (
          <button type="button" className="icon-btn" aria-label="Voltar para o programa aberto" onClick={onBack}>
            <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" className="stroke-icon">
              <path d="M15 5l-7 7 7 7" />
            </svg>
          </button>
        )}
        <div className="topbar__title">
          <h1>Meus programas</h1>
          <span>Flux Code · salvos neste celular</span>
        </div>
      </header>

      <div className="programs__body">
        {!store.persistent && (
          <p className="status status--warn">
            Este navegador não está deixando salvar. Os programas vão sumir quando você fechar o app. Compartilhe por link para não perder.
          </p>
        )}

        <button type="button" className="btn btn--primary btn--block programs__new" onClick={props.onNew}>
          <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" className="stroke-icon">
            <path d="M12 5v14M5 12h14" />
          </svg>
          Novo programa
        </button>

        <section aria-labelledby="meus">
          <h2 id="meus" className="programs__section">
            Meus programas
          </h2>
          {records === null && <p className="field__hint">Carregando…</p>}
          {records?.length === 0 && (
            <p className="programs__empty">Você ainda não tem programas. Crie um novo ou comece por um exemplo aqui embaixo.</p>
          )}
          <ul className="programs__list">
            {records?.map((rec) => (
              <li key={rec.id} className={`prog-card${rec.id === currentId ? ' is-current' : ''}`}>
                <button type="button" className="prog-card__main" onClick={() => props.onOpen(rec)}>
                  <span className="prog-card__name">{rec.program.name}</span>
                  <span className="prog-card__meta">
                    {rec.id === currentId && <b>Aberto · </b>}
                    {blockCount(rec.program)} {blockCount(rec.program) === 1 ? 'bloco' : 'blocos'} · {whenText(rec.updatedAt)}
                  </span>
                </button>
                <button type="button" className="icon-btn" aria-label={`Mais opções de ${rec.program.name}`} onClick={() => setPanel({ kind: 'menu', rec })}>
                  <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" className="fill-icon">
                    <circle cx="12" cy="5" r="2" />
                    <circle cx="12" cy="12" r="2" />
                    <circle cx="12" cy="19" r="2" />
                  </svg>
                </button>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="exemplos">
          <h2 id="exemplos" className="programs__section">
            Exemplos para começar
          </h2>
          <p className="field__hint">Ao tocar, o app faz uma cópia para você mexer à vontade.</p>
          <ul className="programs__list">
            {EXAMPLES.map((ex) => (
              <li key={ex.program.name} className="prog-card prog-card--example">
                <button type="button" className="prog-card__main" onClick={() => props.onOpenExample(ex)}>
                  <span className="prog-card__name">{ex.program.name}</span>
                  <span className="prog-card__meta">{ex.topic}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="backup">
          <h2 id="backup" className="programs__section">
            Trocar de celular
          </h2>
          <p className="field__hint">Guarde todos os seus programas num arquivo e abra esse arquivo no celular novo.</p>
          <div className="programs__backup">
            <button type="button" className="btn btn--soft" onClick={() => void props.onBackup()} disabled={!records || records.length === 0}>
              Salvar backup
            </button>
            <button type="button" className="btn btn--soft" onClick={() => fileRef.current?.click()}>
              Restaurar backup
            </button>
            <input
              ref={fileRef}
              type="file"
              accept=".json,application/json"
              className="sr-only"
              tabIndex={-1}
              aria-hidden="true"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (file) {
                  await props.onRestore(file);
                  reload();
                }
              }}
            />
          </div>
        </section>
      </div>

      {panel.kind === 'menu' && (
        <Sheet label={`Opções de ${panel.rec.program.name}`} onClose={close}>
          <PanelHeader title={panel.rec.program.name} onClose={close} />
          <div className="panel__body menu">
            <button type="button" className="menu__item" data-autofocus onClick={() => props.onOpen(panel.rec)}>
              Abrir
            </button>
            <button type="button" className="menu__item" onClick={() => setPanel({ kind: 'rename', rec: panel.rec })}>
              Renomear
            </button>
            <button
              type="button"
              className="menu__item"
              onClick={async () => {
                await props.onDuplicate(panel.rec);
                close();
                reload();
              }}
            >
              Fazer uma cópia
            </button>
            <button
              type="button"
              className="menu__item"
              onClick={() => {
                close();
                props.onShare(panel.rec.program);
              }}
            >
              Compartilhar (link e QR Code)
            </button>
            <button type="button" className="menu__item menu__item--danger" onClick={() => setPanel({ kind: 'delete', rec: panel.rec })}>
              Apagar
            </button>
          </div>
        </Sheet>
      )}

      {panel.kind === 'rename' && (
        <RenameSheet
          title="Renomear programa"
          initial={panel.rec.program.name}
          onClose={close}
          onSave={async (name) => {
            await props.onRename(panel.rec, name);
            close();
            reload();
          }}
        />
      )}

      {panel.kind === 'delete' && (
        <Sheet label={`Apagar ${panel.rec.program.name}`} onClose={close}>
          <PanelHeader title="Apagar programa?" onClose={close} />
          <div className="panel__body">
            <p className="programs__confirm">
              “{panel.rec.program.name}” vai ser apagado deste celular. <b>Não dá para desfazer.</b>
            </p>
            <div className="confirm__buttons">
              <button type="button" className="btn btn--soft" data-autofocus onClick={close}>
                Cancelar
              </button>
              <button
                type="button"
                className="btn btn--danger"
                onClick={async () => {
                  await props.onDelete(panel.rec);
                  close();
                  reload();
                }}
              >
                Apagar
              </button>
            </div>
          </div>
        </Sheet>
      )}
    </div>
  );
}
