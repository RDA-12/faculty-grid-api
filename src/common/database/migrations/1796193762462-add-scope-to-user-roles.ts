import type { MigrationInterface, QueryRunner } from 'typeorm'

export class AddScopeToUserRoles1796193762462 implements MigrationInterface {
  name = 'AddScopeToUserRoles1796193762462'

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE "user_roles" DROP CONSTRAINT "UQ_09d115a69b6014d324d592f9c42"
        `)
    await queryRunner.query(`
            ALTER TABLE "user_roles"
            ADD "faculty_id" character varying
        `)
    await queryRunner.query(`
            ALTER TABLE "user_roles"
            ADD "program_id" character varying
        `)
    await queryRunner.query(`
            CREATE UNIQUE INDEX "UQ_user_roles_user_role_active" ON "user_roles" ("user_id", "role")
            WHERE "deleted_at" IS NULL
        `)
    await queryRunner.query(`
            ALTER TABLE "user_roles"
            ADD CONSTRAINT "FK_46ef767e6e0d69f8fe1db833812" FOREIGN KEY ("faculty_id") REFERENCES "faculties"("id") ON DELETE RESTRICT ON UPDATE NO ACTION
        `)
    await queryRunner.query(`
            ALTER TABLE "user_roles"
            ADD CONSTRAINT "FK_ff9b0c8b908ee7367e4a909a1e4" FOREIGN KEY ("program_id") REFERENCES "programs"("id") ON DELETE RESTRICT ON UPDATE NO ACTION
        `)
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE "user_roles" DROP CONSTRAINT "FK_ff9b0c8b908ee7367e4a909a1e4"
        `)
    await queryRunner.query(`
            ALTER TABLE "user_roles" DROP CONSTRAINT "FK_46ef767e6e0d69f8fe1db833812"
        `)
    await queryRunner.query(`
            DROP INDEX "public"."UQ_user_roles_user_role_active"
        `)
    await queryRunner.query(`
            ALTER TABLE "user_roles" DROP COLUMN "program_id"
        `)
    await queryRunner.query(`
            ALTER TABLE "user_roles" DROP COLUMN "faculty_id"
        `)
    await queryRunner.query(`
            ALTER TABLE "user_roles"
            ADD CONSTRAINT "UQ_09d115a69b6014d324d592f9c42" UNIQUE ("user_id", "role")
        `)
  }
}
