'use client'

import { useState } from 'react'
import { Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import type { DailyExpense } from '@/data/daily-expenses'
import { formatCents } from '@/lib/money'
import { deleteDailyExpenseAction } from './actions'
import { DeleteForm } from './entry-actions'

// Delete for one gasto do diário, e.g. one typed by mistake. It asks first, like an entry.
export function DailyExpenseActions({ expense }: { expense: DailyExpense }) {
  const [open, setOpen] = useState(false)
  const label = `${expense.description || 'gasto do diário'} de ${formatCents(expense.amountCents)}`
  return (
    <>
      <Button variant='ghost' size='icon-lg' aria-label={`Excluir ${label}`} onClick={() => setOpen(true)}>
        <Trash2 />
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Excluir gasto do diário?</DialogTitle>
            <DialogDescription>Isso não pode ser desfeito e muda o saldo projetado.</DialogDescription>
          </DialogHeader>
          <DeleteForm action={deleteDailyExpenseAction} hidden={{ id: expense.id }} onSaved={() => setOpen(false)} />
        </DialogContent>
      </Dialog>
    </>
  )
}
