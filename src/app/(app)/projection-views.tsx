'use client'

import { useEffect, useRef } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { buttonVariants } from '@/components/ui/button'
import { formatCents } from '@/lib/money'
import type { BalanceColor } from '@/projection/balance-color'
import { addDays, addMonths, daysBetween, parseDay } from '@/projection/calendar'
import { BalanceAmount } from './balance-amount'
import { DayDetails, ProjectedList, type WalletDay } from './projected-list'

const monthLabel = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' })
const dayLabel = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' })
const compactAmount = new Intl.NumberFormat('pt-BR', { notation: 'compact', maximumFractionDigits: 1 })
const calendarColors: Record<BalanceColor, { className: string; label: string }> = {
  green: { className: 'bg-green-50 text-green-900 dark:bg-green-950 dark:text-green-200', label: 'Saldo acima do limite de atenção' },
  yellow: { className: 'bg-amber-50 text-amber-900 dark:bg-amber-950 dark:text-amber-100', label: 'Atenção' },
  red: { className: 'bg-red-50 text-red-900 dark:bg-red-950 dark:text-red-200', label: 'Saldo negativo' },
}
const weekdays = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado']
const dateLink = (date: string) => `/?day=${date}`

// The entire projection is already available here. Keep changing its presentation local while
// retaining shareable URLs and browser history; mutations still refresh data from the server.
function ProjectionLink({ href, children, ...props }: React.ComponentProps<typeof Link>) {
  return <Link {...props} href={href} prefetch={false} onNavigate={(event) => {
    event.preventDefault()
    window.history.pushState(null, '', String(href))
  }}>{children}</Link>
}

function MonthNavigation({ date, previous, next }: { date: string; previous?: string; next?: string }) {
  const style = buttonVariants({ variant: 'outline', size: 'icon-lg', className: 'size-11' })
  return (
    <nav aria-label='Navegação do calendário' className='flex items-center justify-between gap-2'>
      {previous ? (
        <ProjectionLink href={dateLink(previous)} scroll={false} aria-label='Mês anterior' className={style}><ChevronLeft /></ProjectionLink>
      ) : <button disabled aria-label='Mês anterior' className={style}><ChevronLeft /></button>}
      <h2 className='text-center text-sm font-semibold capitalize'>{monthLabel.format(parseDay(date))}</h2>
      {next ? (
        <ProjectionLink href={dateLink(next)} scroll={false} aria-label='Próximo mês' className={style}><ChevronRight /></ProjectionLink>
      ) : <button disabled aria-label='Próximo mês' className={style}><ChevronRight /></button>}
    </nav>
  )
}

