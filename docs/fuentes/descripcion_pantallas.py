"""Genera docs/Descripción de pantallas.pdf.

Uso: python docs/fuentes/descripcion_pantallas.py
Capturas: docs/capturas/<ID>.png (escritorio) y docs/capturas/<ID>-movil.png (móvil),
por ejemplo V-03.png y V-03-movil.png. Si existen, se incluyen en la ficha de la vista.
"""
import os
import sys
from reportlab.lib.pagesizes import A4
from reportlab.lib import colors
from reportlab.lib.units import cm
from reportlab.lib.styles import ParagraphStyle
from reportlab.platypus import (SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle,
                                KeepTogether, PageBreak, Image)
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont

AQUI = os.path.dirname(os.path.abspath(__file__))
DOCS = os.path.dirname(AQUI)
CAPTURAS = os.path.join(DOCS, "capturas")
SALIDA = os.path.join(DOCS, "Descripción de pantallas.pdf")

FUENTES = [
    ("/usr/share/fonts/truetype/liberation/", "LiberationSans-Regular.ttf", "LiberationSans-Bold.ttf"),
    ("C:/Windows/Fonts/", "arial.ttf", "arialbd.ttf"),
    ("/System/Library/Fonts/Supplemental/", "Arial.ttf", "Arial Bold.ttf"),
]
for carpeta, reg, neg in FUENTES:
    if os.path.exists(carpeta + reg) and os.path.exists(carpeta + neg):
        pdfmetrics.registerFont(TTFont("L", carpeta + reg))
        pdfmetrics.registerFont(TTFont("LB", carpeta + neg))
        break
else:
    sys.exit("No se encontró una fuente Arial o Liberation Sans.")

AZUL = colors.HexColor("#003781")
GRIS = colors.HexColor("#4B5563")
FONDO = colors.HexColor("#F2F4F7")
CLARO = colors.HexColor("#E6EDF7")
BORDE = colors.HexColor("#D0D5DD")
TXT = colors.HexColor("#1A1A1A")

h1 = ParagraphStyle("h1", fontName="LB", fontSize=22, leading=26, textColor=AZUL, spaceAfter=4)
h2 = ParagraphStyle("h2", fontName="LB", fontSize=14, leading=18, textColor=AZUL, spaceBefore=14, spaceAfter=6)
h3 = ParagraphStyle("h3", fontName="LB", fontSize=11, leading=14, textColor=TXT, spaceBefore=0, spaceAfter=3)
body = ParagraphStyle("b", fontName="L", fontSize=9.5, leading=13.2, textColor=TXT, spaceAfter=4)
sub = ParagraphStyle("s", parent=body, textColor=GRIS)
small = ParagraphStyle("sm", parent=body, fontSize=8.3, leading=11, textColor=GRIS, spaceAfter=0)
cell = ParagraphStyle("c", fontName="L", fontSize=8.4, leading=10.8, textColor=TXT)
cellb = ParagraphStyle("cb", parent=cell, fontName="LB")
head = ParagraphStyle("h", parent=cell, fontName="LB", textColor=colors.white)
lab = ParagraphStyle("lab", parent=cell, fontName="LB", textColor=AZUL)
bul = ParagraphStyle("bul", parent=body, leftIndent=12, bulletIndent=2, spaceAfter=2)


def P(t, s=cell):
    return Paragraph(t, s)


# ---------------------------------------------------------------------------
# Vistas: (id, nombre, rol, tipo, proposito, contenido, acciones, estados, hu, frames)
# ---------------------------------------------------------------------------
V = []


def vista(*a):
    V.append(a)


# Comunes
vista("V-01", "Inicio de sesión", "Todos", "Vista",
      "Autenticar al usuario con su correo corporativo y llevarlo a la vista inicial de su rol.",
      "Tarjeta de acceso con logo y subtítulo «Seguimiento de producción audiovisual», campos Correo corporativo y "
      "Contraseña (con botón para mostrarla), botón Ingresar, enlace «¿Olvidaste tu contraseña?» y aviso de tratamiento "
      "de datos (Ley 1581 de 2012). A la derecha, bloque «Acceso de demostración · Entrar como» con los cuatro roles.",
      "Ingresar; entrar como Allianz, Agencia, Jefe de área o Solicitante (demostración).",
      "Normal · Error de credenciales (borde rojo y mensaje bajo la contraseña) · Cuenta desactivada (alerta roja: "
      "comunicarse con el Administrador de Allianz). El botón tiene estados normal, hover, deshabilitado e «Ingresando…».",
      "HU-34", "Frame 1, Frame 15, Frame 13, Login - Mobile, Login Error Credencial - Mobile, Login Cuenta Desactivada - Mobile")
vista("V-02", "Panel de notificaciones", "Todos", "Panel lateral",
      "Mostrar los avisos del usuario sin salir de la vista en la que está.",
      "Se abre desde la campana del encabezado (con contador de no leídas). Encabezado con «N sin leer» y «Marcar todas "
      "como leídas». Cada aviso tiene punto de no leído, título, descripción y antigüedad (p. ej. nueva ronda de ajuste, "
      "entrega por aprobar, prioridad actualizada, comentario nuevo). El contenido cambia según el rol: cada rol recibe los "
      "avisos de sus tareas (el Jefe de área solo las que le envían y el Solicitante solo las de su área). Los avisos se generan "
      "con las acciones de la plataforma (crear, aceptar o rechazar, entregar, ajustes, revisión, aprobar, cancelar, mensajes).",
      "Abrir aviso (lo marca como leído y lleva al detalle de la tarea; los de conversación abren Comunicación), marcar todas "
      "como leídas, cerrar panel (botón, Escape o clic fuera).",
      "Con avisos sin leer (fondo azul claro y punto) · Todas leídas (mensaje «Estás al día») · Sin avisos. En móvil se muestra como popover a pantalla completa.",
      "HU-12, HU-23, HU-28",
      "Allianz / Notificaciones (+ Leídas), Agencia / Notificaciones (+ Leídas), Jefe de área / Notificaciones (+ Leídas), "
      "Solicitante / Notificaciones (+ Leídas), Popover - Notificaciones (Mobile), Popover - Notificaciones todo leido (Mobile)")

