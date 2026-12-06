const mockServer = Object.assign(vi.fn(), { listen: vi.fn() })
const mockApp = {
  init: vi.fn().mockResolvedValue(undefined),
  listen: vi.fn().mockResolvedValue(undefined),
  getHttpAdapter: vi.fn().mockReturnValue({
    getInstance: vi.fn().mockReturnValue(mockServer),
  }),
}
const mockCreate = vi.fn().mockResolvedValue(mockApp)
const mockConfigureApp = vi.fn()
const mockSwaggerSetup = vi.fn()
const mockSwaggerCreateDocument = vi.fn().mockReturnValue({})

vi.mock('@nestjs/core', () => ({
  NestFactory: {
    create: mockCreate,
  },
}))

vi.mock('./app.module.js', () => ({
  AppModule: class AppModule {},
}))

vi.mock('./configure-app.js', () => ({
  configureApp: mockConfigureApp,
}))

vi.mock('@nestjs/swagger', () => {
  class MockDocumentBuilder {
    addBearerAuth() {
      return this
    }
    addGlobalResponse() {
      return this
    }
    setTitle() {
      return this
    }
    setDescription() {
      return this
    }
    setVersion() {
      return this
    }
    build() {
      return {}
    }
  }

  return {
    DocumentBuilder: MockDocumentBuilder,
    getSchemaPath: vi
      .fn()
      .mockReturnValue('#/components/schemas/FailedResponse'),
    SwaggerModule: {
      createDocument: mockSwaggerCreateDocument,
      setup: mockSwaggerSetup,
    },
    ApiProperty: () => () => {},
    ApiPropertyOptional: () => () => {},
  }
})

describe('main bootstrap', () => {
  const originalVercel = process.env.VERCEL
  const originalPort = process.env.PORT

  beforeEach(() => {
    vi.resetModules()
    vi.clearAllMocks()
    delete process.env.VERCEL
    delete process.env.PORT
  })

  afterEach(() => {
    if (originalVercel === undefined) {
      delete process.env.VERCEL
    } else {
      process.env.VERCEL = originalVercel
    }

    if (originalPort === undefined) {
      delete process.env.PORT
    } else {
      process.env.PORT = originalPort
    }
  })

  it('calls app.init(), skips app.listen(), and exports Express server when VERCEL is set', async () => {
    process.env.VERCEL = '1'

    const mod = await import('./main.js')

    expect(mockCreate).toHaveBeenCalledTimes(1)
    expect(mockConfigureApp).toHaveBeenCalledExactlyOnceWith(mockApp)
    expect(mockSwaggerSetup).toHaveBeenCalledTimes(1)
    expect(mockApp.init).toHaveBeenCalledTimes(1)
    expect(mockApp.listen).not.toHaveBeenCalled()
    expect(mod.default).toBe(mockServer)
  })

  it('calls app.listen(8000) and exports Express server when VERCEL and PORT are unset', async () => {
    const mod = await import('./main.js')

    expect(mockApp.listen).toHaveBeenCalledExactlyOnceWith(8000)
    expect(mockApp.init).not.toHaveBeenCalled()
    expect(mod.default).toBe(mockServer)
  })

  it('calls app.listen(PORT) when VERCEL is unset and PORT is set', async () => {
    process.env.PORT = '4000'

    const mod = await import('./main.js')

    expect(mockApp.listen).toHaveBeenCalledExactlyOnceWith('4000')
    expect(mockApp.init).not.toHaveBeenCalled()
    expect(mod.default).toBe(mockServer)
  })
})
