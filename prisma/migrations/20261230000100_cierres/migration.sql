BEGIN;
LOCK TABLE "CursanteAula", "Aula" IN SHARE ROW EXCLUSIVE MODE;
CREATE TYPE "TipoCorte" AS ENUM ('INICIAL','MENSUAL','FINAL','MANUAL');
ALTER TABLE "AulaSnapshotMensual"
  ADD COLUMN tipo "TipoCorte" NOT NULL DEFAULT 'MENSUAL',
  ADD COLUMN origen TEXT NOT NULL DEFAULT 'LEGADO',
  ADD COLUMN "usuarioId" INTEGER,
  ADD COLUMN tardio BOOLEAN,
  ADD COLUMN "baseParcial" BOOLEAN,
  ADD COLUMN verificadas INTEGER,
  ADD COLUMN pendientes INTEGER,
  ADD COLUMN "noCorresponde" INTEGER,
  ADD COLUMN incorporaciones INTEGER,
  DROP CONSTRAINT "AulaSnapshotMensual_aulaId_fkey",
  ADD CONSTRAINT "AulaSnapshotMensual_aulaId_fkey" FOREIGN KEY ("aulaId")
    REFERENCES "Aula"(id) ON DELETE RESTRICT ON UPDATE CASCADE;
DROP INDEX "AulaSnapshotMensual_aulaId_anio_mes_key";
CREATE UNIQUE INDEX "AulaSnapshotMensual_aulaId_anio_mes_tipo_key" ON "AulaSnapshotMensual"("aulaId", anio, mes, tipo);
CREATE UNIQUE INDEX "corte_unico_extremos" ON "AulaSnapshotMensual"("aulaId", tipo) WHERE tipo IN ('INICIAL','FINAL');

CREATE TABLE "HistorialEstadoCursante" (
  id BIGSERIAL PRIMARY KEY, "matriculaId" INTEGER NOT NULL,
  "aulaId" INTEGER NOT NULL, "cursanteId" INTEGER NOT NULL,
  fecha TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  evento TEXT NOT NULL, "estadoAnterior" "EstadoCursante",
  estado "EstadoCursante", documentacion "Documentacion"
);
ALTER TABLE "HistorialEstadoCursante" ENABLE ROW LEVEL SECURITY;
CREATE INDEX "HistorialEstadoCursante_aulaId_matriculaId_fecha_id_idx"
  ON "HistorialEstadoCursante"("aulaId","matriculaId",fecha,id);
CREATE INDEX "HistorialEstadoCursante_cursanteId_fecha_idx" ON "HistorialEstadoCursante"("cursanteId",fecha);

ALTER TABLE "Aula" ADD COLUMN "historialDesde" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
INSERT INTO "HistorialEstadoCursante" ("matriculaId","aulaId","cursanteId",fecha,evento,estado,documentacion)
SELECT m.id,m."aulaId",m."cursanteId",a."historialDesde",'BASE',m.estado,m.documentacion
FROM "CursanteAula" m JOIN "Aula" a ON a.id=m."aulaId";

CREATE FUNCTION registrar_historial_matricula() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  instante TIMESTAMP(3) := clock_timestamp() AT TIME ZONE 'UTC';
  cambio BOOLEAN := false;
BEGIN
  IF TG_OP='UPDATE' THEN
    cambio := (OLD."aulaId", OLD."cursanteId") IS DISTINCT FROM (NEW."aulaId", NEW."cursanteId");
    IF NOT cambio AND (OLD.estado,OLD.documentacion) IS NOT DISTINCT FROM (NEW.estado,NEW.documentacion)
      THEN RETURN NULL; END IF;
  END IF;
  IF TG_OP='DELETE' OR cambio THEN
    INSERT INTO "HistorialEstadoCursante" ("matriculaId","aulaId","cursanteId",fecha,evento,"estadoAnterior")
    VALUES (OLD.id,OLD."aulaId",OLD."cursanteId",instante,'DESVINCULACION',OLD.estado);
  END IF;
  IF TG_OP<>'DELETE' THEN
    INSERT INTO "HistorialEstadoCursante" ("matriculaId","aulaId","cursanteId",fecha,evento,"estadoAnterior",estado,documentacion)
    VALUES (NEW.id,NEW."aulaId",NEW."cursanteId",instante,
      CASE WHEN TG_OP='INSERT' OR cambio THEN 'ALTA' ELSE 'CAMBIO' END,
      CASE WHEN TG_OP='UPDATE' AND NOT cambio THEN OLD.estado END,NEW.estado,NEW.documentacion);
  END IF;
  RETURN NULL;
END $$;
CREATE TRIGGER historial_matricula AFTER INSERT OR UPDATE OR DELETE ON "CursanteAula"
FOR EACH ROW EXECUTE FUNCTION registrar_historial_matricula();
COMMIT;
