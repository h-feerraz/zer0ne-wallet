import { ChevronDown } from 'lucide-react'
import type { CardStatement } from '@/card/statements'
import { ENTRY_TYPE_LABELS } from '@/entries/entry-types'
import { formatCents } from '@/lib/money'
import { entryStatus, type DisplayStatus } from '@/entries/entry-status'
import { EntryActions } from './entry-actions'
import type { DailyExpense } from '@/data/daily-expenses'
import type { Entry } from '@/data/entries'
import type { ProjectedDay } from '@/projection/projected-balance'
import { BalanceAmount } from './balance-amount'
import { DailyExpenseActions } from './daily-expense-actions'
import { StatementRow } from './statement-row'

export type WalletEntry = Entry | CardStatement
export type WalletDay = ProjectedDay<WalletEntry, DailyExpense>

const monthFormat = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' })
const dayFormat = new Intl.DateTimeFormat('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit', timeZone: 'UTC' })
const asDate = (date: string) => new Date(`${date}T00:00:00Z`)

const STATUS_LABEL: Record<DisplayStatus, string> = { planned: 'Previsto', confirmed: 'Confirmado', overdue: 'Atrasado' }
const STATUS_STYLE: Record<DisplayStatus, string> = {
  planned: 'text-muted-foreground',
  confirmed: 'text-green-700 dark:text-green-400',
  overdue: 'font-medium text-red-600 dark:text-red-400',
}

function EntryRows({ entries, today, showDate = false }: { entries: WalletEntry[]; today: string; showDate?: boolean }) {
  return (
    <ul className='mb-3 flex flex-col gap-2 rounded-md bg-zinc-50 px-3 py-2 dark:bg-zinc-900'>
      {entries.map((entry) => {
        if ('cardId' in entry) return <StatementRow key={entry.id} statement={entry} today={today} />
        const status = entryStatus(entry, today)
        return (
          <li key={entry.id} data-testid='entry' data-status={status} className='flex items-center justify-between gap-2 text-sm'>
            <span className='flex min-w-0 flex-col'>
              <span className='truncate'>{entry.description || ENTRY_TYPE_LABELS[entry.type]}</span>
              <span className='text-xs text-muted-foreground'>
                {showDate || status === 'overdue' ? `${dayFormat.format(asDate(entry.date))} · ` : ''}
                {ENTRY_TYPE_LABELS[entry.type]}
                {entry.recurrenceId !== null && ' · Recorrente'} · <span className={STATUS_STYLE[status]}>{STATUS_LABEL[status]}</span>
              </span>
            </span>
            <span className={entry.type === 'income' ? 'ml-auto text-green-700 dark:text-green-400' : 'ml-auto'}>
              {entry.type === 'income' ? '+' : '−'} {formatCents(entry.amountCents)}
            </span>
            <EntryActions entry={entry} />
          </li>
        )
      })}
    </ul>
  )
}

// Diário of the day: what was spent, one row per expense, or the planned value while nothing was spent.
function DailyRows({ daily }: { daily: WalletDay['daily'] }) {
  if (daily.source === 'planned') {
    if (daily.cents === 0) return null
    return (
      <p data-testid='daily' data-source='planned' className='mb-3 flex justify-between px-3 text-sm text-muted-foreground'>
        <span>Diário previsto</span>
        <span>− {formatCents(daily.cents)}</span>
      </p>
    )
  }
  return (
    <div data-testid='daily' data-source='spent' className='mb-3 flex flex-col gap-1'>
      <p className='flex justify-between px-3 text-sm font-medium'>
        <span>Gastos do diário</span>
        <span>− {formatCents(daily.cents)}</span>
      </p>
      <ul className='flex flex-col gap-2 rounded-md bg-zinc-50 px-3 py-2 dark:bg-zinc-900'>
        {daily.expenses.map((expense) => (
          <li key={expense.id} data-testid='daily-expense' className='flex items-center justify-between gap-2 text-sm'>
            <span className='truncate'>{expense.description || 'Gasto do diário'}</span>
            <span className='ml-auto'>− {formatCents(expense.amountCents)}</span>
            <DailyExpenseActions expense={expense} />
          </li>
        ))}
      </ul>
    </div>
  )
}

function Chevron() {
  return <ChevronDown aria-hidden className='size-4 shrink-0 text-zinc-400 transition-transform group-open:rotate-180' />
}

