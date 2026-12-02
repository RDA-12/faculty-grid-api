import type { MigrationInterface, QueryRunner } from 'typeorm'

export class RemoveRoomIdFromCourseOfferings1796185950292 implements MigrationInterface {
  name = 'RemoveRoomIdFromCourseOfferings1796185950292'

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE "course_offerings" DROP CONSTRAINT "FK_3e2b59138d242492b2a3c928411"
        `)
    await queryRunner.query(`
            ALTER TABLE "course_offerings" DROP COLUMN "room_id"
        `)
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE "course_offerings"
            ADD "room_id" character varying NOT NULL
        `)
    await queryRunner.query(`
            ALTER TABLE "course_offerings"
            ADD CONSTRAINT "FK_3e2b59138d242492b2a3c928411" FOREIGN KEY ("room_id") REFERENCES "rooms"("id") ON DELETE RESTRICT ON UPDATE NO ACTION
        `)
  }
}
