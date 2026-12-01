import { applyDecorators, Type } from '@nestjs/common'
import {
  ApiExtraModels,
  ApiProperty,
  ApiResponse,
  getSchemaPath,
  ReferenceObject,
  SchemaObject,
} from '@nestjs/swagger'
import { PaginationOut } from './pagination.js'

/**
 * Base response data
 */
export abstract class AppResponse<_> {
  constructor(status: number) {
    this.status = status
  }

  @ApiProperty({ description: 'HTTP status code' })
  readonly status: number
}

/**
 * Response data when response is success
 */
export class SuccessResponse<T> extends AppResponse<T> {
  constructor(status: number, data: T | null) {
    super(status)
    this.data = data
  }

  /** data that will be returned to client */
  @ApiProperty()
  readonly data: T | null
}

export class PaginatedSucessResponse<T> extends SuccessResponse<T[]> {
  constructor(status: number, data: T[], pagination: PaginationOut) {
    super(status, data)
    this.pagination = pagination
  }

  @ApiProperty()
  readonly pagination: PaginationOut
}

export class FailedResponse<T> extends AppResponse<T> {
  constructor(status: number, title: string, detail: string) {
    super(status)
    this.title = title
    this.detail = detail
  }

  /** short human-readable summary of the failure */
  @ApiProperty({ description: 'short human-readable summary of the failure' })
  readonly title: string

  /** human-readable explanation of the failure */
  @ApiProperty({ description: 'human-readable explantion of the failure' })
  readonly detail: string
}

class InvalidRequestErrorResponseData {
  constructor({
    property,
    value,
    constraints,
  }: Required<InvalidRequestErrorResponseData>) {
    this.property = property
    this.value = value
    this.constraints = constraints
  }

  /** property name that has error */
  @ApiProperty({ description: 'property name which its value is invalid' })
  readonly property: string

  /** current invalid value */
  @ApiProperty({ description: 'invalid value supplied by client' })
  readonly value: any

  /** list of constraints violated by current value */
  @ApiProperty({ description: 'list of constraints violated by the value' })
  readonly constraints: string[]
}

export class InvalidRequestReponse<T> extends FailedResponse<T> {
  constructor(errors: InvalidRequestErrorResponseData[]) {
    super(
      422,
      'Permintaan tidak valid',
      'Terdapat data yang tidak valid pada permintaan. Periksa daftar kesalahan untuk detailnya.',
    )
    this.errors = errors
  }

  /** List of errors from the request */
  @ApiProperty({ type: [InvalidRequestErrorResponseData] })
  readonly errors: InvalidRequestErrorResponseData[]
}

type BaseResponseArgs = {
  status: number
  description?: string
}

type ApiSuccessResponseArgs<TModel> = {
  model: TModel
  isArray?: boolean
} & BaseResponseArgs

/** Respose decorator for swagger API Success */
export const ApiSuccessResponse = <TModel extends Type<any>>({
  status,
  model,
  description,
  isArray = false,
}: ApiSuccessResponseArgs<TModel>) => {
  let properties: Record<string, SchemaObject | ReferenceObject> = {
    status: {
      example: status,
    },
  }
  if (isArray) {
    properties.data = {
      type: 'array',
      items: {
        $ref: getSchemaPath(model),
      },
    }
    properties.pagination = {
      $ref: getSchemaPath(PaginationOut),
    }
  } else {
    properties.data = {
      $ref: getSchemaPath(model),
    }
  }

  return applyDecorators(
    ApiExtraModels(model),
    ApiResponse({
      status: status,
      description: description,
      schema: {
        title: `SuccessResponseOf${isArray ? model.name + 'Array' : model.name}`,
        allOf: [
          { $ref: getSchemaPath(SuccessResponse) },
          {
            properties: {
              status: {
                example: status,
              },
              data: isArray
                ? {
                    type: 'array',
                    items: {
                      $ref: getSchemaPath(model),
                    },
                  }
                : {
                    $ref: getSchemaPath(model),
                  },
              pagination: {
                $ref: getSchemaPath(PaginationOut),
              },
            },
          },
        ],
      },
    }),
  )
}

/** Respose decorator for swagger API Success */
export const ApiFailedResponse = ({
  status,
  description,
}: BaseResponseArgs) => {
  return applyDecorators(
    ApiExtraModels(FailedResponse),
    ApiResponse({
      status: status,
      description: description,
      schema: {
        allOf: [
          { $ref: getSchemaPath(FailedResponse) },
          {
            properties: {
              status: {
                example: status,
              },
            },
          },
        ],
      },
    }),
  )
}

/** Response decorator for Swagger invalid request body */
export const ApiInvalidRequestResponse = ({
  description,
}: {
  description: string
}) => {
  return applyDecorators(
    ApiExtraModels(InvalidRequestReponse),
    ApiResponse({
      status: 422,
      description: description,
      schema: {
        allOf: [
          { $ref: getSchemaPath(InvalidRequestReponse) },
          {
            properties: {
              status: {
                example: 422,
              },
            },
          },
        ],
      },
    }),
  )
}
