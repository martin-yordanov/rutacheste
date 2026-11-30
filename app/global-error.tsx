"use client"; // Los límites de error tienen que ser componentes de cliente

/**
 * Error en el layout raíz. Sustituye todo el documento y NO carga los estilos globales, así que lleva
 * estilos en línea. No muestra detalles técnicos.
 */
export default function ErrorGlobal({ retry }: { error: unknown; retry: () => void }) {
  const boton: React.CSSProperties = {
    minHeight: 44,
    padding: "0 20px",
    borderRadius: 8,
    fontSize: 16,
    fontWeight: 600,
    cursor: "pointer",
    display: "inline-flex",
    alignItems: "center",
    textDecoration: "none",
  };
  return (
    <html lang="es">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, Arial, sans-serif",
          background: "#ffffff",
          color: "#18181b",
          textAlign: "center",
          padding: 20,
        }}
      >
        <main role="alert" style={{ maxWidth: 360 }}>
          <h1 style={{ fontSize: 24, margin: "0 0 12px" }}>Algo ha salido mal</h1>
          <p style={{ fontSize: 14, color: "#52525b", margin: "0 0 20px" }}>
            RutaCheste ha tenido un error inesperado. Vuelve a intentarlo o recarga la página.
          </p>
          <div style={{ display: "flex", gap: 8, justifyContent: "center", flexWrap: "wrap" }}>
            <button type="button" onClick={() => retry()} style={{ ...boton, background: "#0f766e", color: "#fff", border: 0 }}>
              Reintentar
            </button>
            {/* Recarga completa a propósito: el layout raíz ha fallado. */}
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a href="/" style={{ ...boton, border: "1px solid #d4d4d8", color: "#18181b" }}>
              Volver al calendario
            </a>
          </div>
        </main>
      </body>
    </html>
  );
}
