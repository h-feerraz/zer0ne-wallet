import { ENTRY_TYPE_LABELS } from '@/entries/entry-types'
import { formatCents } from '@/lib/money'
import type { Entry } from '@/data/entries'
import type { ProjectedDay } from '@/projection/projected-balance'

const monthFormat = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' })
const dayFormat = new Intl.DateTimeFormat('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit', timeZone: 'UTC' })
const asDate = (date: string) => new Date(`${date}T00:00:00Z`)

function Day({ day, isToday }: { day: ProjectedDay<Entry>; isToday: boolean }) {
  const count = day.entries.length
  return (
    <li>
      <details className='group' data-testid='projected-day' data-date={day.date}>
        <summary className='flex cursor-pointer list-none items-center [&::-webkit-details-marker]:hidden justify-between gap-3 py-3 text-sm'>
          <span className='flex flex-col'>
            <span className={isToday ? 'font-semibold' : ''}>
              {isToday ? 'Hoje · ' : ''}
              {dayFormat.format(asDate(day.date))}
            </span>
            <span className='text-xs text-zinc-500'>
              {count === 0 ? 'Sem lançamentos' : count === 1 ? '1 lançamento' : `${count} lançamentos`}
            </span>
          </span>
          <span className={day.balance < 0 ? 'text-red-600' : ''}>{formatCents(day.balance)}</span>
        </summary>
        {count > 0 && (
          <ul className='mb-3 flex flex-col gap-2 rounded-md bg-zinc-50 px-3 py-2 dark:bg-zinc-900'>
            {day.entries.map((entry) => (
              <li key={entry.id} className='flex items-center justify-between gap-4 text-sm'>
                <span className='flex flex-col'>
                  <span>{entry.description || ENTRY_TYPE_LABELS[entry.type]}</span>
                  <span className='text-xs text-zinc-500'>{ENTRY_TYPE_LABELS[entry.type]}</span>
                </span>
                <span className={entry.type === 'income' ? 'text-green-700' : ''}>
                  {entry.type === 'income' ? '+' : '−'} {formatCents(entry.amountCents)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </details>
    </li>
  )
}

// Visualização Lista: one row per day, grouped by month. Tapping a day opens its entries.
export function ProjectedList({ days }: { days: ProjectedDay<Entry>[] }) {
  const months = Map.groupBy(days, (day) => day.date.slice(0, 7))
  return (
    <div className='mx-auto flex w-full max-w-md flex-col gap-4 px-6 pb-24'>
      {[...months].map(([month, monthDays]) => (
        <section key={month} aria-label={monthFormat.format(asDate(`${month}-01`))}>
          <h2 className='sticky top-0 bg-white py-2 text-sm font-semibold capitalize dark:bg-black'>
            {monthFormat.format(asDate(`${month}-01`))}
          </h2>
          <ul className='divide-y'>
            {monthDays.map((day) => (
              <Day key={day.date} day={day} isToday={day === days[0]} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}
