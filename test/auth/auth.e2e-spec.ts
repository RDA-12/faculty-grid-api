import request from 'supertest'
import { INestApplication } from '@nestjs/common'
import { Test } from '@nestjs/testing'
import {
  createTestingApp,
  excpectResponseInvalidAuth,
  excpectResponseMissingAuth,
  getAccessToken,
} from '../helper.js'
import { TestDatabaseModule } from '../common/database/test-database.js'
import { AppModule } from '../../src/app.module.js'
import { DatabaseModule } from '../../src/common/database/database.module.js'
import {
  createUserMock,
  USER_EMAIL,
  USER_PASSWORD,
} from '../common/mock/db-mock-data.js'
import { ConfigService } from '@nestjs/config'
import { TestConfig } from '../common/test-config.js'
import { SecretConfig } from '../../src/common/config.js'
import { UserToken } from '../../src/auth/entities/user-credential.entity.js'
import { DataSource } from 'typeorm'
import { FacultyDBEntity } from '../../src/common/database/entities/faculty.entity.js'
import { ProgramDBEntity } from '../../src/common/database/entities/program.entity.js'
import { ProgramDegreeLevel } from '../../src/organization/entities/program.entity.js'
import { UserDBEntity } from '../../src/common/database/entities/user.entity.js'
import { Role } from '../../src/authz/entities/role.entity.js'
import { RefreshTokenDBEntity } from '../../src/common/database/entities/refresh-token.entity.js'

