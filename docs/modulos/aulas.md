# Aulas

Para generar o consultar fotografías históricas, revisá [cierres estadísticos](cierres.md).

`src/modules/aulas` gestiona aulas, equipo y cortes mensuales. `src/modules/inscripciones` trabaja con la relación `CursanteAula`.

Un vínculo institucional no incorpora al referente al equipo de un aula. Al crear como ADMIN para un referente con varios institutos, indicá `institutoId` también en la distribución. Verificá que el aula pertenezca al instituto seleccionado.

Probá una matrícula repetida, acceso desde otra aula y revisión de documentos con y sin asignación explícita. Ver [permisos](../seguridad.md).
