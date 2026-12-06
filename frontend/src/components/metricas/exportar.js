// Exportación del informe de métricas: Excel (.xlsx con formato) y PDF (vista de impresión del navegador).
import { crearXlsx, ESTILO } from './xlsx'

// Valores como «3» o «2,5» se guardan como número; «80 %» o «2,5 d» quedan como texto.
const valorCelda = (v) => {
  if (typeof v === 'number') return v
  const s = String(v ?? '').trim()
  return /^-?\d+([.,]\d+)?$/.test(s) ? Number(s.replace(',', '.')) : s
}

function filas(informe, filtrosTexto, generado) {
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
    encabezado('Concepto', 'Valor', '')
    g.filas.forEach((r) => dato(r.etiqueta, r.texto ?? r.valor, ''))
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
  const libro = crearXlsx({ hoja: 'Métricas', anchos: [46, 14, 60], filas: filas(informe, filtrosTexto, generado) })
  const url = URL.createObjectURL(libro)
  const a = Object.assign(document.createElement('a'), { href: url, download: `${nombre}.xlsx` })
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
  return `${nombre}.xlsx`
}

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])

export function exportarPdf(informe, filtrosTexto, generado, nombre) {
  const max = (g) => Math.max(1, ...g.filas.map((f) => f.max ?? f.valor))
  const html = `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>${esc(nombre)}</title><style>
    body{font-family:Arial,sans-serif;color:#1d2939;margin:32px} h1{margin:0;font-size:22px} .sub{color:#667085;margin:4px 0 16px}
    .ind{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin:16px 0} .ind div{border:1px solid #d0d5dd;border-radius:8px;padding:10px}
    .ind b{display:block;font-size:22px;color:#003781} h2{font-size:15px;margin:18px 0 6px} table{width:100%;border-collapse:collapse;font-size:12px}
    td{padding:4px 6px;border-bottom:1px solid #eaecf0} .bar{background:#003781;height:8px;border-radius:4px} small{color:#667085}
  </style></head><body>
    <h1>${esc(informe.titulo)}</h1><p class="sub">${esc(informe.subtitulo)}<br><small>${esc(filtrosTexto)} · Generado: ${esc(generado)}</small></p>
    <div class="ind">${informe.indicadores.map((i) => `<div>${esc(i.texto)}<b>${esc(i.valor)}</b><small>${esc(i.sub)}</small></div>`).join('')}</div>
    ${informe.graficos.map((g) => `<h2>${esc(g.titulo)}</h2><table>${g.filas.map((f) => `<tr><td style="width:40%">${esc(f.etiqueta)}</td><td><div class="bar" style="width:${(f.valor / max(g)) * 100}%"></div></td><td style="width:60px;text-align:right"><b>${esc(f.texto ?? f.valor)}</b></td></tr>`).join('')}</table>`).join('')}
    ${(informe.listas ?? []).map((l) => `<h2>${esc(l.titulo)}</h2><table>${l.items.map((x) => `<tr><td><b>${esc(x.id)}</b></td><td>${esc(x.nombre)}</td><td>${esc(x.detalle)}</td></tr>`).join('') || '<tr><td>Sin tareas</td></tr>'}</table>`).join('')}
  </body></html>`
  const marco = Object.assign(document.createElement('iframe'), { title: 'Informe para imprimir' })
  marco.style.cssText = 'position:fixed;width:0;height:0;border:0;right:0;bottom:0'
  document.body.appendChild(marco)
  marco.contentDocument.open(); marco.contentDocument.write(html); marco.contentDocument.close()
  setTimeout(() => { marco.contentWindow.focus(); marco.contentWindow.print(); setTimeout(() => marco.remove(), 1000) }, 250)
  return `${nombre}.pdf`
}