describe('Auth', () => {
  let userToken: UserToken
  let app: INestApplication
  let dataSource: DataSource
  let facultyDb: FacultyDBEntity
  let faculty2Db: FacultyDBEntity
  let programDb: ProgramDBEntity
  let siblingProgramDb: ProgramDBEntity
  let program2Db: ProgramDBEntity

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideModule(DatabaseModule)
      .useModule(TestDatabaseModule)
      .overrideProvider(ConfigService)
      .useClass(TestConfig)
      .compile()
    const adminUser = await createUserMock(moduleRef)

    dataSource = moduleRef.get(DataSource)
    const fac = new FacultyDBEntity()
    fac.name = 'Fakultas Teknik'
    fac.createdBy = adminUser.id
    facultyDb = await dataSource.manager.save(fac)

    const fac2 = new FacultyDBEntity()
    fac2.name = 'Fakultas Ekonomi'
    fac2.createdBy = adminUser.id
    faculty2Db = await dataSource.manager.save(fac2)

    programDb = await dataSource.manager.save(
      new ProgramDBEntity({
        name: 'Teknik Informatika',
        degreeLevel: ProgramDegreeLevel.bachelor,
        facultyId: facultyDb.id,
        createdBy: adminUser.id,
      }),
    )
    siblingProgramDb = await dataSource.manager.save(
      new ProgramDBEntity({
        name: 'Sistem Informasi',
        degreeLevel: ProgramDegreeLevel.bachelor,
        facultyId: facultyDb.id,
        createdBy: adminUser.id,
      }),
    )
    program2Db = await dataSource.manager.save(
      new ProgramDBEntity({
        name: 'Manajemen',
        degreeLevel: ProgramDegreeLevel.bachelor,
        facultyId: faculty2Db.id,
        createdBy: adminUser.id,
      }),
    )

    app = createTestingApp(moduleRef)
    await app.init()

    userToken = await getAccessToken(app)
  })

  afterAll(async () => {
    await app.close()
  })

  describe('/POST login', () => {
    const payload = {
      email: USER_EMAIL,
      password: USER_PASSWORD,
    }

    it('should return 422 when request body is invalid', async () => {
      const response = await request(app.getHttpServer())
        .post('/auth/login')
        .send({ email: 'lol', password: 'password' })

      expect(response.statusCode).toBe(422)
      expect(response.body).toMatchObject({
        status: 422,
        title: 'Permintaan tidak valid',
        detail:
          'Terdapat data yang tidak valid pada permintaan. Periksa daftar kesalahan untuk detailnya.',
        errors: [
          {
            property: 'email',
            value: 'lol',
          },
        ],
      })
    })

    it('should return 200 with token when LoginUseCase success', async () => {
      const response = await request(app.getHttpServer())
        .post('/auth/login')
        .send(payload)

      expect(response.statusCode).toBe(200)
      expect(response.body).toMatchObject({ status: 200 })
      expect(response.body.data).toHaveProperty('accessToken')
      expect(response.body.data).toHaveProperty('refreshToken')
      expect(response.body.data).toHaveProperty('expiresIn')
    })

    it('should return 401 when provided credentials is invalid', async () => {
      const response = await request(app.getHttpServer())
        .post('/auth/login')
        .send({
          email: USER_EMAIL,
          password: 'failed',
        })

      expect(response.statusCode).toBe(401)
      expect(response.body).toStrictEqual({
        status: 401,
        title: 'Kredensial tidak valid',
        detail: 'Email atau kata sandi salah. Silakan periksa kembali.',
      })
    })

    it('should return 401 when email does not exist', async () => {
      const response = await request(app.getHttpServer())
        .post('/auth/login')
        .send({
          email: 'missing@email.com',
          password: USER_PASSWORD,
        })

      expect(response.statusCode).toBe(401)
      expect(response.body).toStrictEqual({
        status: 401,
        title: 'Kredensial tidak valid',
        detail: 'Email atau kata sandi salah. Silakan periksa kembali.',
      })
    })
  })

  describe('/POST register-admin', () => {
    const apiKey = new TestConfig().get<SecretConfig>('secret')!.api
    const payload = {
      name: 'admin',
      email: 'admin@email.com',
      password: 'password1234',
    }

    it('should return 401 when api key header is missing', async () => {
      const response = await request(app.getHttpServer())
        .post('/auth/register-admin')
        .send({ email: 'lol', password: 'password' })

      expect(response.statusCode).toBe(401)
      expect(response.body).toMatchObject({
        status: 401,
        title: 'API key tidak ditemukan',
        detail: 'Silakan sertakan API key yang valid pada header x-api-key.',
      })
    })

    it('should return 401 when api key header is invalid', async () => {
      const response = await request(app.getHttpServer())
        .post('/auth/register-admin')
        .set('x-api-key', 'invalid')
        .send({ email: 'lol', password: 'password' })

      expect(response.statusCode).toBe(401)
      expect(response.body).toMatchObject({
        status: 401,
        title: 'API key tidak valid',
        detail: 'API key pada header x-api-key tidak valid.',
      })
    })

    it('should return 422 when request body is invalid', async () => {
      const response = await request(app.getHttpServer())
        .post('/auth/register-admin')
        .set('x-api-key', apiKey)
        .send({ email: 'lol', password: 'password' })

      expect(response.statusCode).toBe(422)
      expect(response.body).toMatchObject({
        status: 422,
        title: 'Permintaan tidak valid',
        detail:
          'Terdapat data yang tidak valid pada permintaan. Periksa daftar kesalahan untuk detailnya.',
        errors: [
          {
            property: 'name',
          },
          {
            property: 'email',
            value: 'lol',
          },
        ],
      })
    })

    it('should return 201 with user when success', async () => {
      const response = await request(app.getHttpServer())
        .post('/auth/register-admin')
        .set('x-api-key', apiKey)
        .send(payload)

      expect(response.statusCode).toBe(201)
      expect(response.body).toMatchObject({ status: 201 })
      expect(response.body.data).toHaveProperty('id')
      expect(response.body.data).toMatchObject({
        name: payload.name,
        email: payload.email,
      })
    })

    it('should return 409 when provided email already exists', async () => {
      const response = await request(app.getHttpServer())
        .post('/auth/register-admin')
        .set('x-api-key', apiKey)
        .send({
          name: 'admin',
          email: USER_EMAIL,
          password: 'failed',
        })

      expect(response.statusCode).toBe(409)
      expect(response.body).toStrictEqual({
        status: 409,
        title: 'Data sudah ada',
        detail: `Pengguna dengan email ${USER_EMAIL} sudah terdaftar.`,
      })
    })
  })

  describe('/POST register', () => {
    it('should return 401 when auth header is missing', async () => {
      const response = await request(app.getHttpServer())
        .post('/auth/register')
        .send({})

      excpectResponseMissingAuth(response)
    })

    it('should return 401 when auth header is invalid', async () => {
      const response = await request(app.getHttpServer())
        .post('/auth/register')
        .set('Authorization', 'Bearer invalid')
        .send({})

      excpectResponseInvalidAuth(response)
    })

    it('should allow admin-faculty to register peer admin-faculty and in-faculty admin-program, and return 403 for out-of-scope or escalation', async () => {
      const facAdminEmail = 'fac-admin@university.ac.id'
      const facAdminPassword = 'password1234'

      const createResponse = await request(app.getHttpServer())
        .post('/auth/register')
        .set('Authorization', `Bearer ${userToken.accessToken}`)
        .send({
          name: 'Faculty Admin',
          email: facAdminEmail,
          password: facAdminPassword,
          roles: [{ role: Role.adminFaculty, facultyId: facultyDb.id }],
        })
      expect(createResponse.statusCode).toBe(201)

      const loginResponse = await request(app.getHttpServer())
        .post('/auth/login')
        .send({
          email: facAdminEmail,
          password: facAdminPassword,
        })
      expect(loginResponse.statusCode).toBe(200)
      const facAdminToken = loginResponse.body.data.accessToken as string

      const peerFacRes = await request(app.getHttpServer())
        .post('/auth/register')
        .set('Authorization', `Bearer ${facAdminToken}`)
        .send({
          name: 'Peer Faculty Admin',
          email: 'peer-fac-admin@university.ac.id',
          password: 'password1234',
          roles: [{ role: Role.adminFaculty, facultyId: facultyDb.id }],
        })
      expect(peerFacRes.statusCode).toBe(201)

      const inFacProgRes = await request(app.getHttpServer())
        .post('/auth/register')
        .set('Authorization', `Bearer ${facAdminToken}`)
        .send({
          name: 'In-Faculty Program Admin',
          email: 'in-fac-prog-admin@university.ac.id',
          password: 'password1234',
          roles: [{ role: Role.adminProgram, programId: programDb.id }],
        })
      expect(inFacProgRes.statusCode).toBe(201)

      const escalateAdminRes = await request(app.getHttpServer())
        .post('/auth/register')
        .set('Authorization', `Bearer ${facAdminToken}`)
        .send({
          name: 'Escalated Admin',
          email: 'escalate-admin-1@university.ac.id',
          password: 'password1234',
          roles: [{ role: Role.admin }],
        })
      expect(escalateAdminRes.statusCode).toBe(403)
      expect(
        await dataSource.manager.findOneBy(UserDBEntity, {
          email: 'escalate-admin-1@university.ac.id',
        }),
      ).toBeNull()

      const otherFacRes = await request(app.getHttpServer())
        .post('/auth/register')
        .set('Authorization', `Bearer ${facAdminToken}`)
        .send({
          name: 'Other Faculty Admin',
          email: 'other-fac-admin@university.ac.id',
          password: 'password1234',
          roles: [{ role: Role.adminFaculty, facultyId: faculty2Db.id }],
        })
      expect(otherFacRes.statusCode).toBe(403)
      expect(
        await dataSource.manager.findOneBy(UserDBEntity, {
          email: 'other-fac-admin@university.ac.id',
        }),
      ).toBeNull()

      const otherFacProgRes = await request(app.getHttpServer())
        .post('/auth/register')
        .set('Authorization', `Bearer ${facAdminToken}`)
        .send({
          name: 'Other Faculty Program Admin',
          email: 'other-fac-prog@university.ac.id',
          password: 'password1234',
          roles: [{ role: Role.adminProgram, programId: program2Db.id }],
        })
      expect(otherFacProgRes.statusCode).toBe(403)
      expect(
        await dataSource.manager.findOneBy(UserDBEntity, {
          email: 'other-fac-prog@university.ac.id',
        }),
      ).toBeNull()
    })

    it('should allow admin-program to register peer admin-program in own program, and return 403 for other roles or programs', async () => {
      const progAdminEmail = 'prog-admin-actor@university.ac.id'
      const progAdminPassword = 'password1234'

      const createResponse = await request(app.getHttpServer())
        .post('/auth/register')
        .set('Authorization', `Bearer ${userToken.accessToken}`)
        .send({
          name: 'Program Admin Actor',
          email: progAdminEmail,
          password: progAdminPassword,
          roles: [{ role: Role.adminProgram, programId: programDb.id }],
        })
      expect(createResponse.statusCode).toBe(201)

      const loginResponse = await request(app.getHttpServer())
        .post('/auth/login')
        .send({
          email: progAdminEmail,
          password: progAdminPassword,
        })
      expect(loginResponse.statusCode).toBe(200)
      const progAdminToken = loginResponse.body.data.accessToken as string

      const peerProgRes = await request(app.getHttpServer())
        .post('/auth/register')
        .set('Authorization', `Bearer ${progAdminToken}`)
        .send({
          name: 'Peer Program Admin',
          email: 'peer-prog-admin@university.ac.id',
          password: 'password1234',
          roles: [{ role: Role.adminProgram, programId: programDb.id }],
        })
      expect(peerProgRes.statusCode).toBe(201)

      const escalateAdminRes = await request(app.getHttpServer())
        .post('/auth/register')
        .set('Authorization', `Bearer ${progAdminToken}`)
        .send({
          name: 'Escalated Admin 2',
          email: 'escalate-admin-2@university.ac.id',
          password: 'password1234',
          roles: [{ role: Role.admin }],
        })
      expect(escalateAdminRes.statusCode).toBe(403)
      expect(
        await dataSource.manager.findOneBy(UserDBEntity, {
          email: 'escalate-admin-2@university.ac.id',
        }),
      ).toBeNull()

      const escalateFacRes = await request(app.getHttpServer())
        .post('/auth/register')
        .set('Authorization', `Bearer ${progAdminToken}`)
        .send({
          name: 'Escalated Faculty',
          email: 'escalate-fac@university.ac.id',
          password: 'password1234',
          roles: [{ role: Role.adminFaculty, facultyId: facultyDb.id }],
        })
      expect(escalateFacRes.statusCode).toBe(403)
      expect(
        await dataSource.manager.findOneBy(UserDBEntity, {
          email: 'escalate-fac@university.ac.id',
        }),
      ).toBeNull()

      const otherProgRes = await request(app.getHttpServer())
        .post('/auth/register')
        .set('Authorization', `Bearer ${progAdminToken}`)
        .send({
          name: 'Sibling Program Admin',
          email: 'sibling-prog-admin@university.ac.id',
          password: 'password1234',
          roles: [{ role: Role.adminProgram, programId: siblingProgramDb.id }],
        })
      expect(otherProgRes.statusCode).toBe(403)
      expect(
        await dataSource.manager.findOneBy(UserDBEntity, {
          email: 'sibling-prog-admin@university.ac.id',
        }),
      ).toBeNull()
    })

    it('should return 422 when request body is invalid', async () => {
      const emptyRolesRes = await request(app.getHttpServer())
        .post('/auth/register')
        .set('Authorization', `Bearer ${userToken.accessToken}`)
        .send({
          name: 'User',
          email: 'invalid-body@university.ac.id',
          password: 'password1234',
          roles: [],
        })
      expect(emptyRolesRes.statusCode).toBe(422)

      const invalidEnumRes = await request(app.getHttpServer())
        .post('/auth/register')
        .set('Authorization', `Bearer ${userToken.accessToken}`)
        .send({
          name: 'User',
          email: 'invalid-enum@university.ac.id',
          password: 'password1234',
          roles: [{ role: 'super-admin' }],
        })
      expect(invalidEnumRes.statusCode).toBe(422)

      const missingScopeRes = await request(app.getHttpServer())
        .post('/auth/register')
        .set('Authorization', `Bearer ${userToken.accessToken}`)
        .send({
          name: 'User',
          email: 'missing-scope@university.ac.id',
          password: 'password1234',
          roles: [{ role: Role.adminFaculty }],
        })
      expect(missingScopeRes.statusCode).toBe(422)
      expect(missingScopeRes.body.errors).toMatchObject([
        { property: 'roles.0.facultyId' },
      ])

      const duplicateRoleRes = await request(app.getHttpServer())
        .post('/auth/register')
        .set('Authorization', `Bearer ${userToken.accessToken}`)
        .send({
          name: 'User',
          email: 'dup-role@university.ac.id',
          password: 'password1234',
          roles: [
            { role: Role.adminFaculty, facultyId: facultyDb.id },
            { role: Role.adminFaculty, facultyId: facultyDb.id },
          ],
        })
      expect(duplicateRoleRes.statusCode).toBe(422)
    })

    it('should return 404 when facultyId or programId does not exist without creating orphaned user', async () => {
      const missingFacEmail = 'orphan-fac@university.ac.id'
      const facRes = await request(app.getHttpServer())
        .post('/auth/register')
        .set('Authorization', `Bearer ${userToken.accessToken}`)
        .send({
          name: 'Orphan Fac',
          email: missingFacEmail,
          password: 'password1234',
          roles: [{ role: Role.adminFaculty, facultyId: 'non-existent-fac' }],
        })
      expect(facRes.statusCode).toBe(404)
      expect(
        await dataSource.manager.findOneBy(UserDBEntity, {
          email: missingFacEmail,
        }),
      ).toBeNull()

      const missingProgEmail = 'orphan-prog@university.ac.id'
      const progRes = await request(app.getHttpServer())
        .post('/auth/register')
        .set('Authorization', `Bearer ${userToken.accessToken}`)
        .send({
          name: 'Orphan Prog',
          email: missingProgEmail,
          password: 'password1234',
          roles: [{ role: Role.adminProgram, programId: 'non-existent-prog' }],
        })
      expect(progRes.statusCode).toBe(404)
      expect(
        await dataSource.manager.findOneBy(UserDBEntity, {
          email: missingProgEmail,
        }),
      ).toBeNull()
    })

    it('should return 201 with user and roles and allow the created user to login', async () => {
      const payload = {
        name: 'Budi Santoso',
        email: 'budi@university.ac.id',
        password: 'password1234',
        roles: [
          { role: Role.adminFaculty, facultyId: facultyDb.id },
          { role: Role.adminProgram, programId: programDb.id },
        ],
      }

      const response = await request(app.getHttpServer())
        .post('/auth/register')
        .set('Authorization', `Bearer ${userToken.accessToken}`)
        .send(payload)

      expect(response.statusCode).toBe(201)
      expect(response.body).toMatchObject({
        status: 201,
        data: {
          name: payload.name,
          email: payload.email,
          roles: [
            {
              role: Role.adminFaculty,
              facultyId: facultyDb.id,
              programId: null,
            },
            {
              role: Role.adminProgram,
              facultyId: null,
              programId: programDb.id,
            },
          ],
        },
      })
      expect(response.body.data).toHaveProperty('id')

      const loginResponse = await request(app.getHttpServer())
        .post('/auth/login')
        .send({
          email: payload.email,
          password: payload.password,
        })
      expect(loginResponse.statusCode).toBe(200)
      expect(loginResponse.body.data).toHaveProperty('accessToken')
    })

    it('should return 409 when provided email already exists', async () => {
      const response = await request(app.getHttpServer())
        .post('/auth/register')
        .set('Authorization', `Bearer ${userToken.accessToken}`)
        .send({
          name: 'Duplicate',
          email: USER_EMAIL,
          password: 'password1234',
          roles: [{ role: Role.admin }],
        })

      expect(response.statusCode).toBe(409)
      expect(response.body).toStrictEqual({
        status: 409,
        title: 'Data sudah ada',
        detail: `Pengguna dengan email ${USER_EMAIL} sudah terdaftar.`,
      })
    })
  })

  describe('/POST refresh', () => {
    it('should return 422 when refresh token is missing', async () => {
      const response = await request(app.getHttpServer())
        .post('/auth/refresh')
        .send({})

      expect(response.statusCode).toBe(422)
      expect(response.body).toMatchObject({
        status: 422,
        errors: [
          {
            property: 'refreshToken',
          },
        ],
      })
    })

    it('should return 401 when refresh token is invalid', async () => {
      const response = await request(app.getHttpServer())
        .post('/auth/refresh')
        .send({ refreshToken: 'invalid' })

      console.dir(response.body)
      expect(response.statusCode).toBe(401)
      expect(response.body).toMatchObject({
        status: 401,
        title: 'Refresh token tidak valid',
      })
    })

    it('should return 200 with new access and refresh token', async () => {
      const response = await request(app.getHttpServer())
        .post('/auth/refresh')
        .send({ refreshToken: userToken.refreshToken })

      expect(response.statusCode).toBe(200)
      expect(response.body).toMatchObject({
        status: 200,
      })
      expect(response.body.accessToken).not.toBe(userToken.accessToken)
      expect(response.body.refreshToken).not.toBe(userToken.refreshToken)
    })
  })

  describe('/POST logout', () => {
    const targetEmail = 'logout-target@university.ac.id'
    const otherEmail = 'logout-other@university.ac.id'
    const password = 'password1234'
    let targetUserId: string
    let targetAccessToken: string

    beforeAll(async () => {
      const targetRegisterRes = await request(app.getHttpServer())
        .post('/auth/register')
        .set('Authorization', `Bearer ${userToken.accessToken}`)
        .send({
          name: 'Logout Target',
          email: targetEmail,
          password,
          roles: [{ role: Role.adminFaculty, facultyId: facultyDb.id }],
        })
      expect(targetRegisterRes.statusCode).toBe(201)
      targetUserId = targetRegisterRes.body.data.id as string

      const otherRegisterRes = await request(app.getHttpServer())
        .post('/auth/register')
        .set('Authorization', `Bearer ${userToken.accessToken}`)
        .send({
          name: 'Logout Other',
          email: otherEmail,
          password,
          roles: [{ role: Role.adminFaculty, facultyId: facultyDb.id }],
        })
      expect(otherRegisterRes.statusCode).toBe(201)
    })

    it('should return 401 when auth header is missing', async () => {
      const response = await request(app.getHttpServer()).post('/auth/logout')

      excpectResponseMissingAuth(response)
    })

    it('should return 401 when auth header is invalid', async () => {
      const response = await request(app.getHttpServer())
        .post('/auth/logout')
        .set('Authorization', 'Bearer invalid')

      excpectResponseInvalidAuth(response)
    })

    it('should return 204 and revoke all refresh tokens of the authenticated user without affecting other users', async () => {
      const login1 = await request(app.getHttpServer())
        .post('/auth/login')
        .send({ email: targetEmail, password })
      expect(login1.statusCode).toBe(200)
      const session1 = login1.body.data as UserToken
      targetAccessToken = session1.accessToken

      const login2 = await request(app.getHttpServer())
        .post('/auth/login')
        .send({ email: targetEmail, password })
      expect(login2.statusCode).toBe(200)
      const session2 = login2.body.data as UserToken

      const otherLogin = await request(app.getHttpServer())
        .post('/auth/login')
        .send({ email: otherEmail, password })
      expect(otherLogin.statusCode).toBe(200)
      const otherSession = otherLogin.body.data as UserToken

      const logoutResponse = await request(app.getHttpServer())
        .post('/auth/logout')
        .set('Authorization', `Bearer ${session1.accessToken}`)

      expect(logoutResponse.statusCode).toBe(204)
      expect(logoutResponse.text).toBe('')

      const refresh1 = await request(app.getHttpServer())
        .post('/auth/refresh')
        .send({ refreshToken: session1.refreshToken })
      expect(refresh1.statusCode).toBe(401)
      expect(refresh1.body).toMatchObject({
        status: 401,
        title: 'Refresh token tidak valid',
      })

      const refresh2 = await request(app.getHttpServer())
        .post('/auth/refresh')
        .send({ refreshToken: session2.refreshToken })
      expect(refresh2.statusCode).toBe(401)
      expect(refresh2.body).toMatchObject({
        status: 401,
        title: 'Refresh token tidak valid',
      })

      const targetTokens = await dataSource.manager.find(RefreshTokenDBEntity, {
        where: { userId: targetUserId },
      })
      expect(targetTokens.length).toBeGreaterThanOrEqual(2)
      expect(targetTokens.every((token) => token.revoked)).toBe(true)

      const otherRefresh = await request(app.getHttpServer())
        .post('/auth/refresh')
        .send({ refreshToken: otherSession.refreshToken })
      expect(otherRefresh.statusCode).toBe(200)
    })

    it('should be idempotent when called again with a valid access token', async () => {
      const response = await request(app.getHttpServer())
        .post('/auth/logout')
        .set('Authorization', `Bearer ${targetAccessToken}`)

      expect(response.statusCode).toBe(204)
      expect(response.text).toBe('')
    })
  })
})
