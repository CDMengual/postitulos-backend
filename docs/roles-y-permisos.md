# Roles y alcance

Roles del sistema — `ADMIN`, `REFERENTE`, `FORMADOR` y `COORDINADOR`. Para determinar el acceso efectivo seguí el router y el servicio. Una ruta autenticada puede requerir además pertenencia a un instituto o aula.

| Operación | Control que hay que revisar |
| --- | --- |
| Usuarios y auditoría | Administración. Para la cuenta propia revisar también `auth`. |
| Institutos | Lectura autenticada. Gestión y consulta de referentes para ADMIN. |
| Formularios | Lectura autenticada. Base del editor y escritura para ADMIN. |
| Postítulos y cohortes | Lectura autenticada y gestión administrativa. El cambio de estado de cohorte también requiere ADMIN. |
| Inscripciones | Listado para ADMIN y REFERENTE, con filtro institucional obligatorio para el segundo. Detalle y revisión para ADMIN o REFERENTE según alcance. Importación y asignación de instituto para ADMIN. |
| Cursantes | El directorio global, su edición, la baja y la asignación directa requieren ADMIN. |
| Aulas y dashboard | ADMIN tiene alcance global. El resto requiere asignación al equipo en el rol vigente. REFERENTE requiere además vínculo con el instituto del aula. |
| Gestión de aulas | Solo ADMIN crea, edita o elimina aulas, genera cortes e incorpora o importa cursantes. |
| Matrícula | El equipo autorizado puede cambiar estado y observaciones. Desvincular o revisar documentación requiere ADMIN o REFERENTE con alcance sobre el aula. |

Para probar cambios compará ADMIN, referente con dos institutos, referente sin vínculos y miembro de un aula ajena. Comprobá listado, detalle y escritura por ID. Ver [pendientes](roadmap.md).
