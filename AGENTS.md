# Trabajo en postitulos-backend

Leé [README](README.md) y la ficha del módulo afectado. Contrastá las reglas con el código y las pruebas. El histórico describe momentos anteriores.

- Seguí el montaje en `src/index.ts` hasta rutas, validación, servicio y repositorio. Para solicitudes de inscripción empezá en `src/modules/inscriptos`, para la relación con aulas en `src/modules/inscripciones`.
- Al cambiar permisos revisá rol y alcance sobre el registro. Probá un acceso permitido y otro fuera de alcance. Usá datos ficticios y evitá exponer secretos o documentos.
- Para cambios persistentes revisá `prisma/schema.prisma` y las migraciones. Separá la generación local de la aplicación sobre una base compartida.
- Si cambia el contrato, actualizá [API](docs/api.md), la ficha y los consumidores en `../postitulos-frontend` cuando corresponda. Revisá también el modo demo.
- Verificá con las pruebas pertinentes y el build. Informá qué se ejecutó, qué queda sin verificar y si hace falta migración o despliegue. No edites `dist` a mano.
