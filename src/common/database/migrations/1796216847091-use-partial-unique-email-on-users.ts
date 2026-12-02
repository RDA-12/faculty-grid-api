import type { MigrationInterface, QueryRunner } from 'typeorm'

export class UsePartialUniqueEmailOnUsers1796216847091 implements MigrationInterface {
  name = 'UsePartialUniqueEmailOnUsers1796216847091'

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE "users" DROP CONSTRAINT "UQ_users_email"
        `)
    await queryRunner.query(`
            CREATE UNIQUE INDEX "UQ_users_email_active" ON "users" ("email")
            WHERE "deleted_at" IS NULL
        `)
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            DROP INDEX "public"."UQ_users_email_active"
        `)
    await queryRunner.query(`
            ALTER TABLE "users"
            ADD CONSTRAINT "UQ_users_email" UNIQUE ("email")
        `)
  }
}
