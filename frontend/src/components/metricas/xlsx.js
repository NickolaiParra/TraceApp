// Generador mínimo de archivos .xlsx (Office Open XML) sin dependencias: una hoja, estilos básicos, celdas combinadas
// y gráficos de barras horizontales nativos de Excel.
const enc = new TextEncoder()

const TABLA_CRC = Array.from({ length: 256 }, (_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})
const crc32 = (datos) => {
  let c = 0xffffffff
  for (const b of datos) c = TABLA_CRC[(c ^ b) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

// ZIP sin compresión (método «stored»), suficiente para Excel.
function zip(archivos) {
  const partes = []
  const central = []
  let desplazamiento = 0
  archivos.forEach(({ nombre, contenido }) => {
    const n = enc.encode(nombre)
    const d = enc.encode(contenido)
    const crc = crc32(d)
    const cab = new DataView(new ArrayBuffer(30))
    cab.setUint32(0, 0x04034b50, true); cab.setUint16(4, 20, true); cab.setUint16(6, 0x0800, true)
    cab.setUint16(10, 0, true); cab.setUint16(12, 0x5b21, true)
    cab.setUint32(14, crc, true); cab.setUint32(18, d.length, true); cab.setUint32(22, d.length, true)
    cab.setUint16(26, n.length, true)
    partes.push(new Uint8Array(cab.buffer), n, d)
    const cen = new DataView(new ArrayBuffer(46))
    cen.setUint32(0, 0x02014b50, true); cen.setUint16(4, 20, true); cen.setUint16(6, 20, true); cen.setUint16(8, 0x0800, true)
    cen.setUint16(14, 0x5b21, true)
    cen.setUint32(16, crc, true); cen.setUint32(20, d.length, true); cen.setUint32(24, d.length, true)
    cen.setUint16(28, n.length, true); cen.setUint32(42, desplazamiento, true)
    central.push(new Uint8Array(cen.buffer), n)
    desplazamiento += 30 + n.length + d.length
  })
  const tamCentral = central.reduce((s, p) => s + p.length, 0)
  const fin = new DataView(new ArrayBuffer(22))
  fin.setUint32(0, 0x06054b50, true); fin.setUint16(8, archivos.length, true); fin.setUint16(10, archivos.length, true)
  fin.setUint32(12, tamCentral, true); fin.setUint32(16, desplazamiento, true)
  return new Blob([...partes, ...central, new Uint8Array(fin.buffer)], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
}

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
const col = (i) => String.fromCharCode(65 + i)

// Estilos disponibles para las celdas (índice en cellXfs).
export const ESTILO = { normal: 1, titulo: 2, nota: 3, seccion: 4, encabezado: 5, dato: 6, numero: 7, etiqueta: 8, encabezadoNumero: 9 }

const ESTILOS = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<fonts count="6"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="16"/><color rgb="FF003781"/><name val="Calibri"/></font><font><i/><sz val="10"/><color rgb="FF667085"/><name val="Calibri"/></font><font><b/><sz val="12"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FF1D2939"/><name val="Calibri"/></font><font><sz val="11"/><color rgb="FF1D2939"/><name val="Calibri"/></font></fonts>
<fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF003781"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE8EEF7"/></patternFill></fill></fills>
<borders count="2"><border/><border><bottom style="thin"><color rgb="FFD0D5DD"/></bottom></border></borders>
<cellStyleXfs count="1"><xf/></cellStyleXfs>
<cellXfs count="10"><xf/>
<xf fontId="5" applyFont="1"><alignment vertical="center" wrapText="1"/></xf>
<xf fontId="1" applyFont="1"><alignment vertical="center"/></xf>
<xf fontId="2" applyFont="1"><alignment vertical="center" wrapText="1"/></xf>
<xf fontId="3" fillId="2" applyFont="1" applyFill="1"><alignment vertical="center"/></xf>
<xf fontId="4" fillId="3" borderId="1" applyFont="1" applyFill="1" applyBorder="1"><alignment vertical="center"/></xf>
<xf fontId="5" borderId="1" applyFont="1" applyBorder="1"><alignment vertical="center" wrapText="1"/></xf>
<xf fontId="4" borderId="1" applyFont="1" applyBorder="1"><alignment horizontal="center" vertical="center"/></xf>
<xf fontId="4" applyFont="1"><alignment vertical="center"/></xf>
<xf fontId="4" fillId="3" borderId="1" applyFont="1" applyFill="1" applyBorder="1"><alignment horizontal="center" vertical="center"/></xf>
</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`

// Gráfico de barras horizontales que lee etiquetas (columna A) y valores (columna B) de las filas desde..hasta,
// con un color por barra. Se dibuja en las columnas A a C, entre las filas fila y fila + alto.
function graficoXml(hoja, g) {
  const ref = (c) => `'${hoja.replace(/'/g, "''")}'!${c}${g.desde}:${c}${g.hasta}`
  const n = g.hasta - g.desde + 1
  // Conteos pequeños: marcas del eje de 1 en 1 (sin 0,5).
  const enteros = g.valores.every(Number.isInteger) && Math.max(...g.valores) <= 12
  const puntos = g.colores.map((c, i) => `<c:dPt><c:idx val="${i}"/><c:invertIfNegative val="0"/><c:bubble3D val="0"/><c:spPr><a:solidFill><a:srgbClr val="${c}"/></a:solidFill></c:spPr></c:dPt>`).join('')
  const etiquetas = g.etiquetas.map((e, i) => `<c:pt idx="${i}"><c:v>${esc(e)}</c:v></c:pt>`).join('')
  const valores = g.valores.map((v, i) => `<c:pt idx="${i}"><c:v>${v}</c:v></c:pt>`).join('')
  const texto = (t, tam, color, negrita) => `<c:tx><c:rich><a:bodyPr/><a:p><a:pPr><a:defRPr sz="${tam}" b="${negrita ? 1 : 0}"><a:solidFill><a:srgbClr val="${color}"/></a:solidFill></a:defRPr></a:pPr><a:r><a:rPr lang="es-CO" sz="${tam}" b="${negrita ? 1 : 0}"><a:solidFill><a:srgbClr val="${color}"/></a:solidFill></a:rPr><a:t>${esc(t)}</a:t></a:r></a:p></c:rich></c:tx>`
  const fuente = (tam, color) => `<c:txPr><a:bodyPr/><a:lstStyle/><a:p><a:pPr><a:defRPr sz="${tam}"><a:solidFill><a:srgbClr val="${color}"/></a:solidFill></a:defRPr></a:pPr><a:endParaRPr lang="es-CO"/></a:p></c:txPr>`
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<c:chartSpace xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<c:roundedCorners val="0"/><c:chart><c:title>${texto(g.titulo, 1200, '003781', true)}<c:overlay val="0"/></c:title><c:autoTitleDeleted val="0"/>
<c:plotArea><c:layout/><c:barChart><c:barDir val="bar"/><c:grouping val="clustered"/><c:varyColors val="0"/>
<c:ser><c:idx val="0"/><c:order val="0"/><c:spPr><a:solidFill><a:srgbClr val="003781"/></a:solidFill></c:spPr><c:invertIfNegative val="0"/>${puntos}
<c:dLbls><c:spPr><a:noFill/><a:ln><a:noFill/></a:ln></c:spPr>${fuente(1000, '1D2939')}<c:showLegendKey val="0"/><c:showVal val="1"/><c:showCatName val="0"/><c:showSerName val="0"/><c:showPercent val="0"/><c:showBubbleSize val="0"/></c:dLbls>
<c:cat><c:strRef><c:f>${ref('A')}</c:f><c:strCache><c:ptCount val="${n}"/>${etiquetas}</c:strCache></c:strRef></c:cat>
<c:val><c:numRef><c:f>${ref('B')}</c:f><c:numCache><c:formatCode>General</c:formatCode><c:ptCount val="${n}"/>${valores}</c:numCache></c:numRef></c:val></c:ser>
<c:gapWidth val="60"/><c:axId val="1"/><c:axId val="2"/></c:barChart>
<c:catAx><c:axId val="1"/><c:scaling><c:orientation val="maxMin"/></c:scaling><c:delete val="0"/><c:axPos val="l"/><c:numFmt formatCode="General" sourceLinked="0"/><c:majorTickMark val="none"/><c:minorTickMark val="none"/><c:tickLblPos val="nextTo"/><c:spPr><a:ln><a:solidFill><a:srgbClr val="D0D5DD"/></a:solidFill></a:ln></c:spPr>${fuente(1000, '1D2939')}<c:crossAx val="2"/><c:crosses val="autoZero"/><c:auto val="1"/><c:lblAlgn val="ctr"/><c:lblOffset val="100"/><c:noMultiLvlLbl val="0"/></c:catAx>
<c:valAx><c:axId val="2"/><c:scaling><c:orientation val="minMax"/><c:min val="0"/></c:scaling><c:delete val="0"/><c:axPos val="t"/><c:majorGridlines><c:spPr><a:ln><a:solidFill><a:srgbClr val="EEF1F5"/></a:solidFill></a:ln></c:spPr></c:majorGridlines><c:numFmt formatCode="General" sourceLinked="0"/><c:majorTickMark val="none"/><c:minorTickMark val="none"/><c:tickLblPos val="nextTo"/><c:spPr><a:ln><a:noFill/></a:ln></c:spPr>${fuente(900, '667085')}<c:crossAx val="1"/><c:crosses val="max"/><c:crossBetween val="between"/>${enteros ? '<c:majorUnit val="1"/>' : ''}</c:valAx>
<c:spPr><a:noFill/></c:spPr></c:plotArea><c:plotVisOnly val="1"/><c:dispBlanksAs val="gap"/></c:chart>
<c:spPr><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill><a:ln><a:solidFill><a:srgbClr val="D0D5DD"/></a:solidFill></a:ln></c:spPr></c:chartSpace>`
}

function dibujoXml(graficos) {
  const anclas = graficos.map((g, i) => `<xdr:twoCellAnchor editAs="oneCell"><xdr:from><xdr:col>0</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>${g.fila - 1}</xdr:row><xdr:rowOff>60000</xdr:rowOff></xdr:from><xdr:to><xdr:col>3</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>${g.fila - 1 + g.alto}</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:to>
<xdr:graphicFrame macro=""><xdr:nvGraphicFramePr><xdr:cNvPr id="${i + 2}" name="Gráfico ${i + 1}"/><xdr:cNvGraphicFramePr/></xdr:nvGraphicFramePr><xdr:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/></xdr:xfrm><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/chart"><c:chart xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" r:id="rId${i + 1}"/></a:graphicData></a:graphic></xdr:graphicFrame><xdr:clientData/></xdr:twoCellAnchor>`).join('')
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">${anclas}</xdr:wsDr>`
}

