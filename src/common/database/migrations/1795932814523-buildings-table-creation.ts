import type { MigrationInterface, QueryRunner } from 'typeorm'

export class BuildingsTableCreation1795932814523 implements MigrationInterface {
  name = 'BuildingsTableCreation1795932814523'

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            CREATE TABLE "buildings" (
                "id" character varying NOT NULL,
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "deleted_at" TIMESTAMP WITH TIME ZONE,
                "created_by" character varying NOT NULL,
                "name" character varying NOT NULL,
                CONSTRAINT "PK_bc65c1acce268c383e41a69003a" PRIMARY KEY ("id")
            )
        `)
    await queryRunner.query(`
            CREATE UNIQUE INDEX "UQ_buildings_name_active" ON "buildings" ("name")
            WHERE "deleted_at" IS NULL
        `)
    await queryRunner.query(`
            ALTER TABLE "buildings"
            ADD CONSTRAINT "FK_1b72f48bf5a581e322b9f2752bb" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION
        `)
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE "buildings" DROP CONSTRAINT "FK_1b72f48bf5a581e322b9f2752bb"
        `)
    await queryRunner.query(`
            DROP INDEX "public"."UQ_buildings_name_active"
        `)
    await queryRunner.query(`
            DROP TABLE "buildings"
        `)
  }
}
