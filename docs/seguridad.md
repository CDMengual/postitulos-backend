# Seguridad y documentos

El backend valida la cookie `auth_token` y consulta estado, rol y versión de sesión del usuario. La cookie es HttpOnly, SameSite Lax y Secure en producción. Ver [alcance por operación](roles-y-permisos.md).

Mantené credenciales, claves de servicio y conexiones fuera del frontend y de los logs. En incidentes registrá el `requestId`, el entorno y la operación sin incluir cookies, DNI ni enlaces firmados.

## Sesiones y límites de acceso

Cada login emite un identificador aleatorio `jti`. El cierre confirmado por la API registra ese identificador en `SesionRevocada` hasta el vencimiento del JWT. Los cierres siguientes depuran filas vencidas. El control por versión de usuario sigue vigente para revocar todas las sesiones. La limpieza local de cookies si falla la red no confirma revocación en el servidor.

Login admite diez intentos fallidos por IP y diez por cuenta normalizada en quince minutos. Los contadores se guardan en memoria por proceso. Verificá la IP efectiva detrás del proxy y usá un almacén compartido si necesitás límites globales entre réplicas.

## Documentación y permisos


Cambios locales del 23 de diciembre. El bucket consultado es privado, con límite de 5 MiB y sin lista de MIME configurada. El backend usa el menor límite entre el bucket y PUBLIC_UPLOAD_MAX_BYTES. Comprueba tamaño, extensión, MIME y formato al confirmar la inscripción. Estos controles no sustituyen un antivirus. Los archivos rechazados después de la carga quedan pendientes de limpieza.

| Operación | Administrador | Referente | Otros roles |
|---|---|---|---|
| Detalle de inscripción y documentos | Sí | Solo su instituto | No |
| Documentos de aula | Sí | Asignación como referente y mismo instituto | No |
| Reasignación de instituto | Sí | No | No |

Las nuevas rutas usan un identificador aleatorio y una firma vinculada a la solicitud. Todas las réplicas deben compartir JWT_SECRET. Las cargas pendientes al cambiar la clave o migrar de formato se deben repetir. Los adjuntos anteriores conservan su ruta y pueden incluir el DNI. Los enlaces de lectura de Supabase duran como máximo 600 segundos. Los enlaces externos importados mantienen sus permisos y vigencia de origen.

La auditoría registra quién solicitó un enlace de documento y para qué registro. La emisión del enlace no confirma una descarga. Antes de usar datos reales, probar con documentos ficticios la carga y lectura desde Vercel, comprobar la configuración de acceso de Storage y verificar la matriz de roles con el equipo.

## Limpieza de adjuntos de Supabase

Desde el backend, ejecutar `npm run storage:review` con la conexión PostgreSQL y las credenciales privadas del mismo proyecto. El informe consulta los metadatos de Storage y las referencias en Inscripto, datosFormulario y CursanteAula. Incluye inscripciones rechazadas. No abre documentos ni imprime DNI, enlaces o rutas. El resultado indica bytes y cantidades. Puede programarse en modo de solo lectura.

Se consideran candidatos los objetos reconocidos de DNI y título sin referencias, con fecha de creación y modificación de hace al menos siete días. Se omiten formatos desconocidos y metadatos incompletos. No se administran archivos alojados en servicios externos.

Antes de borrar, comprobar la base de destino, las necesidades de conservación y la copia de los objetos. Verificar que el backend desplegado incluya la comprobación de adjuntos dentro de la transacción de inscripción. Evitar importaciones o escrituras externas durante la limpieza.

Solo después de revisar los candidatos, usar `npm run storage:review -- --apply IDENTIFICADOR` con el identificador exacto del informe. El comando recalcula el conjunto y comprueba el archivo, las referencias y la versión antes de cada eliminación. Elimina mediante la API de Storage. Si se interrumpe, volver a generar el informe. Las eliminaciones ya realizadas no se revierten con PostgreSQL.

La comprobación transaccional requiere que PostgreSQL tenga acceso de lectura a storage.objects en el mismo proyecto que el bucket. Adaptar esa comprobación si se separan la base de datos y el almacenamiento.
