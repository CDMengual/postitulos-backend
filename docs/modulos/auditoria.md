# Auditoría y actividad


Solo ADMIN puede consultar Administración → Auditoría y GET /api/auditoria. La pantalla permite filtrar por usuario, módulo, acción, resultado, ID del registro y fechas de Argentina. En modo demo usa eventos ficticios locales.

El historial empieza al activar el backend actualizado. Se guarda el ID del usuario y se muestra su nombre actual. Las operaciones de los scripts de alta de administrador y cambio de contraseña se identifican como CONSOLA sin atribución personal.

El servidor escribe los eventos HTTP después de responder. Si la escritura falla queda un aviso en los registros del servidor y puede faltar el evento en el historial.

## Búsqueda por caso

La vista general empieza con los últimos 30 días de Argentina. Ver historial desde una inscripción consulta su ID y módulo sin límite de fechas. Buscar caso reemplaza los filtros y consulta el DNI o correo completo mediante POST /api/auditoria/buscar. Se usan los datos actuales de inscriptos y cursantes. Un correo compartido puede devolver varias personas. Si el registro se eliminó, se conserva su ID en auditoría pero se pierde la búsqueda por identidad. Las acciones masivas sin ID individual quedan en la vista general.

Para identificar al responsable, distinguir Revisión de documento (DNI o título) de Cambio de documentación (conjunto de la inscripción). Los nuevos cambios de estado, documentación y revisión de inscripciones muestran el valor anterior y el nuevo.

## Actividad individual

La ficha del usuario consulta GET /api/auditoria/actividad/:id. Cuenta operaciones exitosas de los últimos 30 días. Las revisiones incluyen repeticiones y aulas. Los casos incluyen inscripciones distintas editadas, revisadas, asignadas a un instituto o con cambios de estado o documentación. Las verificaciones cuentan inscripciones distintas que pasaron a VERIFICADA, incluso si después volvieron a pendiente. No sumar los casos de varios referentes como si fueran personas únicas. Estos indicadores no expresan porcentaje de avance ni horas trabajadas.

No hay purga automática. Antes de fijar la retención, medir el tamaño real de la tabla y sus índices, acordar los plazos por tipo de evento y probar el archivado y recuperación en un entorno aislado.

## Seguimiento institucional

`GET /api/auditoria/seguimiento` permite filtrar por cohorte. El avance toma verificadas sobre verificadas más pendientes. Excluye rechazadas y separa `NO_CORRESPONDE`. Distinguí este porcentaje del conteo individual de operaciones.
