# Postítulos · Backend

API Express y TypeScript. Prisma usa PostgreSQL en Supabase. La aplicación administra las cuentas y Supabase Storage guarda los adjuntos.

## Para aprender cómo funciona el sistema

Leé la [guía en PDF](docs/guia-de-estudio.pdf) o abrí la [versión interactiva](docs/guia-de-estudio.html) en el navegador. Incluye el recorrido de una inscripción, el mapa de tablas, un simulador de cupos y ejercicios con respuestas. Funciona sin conexión.

## Desarrollo local

1. Ejecutá `npm ci` y `npm run prisma:generate`.
2. Prepará `.env` a partir de `.env.example` sin reemplazar una configuración existente. Seguí [Supabase](docs/supabase.md) para conectar una base de desarrollo, crear tablas o dar de alta el primer administrador.
3. Ejecutá `npm run dev`. Con el puerto predeterminado, [inicio](http://localhost:4000/) comprueba Express y [cohortes públicas](http://localhost:4000/api/public/cohortes-en-inscripcion) consulta la base.

Para validar cambios usá `npm run build` y `node --test tests/*.test.cjs`. La prueba independiente `tests/concurrencia-postgres.cjs` requiere una base aislada.

## Guías por tarea

- Para ubicar código consultá [arquitectura](docs/arquitectura.md), [modelo de datos](docs/modelo-de-datos.md) y [API](docs/api.md).
- Para cambiar un flujo revisá [reglas de negocio](docs/reglas-de-negocio.md) y [roles y permisos](docs/roles-y-permisos.md).
- Para operar el servicio consultá [seguridad](docs/seguridad.md), [Supabase](docs/supabase.md) y [despliegue](docs/despliegue.md).
- Para planificar trabajo consultá [pendientes e historial](docs/roadmap.md) y [guía para agentes](AGENTS.md).

## Módulos

| Área | Guías |
| --- | --- |
| Acceso y control | [Usuarios](docs/modulos/usuarios.md) · [Institutos](docs/modulos/institutos.md) · [Auditoría](docs/modulos/auditoria.md) |
| Oferta | [Postítulos](docs/modulos/postitulos.md) · [Formularios](docs/modulos/formularios.md) · [Cohortes](docs/modulos/cohortes.md) |
| Trayectoria | [Inscripciones](docs/modulos/inscripciones.md) · [Cursantes](docs/modulos/cursantes.md) · [Aulas](docs/modulos/aulas.md) |