// filas: [{ celdas: [valor|{ v, estilo }], estilo, alto, columnas, combinar }]: combinar une las primeras N columnas. Los números se guardan como números.
// graficos: [{ titulo, desde, hasta, etiquetas, valores, colores, fila, alto }] (filas numeradas desde 1).
export function crearXlsx({ hoja, anchos, filas, graficos = [] }) {
  const combinadas = []
  const xmlFilas = filas.map((f, i) => {
    const r = i + 1
    if (f.combinar) combinadas.push(`A${r}:${col(f.combinar - 1)}${r}`)
    const total = f.combinar ?? f.columnas ?? f.celdas.length
    const celdas = Array.from({ length: total }, (_, j) => {
      const c = f.celdas[j]
      const { v, estilo } = c !== null && typeof c === 'object' ? c : { v: c, estilo: f.estilo }
      const s = estilo ?? ESTILO.normal
      const ref = `${col(j)}${r}`
      if (v === undefined || v === null || v === '') return `<c r="${ref}" s="${s}"/>`
      if (typeof v === 'number' && Number.isFinite(v)) return `<c r="${ref}" s="${s}"><v>${v}</v></c>`
      return `<c r="${ref}" s="${s}" t="inlineStr"><is><t xml:space="preserve">${esc(v)}</t></is></c>`
    }).join('')
    return `<row r="${r}"${f.alto ? ` ht="${f.alto}" customHeight="1"` : ''}>${celdas}</row>`
  }).join('')
  const hojaXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><sheetViews><sheetView workbookViewId="0" showGridLines="0"/></sheetViews><sheetFormatPr defaultRowHeight="18"/>
<cols>${anchos.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols>
<sheetData>${xmlFilas}</sheetData>${combinadas.length ? `<mergeCells count="${combinadas.length}">${combinadas.map((m) => `<mergeCell ref="${m}"/>`).join('')}</mergeCells>` : ''}
<pageMargins left="0.5" right="0.5" top="0.6" bottom="0.6" header="0.3" footer="0.3"/><pageSetup orientation="portrait" fitToWidth="1" fitToHeight="0"/>${graficos.length ? '<drawing r:id="rId1"/>' : ''}</worksheet>`
  return zip([
    { nombre: '[Content_Types].xml', contenido: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${graficos.length ? '<Override PartName="/xl/drawings/drawing1.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>' : ''}${graficos.map((_, i) => `<Override PartName="/xl/charts/chart${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.drawingml.chart+xml"/>`).join('')}</Types>` },
    { nombre: '_rels/.rels', contenido: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>` },
    { nombre: 'xl/workbook.xml', contenido: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="${esc(hoja.slice(0, 31))}" sheetId="1" r:id="rId1"/></sheets></workbook>` },
    { nombre: 'xl/_rels/workbook.xml.rels', contenido: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>` },
    { nombre: 'xl/worksheets/sheet1.xml', contenido: hojaXml },
    { nombre: 'xl/styles.xml', contenido: ESTILOS },
    ...(graficos.length ? [
      { nombre: 'xl/worksheets/_rels/sheet1.xml.rels', contenido: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing" Target="../drawings/drawing1.xml"/></Relationships>` },
      { nombre: 'xl/drawings/drawing1.xml', contenido: dibujoXml(graficos) },
      { nombre: 'xl/drawings/_rels/drawing1.xml.rels', contenido: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${graficos.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/chart" Target="../charts/chart${i + 1}.xml"/>`).join('')}</Relationships>` },
      ...graficos.map((g, i) => ({ nombre: `xl/charts/chart${i + 1}.xml`, contenido: graficoXml(hoja, g) })),
    ] : []),
  ])
}