# Allianz
vista("V-03", "Tablero de tareas (Allianz)", "Administrador Allianz", "Vista",
      "Ver todas las tareas activas organizadas por responsable de la agencia y por prioridad.",
      "Título «Tablero de tareas - Allianz». Filtros: buscador por ID o nombre, Estado, Área, Prioridad, Fecha límite, Tipo, "
      "casilla «Ocultar finalizadas» y contador de tareas. Matriz con filas por responsable de la agencia (iniciales, nombre, "
      "especialidad y número de tareas) y columnas Prioridad alta, media y baja. Cada tarjeta muestra ID con prefijo de área "
      "(CV, MK, TH), nombre, tipo de entregable, estado, fecha límite, estado del SLA (En tiempo, Por vencer · 80 %, Vence "
      "mañana, Vencida, Entregada a tiempo) y ronda de ajuste; la barra lateral de color indica la prioridad. Celda vacía "
      "«Sin tareas». Leyenda de prefijos, SLA y prioridad al pie.",
      "Nueva tarea, Lo mío, abrir notificaciones, menú de tarjeta (Cambiar prioridad, Ver detalle, Duplicar tarea, Cancelar tarea), abrir detalle.",
      "Sin tareas (estado inicial del sistema: «Aún no hay tareas» con botón Nueva tarea) · Normal · Menú de tarjeta abierto · Con confirmación de tarea creada o duplicada. Las tareas canceladas no aparecen salvo que se filtre por el estado «Cancelada».",
      "HU-03, HU-23, HU-26",
      "Allianz / Tablero, Allianz / Tablero / Menú de tarjeta, Allianz / Tablero - Mobile, Menú de tarjeta - Mobile")
vista("V-04", "Detalle de tarea · Resumen (Allianz)", "Administrador Allianz", "Vista con pestañas",
      "Concentrar la información de una tarea y las decisiones del administrador.",
      "Migas «Tablero / Detalle de tarea», botón «Volver al tablero», ID, prioridad, estado, nombre, área, tipo y ronda "
      "actual, botón Opciones y pestañas Resumen, Brief y archivos, Seguimiento y Comunicación. Tarjeta Información general "
      "(área, tipo, responsables Allianz y agencia, fechas de creación, límite y aceptación, ronda actual). Tarjeta Tiempo SLA "
      "con horas consumidas sobre el total, porcentaje, barra de progreso y horas restantes. Columna «Acciones del "
      "administrador»: Revisión interna, Ajustes a la agencia y Aprobación y cierre (con comentario de cierre para el solicitante).",
      "Enviar tarea al Jefe de área para revisión, Consolidar observaciones y solicitar ajustes a la agencia, Aprobar entrega y cerrar tarea.",
      "Según el estado de la tarea: las acciones de revisión se habilitan cuando hay una entrega En revisión; tras el envío al Jefe de área se muestra «Enviada a … · Pendiente de respuesta»; una tarea Finalizada muestra «Tarea cerrada» con el comentario de cierre y una Cancelada, el motivo. Botón Opciones con Cambiar prioridad, Duplicar tarea y Cancelar tarea. Con modales de envío al Jefe de área, aprobación y sus confirmaciones.",
      "HU-14, HU-17, HU-22",
      "Allianz / Detalle de tarea / Resumen (+ Mobile)")
vista("V-05", "Detalle de tarea · Brief y archivos (Allianz)", "Administrador Allianz", "Pestaña",
      "Consultar el brief y el historial versionado de entregables.",
      "Tarjetas Brief de producción (objetivo y audiencia, entregable solicitado), Instrucciones adicionales y Última entrega. "
      "A la derecha, Documento original adjunto con descarga e Historial de entregables: cada versión (v1, v2, v3…) con "
      "ronda, archivo, tamaño, fecha y descripción; la más reciente lleva la etiqueta verde «Última versión» y las anteriores "
      "se atenúan como «Reemplazada por vN».",
      "Descargar documento original, descargar cualquier versión.",
      "—", "HU-01, HU-02, HU-10, HU-13",
      "Allianz / Detalle de tarea / Brief y archivos (+ Mobile)")
vista("V-06", "Detalle de tarea · Seguimiento (Allianz)", "Administrador Allianz", "Pestaña",
      "Ver la trazabilidad completa de la tarea.",
      "Línea de tiempo en forma de grafo (nodos y ramas tipo Git) del evento más antiguo al más reciente: creación, aceptación, "
      "inicio de producción, entregas, ajustes solicitados, correcciones y nuevo alcance, con fecha, hora y responsable. "
      "Historial de rondas de ajuste con su causa (Error de la agencia, Solicitud poco clara, Cambio de alcance) y versión "
      "asociada. Tarjeta Estado de la revisión actual.",
      "Solo consulta.", "—", "HU-19, HU-22, HU-24",
      "Allianz / Detalle de tarea / Seguimiento (+ Mobile)")
