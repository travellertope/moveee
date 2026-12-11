export default function ConnectPageLoading() {
  return (
    <div className="cw-page-loading">
      <style>{`
        .cw-page-loading {
          display: flex;
          align-items: center;
          justify-content: center;
          min-height: 320px;
          width: 100%;
        }
        .cw-spinner {
          width: 28px;
          height: 28px;
          border: 2.5px solid var(--rule, rgba(20,17,13,0.12));
          border-top-color: var(--ochre, #7a241c);
          border-radius: 50%;
          animation: cw-spin 0.7s linear infinite;
        }
        @keyframes cw-spin { to { transform: rotate(360deg); } }
      `}</style>
      <div className="cw-spinner" aria-label="Loading…" role="status" />
    </div>
  );
}
