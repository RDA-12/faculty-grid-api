import request from 'supertest'
import { INestApplication } from '@nestjs/common'
import { Test } from '@nestjs/testing'
import {
  createTestingApp,
  excpectResponseInvalidAuth,
  excpectResponseMissingAuth,
} from '../helper.js'
import { AppModule } from '../../src/app.module.js'
import { DatabaseModule } from '../../src/common/database/database.module.js'
import { TestDatabaseModule } from '../common/database/test-database.js'
import {
  createUserMock,
  USER_EMAIL,
  USER_PASSWORD,
} from '../common/mock/db-mock-data.js'
import { User } from '../../src/user/entities/user.entity.js'
import { DataSource } from 'typeorm'
import { PasswordHasher } from '@nestjs/authentication'
import { FacultyDBEntity } from '../../src/common/database/entities/faculty.entity.js'
import { ProgramDBEntity } from '../../src/common/database/entities/program.entity.js'
import { ProgramDegreeLevel } from '../../src/organization/entities/program.entity.js'
import { UserDBEntity } from '../../src/common/database/entities/user.entity.js'
import { UserCredentialDBEntity } from '../../src/common/database/entities/user-credential.entity.js'
import { UserRoleDBEntity } from '../../src/common/database/entities/user-role.entity.js'
import { Role } from '../../src/authz/entities/role.entity.js'

