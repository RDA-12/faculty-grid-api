import type { MigrationInterface, QueryRunner } from 'typeorm'

export class CreateStaffTable1796716686250 implements MigrationInterface {
  name = 'CreateStaffTable1796716686250'

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            CREATE TABLE "staff" (
                "id" character varying NOT NULL,
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "deleted_at" TIMESTAMP WITH TIME ZONE,
                "created_by" character varying NOT NULL,
                "name" character varying NOT NULL,
                "display_name" character varying NOT NULL,
                "faculty_id" character varying,
                "program_id" character varying,
                "employment_status" text NOT NULL,
                "rank_id" character varying,
                "functional_title_id" character varying,
                "academic_degree" text NOT NULL,
                CONSTRAINT "PK_e4ee98bb552756c180aec1e854a" PRIMARY KEY ("id")
            )
        `)
    await queryRunner.query(`
            ALTER TABLE "staff"
            ADD CONSTRAINT "FK_64220ee96e1ddd59f77a6f0139f" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION
        `)
    await queryRunner.query(`
            ALTER TABLE "staff"
            ADD CONSTRAINT "FK_8f9e88590b0ee3a5d9d6579554f" FOREIGN KEY ("faculty_id") REFERENCES "faculties"("id") ON DELETE RESTRICT ON UPDATE NO ACTION
        `)
    await queryRunner.query(`
            ALTER TABLE "staff"
            ADD CONSTRAINT "FK_98d42585ccb189631ed8987d5a5" FOREIGN KEY ("program_id") REFERENCES "programs"("id") ON DELETE RESTRICT ON UPDATE NO ACTION
        `)
    await queryRunner.query(`
            ALTER TABLE "staff"
            ADD CONSTRAINT "FK_ac98bc9b2043d47553b8cd0858d" FOREIGN KEY ("rank_id") REFERENCES "ranks"("id") ON DELETE RESTRICT ON UPDATE NO ACTION
        `)
    await queryRunner.query(`
            ALTER TABLE "staff"
            ADD CONSTRAINT "FK_72bece4c0657bc04ce943dbf6bf" FOREIGN KEY ("functional_title_id") REFERENCES "functional_titles"("id") ON DELETE RESTRICT ON UPDATE NO ACTION
        `)
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE "staff" DROP CONSTRAINT "FK_72bece4c0657bc04ce943dbf6bf"
        `)
    await queryRunner.query(`
            ALTER TABLE "staff" DROP CONSTRAINT "FK_ac98bc9b2043d47553b8cd0858d"
        `)
    await queryRunner.query(`
            ALTER TABLE "staff" DROP CONSTRAINT "FK_98d42585ccb189631ed8987d5a5"
        `)
    await queryRunner.query(`
            ALTER TABLE "staff" DROP CONSTRAINT "FK_8f9e88590b0ee3a5d9d6579554f"
        `)
    await queryRunner.query(`
            ALTER TABLE "staff" DROP CONSTRAINT "FK_64220ee96e1ddd59f77a6f0139f"
        `)
    await queryRunner.query(`
            DROP TABLE "staff"
        `)
  }
}
