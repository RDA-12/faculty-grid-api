import type { MigrationInterface, QueryRunner } from 'typeorm'

export class CohortsTableCreation1796709158340 implements MigrationInterface {
  name = 'CohortsTableCreation1796709158340'

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            CREATE TABLE "cohorts" (
                "id" character varying NOT NULL,
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "deleted_at" TIMESTAMP WITH TIME ZONE,
                "created_by" character varying NOT NULL,
                "name" character varying NOT NULL,
                "entry_year" integer NOT NULL,
                "status" text NOT NULL DEFAULT 'active',
                CONSTRAINT "PK_fd38f76b135e907b834fda1e752" PRIMARY KEY ("id")
            )
        `)
    await queryRunner.query(`
            CREATE UNIQUE INDEX "UQ_cohorts_name_active" ON "cohorts" ("name")
            WHERE "deleted_at" IS NULL
        `)
    await queryRunner.query(`
            ALTER TABLE "cohorts"
            ADD CONSTRAINT "FK_be480729a8dc513fa346cdfcec1" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION
        `)
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE "cohorts" DROP CONSTRAINT "FK_be480729a8dc513fa346cdfcec1"
        `)
    await queryRunner.query(`
            DROP INDEX "public"."UQ_cohorts_name_active"
        `)
    await queryRunner.query(`
            DROP TABLE "cohorts"
        `)
  }
}