describe('User', () => {
  let user: User
  let app: INestApplication
  let faculty1: FacultyDBEntity
  let faculty2: FacultyDBEntity
  let program1: ProgramDBEntity
  let program2: ProgramDBEntity
  let programInFac2: ProgramDBEntity
  let multiRoleUser: UserDBEntity
  let programAdminUser: UserDBEntity
  const nonAdminPassword = 'password1234'

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideModule(DatabaseModule)
      .useModule(TestDatabaseModule)
      .compile()

    user = await createUserMock(moduleRef)

    const dataSource = moduleRef.get(DataSource)
    const passwordHasher = moduleRef.get(PasswordHasher)
    const hashed = await passwordHasher.hash(nonAdminPassword)

    const fac1 = new FacultyDBEntity()
    fac1.name = 'Fakultas Teknik'
    fac1.createdBy = user.id
    faculty1 = await dataSource.manager.save(fac1)

    const fac2 = new FacultyDBEntity()
    fac2.name = 'Fakultas Ekonomi'
    fac2.createdBy = user.id
    faculty2 = await dataSource.manager.save(fac2)

    program1 = await dataSource.manager.save(
      new ProgramDBEntity({
        name: 'Teknik Informatika',
        degreeLevel: ProgramDegreeLevel.bachelor,
        facultyId: faculty1.id,
        createdBy: user.id,
      }),
    )
    program2 = await dataSource.manager.save(
      new ProgramDBEntity({
        name: 'Sistem Informasi',
        degreeLevel: ProgramDegreeLevel.bachelor,
        facultyId: faculty1.id,
        createdBy: user.id,
      }),
    )
    programInFac2 = await dataSource.manager.save(
      new ProgramDBEntity({
        name: 'Manajemen',
        degreeLevel: ProgramDegreeLevel.bachelor,
        facultyId: faculty2.id,
        createdBy: user.id,
      }),
    )

    const u2 = new UserDBEntity()
    u2.name = 'Budi Santoso'
    u2.email = 'budi@university.ac.id'
    u2.createdAt = new Date('2026-01-02T00:00:00.000Z')
    multiRoleUser = await dataSource.manager.save(u2)
    const u2Creds = new UserCredentialDBEntity()
    u2Creds.user = multiRoleUser
    u2Creds.hashedPassword = hashed
    await dataSource.manager.save(u2Creds)
    await dataSource.manager.save(UserRoleDBEntity, [
      {
        id: 'e2e-ur-1',
        userId: multiRoleUser.id,
        role: Role.adminFaculty,
        facultyId: faculty1.id,
      },
      {
        id: 'e2e-ur-2',
        userId: multiRoleUser.id,
        role: Role.adminProgram,
        programId: program1.id,
      },
    ])

    const u3 = new UserDBEntity()
    u3.name = 'Siti Aminah'
    u3.email = 'siti@university.ac.id'
    u3.createdAt = new Date('2026-01-03T00:00:00.000Z')
    programAdminUser = await dataSource.manager.save(u3)
    const u3Creds = new UserCredentialDBEntity()
    u3Creds.user = programAdminUser
    u3Creds.hashedPassword = hashed
    await dataSource.manager.save(u3Creds)
    await dataSource.manager.save(UserRoleDBEntity, {
      id: 'e2e-ur-3',
      userId: programAdminUser.id,
      role: Role.adminProgram,
      programId: program2.id,
    })

    app = createTestingApp(moduleRef)
    await app.init()
  })

  afterAll(async () => {
    await app.close()
  })

  describe('/GET users', () => {
    let accessToken: string
    let nonAdminAccessToken: string

    beforeEach(async () => {
      const result = await request(app.getHttpServer())
        .post('/auth/login')
        .send({
          email: USER_EMAIL,
          password: USER_PASSWORD,
        })
      accessToken = result.body.data.accessToken

      const nonAdminResult = await request(app.getHttpServer())
        .post('/auth/login')
        .send({
          email: programAdminUser.email,
          password: nonAdminPassword,
        })
      nonAdminAccessToken = nonAdminResult.body.data.accessToken
    })

    it('should return 401 when auth header is missing', async () => {
      const response = await request(app.getHttpServer()).get('/users').send()

      excpectResponseMissingAuth(response)
    })

    it('should return 401 when auth header is invalid', async () => {
      const response = await request(app.getHttpServer())
        .get('/users')
        .set('Authorization', 'Bearer lol')
        .send()

      excpectResponseInvalidAuth(response)
    })

    it('should return 200 with paginated users and roles for any authenticated user', async () => {
      const response = await request(app.getHttpServer())
        .get('/users')
        .set('Authorization', `Bearer ${nonAdminAccessToken}`)
        .send()

      expect(response.statusCode).toBe(200)
      expect(response.body).toMatchObject({
        status: 200,
        pagination: {
          page: 1,
          pageSize: 10,
          total: 3,
        },
      })
      expect(response.body.data).toHaveLength(3)
      const budi = response.body.data.find(
        (it: { id: string }) => it.id === multiRoleUser.id,
      )
      expect(budi).toMatchObject({
        id: multiRoleUser.id,
        name: multiRoleUser.name,
        email: multiRoleUser.email,
      })
      expect(budi.roles).toEqual(
        expect.arrayContaining([
          { role: Role.adminFaculty, facultyId: faculty1.id, programId: null },
          { role: Role.adminProgram, facultyId: null, programId: program1.id },
        ]),
      )
    })

    it('should support pagination query params', async () => {
      const response = await request(app.getHttpServer())
        .get('/users?page=2&pageSize=2')
        .set('Authorization', `Bearer ${accessToken}`)
        .send()

      expect(response.statusCode).toBe(200)
      expect(response.body.pagination).toStrictEqual({
        page: 2,
        pageSize: 2,
        total: 3,
      })
      expect(response.body.data).toHaveLength(1)
    })

    it('should filter by search, role, facultyId, and programId', async () => {
      const searchRes = await request(app.getHttpServer())
        .get('/users?search=Budi')
        .set('Authorization', `Bearer ${accessToken}`)
        .send()
      expect(searchRes.statusCode).toBe(200)
      expect(searchRes.body.data).toHaveLength(1)
      expect(searchRes.body.data[0].id).toBe(multiRoleUser.id)

      const roleRes = await request(app.getHttpServer())
        .get(`/users?role=${Role.adminProgram}`)
        .set('Authorization', `Bearer ${accessToken}`)
        .send()
      expect(roleRes.statusCode).toBe(200)
      expect(roleRes.body.pagination.total).toBe(2)
      const matchedBudi = roleRes.body.data.find(
        (it: { id: string }) => it.id === multiRoleUser.id,
      )
      expect(matchedBudi.roles).toHaveLength(2)

      const facultyRes = await request(app.getHttpServer())
        .get(`/users?facultyId=${faculty1.id}`)
        .set('Authorization', `Bearer ${accessToken}`)
        .send()
      expect(facultyRes.statusCode).toBe(200)
      expect(facultyRes.body.data).toHaveLength(1)
      expect(facultyRes.body.data[0].id).toBe(multiRoleUser.id)

      const programRes = await request(app.getHttpServer())
        .get(`/users?programId=${program2.id}`)
        .set('Authorization', `Bearer ${accessToken}`)
        .send()
      expect(programRes.statusCode).toBe(200)
      expect(programRes.body.data).toHaveLength(1)
      expect(programRes.body.data[0].id).toBe(programAdminUser.id)
    })

    it('should return 422 when role query param is invalid', async () => {
      const response = await request(app.getHttpServer())
        .get('/users?role=invalid-role')
        .set('Authorization', `Bearer ${accessToken}`)
        .send()

      expect(response.statusCode).toBe(422)
      expect(response.body.errors).toMatchObject([{ property: 'role' }])
    })
  })

  describe('/GET users/me', () => {
    let accessToken: string

    beforeEach(async () => {
      const result = await request(app.getHttpServer())
        .post('/auth/login')
        .send({
          email: USER_EMAIL,
          password: USER_PASSWORD,
        })
      accessToken = result.body.data.accessToken
    })

    it('should return 401 when auth header is missing', async () => {
      const response = await request(app.getHttpServer())
        .get('/users/me')
        .send()

      excpectResponseMissingAuth(response)
    })

    it('should return 401 when auth header is invalid', async () => {
      const response = await request(app.getHttpServer())
        .get('/users/me')
        .set('Authorization', 'Bearer lol')
        .send()

      excpectResponseInvalidAuth(response)
    })

    it('should return 200 with correct user and roles', async () => {
      const response = await request(app.getHttpServer())
        .get('/users/me')
        .set('Authorization', `Bearer ${accessToken}`)
        .send()

      expect(response.statusCode).toBe(200)
      expect(response.body).toStrictEqual({
        status: 200,
        data: {
          id: user.id,
          name: user.name,
          email: user.email,
          roles: [
            {
              role: Role.admin,
              facultyId: null,
              programId: null,
            },
          ],
        },
      })
    })

    it('should return 200 with all scoped roles matching GET /users shape', async () => {
      const loginResult = await request(app.getHttpServer())
        .post('/auth/login')
        .send({
          email: multiRoleUser.email,
          password: nonAdminPassword,
        })
      const multiRoleToken = loginResult.body.data.accessToken

      const response = await request(app.getHttpServer())
        .get('/users/me')
        .set('Authorization', `Bearer ${multiRoleToken}`)
        .send()

      expect(response.statusCode).toBe(200)
      expect(response.body).toMatchObject({
        status: 200,
        data: {
          id: multiRoleUser.id,
          name: multiRoleUser.name,
          email: multiRoleUser.email,
        },
      })
      expect(response.body.data.roles).toHaveLength(2)
      expect(response.body.data.roles).toEqual(
        expect.arrayContaining([
          { role: Role.adminFaculty, facultyId: faculty1.id, programId: null },
          { role: Role.adminProgram, facultyId: null, programId: program1.id },
        ]),
      )
    })
  })

  describe('/DELETE users/:id', () => {
    let accessToken: string
    let nonAdminAccessToken: string

    beforeEach(async () => {
      const result = await request(app.getHttpServer())
        .post('/auth/login')
        .send({
          email: USER_EMAIL,
          password: USER_PASSWORD,
        })
      accessToken = result.body.data.accessToken

      const nonAdminResult = await request(app.getHttpServer())
        .post('/auth/login')
        .send({
          email: programAdminUser.email,
          password: nonAdminPassword,
        })
      nonAdminAccessToken = nonAdminResult.body.data.accessToken
    })

    it('should return 401 when auth header is missing', async () => {
      const response = await request(app.getHttpServer())
        .delete(`/users/${programAdminUser.id}`)
        .send()

      excpectResponseMissingAuth(response)
    })

    it('should return 401 when auth header is invalid', async () => {
      const response = await request(app.getHttpServer())
        .delete(`/users/${programAdminUser.id}`)
        .set('Authorization', 'Bearer invalid')
        .send()

      excpectResponseInvalidAuth(response)
    })

    it('should return 403 when user is not global admin', async () => {
      const response = await request(app.getHttpServer())
        .delete(`/users/${multiRoleUser.id}`)
        .set('Authorization', `Bearer ${nonAdminAccessToken}`)
        .send()

      expect(response.statusCode).toBe(403)
    })

    it('should return 409 when admin tries to delete own account', async () => {
      const response = await request(app.getHttpServer())
        .delete(`/users/${user.id}`)
        .set('Authorization', `Bearer ${accessToken}`)
        .send()

      expect(response.statusCode).toBe(409)
      expect(response.body).toStrictEqual({
        status: 409,
        title: 'Konflik data',
        detail: 'Tidak dapat menghapus akun sendiri.',
      })
    })

    it('should soft-delete user, revoke tokens, hide from list, and allow email reuse', async () => {
      const victimEmail = 'victim@university.ac.id'
      const victimPassword = 'password1234'

      const createRes = await request(app.getHttpServer())
        .post('/auth/register')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          name: 'Victim User',
          email: victimEmail,
          password: victimPassword,
          roles: [{ role: Role.adminProgram, programId: program1.id }],
        })
      expect(createRes.statusCode).toBe(201)
      const victimId = createRes.body.data.id as string

      const victimLogin = await request(app.getHttpServer())
        .post('/auth/login')
        .send({
          email: victimEmail,
          password: victimPassword,
        })
      expect(victimLogin.statusCode).toBe(200)
      const victimAccessToken = victimLogin.body.data.accessToken as string
      const victimRefreshToken = victimLogin.body.data.refreshToken as string

      const deleteRes = await request(app.getHttpServer())
        .delete(`/users/${victimId}`)
        .set('Authorization', `Bearer ${accessToken}`)
        .send()
      expect(deleteRes.statusCode).toBe(204)

      const meAfterDelete = await request(app.getHttpServer())
        .get('/users/me')
        .set('Authorization', `Bearer ${victimAccessToken}`)
        .send()
      expect(meAfterDelete.statusCode).toBe(401)

      const refreshAfterDelete = await request(app.getHttpServer())
        .post('/auth/refresh')
        .send({ refreshToken: victimRefreshToken })
      expect(refreshAfterDelete.statusCode).toBe(401)

      const loginAfterDelete = await request(app.getHttpServer())
        .post('/auth/login')
        .send({
          email: victimEmail,
          password: victimPassword,
        })
      expect(loginAfterDelete.statusCode).toBe(401)

      const listAfterDelete = await request(app.getHttpServer())
        .get(`/users?search=${victimEmail}`)
        .set('Authorization', `Bearer ${accessToken}`)
        .send()
      expect(listAfterDelete.statusCode).toBe(200)
      expect(listAfterDelete.body.data).toStrictEqual([])

      const reuseRes = await request(app.getHttpServer())
        .post('/auth/register')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          name: 'Victim Reborn',
          email: victimEmail,
          password: victimPassword,
          roles: [{ role: Role.adminProgram, programId: program2.id }],
        })
      expect(reuseRes.statusCode).toBe(201)
    })

    it('should return 204 idempotently when user does not exist', async () => {
      const response = await request(app.getHttpServer())
        .delete('/users/non-existent-id')
        .set('Authorization', `Bearer ${accessToken}`)
        .send()

      expect(response.statusCode).toBe(204)
    })

    describe('scoped admin-faculty', () => {
      let facActorId: string
      let facActorToken: string
      let peerFacId: string
      let otherFacProgId: string
      let inFacProgId: string

      beforeAll(async () => {
        const adminLogin = await request(app.getHttpServer())
          .post('/auth/login')
          .send({ email: USER_EMAIL, password: USER_PASSWORD })
        const adminToken = adminLogin.body.data.accessToken as string

        const facActorEmail = 'del-fac-actor@university.ac.id'
        const facActorRes = await request(app.getHttpServer())
          .post('/auth/register')
          .set('Authorization', `Bearer ${adminToken}`)
          .send({
            name: 'Delete Fac Actor',
            email: facActorEmail,
            password: 'password1234',
            roles: [{ role: Role.adminFaculty, facultyId: faculty1.id }],
          })
        expect(facActorRes.statusCode).toBe(201)
        facActorId = facActorRes.body.data.id as string

        const facActorLogin = await request(app.getHttpServer())
          .post('/auth/login')
          .send({ email: facActorEmail, password: 'password1234' })
        facActorToken = facActorLogin.body.data.accessToken as string

        const peerFacRes = await request(app.getHttpServer())
          .post('/auth/register')
          .set('Authorization', `Bearer ${adminToken}`)
          .send({
            name: 'Peer Fac',
            email: 'del-peer-fac@university.ac.id',
            password: 'password1234',
            roles: [{ role: Role.adminFaculty, facultyId: faculty1.id }],
          })
        peerFacId = peerFacRes.body.data.id as string

        const otherFacProgRes = await request(app.getHttpServer())
          .post('/auth/register')
          .set('Authorization', `Bearer ${adminToken}`)
          .send({
            name: 'Other Fac Prog',
            email: 'del-other-fac-prog@university.ac.id',
            password: 'password1234',
            roles: [{ role: Role.adminProgram, programId: programInFac2.id }],
          })
        otherFacProgId = otherFacProgRes.body.data.id as string

        const inFacProgRes = await request(app.getHttpServer())
          .post('/auth/register')
          .set('Authorization', `Bearer ${adminToken}`)
          .send({
            name: 'In Fac Prog',
            email: 'del-in-fac-prog@university.ac.id',
            password: 'password1234',
            roles: [{ role: Role.adminProgram, programId: program1.id }],
          })
        inFacProgId = inFacProgRes.body.data.id as string
      })

      it('should return 409 on self and 403 on admin, peer admin-faculty, multi-role, or out-of-faculty targets', async () => {
        const selfRes = await request(app.getHttpServer())
          .delete(`/users/${facActorId}`)
          .set('Authorization', `Bearer ${facActorToken}`)
        expect(selfRes.statusCode).toBe(409)

        const adminRes = await request(app.getHttpServer())
          .delete(`/users/${user.id}`)
          .set('Authorization', `Bearer ${facActorToken}`)
        expect(adminRes.statusCode).toBe(403)

        const peerRes = await request(app.getHttpServer())
          .delete(`/users/${peerFacId}`)
          .set('Authorization', `Bearer ${facActorToken}`)
        expect(peerRes.statusCode).toBe(403)

        const multiRes = await request(app.getHttpServer())
          .delete(`/users/${multiRoleUser.id}`)
          .set('Authorization', `Bearer ${facActorToken}`)
        expect(multiRes.statusCode).toBe(403)

        const otherProgRes = await request(app.getHttpServer())
          .delete(`/users/${otherFacProgId}`)
          .set('Authorization', `Bearer ${facActorToken}`)
        expect(otherProgRes.statusCode).toBe(403)
      })

      it('should return 204 for in-faculty admin-program users and idempotently on missing user', async () => {
        const missingRes = await request(app.getHttpServer())
          .delete('/users/non-existent-id')
          .set('Authorization', `Bearer ${facActorToken}`)
        expect(missingRes.statusCode).toBe(204)

        const deleteOkRes = await request(app.getHttpServer())
          .delete(`/users/${inFacProgId}`)
          .set('Authorization', `Bearer ${facActorToken}`)
        expect(deleteOkRes.statusCode).toBe(204)
      })
    })
  })

  describe('/PUT users/:id', () => {
    let accessToken: string
    let nonAdminAccessToken: string

    beforeEach(async () => {
      const result = await request(app.getHttpServer())
        .post('/auth/login')
        .send({
          email: USER_EMAIL,
          password: USER_PASSWORD,
        })
      accessToken = result.body.data.accessToken

      const nonAdminResult = await request(app.getHttpServer())
        .post('/auth/login')
        .send({
          email: programAdminUser.email,
          password: nonAdminPassword,
        })
      nonAdminAccessToken = nonAdminResult.body.data.accessToken
    })

    it('should return 401 when auth header is missing', async () => {
      const response = await request(app.getHttpServer())
        .put(`/users/${multiRoleUser.id}`)
        .send({
          name: 'Updated Name',
          email: 'updated@university.ac.id',
          roles: [{ role: Role.admin }],
        })

      excpectResponseMissingAuth(response)
    })

    it('should return 401 when auth header is invalid', async () => {
      const response = await request(app.getHttpServer())
        .put(`/users/${multiRoleUser.id}`)
        .set('Authorization', 'Bearer invalid')
        .send({
          name: 'Updated Name',
          email: 'updated@university.ac.id',
          roles: [{ role: Role.admin }],
        })

      excpectResponseInvalidAuth(response)
    })

    it('should return 403 when user is not global admin', async () => {
      const response = await request(app.getHttpServer())
        .put(`/users/${multiRoleUser.id}`)
        .set('Authorization', `Bearer ${nonAdminAccessToken}`)
        .send({
          name: 'Updated Name',
          email: 'updated@university.ac.id',
          roles: [{ role: Role.admin }],
        })

      expect(response.statusCode).toBe(403)
    })

    it('should return 422 when payload is invalid or role scopes are invalid', async () => {
      const invalidBodyRes = await request(app.getHttpServer())
        .put(`/users/${multiRoleUser.id}`)
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          name: '',
          email: 'not-an-email',
          roles: [],
        })
      expect(invalidBodyRes.statusCode).toBe(422)
      expect(invalidBodyRes.body.errors).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ property: 'name' }),
          expect.objectContaining({ property: 'email' }),
          expect.objectContaining({ property: 'roles' }),
        ]),
      )

      const invalidEnumRes = await request(app.getHttpServer())
        .put(`/users/${multiRoleUser.id}`)
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          name: 'Valid Name',
          email: 'valid@university.ac.id',
          roles: [{ role: 'invalid-role' }],
        })
      expect(invalidEnumRes.statusCode).toBe(422)

      const duplicateRoleRes = await request(app.getHttpServer())
        .put(`/users/${multiRoleUser.id}`)
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          name: 'Valid Name',
          email: 'valid@university.ac.id',
          roles: [
            { role: Role.adminFaculty, facultyId: faculty1.id },
            { role: Role.adminFaculty, facultyId: faculty1.id },
          ],
        })
      expect(duplicateRoleRes.statusCode).toBe(422)
      expect(duplicateRoleRes.body.errors).toMatchObject([
        { property: 'roles' },
      ])

      const invalidScopeRes = await request(app.getHttpServer())
        .put(`/users/${multiRoleUser.id}`)
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          name: 'Valid Name',
          email: 'valid@university.ac.id',
          roles: [{ role: Role.adminFaculty, programId: program1.id }],
        })
      expect(invalidScopeRes.statusCode).toBe(422)
    })

    it('should return 404 when target user, faculty, or program does not exist', async () => {
      const missingUserRes = await request(app.getHttpServer())
        .put('/users/non-existent-id')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          name: 'Valid Name',
          email: 'valid@university.ac.id',
          roles: [{ role: Role.admin }],
        })
      expect(missingUserRes.statusCode).toBe(404)

      const missingFacultyRes = await request(app.getHttpServer())
        .put(`/users/${multiRoleUser.id}`)
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          name: 'Valid Name',
          email: 'valid@university.ac.id',
          roles: [{ role: Role.adminFaculty, facultyId: 'non-existent-fac' }],
        })
      expect(missingFacultyRes.statusCode).toBe(404)

      const missingProgramRes = await request(app.getHttpServer())
        .put(`/users/${multiRoleUser.id}`)
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          name: 'Valid Name',
          email: 'valid@university.ac.id',
          roles: [{ role: Role.adminProgram, programId: 'non-existent-prog' }],
        })
      expect(missingProgramRes.statusCode).toBe(404)
    })

    it('should return 409 when email collides with another active user or when admin removes own admin role', async () => {
      const duplicateEmailRes = await request(app.getHttpServer())
        .put(`/users/${multiRoleUser.id}`)
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          name: 'Budi Updated',
          email: programAdminUser.email,
          roles: [{ role: Role.adminFaculty, facultyId: faculty1.id }],
        })
      expect(duplicateEmailRes.statusCode).toBe(409)

      const freshAdminEmail = 'self-demote-admin@university.ac.id'
      const freshAdminRes = await request(app.getHttpServer())
        .post('/auth/register')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          name: 'Fresh Admin',
          email: freshAdminEmail,
          password: 'password1234',
          roles: [{ role: Role.admin }],
        })
      expect(freshAdminRes.statusCode).toBe(201)
      const freshAdminId = freshAdminRes.body.data.id as string

      const freshAdminLogin = await request(app.getHttpServer())
        .post('/auth/login')
        .send({
          email: freshAdminEmail,
          password: 'password1234',
        })
      const freshAdminToken = freshAdminLogin.body.data.accessToken as string

      const selfDemoteRes = await request(app.getHttpServer())
        .put(`/users/${freshAdminId}`)
        .set('Authorization', `Bearer ${freshAdminToken}`)
        .send({
          name: 'Fresh Admin',
          email: freshAdminEmail,
          roles: [{ role: Role.adminFaculty, facultyId: faculty1.id }],
        })
      expect(selfDemoteRes.statusCode).toBe(409)
      expect(selfDemoteRes.body).toStrictEqual({
        status: 409,
        title: 'Konflik data',
        detail: 'Tidak dapat menghapus peran admin dari akun sendiri.',
      })
    })

    it('should update name, email, and roles without changing password and reflect changes on existing session', async () => {
      const originalEmail = 'edit-target@university.ac.id'
      const originalPassword = 'originalPassword123'
      const ignoredPassword = 'hackedPassword999'

      const createRes = await request(app.getHttpServer())
        .post('/auth/register')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          name: 'Edit Target',
          email: originalEmail,
          password: originalPassword,
          roles: [{ role: Role.adminFaculty, facultyId: faculty1.id }],
        })
      expect(createRes.statusCode).toBe(201)
      const targetId = createRes.body.data.id as string

      const loginRes = await request(app.getHttpServer())
        .post('/auth/login')
        .send({
          email: originalEmail,
          password: originalPassword,
        })
      expect(loginRes.statusCode).toBe(200)
      const targetAccessToken = loginRes.body.data.accessToken as string

      const newEmail = 'edit-target-updated@university.ac.id'
      const updateRes = await request(app.getHttpServer())
        .put(`/users/${targetId}`)
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          name: 'Edit Target Updated',
          email: newEmail,
          password: ignoredPassword,
          roles: [
            { role: Role.adminFaculty, facultyId: faculty1.id },
            { role: Role.adminProgram, programId: program2.id },
          ],
        })

      expect(updateRes.statusCode).toBe(200)
      expect(updateRes.body).toMatchObject({
        status: 200,
        data: {
          id: targetId,
          name: 'Edit Target Updated',
          email: newEmail,
        },
      })
      expect(updateRes.body.data.roles).toHaveLength(2)
      expect(updateRes.body.data.roles).toEqual(
        expect.arrayContaining([
          { role: Role.adminFaculty, facultyId: faculty1.id, programId: null },
          { role: Role.adminProgram, facultyId: null, programId: program2.id },
        ]),
      )

      // Existing access token should reflect updated profile and roles immediately
      const meRes = await request(app.getHttpServer())
        .get('/users/me')
        .set('Authorization', `Bearer ${targetAccessToken}`)
        .send()
      expect(meRes.statusCode).toBe(200)
      expect(meRes.body.data).toMatchObject({
        id: targetId,
        name: 'Edit Target Updated',
        email: newEmail,
      })
      expect(meRes.body.data.roles).toEqual(
        expect.arrayContaining([
          { role: Role.adminFaculty, facultyId: faculty1.id, programId: null },
          { role: Role.adminProgram, facultyId: null, programId: program2.id },
        ]),
      )

      // Password must NOT have been changed to ignoredPassword
      const wrongPassLogin = await request(app.getHttpServer())
        .post('/auth/login')
        .send({
          email: newEmail,
          password: ignoredPassword,
        })
      expect(wrongPassLogin.statusCode).toBe(401)

      // Original password must still work with updated email
      const validLogin = await request(app.getHttpServer())
        .post('/auth/login')
        .send({
          email: newEmail,
          password: originalPassword,
        })
      expect(validLogin.statusCode).toBe(200)
    })

    it('should allow admin self-update when admin role is retained', async () => {
      const selfEmail = 'self-update-admin@university.ac.id'
      const selfPassword = 'password1234'

      const createRes = await request(app.getHttpServer())
        .post('/auth/register')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          name: 'Self Update Admin',
          email: selfEmail,
          password: selfPassword,
          roles: [{ role: Role.admin }],
        })
      expect(createRes.statusCode).toBe(201)
      const selfId = createRes.body.data.id as string

      const loginRes = await request(app.getHttpServer())
        .post('/auth/login')
        .send({
          email: selfEmail,
          password: selfPassword,
        })
      const selfToken = loginRes.body.data.accessToken as string

      const updateRes = await request(app.getHttpServer())
        .put(`/users/${selfId}`)
        .set('Authorization', `Bearer ${selfToken}`)
        .send({
          name: 'Self Update Admin Renamed',
          email: 'self-update-admin-renamed@university.ac.id',
          roles: [
            { role: Role.admin },
            { role: Role.adminFaculty, facultyId: faculty1.id },
          ],
        })

      expect(updateRes.statusCode).toBe(200)
      expect(updateRes.body.data).toMatchObject({
        id: selfId,
        name: 'Self Update Admin Renamed',
        email: 'self-update-admin-renamed@university.ac.id',
      })
      expect(updateRes.body.data.roles).toEqual(
        expect.arrayContaining([
          { role: Role.admin, facultyId: null, programId: null },
          { role: Role.adminFaculty, facultyId: faculty1.id, programId: null },
        ]),
      )
    })

    describe('scoped admin-faculty', () => {
      let facActorToken: string
      let peerFacId: string
      let otherFacProgId: string
      let inFacProgId: string

      beforeAll(async () => {
        const adminLogin = await request(app.getHttpServer())
          .post('/auth/login')
          .send({ email: USER_EMAIL, password: USER_PASSWORD })
        const adminToken = adminLogin.body.data.accessToken as string

        const facActorEmail = 'upd-fac-actor@university.ac.id'
        const facActorRes = await request(app.getHttpServer())
          .post('/auth/register')
          .set('Authorization', `Bearer ${adminToken}`)
          .send({
            name: 'Update Fac Actor',
            email: facActorEmail,
            password: 'password1234',
            roles: [{ role: Role.adminFaculty, facultyId: faculty1.id }],
          })
        expect(facActorRes.statusCode).toBe(201)

        const facActorLogin = await request(app.getHttpServer())
          .post('/auth/login')
          .send({ email: facActorEmail, password: 'password1234' })
        facActorToken = facActorLogin.body.data.accessToken as string

        const peerFacRes = await request(app.getHttpServer())
          .post('/auth/register')
          .set('Authorization', `Bearer ${adminToken}`)
          .send({
            name: 'Peer Fac',
            email: 'upd-peer-fac@university.ac.id',
            password: 'password1234',
            roles: [{ role: Role.adminFaculty, facultyId: faculty1.id }],
          })
        peerFacId = peerFacRes.body.data.id as string

        const otherFacProgRes = await request(app.getHttpServer())
          .post('/auth/register')
          .set('Authorization', `Bearer ${adminToken}`)
          .send({
            name: 'Other Fac Prog',
            email: 'upd-other-fac-prog@university.ac.id',
            password: 'password1234',
            roles: [{ role: Role.adminProgram, programId: programInFac2.id }],
          })
        otherFacProgId = otherFacProgRes.body.data.id as string

        const inFacProgRes = await request(app.getHttpServer())
          .post('/auth/register')
          .set('Authorization', `Bearer ${adminToken}`)
          .send({
            name: 'In Fac Prog',
            email: 'upd-in-fac-prog@university.ac.id',
            password: 'password1234',
            roles: [{ role: Role.adminProgram, programId: program1.id }],
          })
        inFacProgId = inFacProgRes.body.data.id as string
      })

      it('should allow admin-faculty to update an in-faculty admin-program user', async () => {
        const okRes = await request(app.getHttpServer())
          .put(`/users/${inFacProgId}`)
          .set('Authorization', `Bearer ${facActorToken}`)
          .send({
            name: 'In Fac Prog Updated',
            email: 'upd-in-fac-prog-new@university.ac.id',
            roles: [{ role: Role.adminProgram, programId: program2.id }],
          })
        expect(okRes.statusCode).toBe(200)
        expect(okRes.body.data).toStrictEqual({
          id: inFacProgId,
          name: 'In Fac Prog Updated',
          email: 'upd-in-fac-prog-new@university.ac.id',
          roles: [
            {
              role: Role.adminProgram,
              facultyId: null,
              programId: program2.id,
            },
          ],
        })
      })

      it('should return 403 for non-program or out-of-faculty targets or roles', async () => {
        const adminRes = await request(app.getHttpServer())
          .put(`/users/${user.id}`)
          .set('Authorization', `Bearer ${facActorToken}`)
          .send({
            name: 'Hack Admin',
            email: USER_EMAIL,
            roles: [{ role: Role.adminProgram, programId: program1.id }],
          })
        expect(adminRes.statusCode).toBe(403)

        const peerRes = await request(app.getHttpServer())
          .put(`/users/${peerFacId}`)
          .set('Authorization', `Bearer ${facActorToken}`)
          .send({
            name: 'Peer Fac',
            email: 'upd-peer-fac@university.ac.id',
            roles: [{ role: Role.adminProgram, programId: program1.id }],
          })
        expect(peerRes.statusCode).toBe(403)

        const multiRes = await request(app.getHttpServer())
          .put(`/users/${multiRoleUser.id}`)
          .set('Authorization', `Bearer ${facActorToken}`)
          .send({
            name: multiRoleUser.name,
            email: multiRoleUser.email,
            roles: [{ role: Role.adminProgram, programId: program1.id }],
          })
        expect(multiRes.statusCode).toBe(403)

        const otherProgRes = await request(app.getHttpServer())
          .put(`/users/${otherFacProgId}`)
          .set('Authorization', `Bearer ${facActorToken}`)
          .send({
            name: 'Other Fac Prog',
            email: 'upd-other-fac-prog@university.ac.id',
            roles: [{ role: Role.adminProgram, programId: program1.id }],
          })
        expect(otherProgRes.statusCode).toBe(403)

        const escalateRes = await request(app.getHttpServer())
          .put(`/users/${inFacProgId}`)
          .set('Authorization', `Bearer ${facActorToken}`)
          .send({
            name: 'Escalate',
            email: 'upd-in-fac-prog-new@university.ac.id',
            roles: [{ role: Role.adminFaculty, facultyId: faculty1.id }],
          })
        expect(escalateRes.statusCode).toBe(403)

        const moveOutRes = await request(app.getHttpServer())
          .put(`/users/${inFacProgId}`)
          .set('Authorization', `Bearer ${facActorToken}`)
          .send({
            name: 'Move Out',
            email: 'upd-in-fac-prog-new@university.ac.id',
            roles: [{ role: Role.adminProgram, programId: programInFac2.id }],
          })
        expect(moveOutRes.statusCode).toBe(403)
      })
    })
  })

  describe('/PUT users/me', () => {
    let accessToken: string
    let nonAdminAccessToken: string

    beforeEach(async () => {
      const result = await request(app.getHttpServer())
        .post('/auth/login')
        .send({
          email: USER_EMAIL,
          password: USER_PASSWORD,
        })
      accessToken = result.body.data.accessToken

      const nonAdminResult = await request(app.getHttpServer())
        .post('/auth/login')
        .send({
          email: programAdminUser.email,
          password: nonAdminPassword,
        })
      nonAdminAccessToken = nonAdminResult.body.data.accessToken
    })

    it('should return 401 when auth header is missing', async () => {
      const response = await request(app.getHttpServer())
        .put('/users/me')
        .send({
          name: 'Updated Name',
          email: 'updated@university.ac.id',
        })

      excpectResponseMissingAuth(response)
    })

    it('should return 401 when auth header is invalid', async () => {
      const response = await request(app.getHttpServer())
        .put('/users/me')
        .set('Authorization', 'Bearer invalid')
        .send({
          name: 'Updated Name',
          email: 'updated@university.ac.id',
        })

      excpectResponseInvalidAuth(response)
    })

    it('should return 422 when name or email is invalid', async () => {
      const response = await request(app.getHttpServer())
        .put('/users/me')
        .set('Authorization', `Bearer ${nonAdminAccessToken}`)
        .send({
          name: '',
          email: 'not-an-email',
        })

      expect(response.statusCode).toBe(422)
      expect(response.body.errors).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ property: 'name' }),
          expect.objectContaining({ property: 'email' }),
        ]),
      )
    })

    it('should return 409 when email collides with another active user', async () => {
      const response = await request(app.getHttpServer())
        .put('/users/me')
        .set('Authorization', `Bearer ${nonAdminAccessToken}`)
        .send({
          name: 'Siti Updated',
          email: multiRoleUser.email,
        })

      expect(response.statusCode).toBe(409)
    })

    it('should keep PUT /users/:id forbidden for non-admin even on own ID', async () => {
      const response = await request(app.getHttpServer())
        .put(`/users/${programAdminUser.id}`)
        .set('Authorization', `Bearer ${nonAdminAccessToken}`)
        .send({
          name: 'Siti Self Admin Attempt',
          email: programAdminUser.email,
          roles: [{ role: Role.adminProgram, programId: program2.id }],
        })

      expect(response.statusCode).toBe(403)
    })

    it('should allow non-admin to self-update name and email while preserving roles and password', async () => {
      const originalEmail = 'self-update-nonadmin@university.ac.id'
      const originalPassword = 'originalPassword123'
      const ignoredPassword = 'hackedPassword999'

      const createRes = await request(app.getHttpServer())
        .post('/auth/register')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          name: 'Self NonAdmin',
          email: originalEmail,
          password: originalPassword,
          roles: [{ role: Role.adminProgram, programId: program1.id }],
        })
      expect(createRes.statusCode).toBe(201)
      const targetId = createRes.body.data.id as string

      const loginRes = await request(app.getHttpServer())
        .post('/auth/login')
        .send({
          email: originalEmail,
          password: originalPassword,
        })
      expect(loginRes.statusCode).toBe(200)
      const selfToken = loginRes.body.data.accessToken as string

      const newEmail = 'self-update-nonadmin-updated@university.ac.id'
      const updateRes = await request(app.getHttpServer())
        .put('/users/me')
        .set('Authorization', `Bearer ${selfToken}`)
        .send({
          name: 'Self NonAdmin Updated',
          email: newEmail,
          roles: [{ role: Role.admin }],
          password: ignoredPassword,
        })

      expect(updateRes.statusCode).toBe(200)
      expect(updateRes.body).toStrictEqual({
        status: 200,
        data: {
          id: targetId,
          name: 'Self NonAdmin Updated',
          email: newEmail,
          roles: [
            {
              role: Role.adminProgram,
              facultyId: null,
              programId: program1.id,
            },
          ],
        },
      })

      const meRes = await request(app.getHttpServer())
        .get('/users/me')
        .set('Authorization', `Bearer ${selfToken}`)
        .send()
      expect(meRes.statusCode).toBe(200)
      expect(meRes.body.data).toStrictEqual({
        id: targetId,
        name: 'Self NonAdmin Updated',
        email: newEmail,
        roles: [
          {
            role: Role.adminProgram,
            facultyId: null,
            programId: program1.id,
          },
        ],
      })

      const wrongPassLogin = await request(app.getHttpServer())
        .post('/auth/login')
        .send({
          email: newEmail,
          password: ignoredPassword,
        })
      expect(wrongPassLogin.statusCode).toBe(401)

      const validLogin = await request(app.getHttpServer())
        .post('/auth/login')
        .send({
          email: newEmail,
          password: originalPassword,
        })
      expect(validLogin.statusCode).toBe(200)
    })

    it('should allow admin to self-update name and email via PUT /users/me while retaining admin role', async () => {
      const selfEmail = 'self-me-admin@university.ac.id'
      const selfPassword = 'password1234'

      const createRes = await request(app.getHttpServer())
        .post('/auth/register')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          name: 'Self Me Admin',
          email: selfEmail,
          password: selfPassword,
          roles: [{ role: Role.admin }],
        })
      expect(createRes.statusCode).toBe(201)
      const selfId = createRes.body.data.id as string

      const loginRes = await request(app.getHttpServer())
        .post('/auth/login')
        .send({
          email: selfEmail,
          password: selfPassword,
        })
      const selfToken = loginRes.body.data.accessToken as string

      const updateRes = await request(app.getHttpServer())
        .put('/users/me')
        .set('Authorization', `Bearer ${selfToken}`)
        .send({
          name: 'Self Me Admin Updated',
          email: 'self-me-admin-updated@university.ac.id',
        })

      expect(updateRes.statusCode).toBe(200)
      expect(updateRes.body).toStrictEqual({
        status: 200,
        data: {
          id: selfId,
          name: 'Self Me Admin Updated',
          email: 'self-me-admin-updated@university.ac.id',
          roles: [
            {
              role: Role.admin,
              facultyId: null,
              programId: null,
            },
          ],
        },
      })
    })
  })
})
