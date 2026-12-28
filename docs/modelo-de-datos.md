# Modelo de datos

`prisma/schema.prisma` define los modelos. Para determinar qué cambios recibió una base consultá `npm run prisma:status` en ese entorno.

| Registro | Identidad y relación |
| --- | --- |
| User | Cuenta de gestión. Los referentes combinan instituto principal y vínculos adicionales. |
| Cohorte | Edición de un postítulo que agrupa inscripciones y aulas. |
| Inscripto | Solicitud y respuestas. La combinación `cohorteId` y `dni` es única. |
| Cursante | Persona identificada por DNI que puede participar en distintas aulas. |
| CursanteAula | Matrícula única por `cursanteId` y `aulaId`. |
| EventoAuditoria | Para identificar el registro afectado usá el módulo junto con el ID. |

Los adjuntos privados viven en Storage. Los registros pueden conservar referencias externas de importaciones. Ver [seguridad](seguridad.md) antes de depurar archivos.
