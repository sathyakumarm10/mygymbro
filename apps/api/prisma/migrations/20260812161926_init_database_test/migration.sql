-- CreateTable
CREATE TABLE "DatabaseTest" (
    "id" SERIAL NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DatabaseTest_pkey" PRIMARY KEY ("id")
);
