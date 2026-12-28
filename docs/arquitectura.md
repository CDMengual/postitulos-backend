# Recorrido de una petición

El navegador consulta `/api` en Next.js. El frontend reenvía la petición a Express cuando configura `BACKEND_URL`. Para aislar un problema compará la respuesta directa del backend con la del mismo endpoint a través del frontend.

1. `src/index.ts` configura CORS, JSON, cookies y auditoría, y monta los routers.
2. En `src/modules/<módulo>` buscá el archivo `*.routes.ts` y los middleware aplicados. El controlador interpreta HTTP, el servicio resuelve las reglas y el repositorio consulta Prisma.
3. `src/prisma/client.ts` centraliza el cliente. Revisá el [modelo](modelo-de-datos.md) antes de modificar relaciones.
4. `src/shared/http` agrupa cookies, CORS y respuestas. `src/middlewares/errorMiddleware.ts` procesa errores.

El dashboard agrega datos de aulas. Para investigar diferencias de totales compará rol, filtros y período antes de cambiar la consulta.
