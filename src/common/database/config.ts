import { AcademicYearDBEntity } from './entities/academic-year.entity.js'
import { BuildingDBEntity } from './entities/building.entity.js'
import { CohortDBEntity } from './entities/cohort.entity.js'
import { CourseOfferingDBEntity } from './entities/course-offering.entity.js'
import { CourseOfferingScheduleDBEntity } from './entities/course-offering-schedule.entity.js'
import { CourseDBEntity } from './entities/course.entity.js'
import { FacultyDBEntity } from './entities/faculty.entity.js'
import { FunctionalTitleDBEntity } from './entities/functional-title.entity.js'
import { LecturerDBEntity } from './entities/lecturer.entity.js'
import { LecturerTitleDBEntity } from './entities/lecturer-title.entity.js'
import { ProgramDBEntity } from './entities/program.entity.js'
import { RankDBEntity } from './entities/rank.entity.js'
import { RefreshTokenDBEntity } from './entities/refresh-token.entity.js'
import { RoomDBEntity } from './entities/room.entity.js'
import { StaffDBEntity } from './entities/staff.entity.js'
import { TermDBEntity } from './entities/term.entity.js'
import { TitleDBEntity } from './entities/title.entity.js'
import { UserCredentialDBEntity } from './entities/user-credential.entity.js'
import { UserRoleDBEntity } from './entities/user-role.entity.js'
import { UserDBEntity } from './entities/user.entity.js'
import { DataSource } from 'typeorm'
import type { PostgresDataSourceOptions } from 'typeorm/driver/postgres/PostgresDataSourceOptions.js'

export const typeOrmConfig: PostgresDataSourceOptions = {
  type: 'postgres',
  host: 'localhost',
  port: 5432,
  username: 'postgres',
  password: 'test1234',
  database: 'faculty-grid-db',
  entities: [
    UserDBEntity,
    RefreshTokenDBEntity,
    UserCredentialDBEntity,
    UserRoleDBEntity,
    FacultyDBEntity,
    ProgramDBEntity,
    TitleDBEntity,
    RankDBEntity,
    FunctionalTitleDBEntity,
    LecturerDBEntity,
    LecturerTitleDBEntity,
    CourseDBEntity,
    AcademicYearDBEntity,
    TermDBEntity,
    BuildingDBEntity,
    RoomDBEntity,
    CohortDBEntity,
    CourseOfferingDBEntity,
    CourseOfferingScheduleDBEntity,
    StaffDBEntity,
  ],
  synchronize: false,
  migrations: [import.meta.dirname + '/migrations/**/*{.js,.ts}'],
  migrationsRun: false,
  migrationsTableName: 'migrations',
  migrationsTransactionMode: 'all',
}

export const typeOrmDatasource = new DataSource(typeOrmConfig)
