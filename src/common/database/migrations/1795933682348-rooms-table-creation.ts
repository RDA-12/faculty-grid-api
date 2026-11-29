import type { MigrationInterface, QueryRunner } from 'typeorm'

export class RoomsTableCreation1795933682348 implements MigrationInterface {
  name = 'RoomsTableCreation1795933682348'

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            CREATE TABLE "rooms" (
                "id" character varying NOT NULL,
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "deleted_at" TIMESTAMP WITH TIME ZONE,
                "created_by" character varying NOT NULL,
                "building_id" character varying NOT NULL,
                "name" character varying NOT NULL,
                "type" text NOT NULL,
                CONSTRAINT "PK_0368a2d7c215f2d0458a54933f2" PRIMARY KEY ("id")
            )
        `)
    await queryRunner.query(`
            CREATE UNIQUE INDEX "UQ_rooms_building_name_active" ON "rooms" ("building_id", "name")
            WHERE "deleted_at" IS NULL
        `)
    await queryRunner.query(`
            ALTER TABLE "rooms"
            ADD CONSTRAINT "FK_4504c6b1b0ed64d82ab24597924" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION
        `)
    await queryRunner.query(`
            ALTER TABLE "rooms"
            ADD CONSTRAINT "FK_0bc4b2db31e5f4a2f03c88f19d5" FOREIGN KEY ("building_id") REFERENCES "buildings"("id") ON DELETE RESTRICT ON UPDATE NO ACTION
        `)
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE "rooms" DROP CONSTRAINT "FK_0bc4b2db31e5f4a2f03c88f19d5"
        `)
    await queryRunner.query(`
            ALTER TABLE "rooms" DROP CONSTRAINT "FK_4504c6b1b0ed64d82ab24597924"
        `)
    await queryRunner.query(`
            DROP INDEX "public"."UQ_rooms_building_name_active"
        `)
    await queryRunner.query(`
            DROP TABLE "rooms"
        `)
  }
}