function MonthView({ days, selected, today }: { days: WalletDay[]; selected: WalletDay; today: string }) {
  const month = selected.date.slice(0, 7) + '-01'
  const nextMonth = addMonths(month, 1)
  const previousMonth = addMonths(month, -1)
  const monthDays = new Map(days.filter((day) => day.date >= month && day.date < nextMonth).map((day) => [day.date, day]))
  const previous = days.find((day) => day.date >= previousMonth && day.date < month)
  const next = days.find((day) => day.date >= nextMonth)
  const offset = new Date(parseDay(month)).getUTCDay()
  return (
    <div className='mx-auto flex w-full max-w-md flex-col gap-4 px-3 sm:px-6'>
      <MonthNavigation date={month} previous={previous?.date} next={next?.date} />
      <div className='grid grid-cols-7 gap-0.5 sm:gap-1'>
        {weekdays.map((weekday) => (
          <span key={weekday} className='text-center text-xs text-muted-foreground' title={weekday}>{weekday.slice(0, 3)}</span>
        ))}
        {Array.from({ length: offset }, (_, index) => <span key={`blank-${index}`} />)}
        {Array.from({ length: daysBetween(month, nextMonth) }, (_, index) => {
          const date = addDays(month, index)
          const day = monthDays.get(date)
          if (!day) return <span key={date} className='min-h-12 rounded-md py-1 text-center text-xs text-zinc-400'>{index + 1}</span>
          const color = calendarColors[day.color]
          const isSelected = date === selected.date
          return (
            <ProjectionLink
              key={date} href={dateLink(date)} scroll={false}
              aria-current={isSelected ? 'true' : undefined}
              aria-label={`${date === today ? 'Hoje, ' : ''}${dayLabel.format(parseDay(date))}. Saldo ${formatCents(day.balance)}. ${color.label}.`}
              className={`flex min-h-12 min-w-0 flex-col items-center justify-center rounded-md border text-center leading-tight hover:brightness-95 focus-visible:outline-2 ${color.className} ${isSelected ? 'border-current font-semibold' : 'border-transparent'}`}
            >
              <span className='text-xs'>{index + 1}</span>
              <span className='whitespace-nowrap text-[0.625rem] sm:text-xs'>{compactAmount.format(day.balance / 100)}</span>
            </ProjectionLink>
          )
        })}
      </div>
      <section aria-labelledby='selected-day' className='rounded-lg border p-3'>
        <div className='mb-3 flex flex-wrap items-center justify-between gap-2 text-sm'>
          <h3 id='selected-day' className='font-semibold capitalize'>
            {selected.date === today ? 'Hoje · ' : ''}{dayLabel.format(parseDay(selected.date))}
          </h3>
          <BalanceAmount cents={selected.balance} color={selected.color} />
        </div>
        {selected.entries.length === 0 && <p className='px-3 pb-2 text-sm text-muted-foreground'>Sem lançamentos</p>}
        <DayDetails day={selected} today={today} />
      </section>
    </div>
  )
}

export function ProjectionViews({ days, today, history }: {
  days: WalletDay[]
  today: string
  history: React.ReactNode
}) {
  const router = useRouter()
  const lastRefresh = useRef(0)
  useEffect(() => {
    let cancelled = false
    let checking = false
    const checkDay = async () => {
      if (checking || document.visibilityState !== 'visible') return
      checking = true
      try {
        const response = await fetch('/api/today', { cache: 'no-store' })
        if (!response.ok) return
        const result: { today?: string } = await response.json()
        if (!cancelled && result.today && result.today !== today && Date.now() - lastRefresh.current >= 60_000) {
          lastRefresh.current = Date.now()
          router.refresh()
        }
      } catch {
        // A later check retries when the network is available.
      } finally {
        checking = false
      }
    }
    void checkDay()
    const interval = window.setInterval(() => void checkDay(), 60_000)
    const resume = () => {
      if (document.visibilityState === 'visible') void checkDay()
    }
    document.addEventListener('visibilitychange', resume)
    window.addEventListener('focus', resume)
    return () => {
      cancelled = true
      window.clearInterval(interval)
      document.removeEventListener('visibilitychange', resume)
      window.removeEventListener('focus', resume)
    }
  }, [router, today])
  const search = useSearchParams()
  const showList = search.get('view') === 'list'
  const selected = days.find((day) => day.date === search.get('day')) ?? days[0]
  return (
    <>
      <nav aria-label='Visualização da projeção' className='flex justify-center gap-2 px-4 py-3'>
        <ProjectionLink href={dateLink(selected.date)} scroll={false} aria-current={!showList ? 'page' : undefined}
          className={buttonVariants({ variant: showList ? 'outline' : 'default', className: 'min-h-11 min-w-20' })}>Mês</ProjectionLink>
        <ProjectionLink href={`/?view=list&day=${selected.date}`} scroll={false} aria-current={showList ? 'page' : undefined}
          className={buttonVariants({ variant: showList ? 'default' : 'outline', className: 'min-h-11 min-w-20' })}>Lista</ProjectionLink>
      </nav>
      {showList ? (
        <>
          {history}
          <ProjectedList days={days} today={today} />
        </>
      ) : (
        <div className='flex flex-col gap-4 pb-24'>
          <MonthView days={days} selected={selected} today={today} />
          {history}
        </div>
      )}
    </>
  )
}
