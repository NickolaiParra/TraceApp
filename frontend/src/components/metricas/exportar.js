// Exportación del informe de métricas: Excel (CSV con separador «;») y PDF (vista de impresión del navegador).
const celda = (v) => `"${String(v ?? '').replaceAll('"', '""')}"`

function filas(informe, filtrosTexto, generado) {
  const out = [[informe.titulo, informe.subtitulo], ['Generado', generado], ['Filtros', filtrosTexto], [], ['Indicador', 'Valor', 'Detalle']]
  informe.indicadores.forEach((i) => out.push([i.texto, i.valor, i.sub]))
  informe.graficos.forEach((g) => { out.push([], [g.titulo, g.subtitulo ?? '']); g.filas.forEach((r) => out.push([r.etiqueta, r.texto ?? r.valor])) })
  ;(informe.listas ?? []).forEach((l) => { out.push([], [l.titulo]); l.items.forEach((x) => out.push([x.id, x.nombre, x.detalle])) })
  return out
}

export function exportarExcel(informe, filtrosTexto, generado, nombre) {
  const csv = `﻿${filas(informe, filtrosTexto, generado).map((r) => r.map(celda).join(';')).join('\r\n')}`
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
  const a = Object.assign(document.createElement('a'), { href: url, download: `${nombre}.csv` })
  a.click()
  URL.revokeObjectURL(url)
  return `${nombre}.csv`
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