vista("V-07", "Detalle de tarea · Comunicación (Allianz)", "Administrador Allianz", "Pestaña",
      "Conversar con la agencia por ronda de ajuste y leer las notas privadas del Jefe de área.",
      "Chat Allianz / agencia agrupado por ronda de ajuste (separador «Ronda de ajuste N · vN»): cada mensaje es una burbuja con iniciales, nombre, etiqueta de rol (Allianz o Agencia), hora y adjuntos descargables; los mensajes propios se alinean a la derecha. Caja «Mensaje para la "
      "agencia · Ronda de ajuste N» con adjuntos. Panel «Notas privadas del Jefe de área» (solo lectura: las escribe el jefe al revisar; solo Allianz, no visible para "
      "la agencia), con las notas en un recuadro por ronda de ajuste. Panel separado «Notas internas de Allianz» para notas entre "
      "administradores (no las ven la agencia ni el Jefe de área), con campo «Nueva nota interna». Panel «Documentos adjuntos en el chat» agrupado por ronda.",
      "Enviar mensaje, adjuntar archivos, quitar adjunto, descargar, escribir nota interna.",
      "—", "HU-15, HU-16",
      "Allianz / Detalle de tarea / Comunicación (+ Mobile)")
vista("V-08", "Consolidar observaciones", "Administrador Allianz", "Vista",
      "Armar un único paquete de ajustes por ronda para la agencia.",
      "Migas «Tablero / Detalle de tarea / Consolidar observaciones», etiqueta «Borrador · Sin enviar». Resumen de la entrega "
      "en revisión (ronda, archivo, responsables, fecha límite y SLA). «Solicitud consolidada»: Causa del ajuste obligatoria "
      "(Error de la agencia, Solicitud poco clara, Cambio de alcance) y Mensaje para la agencia con lista numerada. "
      "«Adjuntos del paquete» con «Añadir archivos». «Vista previa para la agencia» con el paquete tal como lo recibirá. "
      "Aviso: al enviar se abre la siguiente ronda y la tarea pasa a Corrección.",
      "Cancelar, Guardar borrador, Solicitar ajustes a la agencia.",
      "Borrador · Sin enviar · Borrador guardado (con hora) · Enviado (confirmación «Ajustes solicitados»). Solo disponible con una entrega En revisión; al enviar, el paquete queda en el chat de la ronda, se registra la ronda con su causa en Seguimiento y la tarea pasa a Corrección.",
      "HU-16, HU-19",
      "Allianz / Detalle de tarea / Consolidar observaciones (+ Mobile), Allianz / Detalle de tarea / Ajustes solicitados")
vista("V-09", "Métricas (Allianz)", "Administrador Allianz", "Vista",
      "Medir el desempeño de la agencia sobre todas las áreas y tareas.",
      "Filtros Período, Área, Tipo y Responsable de agencia. Indicadores: Tareas registradas, SLA vencido, Rondas de ajuste "
      "totales y Aprobadas en 1.ª entrega. Gráficos de barras: Tareas por estado, Estado del SLA (en tiempo, por vencer, "
      "vencida, pendiente de aceptación), Rondas de ajuste por área y Causa de las rondas de ajuste (solo visible para el administrador).",
      "Filtrar, Exportar.", "Normal · Modal Exportar · Exportación lista.",
      "HU-29, HU-30, HU-31, HU-32, HU-33",
      "Allianz / Métricas, Allianz / Métricas / Exportar, Allianz / Métricas / Exportación lista, Allianz / Métricas - Mobile")
vista("V-10", "Usuarios", "Administrador Allianz", "Vista",
      "Administrar las cuentas, las áreas y los tipos de entregable.",
      "Tres pestañas con su contador. <b>Usuarios</b>: buscador por nombre o correo, filtros Rol, Área y Estado, botón «+ Nuevo usuario». "
      "Tabla con Usuario (iniciales, nombre y correo), Rol (etiqueta de color: Administrador Allianz, Agencia, Jefe de área, "
      "Solicitante), Área (prefijo y nombre), Estado (Activo / Desactivado), Último acceso y Acciones. <b>Áreas</b>: prefijo, nombre, "
      "usuarios activos, tareas y estado; el prefijo (2 a 3 letras mayúsculas, único) forma el ID de las tareas y no se puede "
      "cambiar si el área ya tiene tareas. <b>Tipos de entregable</b>: nombre, plazo de entrega, plazo por ronda de ajuste, máximo "
      "de rondas, tareas y estado; los plazos se usan para el SLA. Nota al pie de cada pestaña con sus reglas. Nada se borra: "
      "usuarios, áreas y tipos se desactivan (borrado lógico) y lo desactivado deja de aparecer al crear tareas.",
      "Nuevo usuario, área o tipo; Editar; Desactivar (con confirmación); Reactivar (directo).",
      "Activos y desactivados (fila atenuada). Un usuario desactivado ve el aviso «Cuenta desactivada» al ingresar. "
      "El administrador no puede desactivarse ni cambiar su propio rol.",
      "HU-34", "Allianz / Usuarios, Allianz / Usuarios - Mobile")

# Agencia
vista("V-11", "Tablero de tareas (Agencia)", "Agencia", "Vista",
      "Ver la cola de trabajo de la agencia ordenada por responsable y prioridad.",
      "Misma estructura que el tablero de Allianz (filtros, matriz responsable × prioridad, tarjetas con estado, SLA y ronda, "
      "leyenda), sin el botón Nueva tarea. El menú lateral solo tiene Tablero y Métricas.",
      "Lo mío, filtrar, abrir notificaciones, abrir detalle.", "—",
      "HU-05", "Agencia / Tablero, Agencia / Tablero - Mobile, Menu Lateral - Agencia")
