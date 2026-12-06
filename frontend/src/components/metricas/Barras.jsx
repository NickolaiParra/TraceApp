// Gráfico de barras horizontales: etiqueta, barra proporcional y valor.
export default function Barras({ id, titulo, subtitulo, filas, vacio = 'Sin datos en el periodo.' }) {
  const max = Math.max(1, ...filas.map((f) => f.max ?? f.valor))
  return (
    <section className="tarjeta grafico" aria-labelledby={id}>
      <h2 id={id} className="tarjeta__titulo">{titulo}</h2>
      {subtitulo && <p className="texto-pequeno">{subtitulo}</p>}
      {filas.length ? (
        <ul className="barras">
          {filas.map((f) => (
            <li key={f.etiqueta} className="barras__fila">
              <span className="barras__etiqueta">{f.etiqueta}</span>
              <span className="barras__pista" role="img" aria-label={`${f.etiqueta}: ${f.texto ?? f.valor}`}>
                {f.valor > 0 && <span className={`barras__barra barras__barra--${f.tono ?? 'azul'}`} style={{ width: `${(f.valor / max) * 100}%` }} />}
                {f.referencia != null && <span className="barras__referencia" style={{ left: `${(f.referencia / max) * 100}%` }} title="Plazo pactado" />}
              </span>
              <strong className="barras__valor">{f.texto ?? f.valor}</strong>
            </li>
          ))}
        </ul>
      ) : <p className="texto-sec">{vacio}</p>}
    </section>
  )
}
