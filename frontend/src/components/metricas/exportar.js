// Exportación del informe de métricas: Excel (.xlsx con formato) y PDF (vista de impresión del navegador).
import { crearXlsx, ESTILO } from './xlsx'

// Valores como «3» o «2,5» se guardan como número; «80 %» o «2,5 d» quedan como texto.
const valorCelda = (v) => {
  if (typeof v === 'number') return v
  const s = String(v ?? '').trim()
  return /^-?\d+([.,]\d+)?$/.test(s) ? Number(s.replace(',', '.')) : s
}

// Colores de las barras en Excel (mismos tonos que src/styles/tokens.css).
const COLOR_XLSX = { azul: '003781', exito: '067647', error: 'B42318', advertencia: 'B54708', gris: '667085' }
// Valores de los gráficos con un decimal como máximo (p. ej. 1,8 días).
const redondeo = (v) => Math.round((Number(v) || 0) * 10) / 10
// Alto del gráfico en filas según el número de barras.
const altoGrafico = (n) => Math.min(12, Math.max(6, Math.round(n * 1.6 + 4)))

function filas(informe, filtrosTexto, generado, graficos = []) {
  const out = [
    { celdas: [`${informe.titulo} · ${informe.subtitulo}`], estilo: ESTILO.titulo, combinar: 3, alto: 28 },
    { celdas: [`Generado: ${generado}`], estilo: ESTILO.nota, combinar: 3 },
    { celdas: [filtrosTexto], estilo: ESTILO.nota, combinar: 3, alto: 30 },
    { celdas: [] },
  ]
  const seccion = (titulo, subtitulo) => {
    out.push({ celdas: [titulo], estilo: ESTILO.seccion, combinar: 3, alto: 22 })
    if (subtitulo) out.push({ celdas: [subtitulo], estilo: ESTILO.nota, combinar: 3 })
  }
  const encabezado = (a, b, c) => out.push({ celdas: [a, { v: b, estilo: ESTILO.encabezadoNumero }, c], estilo: ESTILO.encabezado, columnas: 3 })
  const dato = (etiqueta, valor, detalle) => out.push({ celdas: [etiqueta, { v: valorCelda(valor), estilo: ESTILO.numero }, detalle], estilo: ESTILO.dato, columnas: 3 })

  seccion('Indicadores')
  encabezado('Indicador', 'Valor', 'Detalle')
  informe.indicadores.forEach((i) => dato(i.texto, i.valor, i.sub))
  informe.graficos.forEach((g) => {
    out.push({ celdas: [] })
    seccion(g.titulo, g.subtitulo)
    encabezado('Concepto', 'Valor', 'Detalle')
    const desde = out.length + 1
    g.filas.forEach((r) => dato(r.etiqueta, redondeo(r.valor), r.texto != null && r.texto !== String(r.valor) ? r.texto : ''))
    if (g.filas.length) {
      out.push({ celdas: [] })
      graficos.push({
        titulo: g.titulo, desde, hasta: out.length - 1, fila: out.length + 1, alto: altoGrafico(g.filas.length),
        etiquetas: g.filas.map((r) => r.etiqueta), valores: g.filas.map((r) => redondeo(r.valor)),
        colores: g.filas.map((r) => COLOR_XLSX[r.tono] ?? COLOR_XLSX.azul),
      })
      for (let k = 0; k < altoGrafico(g.filas.length); k++) out.push({ celdas: [] })
    }
  })
  ;(informe.listas ?? []).forEach((l) => {
    out.push({ celdas: [] })
    seccion(l.titulo)
    encabezado('Tarea', 'ID', 'Detalle')
    if (!l.items.length) out.push({ celdas: ['Sin tareas'], estilo: ESTILO.dato, combinar: 3 })
    l.items.forEach((x) => out.push({ celdas: [x.nombre, { v: x.id, estilo: ESTILO.numero }, x.detalle], estilo: ESTILO.dato, columnas: 3 }))
  })
  return out
}

export function exportarExcel(informe, filtrosTexto, generado, nombre) {
  const graficos = []
  const libro = crearXlsx({ hoja: 'Métricas', anchos: [46, 14, 60], filas: filas(informe, filtrosTexto, generado, graficos), graficos })
  const url = URL.createObjectURL(libro)
  const a = Object.assign(document.createElement('a'), { href: url, download: `${nombre}.xlsx` })
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
  return `${nombre}.xlsx`
}

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])

// Colores del informe (mismos tonos que src/styles/tokens.css).
const TONOS = {
  azul: ['#003781', '#e6edf7'],
  exito: ['#067647', '#ecfdf3'],
  error: ['#b42318', '#fef3f2'],
  advertencia: ['#b54708', '#fffaeb'],
  gris: ['#667085', '#f2f4f7'],
}
const tono = (t) => TONOS[t] ?? TONOS.azul

