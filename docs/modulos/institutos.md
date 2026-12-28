# Institutos y referentes

Un instituto puede quedar sin referente y un mismo referente puede trabajar con varios institutos. En `src/modules/institutos/vinculos.ts` se combinan el principal `institutoId` y `institutosAdicionales` sin duplicados.

Desde usuarios, `institutoIds` indica el principal primero. Desde institutos usá `agregarReferentes` y `quitarReferentes` para modificar solo esos vínculos. Al agregar, admití referentes activos aunque ya tengan instituto. Al quitar el principal, otro vínculo disponible ocupa su lugar.

Probá asociar A y B, quitar A y verificar que B siga disponible tras renovar sesión. Sin vínculos se deniega el acceso del referente a inscripciones. Revisá aparte el [equipo del aula](aulas.md).
