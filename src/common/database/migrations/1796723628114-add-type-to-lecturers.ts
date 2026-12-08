import type { MigrationInterface, QueryRunner } from 'typeorm'

export class AddTypeToLecturers1796723628114 implements MigrationInterface {
  name = 'AddTypeToLecturers1796723628114'

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE "lecturers"
            ADD "type" text NOT NULL DEFAULT 'internal'
        `)
    await queryRunner.query(`
            ALTER TABLE "lecturers" DROP CONSTRAINT "FK_4495f00b77a40bdcd2f0ac2ac84"
        `)
    await queryRunner.query(`
            ALTER TABLE "lecturers"
            ALTER COLUMN "program_id" DROP NOT NULL
        `)
    await queryRunner.query(`
            ALTER TABLE "lecturers"
            ALTER COLUMN "employment_status" DROP NOT NULL
        `)
    await queryRunner.query(`
            ALTER TABLE "lecturers"
            ADD CONSTRAINT "CHK_lecturers_type_employment" CHECK (
                    (
                        "type" = 'internal'
                        AND "employment_status" IS NOT NULL
                    )
                    OR (
                        "type" = 'guest'
                        AND "employment_status" IS NULL
                        AND "rank_id" IS NULL
                    )
                )
        `)
    await queryRunner.query(`
            ALTER TABLE "lecturers"
            ADD CONSTRAINT "CHK_lecturers_type_program" CHECK (
                    (
                        "type" = 'internal'
                        AND "program_id" IS NOT NULL
                    )
                    OR (
                        "type" = 'guest'
                        AND "program_id" IS NULL
                    )
                )
        `)
    await queryRunner.query(`
            ALTER TABLE "lecturers"
            ADD CONSTRAINT "FK_4495f00b77a40bdcd2f0ac2ac84" FOREIGN KEY ("program_id") REFERENCES "programs"("id") ON DELETE RESTRICT ON UPDATE NO ACTION
        `)
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE "lecturers" DROP CONSTRAINT "FK_4495f00b77a40bdcd2f0ac2ac84"
        `)
    await queryRunner.query(`
            ALTER TABLE "lecturers" DROP CONSTRAINT "CHK_lecturers_type_program"
        `)
    await queryRunner.query(`
            ALTER TABLE "lecturers" DROP CONSTRAINT "CHK_lecturers_type_employment"
        `)
    await queryRunner.query(`
            ALTER TABLE "lecturers"
            ALTER COLUMN "employment_status"
            SET NOT NULL
        `)
    await queryRunner.query(`
            ALTER TABLE "lecturers"
            ALTER COLUMN "program_id"
            SET NOT NULL
        `)
    await queryRunner.query(`
            ALTER TABLE "lecturers"
            ADD CONSTRAINT "FK_4495f00b77a40bdcd2f0ac2ac84" FOREIGN KEY ("program_id") REFERENCES "programs"("id") ON DELETE RESTRICT ON UPDATE NO ACTION
        `)
    await queryRunner.query(`
            ALTER TABLE "lecturers" DROP COLUMN "type"
        `)
  }
}
