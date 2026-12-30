# Cohortes

Revisá `src/modules/cohortes` para gestión y `src/modules/public` para la oferta visible. Probá una cohorte inactiva y otra abierta con y sin fechas.

## Fechas opcionales

POST /api/cohortes permite omitir fechaInicio, fechaFin,
fechaInicioInscripcion y fechaFinInscripcion. Tambien admite null o string vacio;
se guardan como null, sin inventar una fecha. Las fechas no vacias deben ser validas.

En PATCH, omitir un campo conserva su valor. Enviar null o string vacio borra
la fecha, incluida fechaInicio. Las respuestas pueden devolver null en las cuatro.

En el frontend estos controles son opcionales. Mostrá "Sin definir"
cuando una fecha sea null, sin convertirla a una fecha de 1970.

Las cohortes se crean INACTIVA. Solo ACTIVA se publica, incluso antes o después del período. FINALIZADA y CANCELADA quedan fuera de la oferta.
Las fechas son inclusivas en Buenos Aires. Omitir un extremo deja ese límite abierto. Se requiere formulario y cupo regular o de espera.
POST y PATCH aceptan inscripcionPausada (booleano, inicialmente false). La pausa impide nuevas solicitudes sin quitar la convocatoria.
El listado devuelve estadoInscripcion. El indicador cohortesInscripcion cuenta las activas que admiten solicitudes y está incluido en cohortesActivas.
