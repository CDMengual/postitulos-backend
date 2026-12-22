CREATE TYPE "RevisionAdjunto" AS ENUM ('VERIFICADO', 'OBSERVADO');
ALTER TABLE "Inscripto"
    ADD COLUMN "revisionDni" "RevisionAdjunto",
    ADD COLUMN "revisionTitulo" "RevisionAdjunto";
