import { afterAll, beforeEach, expect, it } from 'vitest'
import { editCardOccurrence, skipCardOccurrence } from './card-recurrence'
import { listManagedRecurrences, updateRepetition } from './recurrence-management'
import { createLocalTestDb } from '../test/local-db'
import { archiveCard, confirmStatement, createCard, createCardPurchase, listCards, listStatements, undoStatementCheck, updateCard } from './cards'

const db = createLocalTestDb()
const schedule = { name: 'Cartão', closingDay: 10, dueDay: 20 }
const purchase = { date: '2026-11-11', description: 'Compras', amountCents: 10000, installments: 2 }

beforeEach(async () => {
  await db.user.deleteMany()
  await db.user.createMany({ data: ['a', 'b'].map((id) => ({ id, name: id, email: `${id}@example.com` })) })
})

afterAll(async () => {
  await db.user.deleteMany()
  await db.$disconnect()
})

it('only lets the card owner see it, post purchases, and edit it', async () => {
  const card = await createCard(db, 'b', schedule)
  expect(await listCards(db, 'a')).toEqual([])
  expect(await updateCard(db, 'a', card.id, { ...schedule, name: 'Outro' })).toBe(false)
  expect(await createCardPurchase(db, 'a', card.id, purchase)).toBe(false)
  expect(await archiveCard(db, 'a', card.id, '2026-12-04')).toBe(false)
  expect(await listCards(db, 'b')).toMatchObject([{ id: card.id, ...schedule }])
})

it('keeps prior installments on their original dates after a card is edited or removed', async () => {
  const card = await createCard(db, 'a', schedule)
  await createCardPurchase(db, 'a', card.id, purchase)
  expect(await updateCard(db, 'a', card.id, { ...schedule, dueDay: 25 })).toBe(true)
  expect(await archiveCard(db, 'a', card.id, '2026-12-04')).toBe(true)

  expect(await listCards(db, 'a')).toEqual([])
  expect(await createCardPurchase(db, 'a', card.id, purchase)).toBe(false)
  expect(await listStatements(db, 'a', '2027-03-01')).toMatchObject([
    { dueDate: '2026-12-20', amountCents: 5000 }, { dueDate: '2027-01-20', amountCents: 5000 },
  ])
})

it('confirms only an existing statement for the card owner, with the paid amount, and can undo it', async () => {
  const card = await createCard(db, 'a', schedule)
  await createCardPurchase(db, 'a', card.id, purchase)
  const payment = { date: '2026-12-22', amountCents: 5250 }
  expect(await confirmStatement(db, 'b', card.id, '2026-12-20', payment)).toBe(false)
  expect(await confirmStatement(db, 'a', card.id, '2026-12-21', payment)).toBe(false)
  expect(await confirmStatement(db, 'a', card.id, '2026-12-20', payment)).toBe(true)
  expect((await listStatements(db, 'a', '2027-01-01'))[0]).toMatchObject({ status: 'confirmed', date: '2026-12-22', amountCents: 5250, differenceCents: 250 })
  expect(await undoStatementCheck(db, 'b', card.id, '2026-12-20')).toBe(false)
  expect(await undoStatementCheck(db, 'a', card.id, '2026-12-20')).toBe(true)
  expect((await listStatements(db, 'a', '2027-01-01'))[0]).toMatchObject({ status: 'planned', date: '2026-12-20', amountCents: 5000, differenceCents: null })
})

it('generates recurring purchases in the card and only changes the selected occurrence', async () => {
  const card = await createCard(db, 'a', schedule)
  await createCardPurchase(db, 'a', card.id, { ...purchase, installments: 1 }, {
    every: { count: 1, unit: 'month' }, endDate: '2027-01-11',
  })
  const statements = await listStatements(db, 'a', '2027-03-01')
  expect(statements.map((row) => row.amountCents)).toEqual([10000, 10000, 10000])
  const source = statements[1].installments[0].recurrence!
  const input = { recurrenceId: source.id, occurrenceDate: source.date, date: '2026-12-11', amountCents: 12000, description: 'Ajustada' }
  expect(await editCardOccurrence(db, 'b', 'this', input)).toBe(false)
  expect(await editCardOccurrence(db, 'a', 'this', input)).toBe(true)
  expect((await listStatements(db, 'a', '2027-03-01')).map((row) => row.amountCents)).toEqual([10000, 12000, 10000])
})

