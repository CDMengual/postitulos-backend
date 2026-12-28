# Formularios

`GET /api/formularios/base` expone la base definida en `src/modules/formularios/base.ts`. El editor del servidor la reconstruye en `editor.ts`.

| Grupo | Campos |
| --- | --- |
| Identidad y contacto obligatorios | `dni`, `nombre`, `apellido`, `email`, `celular`, `distrito_residencia` |
| Datos comunes opcionales | `titulo_docente_tramo_pedagogico`, `nivel_desempenio` |
| Archivos obligatorios | `dni_adjunto`, `titulo_adjunto` |

Las preguntas específicas usan claves `preg_`. Revisá las reglas del campo DNI y `public.service.ts` para conservar compatibilidad con EI y EA. Una respuesta negativa a un booleano excluyente rechaza la solicitud. En un selector prioritario cada opción distinta elegida suma un punto.

Al editar enviá `updatedAt` para detectar cambios concurrentes. Si una cohorte ya tiene inscriptos, probá el bloqueo de edición y la duplicación por POST con `origenId`. La copia nace sin cohorte. Un formulario vinculado no se puede eliminar.
