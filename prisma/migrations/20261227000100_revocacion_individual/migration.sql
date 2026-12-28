CREATE TABLE "SesionRevocada" (
  "jti" UUID PRIMARY KEY,
  "userId" INTEGER NOT NULL REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "vence" TIMESTAMP(3) NOT NULL
);
CREATE INDEX "SesionRevocada_vence_idx" ON "SesionRevocada"("vence");
ALTER TABLE "SesionRevocada" ENABLE ROW LEVEL SECURITY;
