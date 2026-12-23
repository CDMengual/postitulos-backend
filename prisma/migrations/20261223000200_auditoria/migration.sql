-- Sin FK a User para conservar el identificador histórico si se elimina una cuenta.
CREATE TABLE "EventoAuditoria" (
  "id" SERIAL PRIMARY KEY,
  "fecha" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "usuarioId" INTEGER,
  "rol" TEXT,
  "modulo" TEXT NOT NULL,
  "accion" TEXT NOT NULL,
  "registroId" INTEGER,
  "detalle" TEXT,
  "codigo" INTEGER NOT NULL
);
ALTER TABLE "EventoAuditoria" ENABLE ROW LEVEL SECURITY;
CREATE INDEX "EventoAuditoria_fecha_id_idx" ON "EventoAuditoria" ("fecha", "id");
CREATE INDEX "EventoAuditoria_usuarioId_fecha_idx" ON "EventoAuditoria" ("usuarioId", "fecha");
CREATE INDEX "EventoAuditoria_modulo_accion_fecha_idx" ON "EventoAuditoria" ("modulo", "accion", "fecha");
