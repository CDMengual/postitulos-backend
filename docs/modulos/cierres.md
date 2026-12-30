# Cierres estadísticos

## Qué conserva cada aula

| Tipo | Instante de referencia |
| --- | --- |
| INICIAL | Comienzo del día de fechaInicio de la cursada en Argentina. Si falta, ADMIN puede indicar el inicio efectivo por API. |
| MENSUAL | Último milisegundo de cada mes completo dentro de la cursada. |
| FINAL | Fin del día de fechaFin o la transición a FINALIZADA si ocurre antes o no hay fecha. |
| MANUAL | Foto adicional del momento, una por aula y mes. |

El cron revisa las cohortes ACTIVAS. Pausar las inscripciones no detiene los cortes de cursada. La transición a FINALIZADA genera los pendientes y el cierre final en la misma transacción. El cron no modifica el estado de la cohorte. Cada aula conserva un solo inicio y final, incluso si se reabre la cohorte. Revisá las fechas antes de finalizar.

El dashboard y la serie de cohorte priorizan FINAL sobre MENSUAL si coinciden. INICIAL y MANUAL quedan disponibles en el detalle de aula y fuera de la suma mensual. La agrupación por oferta sigue usando las relaciones actuales del aula y la cohorte.

## Lectura de los datos

- `fechaCorte` indica el instante que representan los datos. `createdAt` registra cuándo se produjo la captura. `tardio` indica más de una hora de demora. El calendario usa UTC−3.
- `totalInicial` conserva la base del inicio o la base histórica heredada. `totalFoto` suma las matrículas activas, en baja, que adeudan y finalizadas. Las tres categorías documentales también suman ese total.
- `incorporaciones` cuenta altas posteriores al inicio observado, incluidas reincorporaciones por nueva matrícula. No descuenta desvinculaciones. Una BAJA conserva la matrícula. Una desvinculación la quita desde ese instante.
- `HistorialEstadoCursante` guarda eventos BASE, ALTA, CAMBIO y DESVINCULACION mediante un trigger en PostgreSQL, incluso en importaciones. Conserva IDs, fecha, estado previo y nuevo y documentación. No incluye los archivos ni las respuestas de formulario.
- La migración toma la matrícula existente como BASE. Si la cursada ya empezó, el primer corte nuevo usa la primera fecha observable y marca `baseParcial`. No se reconstruyen meses anteriores sin evidencia. Las fotos anteriores conservan origen LEGADO y los indicadores nuevos desconocidos quedan en null.
- No se sobrescriben cierres. Borrar un aula con cortes o su cohorte devuelve conflicto. Las correcciones versionadas y la pantalla de administración quedan para una etapa posterior.

## Acciones de ADMIN

Usá `POST /api/aulas/snapshots-mensuales` para la cohorte o `POST /api/aulas/:aulaId/snapshots-mensuales` para un aula, omitiendo el campo cohorteId en el segundo caso. El servidor identifica al usuario por la sesión.

Ejemplo de comienzo sin fecha para todas las aulas existentes de la cohorte 12.

```json
{ "cohorteId": 12, "tipo": "INICIAL", "observaciones": "Inicio confirmado por coordinación" }
```

Si la cohorte sigue sin fecha y se agregan aulas después, repetí el inicio para las nuevas. Para una foto adicional usá MANUAL. MENSUAL es el tipo predeterminado y acepta una fecha del mes ya cerrado en formato YYYY-MM-DD. Sin fecha toma el mes anterior. FINAL requiere haber terminado la cursada.

La operación genera solo los cortes faltantes. Si ya existen todos, la API devuelve 409. Consultá `GET /api/aulas/:aulaId/snapshots-mensuales` para las fotos individuales y `GET /api/aulas/snapshots-mensuales?cohorteId=12` para la serie consolidada.

## Preparar la base y el backend

