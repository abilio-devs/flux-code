/** Botão do topo que leva para "Meus programas". */
export function ProgramsButton({ onClick }: { onClick(): void }) {
  return (
    <button type="button" className="icon-btn topbar__lead" aria-label="Meus programas" onClick={onClick}>
      <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" className="stroke-icon">
        <path d="M3 7a2 2 0 012-2h4l2 2h8a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2z" />
      </svg>
    </button>
  );
}