function Day({ day, isToday, today }: { day: WalletDay; isToday: boolean; today: string }) {
  const count = day.entries.length
  const overdue = day.entries.filter((entry) => entryStatus(entry, today) === 'overdue').length
  return (
    <li>
      <details className='group' data-testid='projected-day' data-date={day.date}>
        <summary className='flex cursor-pointer list-none items-center [&::-webkit-details-marker]:hidden justify-between gap-3 py-3 text-sm'>
          <span className='flex flex-col'>
            <span className={isToday ? 'font-semibold' : ''}>
              {isToday ? 'Hoje · ' : ''}
              {dayFormat.format(asDate(day.date))}
            </span>
            <span className='text-xs text-muted-foreground'>
              {count === 0 ? 'Sem lançamentos' : count === 1 ? '1 lançamento' : `${count} lançamentos`}
              {overdue > 0 && (
                <span className='text-red-600 dark:text-red-400'> · {overdue === 1 ? '1 atrasado' : `${overdue} atrasados`}</span>
              )}
            </span>
          </span>
          <span className='flex items-center gap-2'>
            <BalanceAmount cents={day.balance} color={day.color} />
            <Chevron />
          </span>
        </summary>
        <DayDetails day={day} today={today} />
      </details>
    </li>
  )
}

export function DayDetails({ day, today }: { day: WalletDay; today: string }) {
  return (
    <>
      {day.entries.length > 0 && <EntryRows entries={day.entries} today={today} />}
      <DailyRows daily={day.daily} />
    </>
  )
}

// Visualização Lista: one row per day, grouped by month. Tapping a day opens its entries.
export function ProjectedList({ days, today }: { days: WalletDay[]; today: string }) {
  const months = new Map<string, WalletDay[]>()
  for (const day of days) {
    const month = day.date.slice(0, 7)
    const group = months.get(month)
    if (group) group.push(day)
    else months.set(month, [day])
  }
  return (
    <div className='mx-auto flex w-full max-w-md flex-col gap-4 px-6 pb-24'>
      {[...months].map(([month, monthDays]) => (
        <section key={month} aria-labelledby={`month-${month}`}>
          <h2 id={`month-${month}`} className='sticky top-0 bg-white py-2 text-sm font-semibold capitalize dark:bg-black'>
            {monthFormat.format(asDate(`${month}-01`))}
          </h2>
          <ul className='divide-y'>
            {monthDays.map((day) => (
              <Day key={day.date} day={day} isToday={day === days[0]} today={today} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}

const plural = (n: number, one: string, many: string) => (n === 1 ? `1 ${one}` : `${n} ${many}`)

// Confirmed entries and gastos do diário dated before today count in today's balance but have no day
// in the List, so they are kept reachable here, most recent first. Overdue entries are on today instead.
export function PastEntries({ entries, dailyExpenses, today }: { entries: WalletEntry[]; dailyExpenses: DailyExpense[]; today: string }) {
  if (entries.length === 0 && dailyExpenses.length === 0) return null
  const sorted = [...entries].sort((a, b) => b.date.localeCompare(a.date))
  const sortedDaily = [...dailyExpenses].sort((a, b) => b.date.localeCompare(a.date))
  const counts = [
    entries.length > 0 && plural(entries.length, 'lançamento', 'lançamentos'),
    dailyExpenses.length > 0 && plural(dailyExpenses.length, 'gasto do diário', 'gastos do diário'),
  ].filter(Boolean)
  return (
    <div className='mx-auto w-full max-w-md px-6'>
      <details className='group' data-testid='past-entries'>
        <summary className='flex cursor-pointer list-none items-center justify-between gap-3 py-3 text-sm text-muted-foreground [&::-webkit-details-marker]:hidden'>
          <span>
            Antes de hoje · {counts.join(' · ')}
          </span>
          <Chevron />
        </summary>
        {sorted.length > 0 && <EntryRows entries={sorted} today={today} showDate />}
        {sortedDaily.length > 0 && (
          <ul data-testid='past-daily' className='mb-3 flex flex-col gap-2 rounded-md bg-zinc-50 px-3 py-2 dark:bg-zinc-900'>
            {sortedDaily.map((expense) => (
              <li key={expense.id} data-testid='daily-expense' className='flex items-center justify-between gap-2 text-sm'>
                <span className='flex min-w-0 flex-col'>
                  <span className='truncate'>{expense.description || 'Gasto do diário'}</span>
                  <span className='text-xs text-muted-foreground'>{dayFormat.format(asDate(expense.date))} · Gasto do diário</span>
                </span>
                <span className='ml-auto'>− {formatCents(expense.amountCents)}</span>
                <DailyExpenseActions expense={expense} />
              </li>
            ))}
          </ul>
        )}
      </details>
    </div>
  )
}
