import type { MigrationInterface, QueryRunner } from 'typeorm'

export class RenameFunctionalRanksToFunctionalTitles1795935691264 implements MigrationInterface {
  name = 'RenameFunctionalRanksToFunctionalTitles1795935691264'

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE "lecturers" DROP CONSTRAINT "FK_a0067ffa1eea8621058eb03cc32"
        `)
    await queryRunner.query(`
            ALTER TABLE "functional_ranks" DROP CONSTRAINT "FK_d53b972f4ae7b6883b145078587"
        `)
    await queryRunner.query(`
            ALTER INDEX "public"."UQ_functional_ranks_name_active" RENAME TO "UQ_functional_titles_name_active"
        `)
    await queryRunner.query(`
            ALTER TABLE "functional_ranks" RENAME TO "functional_titles"
        `)
    await queryRunner.query(`
            ALTER TABLE "functional_titles" RENAME CONSTRAINT "PK_a2fad72bf93365147f5a5814f66" TO "PK_c6189f6bf2a4aaba1602fcef907"
        `)
    await queryRunner.query(`
            ALTER TABLE "lecturers"
                RENAME COLUMN "functional_rank_id" TO "functional_title_id"
        `)
    await queryRunner.query(`
            ALTER TABLE "functional_titles"
            ADD CONSTRAINT "FK_29d3390bab02da1ec9e9948c7fc" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION
        `)
    await queryRunner.query(`
            ALTER TABLE "lecturers"
            ADD CONSTRAINT "FK_4c13eabacd9c5895693630e43b4" FOREIGN KEY ("functional_title_id") REFERENCES "functional_titles"("id") ON DELETE RESTRICT ON UPDATE NO ACTION
        `)
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE "lecturers" DROP CONSTRAINT "FK_4c13eabacd9c5895693630e43b4"
        `)
    await queryRunner.query(`
            ALTER TABLE "functional_titles" DROP CONSTRAINT "FK_29d3390bab02da1ec9e9948c7fc"
        `)
    await queryRunner.query(`
            ALTER TABLE "lecturers"
                RENAME COLUMN "functional_title_id" TO "functional_rank_id"
        `)
    await queryRunner.query(`
            ALTER TABLE "functional_titles" RENAME CONSTRAINT "PK_c6189f6bf2a4aaba1602fcef907" TO "PK_a2fad72bf93365147f5a5814f66"
        `)
    await queryRunner.query(`
            ALTER TABLE "functional_titles" RENAME TO "functional_ranks"
        `)
    await queryRunner.query(`
            ALTER INDEX "public"."UQ_functional_titles_name_active" RENAME TO "UQ_functional_ranks_name_active"
        `)
    await queryRunner.query(`
            ALTER TABLE "functional_ranks"
            ADD CONSTRAINT "FK_d53b972f4ae7b6883b145078587" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION
        `)
    await queryRunner.query(`
            ALTER TABLE "lecturers"
            ADD CONSTRAINT "FK_a0067ffa1eea8621058eb03cc32" FOREIGN KEY ("functional_rank_id") REFERENCES "functional_ranks"("id") ON DELETE RESTRICT ON UPDATE NO ACTION
        `)
  }
}
