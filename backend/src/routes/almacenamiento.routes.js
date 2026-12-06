// Subida y descarga de archivos cuando STORAGE_DRIVER=local. Funciona como una URL prefirmada de S3:
// no usa el token de sesión, la firma HMAC y la expiración de la URL autorizan la operación.
const express = require('express');
const fs = require('fs');
const path = require('path');
const { local } = require('../services/almacenamiento');

const router = express.Router();
const LIMITE = process.env.STORAGE_MAX_MB ? `${process.env.STORAGE_MAX_MB}mb` : '500mb';

const validar = (op) => (req, res, next) => {
  const { key, exp, sig } = req.query;
  if (req.query.op !== op || !local.verificarFirma({ key, op, exp, sig })) {
    return res.status(403).json({ ok: false, error: 'URL inválida o expirada' });
  }
  next();
};

// PUT /api/v1/almacenamiento?key&op=put&exp&sig · cuerpo = contenido binario del archivo
router.put('/', validar('put'), express.raw({ type: () => true, limit: LIMITE }), async (req, res) => {
  try {
    if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
      return res.status(400).json({ ok: false, error: 'El archivo está vacío' });
    }
    await local.guardar(req.query.key, req.body);
    res.json({ ok: true, bytes: req.body.length });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
});

// GET /api/v1/almacenamiento?key&op=get&exp&sig · descarga el archivo
router.get('/', validar('get'), (req, res) => {
  try {
    const ruta = local.rutaLocal(req.query.key);
    if (!fs.existsSync(ruta)) {
      return res.status(404).json({ ok: false, error: 'El archivo aún no se ha subido' });
    }
    const nombre = path.basename(ruta).replace(/^v\d+_\d+_/, '');
    res.download(ruta, nombre);
  } catch (error) {
    res.status(400).json({ ok: false, error: error.message });
  }
});

module.exports = router;
