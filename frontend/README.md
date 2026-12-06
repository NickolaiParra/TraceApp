# TraceApp · Frontend

SPA en React (Vite) con las pantallas descritas en `docs/Descripción de pantallas.pdf`.

## Ejecutar

```bash
cd frontend
npm install
npm run dev      # http://localhost:5173
npm run build    # compila en dist/
```

## Backend y datos de ejemplo

Por defecto el frontend consume la API del backend en `http://localhost:4000/api/v1` (se cambia con `VITE_API_URL`). Para trabajar sin backend, con las tareas de ejemplo del prototipo (demostraciones y capturas), crea `frontend/.env.local` con:

```bash
VITE_DATOS_DEMO=true
```

o ejecuta `VITE_DATOS_DEMO=true npm run dev`. Ver `.env.example`.

## Estructura

```
src/
├── auth/         Sesión y rutas protegidas por rol
├── components/   Elementos reutilizables (botones, campos, etiquetas, íconos)
├── data/         Catálogos del modelo de datos y datos de prueba
├── layout/       Menú lateral por rol, encabezado y pie (escritorio y móvil)
├── services/     Capa de servicios: hoy usa los datos de prueba, luego la API /api/v1
├── styles/       Variables del sistema base y estilos comunes
└── views/        Vistas por rol: comun, allianz, agencia, jefe, solicitante
```

## Cuentas de prueba

Todas usan la contraseña `TraceApp2026`. En el inicio de sesión también se puede entrar con los botones de «Acceso de demostración».

| Rol | Correo |
|---|---|
| Administrador Allianz | laura.gomez@allianz.co |
| Agencia | maria.castro@tbwa.co |
| Jefe de área | marta.lopez@allianz.co |
| Solicitante | carolina.rios@allianz.co |
| Cuenta desactivada | paula.diaz@allianz.co |
