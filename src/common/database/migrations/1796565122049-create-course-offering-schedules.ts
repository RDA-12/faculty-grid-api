import type { MigrationInterface, QueryRunner } from 'typeorm'

export class CreateCourseOfferingSchedules1796565122049 implements MigrationInterface {
  name = 'CreateCourseOfferingSchedules1796565122049'

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            CREATE TABLE "course_offering_schedules" (
                "id" character varying NOT NULL,
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "deleted_at" TIMESTAMP WITH TIME ZONE,
                "created_by" character varying NOT NULL,
                "course_offering_id" character varying NOT NULL,
                "week_number" integer NOT NULL,
                "date" date NOT NULL,
                "start_time" TIME NOT NULL,
                "end_time" TIME NOT NULL,
                "lecturer_id" character varying NOT NULL,
                "room_id" character varying,
                CONSTRAINT "PK_1c45e22a478bc064968e1fa2024" PRIMARY KEY ("id")
            )
        `)
    await queryRunner.query(`
            CREATE INDEX "IDX_course_offering_schedules_date_lecturer" ON "course_offering_schedules" ("date", "lecturer_id")
        `)
    await queryRunner.query(`
            CREATE INDEX "IDX_course_offering_schedules_date_room" ON "course_offering_schedules" ("date", "room_id")
        `)
    await queryRunner.query(`
            CREATE UNIQUE INDEX "UQ_course_offering_schedules_offering_week_active" ON "course_offering_schedules" ("course_offering_id", "week_number")
            WHERE "deleted_at" IS NULL
        `)
    await queryRunner.query(`
            ALTER TABLE "course_offering_schedules"
            ADD CONSTRAINT "FK_43c9d6e485cfb45809b0f8f9c17" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION
        `)
    await queryRunner.query(`
            ALTER TABLE "course_offering_schedules"
            ADD CONSTRAINT "FK_345485e9d5748dab33955c5d553" FOREIGN KEY ("course_offering_id") REFERENCES "course_offerings"("id") ON DELETE RESTRICT ON UPDATE NO ACTION
        `)
    await queryRunner.query(`
            ALTER TABLE "course_offering_schedules"
            ADD CONSTRAINT "FK_085d6473d873ac9da221982d427" FOREIGN KEY ("lecturer_id") REFERENCES "lecturers"("id") ON DELETE RESTRICT ON UPDATE NO ACTION
        `)
    await queryRunner.query(`
            ALTER TABLE "course_offering_schedules"
            ADD CONSTRAINT "FK_44b63ffda93330a87a485f6fe79" FOREIGN KEY ("room_id") REFERENCES "rooms"("id") ON DELETE RESTRICT ON UPDATE NO ACTION
        `)
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE "course_offering_schedules" DROP CONSTRAINT "FK_44b63ffda93330a87a485f6fe79"
        `)
    await queryRunner.query(`
            ALTER TABLE "course_offering_schedules" DROP CONSTRAINT "FK_085d6473d873ac9da221982d427"
        `)
    await queryRunner.query(`
            ALTER TABLE "course_offering_schedules" DROP CONSTRAINT "FK_345485e9d5748dab33955c5d553"
        `)
    await queryRunner.query(`
            ALTER TABLE "course_offering_schedules" DROP CONSTRAINT "FK_43c9d6e485cfb45809b0f8f9c17"
        `)
    await queryRunner.query(`
            DROP INDEX "public"."UQ_course_offering_schedules_offering_week_active"
        `)
    await queryRunner.query(`
            DROP INDEX "public"."IDX_course_offering_schedules_date_room"
        `)
    await queryRunner.query(`
            DROP INDEX "public"."IDX_course_offering_schedules_date_lecturer"
        `)
    await queryRunner.query(`
            DROP TABLE "course_offering_schedules"
        `)
  }
}
