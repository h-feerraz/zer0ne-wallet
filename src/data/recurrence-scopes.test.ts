import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { occurrences } from '../recurrence/occurrences'
import { createLocalTestDb } from '../test/local-db'
import { restoreOccurrence, updateRepetition } from './recurrence-management'
import { listEntries } from './entries'
import { confirmOccurrence, createRecurrence, deleteRecurrence, listRecurrences } from './recurrences'
import { editAll, editFollowing, editOnlyThis, previewEditAll, skipOccurrence, listSkips } from './recurrence-scopes'

// Integration test (seam 2): the three scopes of editing an occurrence, against the test database.
const db = createLocalTestDb()
let userA: string
let userB: string

beforeEach(async () => {
  await db.user.deleteMany()
  const users = await db.user.createManyAndReturn({ data: ['a', 'b'].map((id) => ({ id, name: id, email: `${id}@example.com` })) })
  ;[userA, userB] = users.map((u) => u.id)
})

afterAll(async () => {
  await db.user.deleteMany()
  await db.$disconnect()
})

const rent = { type: 'expense', amountCents: 100_000, description: 'Aluguel', startDate: '2027-01-05', every: { count: 1, unit: 'month' }, endDate: null } as const
const changes = { type: 'expense', amountCents: 120_000, description: 'Aluguel novo' } as const
const confirm = (recurrenceId: string, occurrenceDate: string, amountCents = 100_000) =>
  confirmOccurrence(db, userA, { recurrenceId, occurrenceDate, date: occurrenceDate, amountCents })

describe('only this occurrence', () => {
  it('creates a planned entry linked to the occurrence, with its own date and values', async () => {
    const rule = await createRecurrence(db, userA, rent)

    const entry = await editOnlyThis(db, userA, { recurrenceId: rule.id, occurrenceDate: '2027-02-05', ...changes, date: '2027-02-07' })

    expect(entry).toMatchObject({ recurrenceId: rule.id, occurrenceDate: '2027-02-05', status: 'planned', date: '2027-02-07', amountCents: 120_000, description: 'Aluguel novo' })
    expect(await listEntries(db, userA)).toEqual([entry])
    expect(await listRecurrences(db, userA)).toEqual([rule]) // the rule itself is untouched
  })

  it('edits the entry again instead of creating a second one, and keeps a confirmed status', async () => {
    const rule = await createRecurrence(db, userA, rent)
    await confirm(rule.id, '2027-02-05')

    const entry = await editOnlyThis(db, userA, { recurrenceId: rule.id, occurrenceDate: '2027-02-05', ...changes, date: '2027-02-06' })

    expect(entry).toMatchObject({ status: 'confirmed', date: '2027-02-06', amountCents: 120_000 })
    expect(await listEntries(db, userA)).toHaveLength(1)
  })

  it('refuses a date the rule does not produce, a skipped one, and another user’s rule', async () => {
    const rule = await createRecurrence(db, userA, rent)
    const input = { recurrenceId: rule.id, ...changes, date: '2027-02-07' }
    await skipOccurrence(db, userA, { recurrenceId: rule.id, occurrenceDate: '2027-03-05' })

    expect(await editOnlyThis(db, userA, { ...input, occurrenceDate: '2027-02-06' })).toBeNull()
    expect(await editOnlyThis(db, userA, { ...input, occurrenceDate: '2027-03-05' })).toBeNull()
    expect(await editOnlyThis(db, userB, { ...input, occurrenceDate: '2027-02-05' })).toBeNull()
    expect(await listEntries(db, userA)).toEqual([])
  })
})

describe('deleting the whole rule', () => {
  it('also deletes the planned entries of edited occurrences, and keeps the confirmed ones', async () => {
    const rule = await createRecurrence(db, userA, rent)
    await editOnlyThis(db, userA, { recurrenceId: rule.id, occurrenceDate: '2027-02-05', ...changes, date: '2027-02-05' })
    await confirm(rule.id, '2027-03-05')

    await deleteRecurrence(db, userA, rule.id)

    expect(await listEntries(db, userA)).toMatchObject([{ status: 'confirmed', recurrenceId: null, occurrenceDate: null }])
  })
})

