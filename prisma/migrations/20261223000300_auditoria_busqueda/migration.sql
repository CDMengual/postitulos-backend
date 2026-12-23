CREATE INDEX "EventoAuditoria_modulo_registroId_fecha_idx" ON "EventoAuditoria" ("modulo", "registroId", "fecha");
CREATE INDEX "Inscripto_dni_idx" ON "Inscripto" ("dni");
CREATE INDEX "Inscripto_email_lower_idx" ON "Inscripto" (lower("email"));
