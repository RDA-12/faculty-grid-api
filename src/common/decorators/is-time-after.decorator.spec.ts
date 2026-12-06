import { validate } from 'class-validator'
import { IsTimeAfter } from './is-time-after.decorator.js'

class TimeRangeSample {
  startTime?: string

  @IsTimeAfter('startTime', {
    message: 'endTime must be after startTime',
  })
  endTime?: string | null
}

class NonStrictTimeRangeSample {
  startTime?: string

  @IsTimeAfter('startTime', { strict: false })
  endTime?: string | null
}

describe('IsTimeAfter decorator', () => {
  it('passes when endTime is strictly after startTime', async () => {
    const sample = new TimeRangeSample()
    sample.startTime = '08:00'
    sample.endTime = '10:00'

    const errors = await validate(sample)
    expect(errors).toHaveLength(0)
  })

  it('fails when endTime equals startTime in default strict mode', async () => {
    const sample = new TimeRangeSample()
    sample.startTime = '08:00'
    sample.endTime = '08:00'

    const errors = await validate(sample)
    expect(errors).toHaveLength(1)
    expect(errors[0].property).toBe('endTime')
    expect(errors[0].constraints?.IsTimeAfter).toBe(
      'endTime must be after startTime',
    )
  })

  it('fails when endTime is earlier than startTime', async () => {
    const sample = new TimeRangeSample()
    sample.startTime = '10:00'
    sample.endTime = '08:00'

    const errors = await validate(sample)
    expect(errors).toHaveLength(1)
    expect(errors[0].property).toBe('endTime')
    expect(errors[0].constraints?.IsTimeAfter).toBe(
      'endTime must be after startTime',
    )
  })

  it('passes when endTime is undefined, null, or malformed', async () => {
    const sampleUndefined = new TimeRangeSample()
    sampleUndefined.startTime = '08:00'

    const sampleNull = new TimeRangeSample()
    sampleNull.startTime = '08:00'
    sampleNull.endTime = null

    const sampleMalformed = new TimeRangeSample()
    sampleMalformed.startTime = '25:00'
    sampleMalformed.endTime = '08:00'

    expect(await validate(sampleUndefined)).toHaveLength(0)
    expect(await validate(sampleNull)).toHaveLength(0)
    expect(await validate(sampleMalformed)).toHaveLength(0)
  })

  describe('non-strict mode', () => {
    it('passes when endTime equals startTime', async () => {
      const sample = new NonStrictTimeRangeSample()
      sample.startTime = '08:00'
      sample.endTime = '08:00'

      const errors = await validate(sample)
      expect(errors).toHaveLength(0)
    })

    it('fails when endTime is earlier than startTime', async () => {
      const sample = new NonStrictTimeRangeSample()
      sample.startTime = '10:00'
      sample.endTime = '08:00'

      const errors = await validate(sample)
      expect(errors).toHaveLength(1)
      expect(errors[0].property).toBe('endTime')
      expect(errors[0].constraints?.IsTimeAfter).toBe(
        'endTime must not be earlier than startTime',
      )
    })
  })
})