it('preserves purchases with paid installments when editing all occurrences', async () => {
  const card = await createCard(db, 'a', schedule)
  await createCardPurchase(db, 'a', card.id, { ...purchase, installments: 1 }, {
    every: { count: 1, unit: 'month' }, endDate: '2027-01-11',
  })
  await confirmStatement(db, 'a', card.id, '2026-12-20', { date: '2026-12-20', amountCents: 10500 })
  const before = await listStatements(db, 'a', '2027-03-01')
  const source = before[1].installments[0].recurrence!
  expect(await editCardOccurrence(db, 'a', 'all', {
    recurrenceId: source.id, occurrenceDate: source.date, date: source.date, amountCents: 11000, description: 'Novo valor',
  })).toBe(true)
  const after = await listStatements(db, 'a', '2027-03-01')
  expect(after).toMatchObject([
    { status: 'confirmed', amountCents: 10500, purchaseTotalCents: 10000, installments: [{ amountCents: 10000 }] },
    { status: 'planned', amountCents: 11000 },
    { status: 'planned', amountCents: 11000 },
  ])
})

it('ends automatic purchases from tomorrow when removing a card', async () => {
  const card = await createCard(db, 'a', schedule)
  await createCardPurchase(db, 'a', card.id, { ...purchase, installments: 1 }, {
    every: { count: 1, unit: 'month' }, endDate: null,
  })
  await archiveCard(db, 'a', card.id, '2026-12-04')
  expect((await listStatements(db, 'a', '2027-03-01')).map((row) => row.dueDate)).toEqual(['2026-12-20'])
})

it('refuses a retroactive installment in a paid statement', async () => {
  const card = await createCard(db, 'a', schedule)
  await createCardPurchase(db, 'a', card.id, purchase)
  await confirmStatement(db, 'a', card.id, '2026-12-20', { date: '2026-12-20', amountCents: 5000 })
  expect(await createCardPurchase(db, 'a', card.id, purchase)).toBe(false)
  expect(await createCardPurchase(db, 'a', card.id, purchase, { every: { count: 1, unit: 'month' }, endDate: null })).toBe(false)
})

it('removes a customized unpaid occurrence outside the revised cadence', async () => {
  const card = await createCard(db, 'a', schedule)
  await createCardPurchase(db, 'a', card.id, { ...purchase, installments: 1 }, { every: { count: 1, unit: 'month' }, endDate: '2027-01-11' })
  const source = (await listStatements(db, 'a', '2027-03-01'))[1].installments[0].recurrence!
  await editCardOccurrence(db, 'a', 'this', { recurrenceId: source.id, occurrenceDate: source.date, date: source.date, amountCents: 12000, description: 'Editada' })
  expect(await updateRepetition(db, 'a', source.id, { every: { count: 2, unit: 'month' }, endDate: '2027-01-11' }, '2026-11-11')).toBe(true)
  expect((await listStatements(db, 'a', '2027-03-01')).map((s) => s.amountCents)).toEqual([10000, 10000])
})

it('keeps the rule, skipped occurrences, and projected statements when a cadence change conflicts with a paid statement', async () => {
  const card = await createCard(db, 'a', schedule)
  await createCardPurchase(db, 'a', card.id, { ...purchase, installments: 1 }, { every: { count: 2, unit: 'month' }, endDate: null })
  const source = (await listStatements(db, 'a', '2027-05-01'))[0].installments[0].recurrence!
  await skipCardOccurrence(db, 'a', { recurrenceId: source.id, occurrenceDate: '2027-01-11' })
  await createCardPurchase(db, 'a', card.id, { ...purchase, date: '2027-02-11', installments: 1 })
  await confirmStatement(db, 'a', card.id, '2027-03-20', { date: '2027-03-20', amountCents: 10000 })
  const beforeRules = await listManagedRecurrences(db, 'a')
  const beforeStatements = await listStatements(db, 'a', '2027-06-01')
  expect(await updateRepetition(db, 'a', source.id, { every: { count: 3, unit: 'month' }, endDate: null }, '2026-11-11')).toBe(false)
  expect(await listManagedRecurrences(db, 'a')).toEqual(beforeRules)
  expect(await listStatements(db, 'a', '2027-06-01')).toEqual(beforeStatements)
})
