import type { CallHandler, ExecutionContext } from '@nestjs/common'
import { lastValueFrom, of } from 'rxjs'
import {
  ConflictException,
  InvalidRequestError,
  InvalidRequestException,
  NotFoundException,
  UnexpectedException,
} from '../app-exception.js'
import {
  FailedResponse,
  InvalidRequestReponse,
  SuccessResponse,
} from '../app-response.js'
import { AppResult } from '../app-result.js'
import { ResponseTransformerIntereceptor } from './response-transformer.interceptor.js'

describe('ResponseTransformerIntereceptor', () => {
  const mockStatus = vi.fn()
  const mockResponse = {
    statusCode: 200,
    status: mockStatus,
  }
  const mockContext = {
    getType: () => 'http',
    switchToHttp: () => ({
      getResponse: () => mockResponse,
    }),
  } as unknown as ExecutionContext

  let interceptor: ResponseTransformerIntereceptor

  beforeEach(() => {
    interceptor = new ResponseTransformerIntereceptor()
    mockResponse.statusCode = 200
    vi.clearAllMocks()
  })

  it('should transform AppResult.success into SuccessResponse', async () => {
    const next: CallHandler = {
      handle: () => of(AppResult.success({ id: '1' })),
    }

    const obs = await interceptor.intercept(mockContext, next)
    const result = await lastValueFrom(obs)

    expect(result).toStrictEqual(new SuccessResponse(200, { id: '1' }))
  })

  it('should transform NotFoundException into Indonesian FailedResponse', async () => {
    const exception = new NotFoundException('Fakultas tidak ditemukan.')
    const next: CallHandler = {
      handle: () => of(AppResult.failed(exception)),
    }

    const obs = await interceptor.intercept(mockContext, next)
    const result = await lastValueFrom(obs)

    expect(mockStatus).toHaveBeenCalledExactlyOnceWith(404)
    expect(result).toStrictEqual(
      new FailedResponse(
        404,
        'Data tidak ditemukan',
        'Fakultas tidak ditemukan.',
      ),
    )
  })

  it('should mask UnexpectedException detail with generic Indonesian message', async () => {
    const exception = new UnexpectedException(
      'QueryFailedError: secret internal database error',
    )
    const next: CallHandler = {
      handle: () => of(AppResult.failed(exception)),
    }

    const obs = await interceptor.intercept(mockContext, next)
    const result = await lastValueFrom(obs)

    expect(mockStatus).toHaveBeenCalledExactlyOnceWith(500)
    expect(result).toStrictEqual(
      new FailedResponse(
        500,
        'Kesalahan server',
        'Terjadi kesalahan pada server. Silakan coba lagi nanti.',
      ),
    )
  })

  it('should transform InvalidRequestException into Indonesian InvalidRequestReponse while preserving constraints', async () => {
    const errors = [
      new InvalidRequestError({
        property: 'name',
        value: '',
        constraints: ['name should not be empty'],
      }),
    ]
    const exception = new InvalidRequestException(errors)
    const next: CallHandler = {
      handle: () => of(AppResult.failed(exception)),
    }

    const obs = await interceptor.intercept(mockContext, next)
    const result = await lastValueFrom(obs)

    expect(mockStatus).toHaveBeenCalledExactlyOnceWith(422)
    expect(result).toStrictEqual(new InvalidRequestReponse(errors))
  })

  it('should return undefined for 204 when handler returns undefined or AppResult.success(null)', async () => {
    mockResponse.statusCode = 204

    const undefinedObs = await interceptor.intercept(mockContext, {
      handle: () => of(undefined),
    })
    const undefinedResult = await lastValueFrom(undefinedObs)

    expect(undefinedResult).toBeUndefined()
    expect(mockStatus).not.toHaveBeenCalled()

    const appResultObs = await interceptor.intercept(mockContext, {
      handle: () => of(AppResult.success(null)),
    })
    const appResultValue = await lastValueFrom(appResultObs)

    expect(appResultValue).toBeUndefined()
    expect(mockStatus).not.toHaveBeenCalled()
  })

  it('should override 204 with exception status and FailedResponse when handler returns AppResult.failed', async () => {
    mockResponse.statusCode = 204
    const message =
      'Hanya tahun akademik berstatus direncanakan yang dapat dihapus.'
    const exception = new ConflictException(message)

    const obs = await interceptor.intercept(mockContext, {
      handle: () => of(AppResult.failed(exception)),
    })
    const result = await lastValueFrom(obs)

    expect(mockStatus).toHaveBeenCalledExactlyOnceWith(409)
    expect(result).toStrictEqual(
      new FailedResponse(409, 'Konflik data', message),
    )
  })
})