vista("V-12", "Detalle de tarea · Resumen (Agencia)", "Agencia", "Vista con pestañas",
      "Aceptar o rechazar la tarea y llevar su producción.",
      "Mismo encabezado y pestañas que el detalle de Allianz (Resumen, Brief y entregables, Seguimiento, Comunicación). El "
      "responsable de Allianz aparece siempre como «Cliente Allianz». Tarjetas Información general, Tiempo SLA y Última "
      "entrega. Con la tarea por aceptar: tarjeta «Aceptar o rechazar tarea», documento original, requerimiento inicial y "
      "actividad de la tarea; el SLA aparece como «No iniciado». Con la tarea aceptada: tarjeta «Estado de la tarea» con el "
      "estado actual y las transiciones permitidas (Inicio → En proceso, En proceso → En revisión, Corrección → En revisión) "
      "y tarjeta «Tiempo de producción» para pausar el SLA.",
      "Aceptar tarea, Rechazar tarea, Iniciar producción (Inicio → En proceso), Pausar SLA y Reanudar SLA (también desde el encabezado).",
      "Por aceptar · Rechazada (causa visible, SLA no iniciado) · En curso · Corrección (muestra la causa de la ronda) · Esperando respuesta del cliente (sin cambios de estado disponibles) · SLA en pausa (motivo y tiempo conservado). Modales Rechazar tarea y Pausar SLA.",
      "HU-06, HU-07, HU-09, HU-11, HU-21",
      "Agencia / Detalle de tarea / Por aceptar, Agencia / Detalle de tarea / Resumen, Agencia / Detalle de tarea / "
      "Rechazar tarea, Agencia / Detalle de tarea / Pausar SLA")
vista("V-13", "Detalle de tarea · Brief y entregables (Agencia)", "Agencia", "Pestaña",
      "Consultar el brief y cargar nuevas versiones del entregable.",
      "Brief de producción, Instrucciones adicionales, Documento original adjunto e Historial de entregables (igual que en "
      "Allianz). Tarjeta «Nueva versión · Carga local»: imágenes, PDF, video o ZIP de hasta 250 MB, zona para arrastrar o "
      "seleccionar archivo, archivo preparado, descripción opcional y aviso de la próxima versión (vN). Al enviar, la tarea pasa a En revisión.",
      "Seleccionar archivo, Quitar, Enviar nueva versión, descargar versiones.",
      "El envío se habilita solo cuando corresponde según el estado de la tarea.",
      "HU-10, HU-13", "Agencia / Detalle de tarea / Brief y entregables")
vista("V-14", "Detalle de tarea · Seguimiento (Agencia)", "Agencia", "Pestaña",
      "Ver la línea de tiempo y las rondas de ajuste recibidas.",
      "Línea de tiempo en grafo e historial de rondas con las causas enviadas por Cliente Allianz.",
      "Solo consulta.", "—", "HU-22", "Agencia / Detalle de tarea / Seguimiento")
vista("V-15", "Detalle de tarea · Comunicación (Agencia)", "Agencia", "Pestaña",
      "Conversar con Cliente Allianz por ronda de ajuste.",
      "Chat con cliente (mensajes por ronda y versión con adjuntos), caja «Responder a Cliente Allianz» asociada "
      "automáticamente a la ronda vigente y panel de documentos adjuntos en el chat. No muestra notas privadas.",
      "Enviar mensaje, adjuntar archivos, descargar.", "—", "HU-16",
      "Agencia / Detalle de tarea / Comunicación")
vista("V-16", "Métricas (Agencia)", "Agencia", "Vista",
      "Ver el desempeño propio de la agencia.",
      "Filtros Período, Responsable de agencia y Tipo. Indicadores: Tareas por semana, Tiempo promedio de entrega, "
      "Cumplimiento del acuerdo de servicio (%) y Rondas de ajuste por tarea. Gráficos: Tareas por semana, Tiempo promedio "
      "frente al acuerdo de servicio por categoría de pieza, Estado del SLA y Rondas de ajuste por tarea.",
      "Filtrar, Exportar.", "Normal · Exportar · Exportación lista.", "HU-29, HU-30, HU-31, HU-33",
      "Agencia / Métricas, Agencia / Métricas / Exportar, Agencia / Métricas / Exportación lista")

# Jefe de area
vista("V-17", "Bandeja de revisión", "Jefe de área", "Vista",
      "Listar las tareas que Allianz le envió para revisión.",
      "Subtítulo con el área y la aclaración de que solo aparecen tareas enviadas por Allianz. Indicadores: Pendientes de tu "
      "revisión, Aprobadas en primera entrega y Con ajustes sugeridos. Pestañas Todas, Pendientes y Respondidas. Tabla con "
      "ID, Tarea, Estado, Ronda de ajuste, Enviada, Tu revisión (Pendiente, Ajustes sugeridos, Visto bueno) y acción, con "
      "filtros por columna (ID o nombre, Estado, Ronda de ajuste, fecha de envío y Tu revisión).",
      "Revisar, Ver revisión, filtrar por columna, Limpiar filtros.", "—", "HU-13, HU-14", "Jefe de área / Bandeja")
vista("V-18", "Detalle de revisión", "Jefe de área", "Vista",
      "Revisar la entrega y registrar una respuesta privada para Allianz.",
      "Migas «Bandeja / Detalle de tarea», botón «Volver a la bandeja». Información general (área, tipo, enviada por, "
      "fechas, ronda, tu revisión, versión a revisar) y «Entrega para revisión · vN» con «Ver archivo». Tarjeta «Tu "
      "revisión»: opciones Dar visto bueno o Sugerir ajustes y Nota privada (obligatoria para sugerir ajustes). Una vez "
      "enviada, la tarjeta pasa a «Tu revisión enviada» en solo lectura.",
      "Ver archivo, Dar visto bueno, Sugerir ajustes, Enviar revisión.",
      "Pendiente · Revisión enviada. Modal de confirmación «Enviar revisión».",
      "HU-13, HU-14, HU-15",
      "Jefe de área / Detalle de tarea / Revisión, Jefe de área / Detalle de tarea / Enviar revisión, "
      "Jefe de área / Detalle de tarea / Ver revisión")
vista("V-19", "Métricas (Jefe de área)", "Jefe de área", "Vista",
      "Resumir sus revisiones.",
      "Filtro Período. Indicadores Pendientes de tu revisión y Aprobadas en primera entrega, con listas de tareas y enlace a cada detalle.",
      "Filtrar, Ver detalle, Exportar.", "Normal · Exportar · Exportación lista.", "HU-31, HU-33",
      "Jefe de área / Métricas, Jefe de área / Métricas / Exportar, Jefe de área / Métricas / Exportación lista")