describe('skipping one occurrence (delete only this)', () => {
  it('records the skip, once', async () => {
    const rule = await createRecurrence(db, userA, rent)
    const input = { recurrenceId: rule.id, occurrenceDate: '2027-02-05' }

    expect(await skipOccurrence(db, userA, input)).toBe(true)
    expect(await skipOccurrence(db, userA, input)).toBe(false)
    expect(await listSkips(db, userA)).toEqual([input])
    expect(await confirm(rule.id, input.occurrenceDate)).toBeNull()
  })

  it('refuses a date the rule does not produce and another user’s rule; user B does not read the skips', async () => {
    const rule = await createRecurrence(db, userA, rent)

    expect(await skipOccurrence(db, userA, { recurrenceId: rule.id, occurrenceDate: '2027-02-06' })).toBe(false)
    expect(await skipOccurrence(db, userB, { recurrenceId: rule.id, occurrenceDate: '2027-02-05' })).toBe(false)
    await skipOccurrence(db, userA, { recurrenceId: rule.id, occurrenceDate: '2027-02-05' })
    expect(await listSkips(db, userB)).toEqual([])
  })

  it('replaces a planned linked entry by the skip, and refuses a confirmed one', async () => {
    const rule = await createRecurrence(db, userA, rent)
    await editOnlyThis(db, userA, { recurrenceId: rule.id, occurrenceDate: '2027-02-05', ...changes, date: '2027-02-05' })
    await confirm(rule.id, '2027-03-05')

    expect(await skipOccurrence(db, userA, { recurrenceId: rule.id, occurrenceDate: '2027-02-05' })).toBe(true)
    expect(await skipOccurrence(db, userA, { recurrenceId: rule.id, occurrenceDate: '2027-03-05' })).toBe(false)
    expect(await listEntries(db, userA)).toMatchObject([{ occurrenceDate: '2027-03-05' }])
  })

  it('goes away with the rule', async () => {
    const rule = await createRecurrence(db, userA, rent)
    await skipOccurrence(db, userA, { recurrenceId: rule.id, occurrenceDate: '2027-02-05' })

    await deleteRecurrence(db, userA, rule.id)

    expect(await listSkips(db, userA)).toEqual([])
  })
})

describe('this one and the following', () => {
  it('ends the rule the day before and creates a new one from this occurrence', async () => {
    const rule = await createRecurrence(db, userA, rent)

    const next = await editFollowing(db, userA, { recurrenceId: rule.id, occurrenceDate: '2027-03-05', ...changes })

    expect(next).toMatchObject({ ...changes, startDate: '2027-03-05', every: rent.every, endDate: null })
    expect(next!.id).not.toBe(rule.id)
    expect(await listRecurrences(db, userA)).toEqual([{ ...rule, endDate: '2027-03-04' }, next])
  })

  it('moves the later links and skips to the new rule, and leaves the earlier ones and the confirmed amounts', async () => {
    const rule = await createRecurrence(db, userA, rent)
    await confirm(rule.id, '2027-02-05')
    const march = await confirm(rule.id, '2027-03-05')
    await editOnlyThis(db, userA, { recurrenceId: rule.id, occurrenceDate: '2027-04-05', ...changes, date: '2027-04-09' })
    await skipOccurrence(db, userA, { recurrenceId: rule.id, occurrenceDate: '2027-05-05' })

    const next = await editFollowing(db, userA, { recurrenceId: rule.id, occurrenceDate: '2027-03-05', ...changes })

    const entries = await listEntries(db, userA)
    expect(entries.map((e) => [e.occurrenceDate, e.recurrenceId])).toEqual([
      ['2027-04-05', next!.id], // the list is newest first
      ['2027-03-05', next!.id],
      ['2027-02-05', rule.id],
    ])
    expect(entries.find((e) => e.id === march!.id)?.amountCents).toBe(100_000) // confirmed ones keep their values
    expect(await listSkips(db, userA)).toEqual([{ recurrenceId: next!.id, occurrenceDate: '2027-05-05' }])
  })

  it('gives this and the later planned entries the new values, keeping their dates; confirmed ones keep theirs', async () => {
    const rule = await createRecurrence(db, userA, rent)
    await confirm(rule.id, '2027-03-05')
    await editOnlyThis(db, userA, { recurrenceId: rule.id, occurrenceDate: '2027-04-05', type: 'expense', amountCents: 90_000, description: 'Aluguel', date: '2027-04-09' })

    await editFollowing(db, userA, { recurrenceId: rule.id, occurrenceDate: '2027-03-05', ...changes })

    const entries = await listEntries(db, userA)
    expect(entries.find((e) => e.occurrenceDate === '2027-04-05')).toMatchObject({ ...changes, date: '2027-04-09', status: 'planned' })
    expect(entries.find((e) => e.occurrenceDate === '2027-03-05')).toMatchObject({ amountCents: 100_000, status: 'confirmed' })
  })

  it('splitting a rule on the 31st in February keeps the 31st, so a later link still matches its occurrence', async () => {
    const rule = await createRecurrence(db, userA, { ...rent, startDate: '2027-01-31' })
    await editOnlyThis(db, userA, { recurrenceId: rule.id, occurrenceDate: '2027-03-31', type: 'expense', amountCents: 100_000, description: 'Aluguel', date: '2027-03-31' })

    const next = await editFollowing(db, userA, { recurrenceId: rule.id, occurrenceDate: '2027-02-28', ...changes })

    const [, saved] = await listRecurrences(db, userA)
    expect(saved).toEqual(next)
    expect(occurrences(saved, '2027-02-01', '2027-05-01')).toEqual(['2027-02-28', '2027-03-31', '2027-04-30'])
    expect(await listEntries(db, userA)).toMatchObject([{ occurrenceDate: '2027-03-31', recurrenceId: next!.id }])
  })

  it('edits the rule in place when this is the first occurrence', async () => {
    const rule = await createRecurrence(db, userA, rent)
    await confirm(rule.id, '2027-01-05')

    const next = await editFollowing(db, userA, { recurrenceId: rule.id, occurrenceDate: '2027-01-05', ...changes })

    expect(next).toEqual({ ...rule, ...changes })
    expect(await listRecurrences(db, userA)).toEqual([next])
    expect(await listEntries(db, userA)).toMatchObject([{ recurrenceId: rule.id }])
  })

  it('refuses a bad date and another user’s rule, changing nothing', async () => {
    const rule = await createRecurrence(db, userA, rent)

    expect(await editFollowing(db, userA, { recurrenceId: rule.id, occurrenceDate: '2027-03-06', ...changes })).toBeNull()
    expect(await editFollowing(db, userB, { recurrenceId: rule.id, occurrenceDate: '2027-03-05', ...changes })).toBeNull()
    expect(await listRecurrences(db, userA)).toEqual([rule])
  })
})

