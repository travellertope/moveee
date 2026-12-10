export default function ConnectLoading() {
  const shimmer: React.CSSProperties = {
    background: "linear-gradient(90deg,#f0ece6 25%,#e8e2da 50%,#f0ece6 75%)",
    backgroundSize: "200% 100%",
    animation: "shimmer 1.4s ease-in-out infinite",
    borderRadius: "4px",
  };

  const card = (hasImage: boolean, lineWidths: string[]) => (
    <div style={{ background: "#fff", borderBottom: "1px solid #f0ece6", padding: "16px 20px", display: "flex", gap: "12px" }}>
      <div style={{ width: 36, height: 36, borderRadius: 12, flexShrink: 0, ...shimmer }} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
          <div style={{ height: 11, width: "30%", ...shimmer }} />
          <div style={{ height: 11, width: "12%", ...shimmer }} />
        </div>
        {lineWidths.map((w, i) => (
          <div key={i} style={{ height: 13, width: w, ...shimmer, marginBottom: i < lineWidths.length - 1 ? 6 : 0 }} />
        ))}
        {hasImage && (
          <div style={{ height: 160, width: "100%", borderRadius: 8, ...shimmer, marginTop: 12 }} />
        )}
        <div style={{ display: "flex", gap: 20, marginTop: 14 }}>
          <div style={{ height: 10, width: "8%", ...shimmer }} />
          <div style={{ height: 10, width: "8%", ...shimmer }} />
        </div>
      </div>
    </div>
  );

  return (
    <div>
      <style>{`@keyframes shimmer{0%{background-position:200% 0}100%{background-position:-200% 0}}`}</style>
      <section className="mco-feed-section">
        <div style={{ maxWidth: 680, margin: "0 auto" }}>
          {card(false, ["100%", "90%", "55%"])}
          {card(true,  ["100%", "75%"])}
          {card(false, ["100%", "60%"])}
          {card(false, ["100%", "85%", "40%"])}
          {card(true,  ["100%", "70%"])}
        </div>
      </section>
    </div>
  );
}
