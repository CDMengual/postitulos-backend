# Backend en Railway

En la demo, [GitHub Actions ejecuta los cierres](modulos/cierres.md) independientemente del servidor web. El cron de Railway queda como alternativa inactiva.

1. Revisá `.env.example` y [Supabase](supabase.md). Configurá las variables en el servicio, con `NODE_ENV=production`, `CLIENT_URL` igual al origen del frontend y el puerto provisto por Railway. Verificá que base y bucket correspondan al mismo proyecto.
2. Compará `npm run prisma:status` con el SQL pendiente. Confirmá destino y copia recuperable. `npm run prisma:deploy` aplica todas las pendientes. Coordiná cualquier cambio incompatible antes de recibir tráfico.
3. Instalá dependencias, generá el cliente con `npm run prisma:generate`, compilá con `npm run build` e iniciá con `npm start`.
4. Probá `GET /` y `GET /api/public/cohortes-en-inscripcion`. Si solo falla la segunda, revisá host real del pooler, puerto, credenciales y migraciones. Buscá el `requestId` en Railway.
5. Desplegá el frontend compatible según su `docs/despliegue.md`. Probá login, sesión, permisos y cierre desde Vercel.

Registrá entorno, revisión y resultado. Si falla una actualización, comprobá compatibilidad con el esquema antes de volver a una versión anterior.

## Actualización de sesiones del 27 de diciembre

Aplicá la migración `20261227000100_revocacion_individual` antes de activar el nuevo backend. Sin esa tabla las consultas de sesión pueden fallar. Regenerá Prisma Client y compilá la aplicación. Las cookies anteriores carecen de `jti` y requieren nuevo login.

En un entorno aislado iniciá la misma cuenta en dos navegadores. Cerrá una sesión y verificá que la otra siga activa. Revocá todas desde Usuarios y verificá el cierre de la restante.

`TRUSTED_PROXIES` es opcional y acepta direcciones o redes CIDR separadas por comas. Dejala sin definir hasta identificar los proxies que controlan las cabeceras reenviadas. Verificá en Railway y Vercel que dos clientes no compartan el contador por error. Evitá confiar en todas las redes.