describe('all occurrences', () => {
  it('changes the rule and every linked entry, the confirmed ones too, but not their dates', async () => {
    const rule = await createRecurrence(db, userA, rent)
    await confirm(rule.id, '2027-01-05', 99_000)
    await editOnlyThis(db, userA, { recurrenceId: rule.id, occurrenceDate: '2027-02-05', ...changes, amountCents: 130_000, date: '2027-02-08' })

    const updated = await editAll(db, userA, { recurrenceId: rule.id, ...changes })

    expect(updated).toEqual({ ...rule, ...changes })
    expect(await listEntries(db, userA)).toMatchObject([
      { status: 'planned', date: '2027-02-08', amountCents: 120_000, description: 'Aluguel novo' },
      { status: 'confirmed', date: '2027-01-05', amountCents: 120_000, description: 'Aluguel novo' },
    ])
  })

  it("does not touch another user's rule or entries", async () => {
    const ruleOfB = await createRecurrence(db, userB, rent)

    expect(await editAll(db, userA, { recurrenceId: ruleOfB.id, ...changes })).toBeNull()
    expect(await listRecurrences(db, userB)).toEqual([ruleOfB])
  })

  it('previews the confirmed entries it would change and the balance impact', async () => {
    const rule = await createRecurrence(db, userA, rent)
    await confirm(rule.id, '2027-01-05')
    await confirm(rule.id, '2027-02-05', 110_000)
    await editOnlyThis(db, userA, { recurrenceId: rule.id, occurrenceDate: '2027-03-05', ...changes, date: '2027-03-05' }) // planned: not counted

    expect(await previewEditAll(db, userA, { recurrenceId: rule.id, ...changes })).toEqual({ count: 2, balanceChangeCents: -30_000 })
    expect(await previewEditAll(db, userB, { recurrenceId: rule.id, ...changes })).toBeNull()
  })
})

it('restores a skipped occurrence only for its owner', async () => {
  const rule = await createRecurrence(db, userA, rent)
  const key = { recurrenceId: rule.id, occurrenceDate: '2027-02-05' }
  await skipOccurrence(db, userA, key)
  expect(await restoreOccurrence(db, userB, key)).toBe(false)
  expect(await restoreOccurrence(db, userA, key)).toBe(true)
  expect(await listSkips(db, userA)).toEqual([])
})

it('changes a rule cadence and end date while preserving actual confirmed entries', async () => {
  const rule = await createRecurrence(db, userA, rent)
  const key = { recurrenceId: rule.id, occurrenceDate: '2027-03-05' }
  await skipOccurrence(db, userA, key)
  await confirm(rule.id, '2027-02-05', 95000)
  const newPattern = { every: { count: 2, unit: 'month' }, endDate: '2027-04-01' } as const

  expect(await updateRepetition(db, userB, rule.id, newPattern, rent.startDate)).toBe(false)
  expect(await updateRepetition(db, userA, rule.id, newPattern, rent.startDate)).toBe(true)
  const [updated] = await listRecurrences(db, userA)
  expect(occurrences(updated, rent.startDate, '2028-01-01')).toEqual(['2027-01-05', '2027-03-05'])
  expect(await listSkips(db, userA)).toEqual([key])
  expect(await listEntries(db, userA)).toMatchObject([{ status: 'confirmed', amountCents: 95000, recurrenceId: null, occurrenceDate: null }])
})
