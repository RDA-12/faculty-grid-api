import request from 'supertest'
import { INestApplication } from '@nestjs/common'
import { Test } from '@nestjs/testing'
import { ConfigService } from '@nestjs/config'
import { DataSource } from 'typeorm'
import { AppModule } from '../../src/app.module.js'
import { DatabaseModule } from '../../src/common/database/database.module.js'
import { RoomDBEntity } from '../../src/common/database/entities/room.entity.js'
import { TestDatabaseModule } from '../common/database/test-database.js'
import { TestConfig } from '../common/test-config.js'
import { createUserMock } from '../common/mock/db-mock-data.js'
import {
  createTestingApp,
  excpectResponseInvalidAuth,
  excpectResponseMissingAuth,
  getAccessToken,
} from '../helper.js'

describe('Room', () => {
  let dataSource: DataSource
  let accessToken: string
  let app: INestApplication
  let buildingA: { id: string; name: string }
  let buildingB: { id: string; name: string }

  const seedBuildings = async () => {
    await dataSource.query(
      `TRUNCATE TABLE "rooms", "buildings" RESTART IDENTITY CASCADE`,
    )
    const resA = await request(app.getHttpServer())
      .post('/buildings')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ name: 'Engineering Building A' })
    buildingA = resA.body.data

    const resB = await request(app.getHttpServer())
      .post('/buildings')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ name: 'Science Center' })
    buildingB = resB.body.data
  }

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideModule(DatabaseModule)
      .useModule(TestDatabaseModule)
      .overrideProvider(ConfigService)
      .useClass(TestConfig)
      .compile()
    await createUserMock(moduleRef)
    dataSource = moduleRef.get(DataSource)

    app = createTestingApp(moduleRef)
    await app.init()

    accessToken = (await getAccessToken(app)).accessToken
  })

  afterAll(async () => {
    await app.close()
  })

  describe('/POST rooms', () => {
    beforeEach(seedBuildings)

    it('should return 201 when room is created', async () => {
      const payload = {
        buildingId: buildingA.id,
        name: 'Room 101',
        type: 'classroom',
      }

      const response = await request(app.getHttpServer())
        .post('/rooms')
        .set('Authorization', `Bearer ${accessToken}`)
        .send(payload)

      expect(response.statusCode).toBe(201)
      expect(response.body).toMatchObject({
        status: 201,
        data: payload,
      })
    })

    it('should return 201 when creating same room name in a different building', async () => {
      await request(app.getHttpServer())
        .post('/rooms')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          buildingId: buildingA.id,
          name: 'Room 101',
          type: 'classroom',
        })

      const response = await request(app.getHttpServer())
        .post('/rooms')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          buildingId: buildingB.id,
          name: 'Room 101',
          type: 'lab',
        })

      expect(response.statusCode).toBe(201)
      expect(response.body).toMatchObject({
        status: 201,
        data: {
          buildingId: buildingB.id,
          name: 'Room 101',
          type: 'lab',
        },
      })
    })

    it('should return 409 when creating duplicate room name in same building', async () => {
      await request(app.getHttpServer())
        .post('/rooms')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          buildingId: buildingA.id,
          name: 'Room 101',
          type: 'classroom',
        })

      const response = await request(app.getHttpServer())
        .post('/rooms')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          buildingId: buildingA.id,
          name: 'Room 101',
          type: 'lab',
        })

      expect(response.statusCode).toBe(409)
      expect(response.body).toMatchObject({ status: 409 })
    })

    it('should return 201 when reusing name of a soft-deleted room in same building', async () => {
      const createdRes = await request(app.getHttpServer())
        .post('/rooms')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          buildingId: buildingA.id,
          name: 'Room 101',
          type: 'classroom',
        })

      await request(app.getHttpServer())
        .delete(`/rooms/${createdRes.body.data.id}`)
        .set('Authorization', `Bearer ${accessToken}`)

      const recreateRes = await request(app.getHttpServer())
        .post('/rooms')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          buildingId: buildingA.id,
          name: 'Room 101',
          type: 'auditorium',
        })

      expect(recreateRes.statusCode).toBe(201)
      expect(recreateRes.body).toMatchObject({
        status: 201,
        data: {
          buildingId: buildingA.id,
          name: 'Room 101',
          type: 'auditorium',
        },
      })
    })

    it('should return 404 when building does not exist or is soft-deleted', async () => {
      const unknownRes = await request(app.getHttpServer())
        .post('/rooms')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          buildingId: 'not-found',
          name: 'Room 101',
          type: 'classroom',
        })

      expect(unknownRes.statusCode).toBe(404)
      expect(unknownRes.body).toMatchObject({ status: 404 })

      await request(app.getHttpServer())
        .delete(`/buildings/${buildingA.id}`)
        .set('Authorization', `Bearer ${accessToken}`)

      const deletedBuildingRes = await request(app.getHttpServer())
        .post('/rooms')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          buildingId: buildingA.id,
          name: 'Room 101',
          type: 'classroom',
        })

      expect(deletedBuildingRes.statusCode).toBe(404)
      expect(deletedBuildingRes.body).toMatchObject({ status: 404 })
    })

    it('should return 422 when buildingId, name, or type are invalid or missing', async () => {
      const response = await request(app.getHttpServer())
        .post('/rooms')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          buildingId: '',
          name: '',
          type: 'unknown',
        })

      expect(response.statusCode).toBe(422)
      expect(response.body.status).toBe(422)
      const props = response.body.errors.map(
        (e: { property: string }) => e.property,
      )
      expect(props).toEqual(
        expect.arrayContaining(['buildingId', 'name', 'type']),
      )
    })

    it('should return 401 when Auth header is missing', async () => {
      const response = await request(app.getHttpServer()).post('/rooms').send({
        buildingId: buildingA.id,
        name: 'Room 101',
        type: 'classroom',
      })

      excpectResponseMissingAuth(response)
    })

    it('should return 401 when Auth header is invalid', async () => {
      const response = await request(app.getHttpServer())
        .post('/rooms')
        .set('Authorization', 'Bearer invalid')
        .send({
          buildingId: buildingA.id,
          name: 'Room 101',
          type: 'classroom',
        })

      excpectResponseInvalidAuth(response)
    })
  })

  describe('/GET rooms', () => {
    const created: Array<Record<string, unknown>> = []

    beforeAll(async () => {
      await seedBuildings()
      const payloads = [
        { buildingId: buildingA.id, name: 'Room 101', type: 'classroom' },
        { buildingId: buildingA.id, name: 'Lab A', type: 'lab' },
        { buildingId: buildingB.id, name: 'Main Hall', type: 'auditorium' },
      ]
      for (const payload of payloads) {
        const res = await request(app.getHttpServer())
          .post('/rooms')
          .set('Authorization', `Bearer ${accessToken}`)
          .send(payload)
        created.push(res.body.data)
      }
    })

    it('should return 200 ordered by createdAt DESC', async () => {
      const expectedOrdered = [created[2], created[1], created[0]]
      const response = await request(app.getHttpServer())
        .get('/rooms')
        .set('Authorization', `Bearer ${accessToken}`)

      expect(response.statusCode).toBe(200)
      expect(response.body).toMatchObject({
        status: 200,
        data: expectedOrdered,
        pagination: {
          total: 3,
          page: 1,
          pageSize: 10,
        },
      })
    })

    it('should return paginated rooms', async () => {
      const response = await request(app.getHttpServer())
        .get('/rooms?page=2&pageSize=1')
        .set('Authorization', `Bearer ${accessToken}`)

      expect(response.statusCode).toBe(200)
      expect(response.body).toMatchObject({
        status: 200,
        data: [created[1]],
        pagination: {
          total: 3,
          page: 2,
          pageSize: 1,
        },
      })
    })

    it('should filter by buildingId, type, and search', async () => {
      const resBuilding = await request(app.getHttpServer())
        .get(`/rooms?buildingId=${buildingB.id}`)
        .set('Authorization', `Bearer ${accessToken}`)
      expect(resBuilding.body.data).toStrictEqual([created[2]])

      const resType = await request(app.getHttpServer())
        .get('/rooms?type=lab')
        .set('Authorization', `Bearer ${accessToken}`)
      expect(resType.body.data).toStrictEqual([created[1]])

      const resSearch = await request(app.getHttpServer())
        .get('/rooms?search=101')
        .set('Authorization', `Bearer ${accessToken}`)
      expect(resSearch.body.data).toStrictEqual([created[0]])
    })

    it('should return 401 when Auth header is missing', async () => {
      const response = await request(app.getHttpServer()).get('/rooms')

      excpectResponseMissingAuth(response)
    })

    it('should return 401 when Auth header is invalid', async () => {
      const response = await request(app.getHttpServer())
        .get('/rooms')
        .set('Authorization', 'Bearer invalid')

      excpectResponseInvalidAuth(response)
    })
  })

  describe('/GET rooms/:id', () => {
    let createdRoom: { id: string }

    beforeAll(async () => {
      await seedBuildings()
      const res = await request(app.getHttpServer())
        .post('/rooms')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          buildingId: buildingA.id,
          name: 'Room 101',
          type: 'classroom',
        })
      createdRoom = res.body.data
    })

    it('should return 200 when room is found', async () => {
      const response = await request(app.getHttpServer())
        .get(`/rooms/${createdRoom.id}`)
        .set('Authorization', `Bearer ${accessToken}`)

      expect(response.statusCode).toBe(200)
      expect(response.body).toMatchObject({
        status: 200,
        data: createdRoom,
      })
    })

    it('should return 404 when room is not found', async () => {
      const response = await request(app.getHttpServer())
        .get('/rooms/not-found')
        .set('Authorization', `Bearer ${accessToken}`)

      expect(response.statusCode).toBe(404)
      expect(response.body).toMatchObject({ status: 404 })
    })

    it('should return 401 when Auth header is missing', async () => {
      const response = await request(app.getHttpServer()).get(
        `/rooms/${createdRoom.id}`,
      )

      excpectResponseMissingAuth(response)
    })

    it('should return 401 when Auth header is invalid', async () => {
      const response = await request(app.getHttpServer())
        .get(`/rooms/${createdRoom.id}`)
        .set('Authorization', 'Bearer invalid')

      excpectResponseInvalidAuth(response)
    })
  })

  describe('/PUT rooms/:id', () => {
    let createdRoom: {
      id: string
      buildingId: string
      name: string
      type: string
    }
    let secondRoom: {
      id: string
      buildingId: string
      name: string
      type: string
    }

    beforeEach(async () => {
      await seedBuildings()
      const res1 = await request(app.getHttpServer())
        .post('/rooms')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          buildingId: buildingA.id,
          name: 'Room 101',
          type: 'classroom',
        })
      createdRoom = res1.body.data

      const res2 = await request(app.getHttpServer())
        .post('/rooms')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          buildingId: buildingA.id,
          name: 'Room 102',
          type: 'lab',
        })
      secondRoom = res2.body.data
    })

    it('should return 200 with updated room and persist changes', async () => {
      const updatePayload = {
        buildingId: buildingB.id,
        name: 'Office 201',
        type: 'office',
      }

      const response = await request(app.getHttpServer())
        .put(`/rooms/${createdRoom.id}`)
        .set('Authorization', `Bearer ${accessToken}`)
        .send(updatePayload)

      expect(response.statusCode).toBe(200)
      expect(response.body).toMatchObject({
        status: 200,
        data: {
          id: createdRoom.id,
          ...updatePayload,
        },
      })

      const getRes = await request(app.getHttpServer())
        .get(`/rooms/${createdRoom.id}`)
        .set('Authorization', `Bearer ${accessToken}`)
      expect(getRes.body.data).toMatchObject({
        id: createdRoom.id,
        ...updatePayload,
      })
    })

    it('should return 200 when updating with own name', async () => {
      const response = await request(app.getHttpServer())
        .put(`/rooms/${createdRoom.id}`)
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          buildingId: createdRoom.buildingId,
          name: createdRoom.name,
          type: 'general',
        })

      expect(response.statusCode).toBe(200)
      expect(response.body).toMatchObject({
        status: 200,
        data: {
          id: createdRoom.id,
          buildingId: createdRoom.buildingId,
          name: createdRoom.name,
          type: 'general',
        },
      })
    })

    it('should return 409 when updating to duplicate name in building', async () => {
      const response = await request(app.getHttpServer())
        .put(`/rooms/${createdRoom.id}`)
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          buildingId: secondRoom.buildingId,
          name: secondRoom.name,
          type: 'classroom',
        })

      expect(response.statusCode).toBe(409)
      expect(response.body).toMatchObject({ status: 409 })
    })

    it('should return 404 when room is not found', async () => {
      const response = await request(app.getHttpServer())
        .put('/rooms/not-found')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          buildingId: buildingA.id,
          name: 'Room 999',
          type: 'general',
        })

      expect(response.statusCode).toBe(404)
      expect(response.body).toMatchObject({ status: 404 })
    })

    it('should return 404 when building is not found or soft-deleted', async () => {
      const unknownRes = await request(app.getHttpServer())
        .put(`/rooms/${createdRoom.id}`)
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          buildingId: 'not-found',
          name: 'Room 999',
          type: 'general',
        })

      expect(unknownRes.statusCode).toBe(404)
      expect(unknownRes.body).toMatchObject({ status: 404 })

      await request(app.getHttpServer())
        .delete(`/buildings/${buildingB.id}`)
        .set('Authorization', `Bearer ${accessToken}`)

      const deletedBuildingRes = await request(app.getHttpServer())
        .put(`/rooms/${createdRoom.id}`)
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          buildingId: buildingB.id,
          name: 'Room 999',
          type: 'general',
        })

      expect(deletedBuildingRes.statusCode).toBe(404)
      expect(deletedBuildingRes.body).toMatchObject({ status: 404 })
    })

    it('should return 422 when fields are invalid', async () => {
      const response = await request(app.getHttpServer())
        .put(`/rooms/${createdRoom.id}`)
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          buildingId: '',
          name: '',
          type: 'unknown',
        })

      expect(response.statusCode).toBe(422)
      const props = response.body.errors.map(
        (e: { property: string }) => e.property,
      )
      expect(props).toEqual(
        expect.arrayContaining(['buildingId', 'name', 'type']),
      )
    })

    it('should return 401 when Auth header is missing', async () => {
      const response = await request(app.getHttpServer())
        .put(`/rooms/${createdRoom.id}`)
        .send({
          buildingId: buildingA.id,
          name: 'Room 999',
          type: 'general',
        })

      excpectResponseMissingAuth(response)
    })

    it('should return 401 when Auth header is invalid', async () => {
      const response = await request(app.getHttpServer())
        .put(`/rooms/${createdRoom.id}`)
        .set('Authorization', 'Bearer invalid')
        .send({
          buildingId: buildingA.id,
          name: 'Room 999',
          type: 'general',
        })

      excpectResponseInvalidAuth(response)
    })
  })

  describe('/DELETE rooms/:id', () => {
    let toBeDeleted: { id: string }

    beforeEach(async () => {
      await seedBuildings()
      const res = await request(app.getHttpServer())
        .post('/rooms')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          buildingId: buildingA.id,
          name: 'Room 101',
          type: 'classroom',
        })
      toBeDeleted = res.body.data
    })

    it('should return 204 when deleting existing room', async () => {
      const response = await request(app.getHttpServer())
        .delete(`/rooms/${toBeDeleted.id}`)
        .set('Authorization', `Bearer ${accessToken}`)

      expect(response.statusCode).toBe(204)
      expect(response.body).toStrictEqual({})
    })

    it('should return 204 when deleting non-existing room', async () => {
      await request(app.getHttpServer())
        .delete(`/rooms/${toBeDeleted.id}`)
        .set('Authorization', `Bearer ${accessToken}`)
      const response = await request(app.getHttpServer())
        .delete(`/rooms/${toBeDeleted.id}`)
        .set('Authorization', `Bearer ${accessToken}`)

      expect(response.statusCode).toBe(204)
      expect(response.body).toStrictEqual({})
    })

    it('should cascade soft-delete rooms when their building is deleted', async () => {
      const deleteBuildingRes = await request(app.getHttpServer())
        .delete(`/buildings/${buildingA.id}`)
        .set('Authorization', `Bearer ${accessToken}`)
      expect(deleteBuildingRes.statusCode).toBe(204)

      const getRoomRes = await request(app.getHttpServer())
        .get(`/rooms/${toBeDeleted.id}`)
        .set('Authorization', `Bearer ${accessToken}`)
      expect(getRoomRes.statusCode).toBe(404)

      const listRoomsRes = await request(app.getHttpServer())
        .get('/rooms')
        .set('Authorization', `Bearer ${accessToken}`)
      expect(listRoomsRes.body.data).toStrictEqual([])

      const deletedRoom = await dataSource.manager.findOne(RoomDBEntity, {
        where: { id: toBeDeleted.id },
        withDeleted: true,
      })
      expect(deletedRoom).not.toBeNull()
      expect(deletedRoom?.deletedAt).not.toBeNull()
    })

    it('should return 401 when Auth header is missing', async () => {
      const response = await request(app.getHttpServer()).delete(
        '/rooms/nothing',
      )

      excpectResponseMissingAuth(response)
    })

    it('should return 401 when Auth header is invalid', async () => {
      const response = await request(app.getHttpServer())
        .delete('/rooms/nothing')
        .set('Authorization', 'Bearer invalid')

      excpectResponseInvalidAuth(response)
    })
  })
})
