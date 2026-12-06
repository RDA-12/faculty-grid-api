import {
  registerDecorator,
  type ValidationArguments,
  type ValidationOptions,
  ValidatorConstraint,
  type ValidatorConstraintInterface,
} from 'class-validator'

const TIME_ONLY_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/

export type IsTimeAfterOptions = ValidationOptions & { strict?: boolean }

@ValidatorConstraint({ name: 'IsTimeAfter', async: false })
export class IsTimeAfterConstraint implements ValidatorConstraintInterface {
  validate(endTime: unknown, args: ValidationArguments): boolean {
    const [relatedPropertyName, strict] = args.constraints as [string, boolean]
    const startTime = (args.object as Record<string, unknown>)[
      relatedPropertyName
    ]

    if (
      typeof startTime !== 'string' ||
      typeof endTime !== 'string' ||
      !TIME_ONLY_REGEX.test(startTime) ||
      !TIME_ONLY_REGEX.test(endTime)
    ) {
      return true
    }

    return strict ? endTime > startTime : endTime >= startTime
  }

  defaultMessage(args: ValidationArguments): string {
    const [relatedPropertyName, strict] = args.constraints as [string, boolean]
    return strict
      ? `${args.property} must be after ${relatedPropertyName}`
      : `${args.property} must not be earlier than ${relatedPropertyName}`
  }
}

export function IsTimeAfter(property: string, options?: IsTimeAfterOptions) {
  const { strict = true, ...validationOptions } = options ?? {}
  return function (object: object, propertyName: string) {
    registerDecorator({
      target: object.constructor,
      propertyName,
      options: validationOptions,
      constraints: [property, strict],
      validator: IsTimeAfterConstraint,
    })
  }
}
