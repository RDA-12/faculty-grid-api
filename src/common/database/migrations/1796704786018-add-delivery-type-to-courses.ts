import type { MigrationInterface, QueryRunner } from 'typeorm'

export class AddDeliveryTypeToCourses1796704786018 implements MigrationInterface {
  name = 'AddDeliveryTypeToCourses1796704786018'

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE "courses"
            ADD "delivery_type" text
        `)
    await queryRunner.query(`
            UPDATE "courses"
            SET "delivery_type" = 'theory'
            WHERE "delivery_type" IS NULL
        `)
    await queryRunner.query(`
            ALTER TABLE "courses"
            ALTER COLUMN "delivery_type" SET NOT NULL
        `)
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE "courses" DROP COLUMN "delivery_type"
        `)
  }
}