# Solicitante
vista("V-20", "Mis solicitudes", "Solicitante", "Vista",
      "Consultar en solo lectura las tareas de su área.",
      "Título «Solicitudes de [área]» y aclaración de que solo ve las tareas de su área. Indicadores En curso, Finalizadas y "
      "Con descarga disponible. Pestañas Todas, En curso y Finalizadas. Tabla con ID, Tarea, Estado, Ronda de ajuste, Fecha "
      "límite, Descarga (Tras la aprobación / Disponible) y Ver detalle, con filtros por columna (ID o nombre, Estado, "
      "Ronda de ajuste, Fecha límite y Descarga).",
      "Ver detalle, filtrar por columna, Limpiar filtros.", "—", "HU-25, HU-27", "Solicitante / Lista de solicitudes")
vista("V-21", "Detalle de tarea (Solicitante)", "Solicitante", "Vista",
      "Ver el avance de una pieza y descargar el material aprobado.",
      "Información general, Línea de tiempo de estados (grafo), Archivos y versiones (bloqueados hasta que Allianz apruebe la "
      "tarea) y Comentarios por ronda de ajuste. No permite editar, comentar ni aprobar.",
      "Descargar (solo con la tarea aprobada), volver a mis solicitudes.",
      "Archivos bloqueados · Descarga disponible.", "HU-25, HU-27", "Solicitante / Detalle de tarea")
vista("V-22", "Métricas (Solicitante)", "Solicitante", "Vista",
      "Resumir las solicitudes de su área.",
      "Filtro Período. Indicadores Solicitudes del área, En curso, Finalizadas y Aprobadas en 1.ª entrega. Gráficos "
      "Solicitudes por estado y Rondas de ajuste por solicitud.",
      "Filtrar, Exportar.", "Normal · Exportar · Exportación lista.", "HU-25, HU-33",
      "Solicitante / Métricas, Solicitante / Métricas / Exportar, Solicitante / Métricas / Exportación lista")

# Adaptación móvil por vista
MOV = {
    "V-01": "Tarjeta de acceso a ancho completo; el bloque de acceso de demostración pasa debajo del formulario.",
    "V-02": "Popover a pantalla completa desde la campana del encabezado.",
    "V-03": "Filtros en un panel desplegable; la matriz pasa a una lista agrupada por prioridad con las tarjetas apiladas y el responsable dentro de cada tarjeta.",
    "V-04": "Pestañas con desplazamiento horizontal; las acciones del administrador pasan debajo de Información general y Tiempo SLA.",
    "V-05": "Brief, instrucciones, última entrega e historial de entregables en una sola columna.",
    "V-06": "Línea de tiempo a ancho completo y el historial de rondas debajo.",
    "V-07": "Chat a ancho completo; notas privadas y documentos adjuntos en secciones plegables debajo.",
    "V-08": "Resumen, solicitud consolidada, adjuntos y vista previa en una sola columna; botones apilados al final.",
    "V-09": "Filtros desplegables; indicadores en cuadrícula de dos columnas y gráficos apilados.",
    "V-10": "Pestañas con desplazamiento horizontal; las tablas pasan a tarjetas (usuario, área o tipo) con sus etiquetas y acciones; los filtros se abren en un panel.",
    "V-11": "Igual que el tablero de Allianz en móvil, sin el botón Nueva tarea.",
    "V-12": "Tarjetas de aceptación o de estado de la tarea primero, luego Información general y Tiempo SLA.",
    "V-13": "La carga de archivos queda arriba del historial de entregables, en una sola columna.",
    "V-14": "Línea de tiempo a ancho completo y el historial de rondas debajo.",
    "V-15": "Chat a ancho completo y documentos adjuntos en una sección plegable debajo.",
    "V-16": "Indicadores en cuadrícula de dos columnas y gráficos apilados.",
    "V-17": "Indicadores en cuadrícula; la tabla pasa a tarjetas por tarea con su estado de revisión y acción; los filtros se abren en un panel.",
    "V-18": "La tarjeta Tu revisión pasa debajo de la entrega; el botón Enviar revisión queda fijo al pie.",
    "V-19": "Indicadores y listas en una sola columna.",
    "V-20": "Indicadores en cuadrícula; la tabla pasa a tarjetas por solicitud; los filtros se abren en un panel.",
    "V-21": "Información general, archivos, línea de tiempo y comentarios en una sola columna.",
    "V-22": "Indicadores en cuadrícula de dos columnas y gráficos apilados.",
}

