# Inscripciones

`/api/inscripciones` se monta desde `src/modules/inscriptos`. El flujo público vive en `src/modules/public` y evalúa los [requisitos](formularios.md). Probá DNI repetido dentro de la cohorte y el mismo DNI en otra cohorte.

## Importación administrativa

Enviá `file` y `cohorteId` como multipart a `POST /api/inscripciones/import/preview`. Confirmá con los mismos datos y el `hash` en `POST /api/inscripciones/import`. Los duplicados se omiten. Las nuevas solicitudes quedan pendientes sin evaluación automática, cursante ni aula. Los enlaces externos conservan los permisos originales.

## Asignación

Para pasar a `ASIGNADA` se necesita instituto. Seguí la transacción en `inscripto.service.ts` para verificar reutilización del cursante por DNI, matrícula existente y selección de aula. Consultá [auditoría](auditoria.md) para distinguir quién verificó cada documento.
