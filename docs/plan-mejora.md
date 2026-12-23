# Plan de mejora de Postítulos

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
- [ ] Registrar cargas pendientes y limpiar las vencidas sin inscripción asociada. Simular un fallo entre la primera carga y la confirmación. Asegurar que se conservan todos los archivos vinculados.
- [ ] Revisar permisos de las tablas de Supabase expuestas por la API de datos, secretos por entorno y retención de logs. Confirmar que las políticas coincidan con el modelo de autenticación propio.

### Despliegue de cuentas y sesiones

1. Confirmar la base de destino y la disponibilidad de una copia recuperable. Revisar `npm run prisma:status` y todas las migraciones pendientes. El comando de despliegue aplica todas las pendientes.
2. Aplicar `npm run prisma:deploy` con la migración `20261223000100_sesiones_usuarios` antes de que el nuevo backend reciba tráfico. Se conservan cuentas y claves. Las cuentas quedan activas, con versión 0 y último acceso sin registrar.
3. Generar Prisma Client y compilar el backend en el build de Railway. Al pasar al nuevo servidor todos los usuarios tendrán que iniciar sesión nuevamente. El servidor consulta el estado actual al procesar cada solicitud protegida.
4. Desplegar el frontend en Vercel después del backend. Verificar el detalle en Usuarios y el cambio de contraseña en Perfil. El último acceso indica un login exitoso, no actividad en línea.
5. Si falla el despliegue, evitar volver a servir una versión que ignore cuentas desactivadas. Restringir el acceso mientras se corrige y conservar las columnas.

## 3. Calidad y operación

- [ ] Resolver los errores de ESLint por categoría y revisar las advertencias. Automatizar TypeScript, lint, pruebas y compilación en ambos repositorios.
- [ ] Probar último cupo con solicitudes simultáneas, DNI duplicado, reintentos de red y consistencia de lista de espera. El resultado esperado debe reflejar las reglas acordadas de la cohorte.
- [ ] Verificar que el límite de solicitudes distinga clientes detrás del proxy. Separar salud del proceso de disponibilidad de la base. Configurar alertas por errores 5xx.
- [ ] Auditar cambios de roles, revisiones, descargas y exportaciones sin registrar documentos, claves ni enlaces firmados. Probar restauración de base y archivos en un entorno aislado antes de producción.
