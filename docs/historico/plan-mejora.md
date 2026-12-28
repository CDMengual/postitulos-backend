# Histórico del plan de mejora · diciembre de 2026

Registro de trabajo anterior. Para decisiones actuales consultá el [roadmap](../roadmap.md). No ejecutes los comandos de este archivo como rutina de mantenimiento.

Revisión local del 22 de diciembre de 2026. Backend 34d2c7d y frontend fb5dc6f. TypeScript pasó en ambos proyectos. Pasaron las 9 pruebas de tests/inscripciones-import.test.cjs. ESLint del frontend informó 21 errores y 3 advertencias. No se verificó la configuración desplegada.

## Avance local del 23 de diciembre

Los controladores delegan las excepciones al middleware de Express. Pasaron 16 pruebas, incluidas las de validación, conflictos y errores internos simulados. El frontend lee el código de duplicado en la respuesta de la API. Queda verificar en navegador el diálogo, las redirecciones por sesión vencida, la paginación de cursantes y la carga de documentos ficticios. Los resultados locales no acreditan la configuración de la nube.

## 1. Antes de compartir la demo

- [ ] Aislar datos y documentos ficticios. Comprobar qué proyecto usa Railway y qué despliegues de Vercel apuntan a él. Restringir el acceso de la demo tanto en Vercel como en la API y verificar que cada integrante tenga una cuenta propia.
- [ ] Reemplazar la contraseña compartida y cerrar sesiones previas. Para una demo aislada, rotar el secreto JWT si se acepta cerrar todas las sesiones de ese entorno.
- [x] Centralizar excepciones inesperadas en el middleware y verificar respuestas y registros con fallos simulados.
- [ ] Probar en navegador que el 409 de DNI duplicado active el diálogo de FormularioForm.tsx y que otros conflictos no se etiqueten como duplicados.

## 2. Antes de recibir documentación real

- [x] Validar cuenta, rol y versión de sesión en el backend, registrar el último acceso y revocar sesiones en cambios de contraseña, correo, rol y estado. Pruebas locales con persistencia simulada.
- [ ] Verificar en staging con dos navegadores y usuarios ficticios. Iniciar sesión en ambos, revocar desde Usuarios y confirmar que la próxima consulta protegida en ambos devuelve 401. Repetir tras cambio de rol, cambio de contraseña, restablecimiento por consola y desactivación. Al reactivar, comprobar que se requiere un nuevo login.
- [ ] Acordar una matriz por rol, aula y operación. Cubrir lectura, edición, exportación y descarga de documentos con pruebas de acceso permitido y denegado usando datos sintéticos.
- [ ] Validar campos y adjuntos obligatorios según el formulario vigente en el servidor. Probar con ambos archivos, con uno faltante y con un formulario que no los requiera.
- [ ] Verificar bucket privado, límites reales de tamaño, formato y contenido antes de aceptar cada documento. Usar identificadores opacos en rutas nuevas. Mantener lectura controlada de documentos anteriores hasta completar la transición. Probar que el enlace temporal expire.
- [x] Detectar archivos sin referencia con vista previa, período de protección y revalidación por archivo. Borrado probado con almacenamiento simulado.
- [ ] Revisar permisos de las tablas de Supabase expuestas por la API de datos, secretos por entorno y retención de logs. Confirmar que las políticas coincidan con el modelo de autenticación propio.

### Despliegue de cuentas y sesiones

1. Confirmar la base de destino y la disponibilidad de una copia recuperable. Revisar `npm run prisma:status` y todas las migraciones pendientes. El comando de despliegue aplica todas las pendientes.
2. Aplicar `npm run prisma:deploy` con la migración `20261223000100_sesiones_usuarios` antes de que el nuevo backend reciba tráfico. Se conservan cuentas y claves. Las cuentas quedan activas, con versión 0 y último acceso sin registrar.
3. Generar Prisma Client y compilar el backend en el build de Railway. Al pasar al nuevo servidor todos los usuarios tendrán que iniciar sesión nuevamente. El servidor consulta el estado actual al procesar cada solicitud protegida.
4. Desplegar el frontend en Vercel después del backend. Verificar el detalle en Usuarios y el cambio de contraseña en Perfil. El último acceso indica un login exitoso, no actividad en línea.
5. Si falla el despliegue, evitar volver a servir una versión que ignore cuentas desactivadas. Restringir el acceso mientras se corrige y conservar las columnas.

### Documentación y permisos

Cambios locales del 23 de diciembre. El bucket consultado es privado, con límite de 5 MiB y sin lista de MIME configurada. El backend usa el menor límite entre el bucket y PUBLIC_UPLOAD_MAX_BYTES. Comprueba tamaño, extensión, MIME y formato al confirmar la inscripción. Estos controles no sustituyen un antivirus. Los archivos rechazados después de la carga quedan pendientes de limpieza.

| Operación | Administrador | Referente | Otros roles |
|---|---|---|---|
| Detalle de inscripción y documentos | Sí | Solo su instituto | No |
| Documentos de aula | Sí | Asignación como referente y mismo instituto | No |
| Reasignación de instituto | Sí | No | No |

Las nuevas rutas usan un identificador aleatorio y una firma vinculada a la solicitud. Todas las réplicas deben compartir JWT_SECRET. Las cargas pendientes al cambiar la clave o migrar de formato se deben repetir. Los adjuntos anteriores conservan su ruta y pueden incluir el DNI. Los enlaces de lectura de Supabase duran como máximo 600 segundos. Los enlaces externos importados mantienen sus permisos y vigencia de origen.