1. Con copia recuperable, revisá destino y migraciones con `npm run prisma:status`. Probá en desarrollo y aplicá las pendientes revisadas mediante `npm run prisma:deploy`. La migración `20261230000100_cierres` bloquea escrituras mientras instala el historial. Coordiná la actualización con el backend, porque cambia la clave única de snapshots.
2. Desplegá el backend con cliente Prisma regenerado. Si Windows bloquea la DLL local, cerrá los procesos de desarrollo que usan Prisma y repetí `npm run prisma:generate` antes de reiniciar.
## Activar la demo con GitHub Actions

El archivo `.github/workflows/cierres.yml` debe estar en la rama predeterminada. La programación es diaria a las 03:05 UTC (00:05 de Argentina). GitHub puede demorar la ejecución. La tarea no depende de que el servidor de Railway esté despierto. Solo se habilita en la rama predeterminada y procesa las cohortes activas de la base elegida. El interruptor de datos ficticios del frontend no protege esa base.

1. En el repositorio del backend abrí Settings → Secrets and variables → Actions. En Secrets creá `CIERRES_DEMO_DATABASE_URL` con la conexión Session pooler del proyecto de pruebas. Usá una cuenta autorizada para el trabajo, con contraseña codificada para URL. Formato exacto recomendado: `postgresql://USUARIO.REFERENCIA:CLAVE@HOST.pooler.supabase.com:5432/postgres?sslmode=require`. No agregues otros parámetros. No se necesita la clave de Storage.
2. En Variables creá `CIERRES_DEMO_PROYECTO` con la referencia del proyecto de pruebas, la parte entre https:// y .supabase.co de su URL. Contrastala con el panel de Supabase. La validación compara esa referencia con el usuario de la conexión.
3. En Actions → Cierres estadísticos de demo → Run workflow ejecutá con la casilla de guardar desmarcada. Verificá en el último paso el mensaje de conexión y esquema. Esta comprobación no prueba permisos de escritura ni aplica migraciones.
4. Ejecutá otra vez con la casilla marcada. Revisá los logs y repetí para comprobar que no se dupliquen cortes. En Variables creá `CIERRES_DEMO_ACTIVOS` con el valor `true` para habilitar la ejecución diaria. Sin esa variable el trabajo programado se omite. La ejecución manual sigue disponible.
5. Para pausar la programación poné la variable en `false`. Consultá el historial en Actions. Si falla, corregí la configuración y reintentá. No se guardan secretos en los archivos ni se imprimen las conexiones.

## Alternativa inactiva en Railway

Si cambiás de programador, desactivá antes el de GitHub. La configuración del cron es independiente del motor de datos. Para migrar a MySQL habrá que adaptar el esquema, las migraciones, los triggers y la verificación de destino de PostgreSQL. El cálculo de cortes en TypeScript se puede reutilizar.

1. Creá un **segundo servicio** del mismo repositorio. Seleccioná como archivo de configuración `/railway.cierres.json` únicamente en ese servicio. Mantené `npm start` en el servidor web.
2. Configurá las conexiones del mismo entorno, DATABASE_URL y DIRECT_URL. No requiere un dominio público. Confirmá build, comando `npm run cierres`, reinicio NEVER y horario UTC `5 3 * * *` (00:05 de Argentina). Consultá [cron de Railway](https://docs.railway.com/cron-jobs) y [configuración por archivo](https://docs.railway.com/config-as-code/reference).
3. Ejecutá en desarrollo y buscá en logs cohorteId, cortes y tardios. Repetí sin cambiar fechas. La segunda ejecución debe informar cero cortes nuevos. Confirmá la fecha de referencia y la matrícula en la API. Un fallo revierte la cohorte afectada, permite continuar las demás y termina el trabajo con error. El siguiente intento vuelve a buscar pendientes.

## Verificación aislada

`node --test tests/*.test.cjs` incluye calendario, conteo y pruebas con repositorios simulados. La prueba opcional `node tests/cierres-postgres.cjs` requiere que Node encuentre `@electric-sql/pglite` (probada con 0.3.14). Ejecuta las migraciones en memoria y comprueba restricciones e historial con datos ficticios. No necesita credenciales de Supabase.