# ---------------------------------------------------------------------------
# Ventanas emergentes: (id, nombre, rol, desde, contenido, hu)
# ---------------------------------------------------------------------------
M = [
    ("M-01", "Nueva tarea", "Administrador Allianz", "Tablero (Allianz)",
     "Información general (nombre, fecha de entrega, área solicitante, tipo de entregable, responsable en la agencia; el ID se "
     "genera con el prefijo del área), Brief de producción (descripción del requerimiento, objetivo y especificaciones, "
     "documento de apoyo PDF o DOCX de hasta 250 MB, instrucciones adicionales desplegables) y Configuración (prioridad Alta, "
     "Media o Baja y justificación opcional). Botones Cancelar y Crear tarea; este último se habilita al completar los campos obligatorios.",
     "HU-01, HU-02, HU-03"),
    ("M-02", "Tarea creada", "Administrador Allianz", "Nueva tarea", "Confirmación de la creación; la tarea aparece en el tablero.", "HU-01"),
    ("M-03", "Menú de tarjeta", "Administrador Allianz", "Tarjeta del tablero", "Opciones Cambiar prioridad, Ver detalle, Duplicar tarea y Cancelar tarea (esta última no aparece en tareas finalizadas o canceladas).", "HU-04"),
    ("M-04", "Cambiar prioridad", "Administrador Allianz", "Menú de tarjeta",
     "Tarea seleccionada, prioridad actual, nueva prioridad (Alta, Media, Baja) y motivo obligatorio. El motivo queda registrado "
     "con el usuario, la fecha y la prioridad anterior.", "HU-04"),
    ("M-05", "Duplicar tarea", "Administrador Allianz", "Menú de tarjeta",
     "Formulario de Nueva tarea con los datos de la tarea original ya cargados y el nombre con el sufijo «(copia)», que se puede editar; la fecha de entrega queda vacía para definirla de nuevo. La original no cambia. Botón Crear copia.", "HU-01"),
    ("M-06", "Tarea duplicada", "Administrador Allianz", "Duplicar tarea", "Confirmación de la copia creada.", "HU-01"),
    ("M-07", "Enviar tarea al Jefe de área para revisión", "Administrador Allianz", "Detalle · Resumen",
     "Selector de Jefe de área, indicaciones opcionales y aviso: el jefe solo ve esa tarea y la entrega vigente, sus notas son "
     "privadas y no puede cambiar estados ni hablar con la agencia.", "HU-13, HU-14"),
    ("M-08", "Enviada al Jefe de área", "Administrador Allianz", "Enviar al Jefe de área", "Confirmación del envío.", "HU-13"),
    ("M-09", "Aprobar entrega y cerrar tarea", "Administrador Allianz", "Detalle · Resumen",
     "Resumen de la entrega (archivo, contenido, historial, fecha de carga), aviso de lo que pasa al aprobar (la tarea queda "
     "Finalizada, se detiene el registro de tiempos, el material queda disponible para el solicitante y ya no se puede "
     "modificar) y comentario opcional para el solicitante.", "HU-17"),
    ("M-10", "Ajustes solicitados", "Administrador Allianz", "Consolidar observaciones",
     "Confirmación del envío del paquete; se abre la nueva ronda y la tarea pasa a Corrección.", "HU-16"),
    ("M-11", "Rechazar tarea", "Agencia", "Detalle · Resumen (por aceptar)",
     "Causa de rechazo obligatoria, aviso de que el SLA no se inicia, botones Cancelar y Confirmar rechazo.", "HU-07"),
    ("M-12", "Pausar SLA", "Agencia", "Detalle · Resumen",
     "Motivo de pausa obligatorio y aviso de que la pausa no reinicia el SLA: el tiempo consumido se conserva al reanudar.", "HU-11"),
    ("M-13", "Enviar revisión", "Jefe de área", "Detalle de revisión",
     "Resumen de la respuesta (visto bueno o ajustes y nota privada) y aviso de que, una vez enviada, no se puede editar.", "HU-14, HU-15"),
    ("M-14", "Exportar métricas", "Todos", "Métricas",
     "Indica que se exportan los filtros activos y ofrece Exportar Excel (libro .xlsx con secciones, columnas, gráficos de barras y formato) o Exportar PDF "
     "(vista de impresión del navegador para guardar como PDF).", "HU-33"),
    ("M-15", "Exportación lista", "Todos", "Exportar métricas", "Confirmación de que el archivo se generó, con el nombre del archivo descargado.", "HU-33"),
    ("M-16", "Cancelar tarea", "Administrador Allianz", "Menú de tarjeta",
     "Tarea seleccionada, aviso de que la tarea no se borra (borrado lógico: queda en estado Cancelada con el usuario, la fecha "
     "y el motivo, sale del tablero, la agencia deja de verla y el SLA se detiene) y motivo obligatorio. Botones Volver y "
     "Cancelar tarea. Las tareas canceladas se consultan con el filtro de estado «Cancelada».", "HU-24"),
    ("M-17", "Nuevo usuario / Editar usuario", "Administrador Allianz", "Usuarios",
     "Nombre completo, correo corporativo (único: si ya existe se marca el error), rol, área (obligatoria para Jefe de área y "
     "Solicitante; no aplica a los demás roles), cargo opcional y, para la agencia, la casilla de coordinación. Al crear, aviso "
     "con la contraseña temporal TraceApp2026. Botones Cancelar y Crear usuario / Guardar cambios, con confirmación de éxito.", "HU-34"),
    ("M-18", "Desactivar", "Administrador Allianz", "Usuarios · Áreas · Tipos de entregable",
     "Confirmación común para usuarios, áreas y tipos: elemento seleccionado, consecuencias (el usuario pierde el acceso de "
     "inmediato; el área o el tipo dejan de aparecer al crear tareas) y aviso de que no se borra ningún dato. Botones Cancelar "
     "y Desactivar. Reactivar no abre ventana: se hace directo desde la lista.", "HU-34"),
    ("M-19", "Nueva área / Editar área", "Administrador Allianz", "Usuarios · Áreas",
     "Nombre del área y prefijo de 2 a 3 letras mayúsculas, único entre todas las áreas, con la vista previa del ID de la próxima "
     "tarea. El prefijo queda bloqueado si el área ya tiene tareas.", "HU-01, HU-34"),
    ("M-20", "Nuevo tipo de entregable / Editar tipo", "Administrador Allianz", "Usuarios · Tipos de entregable",
     "Nombre (bloqueado si ya hay tareas del tipo), plazo de entrega en horas, plazo por ronda de ajuste en horas y máximo de "
     "rondas, con su equivalencia en días. Estos plazos definen el SLA de las tareas del tipo.", "HU-01, HU-34"),
]

