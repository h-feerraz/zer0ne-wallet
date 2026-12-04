'use client'

import { useState } from 'react'
import { Check, Settings2, Undo2 } from 'lucide-react'
import type { CardStatement } from '@/card/statements'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { entryStatus } from '@/entries/entry-status'
import { centsToReais, formatCents } from '@/lib/money'
import { confirmStatementAction, editCardOccurrenceAction, skipCardOccurrenceAction, undoStatementCheckAction } from './actions'
import { DeleteForm } from './delete-form'
import { EntryForm } from './entry-form'

const dateLabel = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' })
const displayDate = (date: string) => dateLabel.format(new Date(date + 'T00:00:00Z'))

export function StatementRow({ statement, today }: { statement: CardStatement; today: string }) {
  const [open, setOpen] = useState(false)
  const status = entryStatus(statement, today)
  const confirmed = status === 'confirmed'
  const hidden = { cardId: statement.cardId, dueDate: statement.dueDate }
  const label = `${statement.description}, vencimento ${displayDate(statement.dueDate)}`
  return (
    <li className='py-1 text-sm' data-testid='statement' data-status={status}>
      <div className='flex items-center justify-between gap-2'>
        <details className='min-w-0 flex-1'>
          <summary className='cursor-pointer break-words'>
            {statement.description}
            <span className='block text-xs text-muted-foreground'>
              Vence em {displayDate(statement.dueDate)} · {confirmed ? 'Confirmada' : status === 'overdue' ? 'Atrasada' : 'Prevista'}
            </span>
          </summary>
          <ul className='mt-2 space-y-1'>
            {statement.installments.map((item) => (
              <li key={`${item.purchaseId}:${item.number}`} className='flex items-center justify-between gap-1 text-xs'>
                <span className='min-w-0 break-words'>
                  {item.description || 'Compra no cartão'} · {displayDate(item.purchaseDate)}
                  {item.count > 1 && ` · ${item.number}/${item.count}`} · {formatCents(item.amountCents)}
                </span>
                {!confirmed && item.recurrence && <RecurringPurchaseActions item={item} />}
              </li>
            ))}
          </ul>
        </details>
        <span className='shrink-0'>− {formatCents(statement.amountCents)}</span>
        <Button variant='ghost' size='icon-lg' aria-label={`${confirmed ? 'Desfazer confirmação de' : 'Confirmar'} ${label}`} onClick={() => setOpen(true)}>
          {confirmed ? <Undo2 /> : <Check />}
        </Button>
      </div>
      {statement.differenceCents !== null && (
        <p className='text-xs text-muted-foreground'>
          Compras ao confirmar {formatCents(statement.purchaseTotalCents)} · Diferença {statement.differenceCents > 0 ? '+' : ''}{formatCents(statement.differenceCents)}
        </p>
      )}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{confirmed ? 'Desfazer confirmação da fatura?' : 'Confirmar fatura'}</DialogTitle>
            <DialogDescription>{confirmed ? 'A fatura volta a valer pela soma das compras no vencimento.' : label}</DialogDescription>
          </DialogHeader>
          {confirmed ? (
            <DeleteForm action={undoStatementCheckAction} hidden={hidden} label='Desfazer confirmação' onSaved={() => setOpen(false)} />
          ) : (
            <EntryForm action={confirmStatementAction} fields='check' hidden={hidden} latestDate={today} dateLabel='Data do pagamento'
              amountLabel='Valor pago (R$)' defaults={{ type: 'expense', date: today, amount: centsToReais(statement.amountCents), description: '' }}
              submitLabel='Confirmar pagamento' onSaved={() => setOpen(false)} />
          )}
        </DialogContent>
      </Dialog>
    </li>
  )
}

function RecurringPurchaseActions({ item }: { item: CardStatement['installments'][number] }) {
  const [open, setOpen] = useState(false)
  const source = item.recurrence
  if (!source) return null
  const hidden = { recurrenceId: source.id, occurrenceDate: source.date }
  const close = () => setOpen(false)
  return (
    <>
      <Button variant='ghost' size='icon-lg' aria-label={`Alterar compra recorrente ${item.description}`.trim()} onClick={() => setOpen(true)}>
        <Settings2 />
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Alterar compra recorrente</DialogTitle>
            <DialogDescription>As compras com parcelas já pagas mantêm seus valores.</DialogDescription>
          </DialogHeader>
          <EntryForm
            action={editCardOccurrenceAction}
            fields='purchase'
            defaults={{ type: 'expense', date: item.purchaseDate, amount: centsToReais(source.amountCents), description: item.description }}
            hidden={hidden} withScope submitLabel='Salvar compra' onSaved={close}
          />
          <DeleteForm action={skipCardOccurrenceAction} hidden={hidden} label='Excluir só esta' onSaved={close} />
        </DialogContent>
      </Dialog>
    </>
  )
}
