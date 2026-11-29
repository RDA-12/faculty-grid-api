import type { MigrationInterface, QueryRunner } from 'typeorm'

export class AddShortNameToRanks1795957099170 implements MigrationInterface {
  name = 'AddShortNameToRanks1795957099170'

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE "ranks"
            ADD "short_name" character varying
        `)
    await queryRunner.query(`
            UPDATE "ranks"
            SET "short_name" = "name"
            WHERE "short_name" IS NULL
        `)
    await queryRunner.query(`
            ALTER TABLE "ranks"
            ALTER COLUMN "short_name" SET NOT NULL
        `)
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE "ranks" DROP COLUMN "short_name"
        `)
  }
}