MOVIL = [
    "<b>Ancho</b>: vistas de 390 px; ventanas emergentes compactas de 342 px.",
    "<b>Menú</b>: el menú lateral de cada rol se vuelve un menú desplegable desde el encabezado, con las mismas opciones, "
    "el usuario y Cerrar sesión.",
    "<b>Distribución</b>: los bloques en varias columnas pasan a una sola columna con desplazamiento vertical; filtros y "
    "pestañas usan desplazamiento horizontal.",
    "<b>Tablas</b>: las tablas (Usuarios, Bandeja de revisión, Mis solicitudes) pasan a tarjetas apiladas.",
    "<b>Ventanas emergentes</b>: las 20 ventanas (modales, confirmaciones y menús) tienen versión compacta con botones apilados.",
    "<b>Notificaciones</b>: el panel lateral pasa a popover a pantalla completa.",
]


def tabla(data, widths, zebra=True):
    t = Table(data, colWidths=widths, repeatRows=1)
    st = [
        ("BACKGROUND", (0, 0), (-1, 0), AZUL),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("GRID", (0, 0), (-1, -1), 0.4, BORDE),
        ("TOPPADDING", (0, 0), (-1, -1), 4),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
        ("LEFTPADDING", (0, 0), (-1, -1), 5),
        ("RIGHTPADDING", (0, 0), (-1, -1), 5),
    ]
    if zebra:
        st.append(("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, FONDO]))
    t.setStyle(TableStyle(st))
    return t


def captura_par(cid, ancho_esc, ancho_mov, alto_max):
    """Capturas de escritorio y móvil de una vista o ventana, si existen."""
    caps = []
    for sufijo, ancho in (("", ancho_esc), ("-movil", ancho_mov)):
        ruta = os.path.join(CAPTURAS, f"{cid}{sufijo}.png")
        if os.path.exists(ruta):
            img = Image(ruta)
            img.drawWidth, img.drawHeight = ancho, img.imageHeight * ancho / img.imageWidth
            if img.drawHeight > alto_max:
                f = alto_max / img.drawHeight
                img.drawWidth, img.drawHeight = img.drawWidth * f, alto_max
            caps.append(img)
    if not caps:
        return None
    t = Table([caps], colWidths=[c.drawWidth + 0.4 * cm for c in caps], hAlign="LEFT")
    t.setStyle(TableStyle([("VALIGN", (0, 0), (-1, -1), "TOP"), ("LEFTPADDING", (0, 0), (-1, -1), 0)]))
    return t


def ficha(v):
    vid, nombre, rol, tipo, prop, cont, acc, est, hu, frames = v
    rows = [
        [P("Rol", lab), P(rol)],
        [P("Tipo", lab), P(tipo)],
        [P("Propósito", lab), P(prop)],
        [P("Contenido", lab), P(cont)],
        [P("Acciones", lab), P(acc)],
        [P("Estados", lab), P(est)],
        [P("Versión móvil", lab), P(MOV[vid])],
        [P("HU", lab), P(hu)],
        [P("Frames en Figma", lab), P(frames, small)],
    ]
    t = Table(rows, colWidths=[3.1 * cm, 14.9 * cm])
    t.setStyle(TableStyle([
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("BACKGROUND", (0, 0), (0, -1), CLARO),
        ("LINEBELOW", (0, 0), (-1, -2), 0.3, BORDE),
        ("BOX", (0, 0), (-1, -1), 0.5, BORDE),
        ("TOPPADDING", (0, 0), (-1, -1), 3),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 3),
        ("LEFTPADDING", (0, 0), (-1, -1), 5),
    ]))
    partes = [KeepTogether([Paragraph(f"{vid} · {nombre}", h3), t])]
    c = captura_par(vid, 12.8 * cm, 4.6 * cm, 18 * cm)
    if c:
        partes += [Spacer(1, 4), c]
    partes.append(Spacer(1, 10))
    return partes


def footer(c, d):
    c.saveState()
    c.setFont("L", 7.5)
    c.setFillColor(GRIS)
    w = A4[0]
    c.drawString(2 * cm, 1.0 * cm, "TraceApp · Descripción de pantallas")
    c.drawRightString(w - 2 * cm, 1.0 * cm, f"Página {d.page}")
    c.restoreState()


def main(out):
    doc = SimpleDocTemplate(out, pagesize=A4, leftMargin=1.5 * cm, rightMargin=1.5 * cm,
                            topMargin=1.5 * cm, bottomMargin=1.6 * cm,
                            title="TraceApp - Descripción de pantallas", author="TraceApp")
    s = []
    s.append(Paragraph("Descripción de pantallas", h1))
    s.append(Paragraph("TraceApp · Seguimiento de producción audiovisual entre Allianz y su agencia", sub))
    s.append(Spacer(1, 6))
    s.append(Paragraph(
        "Este documento describe cada una de las pantallas de TraceApp tal como están definidas en el diseño de Figma: "
        "su propósito, su contenido, las acciones disponibles, sus estados y el rol que las usa. Para cada pantalla se "
        "indican las historias de usuario (HU) con las que se relaciona y los frames de Figma que la representan.", body))
    s.append(Paragraph(
        "TraceApp tiene <b>22 vistas</b> (las pestañas del detalle de tarea se cuentan por separado porque cada una es un "
        "frame propio) y <b>20 ventanas emergentes</b> (modales, confirmaciones y menús). Todas, para los cuatro roles, tienen "
        "versión de escritorio (1440 px) y versión móvil (390 px). Cuando una vista o ventana tiene capturas de la "
        "aplicación, se muestran debajo de su ficha.", body))

    s.append(Paragraph("1. Inventario", h2))
    data = [[P(h, head) for h in ["ID", "Vista", "Rol", "Tipo"]]]
    for v in V:
        data.append([P(v[0]), P(v[1], cellb), P(v[2]), P(v[3])])
    s.append(tabla(data, [1.4 * cm, 8.2 * cm, 4.6 * cm, 3.8 * cm]))
    s.append(Spacer(1, 8))
    data = [[P(h, head) for h in ["ID", "Ventana emergente", "Rol", "Se abre desde"]]]
    for m in M:
        data.append([P(m[0]), P(m[1], cellb), P(m[2]), P(m[3])])
    s.append(tabla(data, [1.4 * cm, 7.2 * cm, 4.2 * cm, 5.2 * cm]))

    s.append(Paragraph("2. Estructura común", h2))
    for t in [
        "<b>Menú lateral por rol</b>: logo de TraceApp, nombre del rol y sus opciones (Allianz: Tablero, Métricas, Usuarios; "
        "Agencia: Tablero, Métricas; Jefe de área: Bandeja, Métricas; Solicitante: Mis solicitudes, Métricas). Al pie, usuario "
        "con iniciales, nombre y cargo, y «Cerrar sesión».",
        "<b>Encabezado</b>: título y subtítulo de la vista, migas de pan en los detalles, botón para volver y campana de "
        "notificaciones con contador.",
        "<b>Pie</b>: identificación del rol y de la plataforma y hora de la última actualización.",
        "<b>Estados de la tarea</b>: Por aceptar, Inicio, En proceso, En revisión, Corrección, Finalizado (además de rechazada, "
        "cerrada por incumplimiento y cancelada en el modelo de datos), cada uno con etiqueta de texto y color.",
        "<b>Estado del SLA</b>: En tiempo, Por vencer · 80 %, Vence mañana, Vencida, Entregada a tiempo y No iniciado.",
        "<b>Prioridad</b>: Alta, Media y Baja, con color en la barra lateral de las tarjetas y texto en el encabezado de la columna.",
        "<b>Privacidad</b>: la agencia ve al cliente como «Cliente Allianz» y nunca ve las notas privadas del Jefe de área ni la "
        "causa de las rondas a nivel de métricas de Allianz.",
        "<b>Sistema base</b>: paleta (azul primario #003781, azul hover #00285E, azul claro #E6EDF7, fondo #F2F4F7, texto "
        "#1A1A1A y #4B5563, borde #D0D5DD, error #B42318, éxito #067647, advertencia #B54708), tipografía Arimo (24, 16, 14 y "
        "12 px), botón principal de 44 px con estados normal, hover, deshabilitado y cargando, y campo de texto con estados "
        "normal, foco, error y deshabilitado. Ver frames «TraceApp / Sistema base» y «TraceApp / Componentes de tablero».",
    ]:
        s.append(Paragraph(t, bul, bulletText="•"))

    s.append(PageBreak())
    s.append(Paragraph("3. Vistas", h2))
    grupos = [("Comunes a todos los roles", ["V-01", "V-02"]),
              ("Administrador Allianz", [f"V-{i:02d}" for i in range(3, 11)]),
              ("Agencia", [f"V-{i:02d}" for i in range(11, 17)]),
              ("Jefe de área (Revisor)", ["V-17", "V-18", "V-19"]),
              ("Solicitante", ["V-20", "V-21", "V-22"])]
    idx = {v[0]: v for v in V}
    for titulo, ids in grupos:
        s.append(Paragraph(titulo, ParagraphStyle("g", parent=h3, fontSize=12, textColor=AZUL, spaceBefore=6, spaceAfter=6)))
        for i in ids:
            s.extend(ficha(idx[i]))

    s.append(Paragraph("4. Ventanas emergentes", h2))
    data = [[P(h, head) for h in ["ID", "Nombre", "Contenido", "HU"]]]
    for m in M:
        data.append([P(m[0]), P(m[1], cellb), P(m[4]), P(m[5])])
    s.append(tabla(data, [1.4 * cm, 3.8 * cm, 10.4 * cm, 2.4 * cm]))
    for m in M:
        caps = captura_par(m[0], 11.5 * cm, 4.6 * cm, 12 * cm)
        if caps:
            s.append(KeepTogether([Paragraph(f"{m[0]} · {m[1]}", h3), caps, Spacer(1, 8)]))

    s.append(Paragraph("5. Versión móvil (390 px)", h2))
    s.append(Paragraph(
        "Todas las vistas y ventanas emergentes de los cuatro roles tienen versión móvil. La adaptación de cada vista se "
        "indica en su ficha; estas son las reglas generales:", body))
    for t in MOVIL:
        s.append(Paragraph(t, bul, bulletText="•"))

    s.append(Paragraph("6. Relación con las historias de usuario", h2))
    s.append(Paragraph(
        "El diseño de Figma es la referencia de este documento. Estos son los puntos en los que el diseño precisa o ajusta "
        "lo que describían las historias de usuario del Hito 1:", body))
    for t in [
        "<b>Revisión del Jefe de área</b>: el Administrador elige el Jefe de área y le envía la tarea desde el detalle (M-07). "
        "El jefe solo ve las tareas que Allianz le envía, en su Bandeja de revisión (HU-13, HU-14, HU-15).",
        "<b>ANS por tipo de entregable</b>: la agencia no define el tiempo; el SLA de la tarea (p. ej. 120 h) viene del tipo de "
        "entregable y arranca al aceptar la tarea (HU-06, HU-21).",
        "<b>Cambio de estado</b>: la agencia cambia el estado desde la tarjeta «Estado de la tarea» del detalle, que solo ofrece "
        "las transiciones válidas para el estado actual (HU-09).",
        "<b>Métricas</b>: además del tablero de Allianz, cada rol tiene su propia vista de métricas con exportación a Excel o PDF (HU-29 a HU-33).",
        "<b>Descarga del solicitante</b>: los archivos aparecen bloqueados en el detalle hasta que Allianz aprueba la tarea (HU-27).",
        "<b>Duplicar tarea</b>: se agregó desde el menú de la tarjeta para no reescribir solicitudes parecidas (HU-01).",
    ]:
        s.append(Paragraph(t, bul, bulletText="•"))

    doc.build(s, onFirstPage=footer, onLaterPages=footer)


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else SALIDA)
