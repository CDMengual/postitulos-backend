# Estado y próximos pasos

Corte documental del 27 de diciembre de 2026. El código local incluye sesiones revocables, vínculos múltiples, formularios con base común, revisión de adjuntos y auditoría. La demo se implementa en el frontend.

## Evidencia y despliegue

El [registro histórico](historico/plan-mejora.md) documenta pruebas anteriores. Esta revisión documental no acredita el estado actual de Railway, Vercel ni la base remota. Para cerrar una tarea registrá por separado implementación, prueba con resultado y despliegue por entorno.

## Antes de compartir la demo

- [ ] Revisar acceso a ambos servicios, separar datos de prueba y rotar credenciales compartidas.
- [ ] Comprobar qué acciones escriben datos reales con demo activa.
- [ ] Probar revocación en dos navegadores y respuesta 409 ante solicitudes duplicadas.

## Antes de recibir documentos reales

- [x] Revisar permisos de aulas, cursantes e inscripciones y confirmar el control de ADMIN sobre estados de cohorte. Pruebas locales con Prisma simulado.
- [ ] Validar la migración de revocación individual y los accesos entre institutos en una base aislada.
- [ ] Verificar exposición de tablas, políticas RLS, bucket privado, vencimiento de enlaces e interrupciones de carga.
- [ ] Probar restauración y acordar retención de archivos y auditoría.

## Operación y decisiones de producto

- [ ] Revisar límites detrás del proxy, monitoreo de base, pruebas y lint en integración continua.
- [ ] Definir promoción desde lista de espera, repetición de postítulo y cursadas simultáneas.
- [ ] Evaluar recuperación por correo y notificaciones. Hoy se puede restablecer la clave por consola.
- [ ] Evaluar MySQL si el entorno institucional lo requiere.

[Escenario de pruebas anterior](historico/cohortes-prueba.md) · [Despliegue](despliegue.md)