La auditoría registra quién solicitó un enlace de documento y para qué registro. La emisión del enlace no confirma una descarga. Antes de usar datos reales, probar con documentos ficticios la carga y lectura desde Vercel, comprobar la configuración de acceso de Storage y verificar la matriz de roles con el equipo.

### Limpieza de adjuntos de Supabase

Desde el backend, ejecutar `npm run storage:review` con la conexión PostgreSQL y las credenciales privadas del mismo proyecto. El informe consulta los metadatos de Storage y las referencias en Inscripto, datosFormulario y CursanteAula. Incluye inscripciones rechazadas. No abre documentos ni imprime DNI, enlaces o rutas. El resultado indica bytes y cantidades. Puede programarse en modo de solo lectura.

Se consideran candidatos los objetos reconocidos de DNI y título sin referencias, con fecha de creación y modificación de hace al menos siete días. Se omiten formatos desconocidos y metadatos incompletos. No se administran archivos alojados en servicios externos.

Antes de borrar, comprobar la base de destino, las necesidades de conservación y la copia de los objetos. Verificar que el backend desplegado incluya la comprobación de adjuntos dentro de la transacción de inscripción. Evitar importaciones o escrituras externas durante la limpieza.

Solo después de revisar los candidatos, usar `npm run storage:review -- --apply IDENTIFICADOR` con el identificador exacto del informe. El comando recalcula el conjunto y comprueba el archivo, las referencias y la versión antes de cada eliminación. Elimina mediante la API de Storage. Si se interrumpe, volver a generar el informe. Las eliminaciones ya realizadas no se revierten con PostgreSQL.

La comprobación transaccional requiere que PostgreSQL tenga acceso de lectura a storage.objects en el mismo proyecto que el bucket. Adaptar esa comprobación si se separan la base de datos y el almacenamiento.

## 3. Calidad y operación

- [ ] Resolver los errores de ESLint por categoría y revisar las advertencias. Automatizar TypeScript, lint, pruebas y compilación en ambos repositorios.
- [x] Probar el último cupo regular y de espera con ocho DNI distintos, dos envíos simultáneos del mismo DNI y un reenvío tras agotar los cupos. Verificado en PostgreSQL 17 temporal con solicitudes ficticias mediante el servicio de inscripción pública.
- [ ] Probar cortes de red durante el envío desde el navegador y confirmar el comprobante con una cohorte de prueba abierta.
- [ ] Acordar el criterio de promoción al liberarse una vacante. Actualmente las nuevas solicitudes elegibles pasan a LISTA_ESPERA si ya no hay cupo regular. No se reclasifican solicitudes anteriores.

Para repetir la prueba de concurrencia, preparar una base local descartable en 127.0.0.1 con el esquema prueba_cupos y las migraciones aplicadas. Definir TEST_DATABASE_URL con la conexión local y el parámetro schema=prueba_cupos. Ejecutar `node --test tests/concurrencia-postgres.cjs`. La prueba crea registros ficticios en esa base.
- [ ] Verificar que el límite de solicitudes distinga clientes detrás del proxy. Separar salud del proceso de disponibilidad de la base. Configurar alertas por errores 5xx.
- [x] Auditar cambios de roles, revisiones y emisión de enlaces sin registrar documentos, claves ni enlaces firmados.
- [ ] Verificar descargas efectivas con registros de Storage y auditar exportaciones cuando se implementen.
- [ ] Probar restauración de base y archivos en un entorno aislado antes de producción.

## Auditoría

Solo ADMIN puede consultar Administración → Auditoría y GET /api/auditoria. La pantalla permite filtrar por usuario, módulo, acción, resultado, ID del registro y fechas de Argentina. En modo demo usa eventos ficticios locales.

El historial empieza al activar el backend actualizado. Se guarda el ID del usuario y se muestra su nombre actual. Las operaciones de los scripts de alta de administrador y cambio de contraseña se identifican como CONSOLA sin atribución personal.

El servidor escribe los eventos HTTP después de responder. Si la escritura falla queda un aviso en los registros del servidor y puede faltar el evento en el historial.

La vista general empieza con los últimos 30 días de Argentina. Ver historial desde una inscripción consulta su ID y módulo sin límite de fechas. Buscar caso reemplaza los filtros y consulta el DNI o correo completo mediante POST /api/auditoria/buscar. Se usan los datos actuales de inscriptos y cursantes. Un correo compartido puede devolver varias personas. Si el registro se eliminó, se conserva su ID en auditoría pero se pierde la búsqueda por identidad. Las acciones masivas sin ID individual quedan en la vista general.

Para identificar al responsable, distinguir Revisión de documento (DNI o título) de Cambio de documentación (conjunto de la inscripción). Los nuevos cambios de estado, documentación y revisión de inscripciones muestran el valor anterior y el nuevo.

La ficha del usuario consulta GET /api/auditoria/actividad/:id. Cuenta operaciones exitosas de los últimos 30 días. Las revisiones incluyen repeticiones y aulas. Los casos incluyen inscripciones distintas editadas, revisadas, asignadas a un instituto o con cambios de estado o documentación. Las verificaciones cuentan inscripciones distintas que pasaron a VERIFICADA, incluso si después volvieron a pendiente. No sumar los casos de varios referentes como si fueran personas únicas. Estos indicadores no expresan porcentaje de avance ni horas trabajadas.

No hay purga automática. Antes de fijar la retención, medir el tamaño real de la tabla y sus índices, acordar los plazos por tipo de evento y probar el archivado y recuperación en un entorno aislado.
