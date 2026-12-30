# API HTTP

Inventario según `src/index.ts` y `src/modules/*/*.routes.ts`. Los títulos identifican directorios. Revisá los [permisos](roles-y-permisos.md) y la validación del módulo para cada operación.

- El login recibe `{email, password}` y devuelve el usuario en `data.user`. Conservá la cookie para consultar `GET /api/auth/me`. Para cambiar la clave enviá `currentPassword` y `newPassword`.
- Las respuestas JSON usan `success`, `message`, `data` y metadatos según la operación. Ante un error consultá `meta.code` y `meta.details`. Si hay `requestId`, usalo para buscar el evento en los logs.
- El listado de cursantes devuelve `cursantes`, `total`, `page`, `limit` y `totalPages` en `data`. La primera página es 1.
- Para CSV consultá [inscripciones](modulos/inscripciones.md). Para buscar por identidad consultá [auditoría](modulos/auditoria.md).

El cierre de sesión confirmado revoca únicamente el token presentado. Un exceso de intentos de login devuelve 429. Consultá los [límites](seguridad.md).

En `PATCH /api/cursantes/:id` enviá solo los campos modificados. Se admiten nombre, apellido y dni como cadenas no vacías, además de email, celular y titulo como texto o null. Los campos ajenos a esta lista devuelven 400.

## Consultas frecuentes

| Tarea | Qué revisar en la respuesta |
| --- | --- |
| Elegir formulario | `GET /api/formularios?postituloId=<id>` filtra por oferta. Revisá las cohortes asociadas antes de editar. |
| Revisar cupos | El listado de cohortes incluye conteos en `_count`. El detalle permite consultar las aulas y los inscriptos. |
| Ubicar una matrícula | En el detalle del cursante seguí `inscripciones` hasta el aula y la cohorte. En el detalle del aula revisá el estado y la documentación de cada matrícula. |
| Consultar la oferta | El detalle de postítulo incluye `tipos`. En la ficha distinguí los campos académicos de los enlaces documentales. |

## Inscripción pública con archivos

1. Consultá las cohortes activas en `GET /api/public/cohortes-en-inscripcion`. Mostrá `estadoInscripcion` y permití iniciar el trámite solo si `inscripcionHabilitada` es verdadero. Obtené el detalle de la elegida con su formulario y campos.
2. Solicitá una firma por archivo en `POST /api/public/cohortes/:id/uploads/sign` con el tipo `dni` o `titulo`. Subí cada archivo al destino firmado.
3. Al confirmar la inscripción enviá las rutas internas en `dniAdjuntoPath` y `tituloAdjuntoPath`. Conservá los datos de validación de la carga según `src/modules/public/public.schema.ts`. Evitá guardar enlaces temporales como referencias permanentes.

## auditoria

- `GET /api/auditoria/actividad/:id`
- `GET /api/auditoria/seguimiento`
- `GET /api/auditoria`
- `POST /api/auditoria/buscar`

## aulas

Los dos POST de snapshots admiten los tipos y fechas de [cierres estadísticos](modulos/cierres.md). Solo ADMIN puede generar cortes.

- `GET /api/aulas`
- `GET /api/aulas/snapshots-mensuales`
- `POST /api/aulas/snapshots-mensuales`
- `GET /api/aulas/:id`
- `POST /api/aulas`
- `POST /api/aulas/massive`
- `PATCH /api/aulas/:id`
- `DELETE /api/aulas/:id`
- `GET /api/aulas/:aulaId/snapshots-mensuales`
- `POST /api/aulas/:aulaId/snapshots-mensuales`
- `POST /api/aulas/:aulaId/cursantes`
- `POST /api/aulas/:aulaId/cursantes/import`
- `DELETE /api/aulas/:aulaId/cursantes/:cursanteId`
- `GET /api/aulas/:aulaId/cursantes/:cursanteId`
- `GET /api/aulas/:aulaId/cursantes/:cursanteId/documentos/:tipo/url`
- `PATCH /api/aulas/:aulaId/cursantes/:cursanteId`
- `PATCH /api/aulas/:aulaId/cursantes/:cursanteId/estado`
- `PATCH /api/aulas/:aulaId/cursantes/:cursanteId/documentacion`

## auth

- `POST /api/auth/login`
- `POST /api/auth/logout`
- `GET /api/auth/me`
- `PATCH /api/auth/change-password`

## cohortes

- `GET /api/cohortes`
- `GET /api/cohortes/:id`
- `POST /api/cohortes`
- `PATCH /api/cohortes/:id`
- `DELETE /api/cohortes/:id`
- `PATCH /api/cohortes/:id/estado`

## cursantes

- `POST /api/cursantes`
- `POST /api/cursantes/:id/asignar-aula`
- `GET /api/cursantes`
- `GET /api/cursantes/:id`
- `PATCH /api/cursantes/:id`
- `DELETE /api/cursantes/:id`

## dashboard

- `GET /api/dashboard/desgranamiento`
- `GET /api/dashboard`

## distritos

- `GET /api/distritos`

## formularios

- `GET /api/formularios`
- `GET /api/formularios/base`
- `GET /api/formularios/:id`
- `POST /api/formularios`
- `PATCH /api/formularios/:id`
- `DELETE /api/formularios/:id`

## inscriptos

- `POST /api/inscripciones/import/preview`
- `POST /api/inscripciones/import`
- `PATCH /api/inscripciones/institutos/asignacion-masiva`
- `GET /api/inscripciones`
- `GET /api/inscripciones/:id`
- `PATCH /api/inscripciones/:id/documentos/:tipo`
- `GET /api/inscripciones/:id/documentos/:tipo/url`
- `PATCH /api/inscripciones/:id`
- `PATCH /api/inscripciones/:id/estado`
- `PATCH /api/inscripciones/:id/documentacion`
- `PATCH /api/inscripciones/:id/instituto`

## institutos

- `GET /api/institutos`
- `GET /api/institutos/referentes`
- `GET /api/institutos/:id`
- `POST /api/institutos`
- `PATCH /api/institutos/:id`
- `DELETE /api/institutos/:id`

## postitulos

- `GET /api/postitulos`
- `GET /api/postitulos/:id`
- `POST /api/postitulos`
- `PATCH /api/postitulos/:id`
- `DELETE /api/postitulos/:id`

## public

- `GET /api/public/cohortes-en-inscripcion`
- `GET /api/public/cohortes/:id`
- `POST /api/public/cohortes/:id/uploads/sign`
- `POST /api/public/cohortes/:id/inscripciones`

## users

- `GET /api/users`
- `GET /api/users/:id`
- `POST /api/users`
- `PATCH /api/users/:id/estado`
- `POST /api/users/:id/revocar-sesiones`
- `PATCH /api/users/:id`
- `DELETE /api/users/:id`

El formulario público consulta `GET /api/public/distritos` sin sesión. Devuelve id, nombre y regionId. La ruta de gestión `/api/distritos` conserva la autenticación.
