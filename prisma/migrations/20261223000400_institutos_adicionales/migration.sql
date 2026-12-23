CREATE TABLE "_InstitutosAdicionales" (
    "A" INTEGER NOT NULL REFERENCES "Instituto"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "B" INTEGER NOT NULL REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "_InstitutosAdicionales_AB_pkey" PRIMARY KEY ("A","B")
);
CREATE INDEX "_InstitutosAdicionales_B_index" ON "_InstitutosAdicionales"("B");
ALTER TABLE "_InstitutosAdicionales" ENABLE ROW LEVEL SECURITY;
