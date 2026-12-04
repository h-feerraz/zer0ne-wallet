import { expect, it } from 'vitest'
import { projectBalances } from '../projection/projected-balance'
import { buildCardStatements, firstStatementDueDate, purchaseInstallments } from './statements'

it.each([
  ['2026-12-10', 10, 20, '2026-12-20'],
  ['2026-12-11', 10, 20, '2027-01-20'],
  ['2026-12-10', 10, 5, '2027-01-05'],
  ['2027-02-28', 31, 30, '2027-03-30'],
])('assigns a purchase dated %s to the first due date after its closing', (date, closingDay, dueDay, expected) => {
  expect(firstStatementDueDate(date, { closingDay, dueDay })).toBe(expected)
})

it('distributes installments to consecutive due months without losing a cent', () => {
  expect(purchaseInstallments({
    id: 'p1', date: '2027-01-28', description: 'Compra',
    closingDay: 15, dueDay: 31, amountCents: 1000, installments: 3,
  }).map(({ dueDate, amountCents }) => [dueDate, amountCents])).toEqual([
    ['2027-02-28', 334], ['2027-03-31', 333], ['2027-04-30', 333],
  ])
})

it('groups old installments into separate overdue statements and uses the paid amount once checked', () => {
  const purchase = {
    id: 'p1', date: '2026-11-11', description: 'Compra anterior',
    closingDay: 10, dueDay: 20, amountCents: 10000, installments: 2,
  }
  const statements = buildCardStatements(
    { id: 'c1', name: 'Cartão' },
    [purchase, { ...purchase, id: 'p2', amountCents: 900, installments: 1 }],
    [{ dueDate: '2026-12-20', date: '2026-12-23', amountCents: 6000, purchaseTotalCents: 5900 }],
    '2027-03-01',
  )
  expect(statements).toMatchObject([
    { dueDate: '2026-12-20', date: '2026-12-23', status: 'confirmed', amountCents: 6000, differenceCents: 100 },
    { dueDate: '2027-01-20', date: '2027-01-20', status: 'planned', amountCents: 5000, differenceCents: null },
  ])
  expect(projectBalances(statements, '2027-02-01')[0]).toMatchObject({
    balance: -11000,
    entries: [{ dueDate: '2027-01-20' }],
  })
})
