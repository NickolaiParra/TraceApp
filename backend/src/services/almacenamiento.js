// Almacenamiento de archivos con URLs prefirmadas (el archivo nunca pasa por la base de datos).
//
// STORAGE_DRIVER=s3     Cualquier servicio compatible con S3 (MinIO, Cloudflare R2, AWS S3, Supabase).
//                       Requiere STORAGE_BUCKET, STORAGE_ACCESS_KEY y STORAGE_SECRET_KEY;
//                       STORAGE_ENDPOINT y STORAGE_REGION según el proveedor.
// STORAGE_DRIVER=local  (por defecto) Guarda en la carpeta STORAGE_DIR (backend/uploads) y firma las
//                       URLs con HMAC. En un servidor, STORAGE_DIR debe apuntar a un disco persistente
//                       (por ejemplo un volumen de Railway montado en /data); si no, usar s3.
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const DRIVER = (process.env.STORAGE_DRIVER || 'local').toLowerCase();
const EXPIRA_SEGUNDOS = 900;

// ---------------------------------------------------------------------------
// Driver local

const DIRECTORIO = path.resolve(process.env.STORAGE_DIR || path.join(__dirname, '..', '..', 'uploads'));
const secreto = () => process.env.STORAGE_SECRET || process.env.JWT_SECRET;
// En Railway, si no se define PUBLIC_API_URL, se usa el dominio público del servicio.
const urlBase = () =>
  (process.env.PUBLIC_API_URL ||
    (process.env.RAILWAY_PUBLIC_DOMAIN && `https://${process.env.RAILWAY_PUBLIC_DOMAIN}`) ||
    `http://localhost:${process.env.PORT || 4000}`).replace(/\/$/, '');

const firmar = (key, op, exp) =>
  crypto.createHmac('sha256', secreto()).update(`${op}:${key}:${exp}`).digest('hex');

// Ruta del archivo en disco; rechaza claves que intenten salir de la carpeta
const rutaLocal = (key) => {
  const ruta = path.resolve(DIRECTORIO, key);
  if (!ruta.startsWith(DIRECTORIO + path.sep)) throw new Error('Clave de almacenamiento no válida');
  return ruta;
};

const verificarFirma = ({ key, op, exp, sig }) => {
  if (!key || !op || !exp || !sig) return false;
  if (Number(exp) < Math.floor(Date.now() / 1000)) return false;
  const esperada = firmar(key, op, exp);
  return esperada.length === sig.length && crypto.timingSafeEqual(Buffer.from(esperada), Buffer.from(sig));
};

const local = {
  async urlFirmada(key, op) {
    const exp = Math.floor(Date.now() / 1000) + EXPIRA_SEGUNDOS;
    const qs = new URLSearchParams({ key, op, exp: String(exp), sig: firmar(key, op, exp) });
    return `${urlBase()}/api/v1/almacenamiento?${qs.toString()}`;
  },
  async guardar(key, contenido) {
    const ruta = rutaLocal(key);
    await fs.promises.mkdir(path.dirname(ruta), { recursive: true });
    await fs.promises.writeFile(ruta, contenido);
  },
  rutaLocal,
  verificarFirma
};

// ---------------------------------------------------------------------------
// Driver S3 (se carga solo si se usa)

let clienteS3 = null;
const s3 = {
  async urlFirmada(key, op, { mime } = {}) {
    const { S3Client, GetObjectCommand, PutObjectCommand } = require('@aws-sdk/client-s3');
    const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');
    if (!clienteS3) {
      clienteS3 = new S3Client({
        region: process.env.STORAGE_REGION || 'auto',
        endpoint: process.env.STORAGE_ENDPOINT || undefined,
        forcePathStyle: Boolean(process.env.STORAGE_ENDPOINT),
        credentials: {
          accessKeyId: process.env.STORAGE_ACCESS_KEY,
          secretAccessKey: process.env.STORAGE_SECRET_KEY
        }
      });
    }
    const Bucket = process.env.STORAGE_BUCKET;
    const comando = op === 'put'
      ? new PutObjectCommand({ Bucket, Key: key, ContentType: mime || undefined })
      : new GetObjectCommand({ Bucket, Key: key });
    return getSignedUrl(clienteS3, comando, { expiresIn: EXPIRA_SEGUNDOS });
  }
};

const driver = DRIVER === 's3' ? s3 : local;

// Clave única del archivo: tareas/<tarea>/<tipo>/v<versión>_<marca>_<nombre-limpio>
const crearClave = ({ tareaId, tipo, version, nombre }) => {
  const limpio = String(nombre)
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^A-Za-z0-9._-]+/g, '_')
    .replace(/^[._]+/, '')
    .slice(0, 120) || 'archivo';
  return `tareas/${tareaId}/${tipo}/v${version}_${Date.now()}_${limpio}`;
};

module.exports = {
  DRIVER: driver === s3 ? 's3' : 'local',
  EXPIRA_SEGUNDOS,
  crearClave,
  urlSubida: (key, opciones) => driver.urlFirmada(key, 'put', opciones),
  urlDescarga: (key) => driver.urlFirmada(key, 'get'),
  local
};