// HTML del informe de métricas para imprimir o guardar como PDF.
export function htmlInforme(informe, filtrosTexto, generado, nombre) {
  const max = (g) => Math.max(1, ...g.filas.map((f) => f.max ?? f.valor))
  const indicadores = informe.indicadores.map((i) => {
    const [c, f] = tono(i.tono)
    return `<div class="ind" style="border-top-color:${c};background:${f}"><span>${esc(i.texto)}</span><b style="color:${c}">${esc(i.valor)}</b><small>${esc(i.sub)}</small></div>`
  }).join('')
  const graficos = informe.graficos.map((g) => `<section class="bloque"><h2>${esc(g.titulo)}</h2>${g.subtitulo ? `<p class="nota">${esc(g.subtitulo)}</p>` : ''}
    ${g.filas.length ? `<table class="barras">${g.filas.map((f) => {
      const [c] = tono(f.tono)
      const ref = f.referencia != null ? `<i class="ref" style="left:${(f.referencia / max(g)) * 100}%"></i>` : ''
      return `<tr><td class="et">${esc(f.etiqueta)}</td><td><div class="pista">${f.valor > 0 ? `<div class="barra" style="width:${(f.valor / max(g)) * 100}%;background:${c}"></div>` : ''}${ref}</div></td><td class="val" style="color:${c}">${esc(f.texto ?? f.valor)}</td></tr>`
    }).join('')}</table>${g.filas.some((f) => f.referencia != null) ? '<p class="nota"><i class="ref ref--leyenda"></i> Plazo pactado</p>' : ''}` : '<p class="nota">Sin datos en el periodo.</p>'}</section>`).join('')
  const listas = (informe.listas ?? []).map((l) => `<section class="bloque"><h2>${esc(l.titulo)}</h2><table class="lista">${
    l.items.map((x) => `<tr><td class="id"><span>${esc(x.id)}</span></td><td><b>${esc(x.nombre)}</b></td><td class="det">${esc(x.detalle)}</td></tr>`).join('') || '<tr><td class="det">Sin tareas</td></tr>'
  }</table></section>`).join('')
  return `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>${esc(nombre)}</title><style>
    @page{size:A4;margin:14mm}
    *{box-sizing:border-box}
    body{font-family:Arial,Helvetica,sans-serif;color:#1d2939;margin:0;-webkit-print-color-adjust:exact;print-color-adjust:exact}
    .cab{background:#003781;color:#fff;border-radius:10px;padding:18px 22px;margin-bottom:16px}
    .cab .marca{font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:#b3c7e6;margin:0 0 6px}
    .cab h1{margin:0;font-size:22px}
    .cab .sub{margin:4px 0 10px;font-size:14px;color:#dbe5f3}
    .cab .meta{margin:0;font-size:11px;color:#b3c7e6;line-height:1.5}
    .inds{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-bottom:6px}
    .ind{border:1px solid #e4e7ec;border-top:4px solid;border-radius:8px;padding:10px 12px;break-inside:avoid}
    .ind span{display:block;font-size:11px;color:#475467}
    .ind b{display:block;font-size:24px;margin:4px 0 2px}
    .ind small{font-size:10px;color:#667085}
    .bloque{margin-top:14px;break-inside:avoid;border:1px solid #e4e7ec;border-radius:8px;padding:12px 14px}
    h2{font-size:14px;margin:0 0 4px;padding-left:9px;border-left:4px solid #003781;color:#003781}
    .nota{font-size:10px;color:#667085;margin:2px 0 8px}
    table{width:100%;border-collapse:collapse;font-size:12px}
    .barras td{padding:5px 6px}
    .barras .et{width:38%}
    .barras .val{width:70px;text-align:right;font-weight:700}
    .pista{position:relative;height:10px;background:#eef1f5;border-radius:5px}
    .barra{height:10px;border-radius:5px}
    .ref{position:absolute;top:-3px;width:2px;height:16px;background:#1d2939}
    .ref--leyenda{position:relative;display:inline-block;top:3px;height:12px;margin-right:4px}
    .lista td{padding:6px 8px;border-bottom:1px solid #eaecf0}
    .lista tr:nth-child(even) td{background:#f8fafc}
    .lista .id span{display:inline-block;background:#003781;color:#fff;border-radius:999px;padding:2px 9px;font-size:11px;font-weight:700}
    .lista .det{color:#475467}
    .pie{margin-top:18px;padding-top:8px;border-top:1px solid #e4e7ec;font-size:10px;color:#667085;display:flex;justify-content:space-between}
  </style></head><body>
    <header class="cab"><p class="marca">TraceApp · Informe de métricas</p><h1>${esc(informe.titulo)}</h1><p class="sub">${esc(informe.subtitulo)}</p>
      <p class="meta">${esc(filtrosTexto)}<br>Generado: ${esc(generado)}</p></header>
    <div class="inds">${indicadores}</div>
    ${graficos}${listas}
    <footer class="pie"><span>TraceApp · Informe de métricas</span><span>${esc(generado)}</span></footer>
  </body></html>`
}

export function exportarPdf(informe, filtrosTexto, generado, nombre) {
  const html = htmlInforme(informe, filtrosTexto, generado, nombre)
  const marco = Object.assign(document.createElement('iframe'), { title: 'Informe para imprimir' })
  marco.style.cssText = 'position:fixed;width:0;height:0;border:0;right:0;bottom:0'
  document.body.appendChild(marco)
  marco.contentDocument.open(); marco.contentDocument.write(html); marco.contentDocument.close()
  setTimeout(() => { marco.contentWindow.focus(); marco.contentWindow.print(); setTimeout(() => marco.remove(), 1000) }, 250)
  return `${nombre}.pdf`
}
