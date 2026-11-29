import type { MigrationInterface, QueryRunner } from 'typeorm'

export class CourseOfferingsTableCreation1795938499786 implements MigrationInterface {
  name = 'CourseOfferingsTableCreation1795938499786'

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            CREATE TABLE "course_offerings" (
                "id" character varying NOT NULL,
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "deleted_at" TIMESTAMP WITH TIME ZONE,
                "created_by" character varying NOT NULL,
                "term_id" character varying NOT NULL,
                "course_id" character varying NOT NULL,
                "room_id" character varying NOT NULL,
                "name" character varying NOT NULL,
                CONSTRAINT "PK_f174de9e3b3a04f05870a8684c8" PRIMARY KEY ("id")
            )
        `)
    await queryRunner.query(`
            CREATE UNIQUE INDEX "UQ_course_offerings_term_course_name_active" ON "course_offerings" ("term_id", "course_id", "name")
            WHERE "deleted_at" IS NULL
        `)
    await queryRunner.query(`
            ALTER TABLE "course_offerings"
            ADD CONSTRAINT "FK_f13b8aeaebbd0c2a3f2609e1660" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION
        `)
    await queryRunner.query(`
            ALTER TABLE "course_offerings"
            ADD CONSTRAINT "FK_aaa13b03f561195516ed1de48ff" FOREIGN KEY ("term_id") REFERENCES "terms"("id") ON DELETE RESTRICT ON UPDATE NO ACTION
        `)
    await queryRunner.query(`
            ALTER TABLE "course_offerings"
            ADD CONSTRAINT "FK_5ca47a581abe53d9bbc6b420426" FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON DELETE RESTRICT ON UPDATE NO ACTION
        `)
    await queryRunner.query(`
            ALTER TABLE "course_offerings"
            ADD CONSTRAINT "FK_3e2b59138d242492b2a3c928411" FOREIGN KEY ("room_id") REFERENCES "rooms"("id") ON DELETE RESTRICT ON UPDATE NO ACTION
        `)
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE "course_offerings" DROP CONSTRAINT "FK_3e2b59138d242492b2a3c928411"
        `)
    await queryRunner.query(`
            ALTER TABLE "course_offerings" DROP CONSTRAINT "FK_5ca47a581abe53d9bbc6b420426"
        `)
    await queryRunner.query(`
            ALTER TABLE "course_offerings" DROP CONSTRAINT "FK_aaa13b03f561195516ed1de48ff"
        `)
    await queryRunner.query(`
            ALTER TABLE "course_offerings" DROP CONSTRAINT "FK_f13b8aeaebbd0c2a3f2609e1660"
        `)
    await queryRunner.query(`
            DROP INDEX "public"."UQ_course_offerings_term_course_name_active"
        `)
    await queryRunner.query(`
            DROP TABLE "course_offerings"
        `)
  }
}
