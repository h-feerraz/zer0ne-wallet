'use client'

import { useState } from 'react'
import { Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { createEntryAction } from './actions'
import { EntryForm } from './entry-form'

export function NewEntryButton({ today, cards }: { today: string; cards: readonly { id: string; name: string }[] }) {
  const [open, setOpen] = useState(false)

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button size='icon-lg' aria-label='Registrar gasto ou lançamento' className='fixed right-6 bottom-6 size-14 rounded-full shadow-lg' />
        }
      >
        <Plus />
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Registrar</DialogTitle>
        </DialogHeader>
        <EntryForm
          action={createEntryAction}
          defaults={{ type: 'daily', date: today, amount: '', description: '' }}
          withRecurrence
          withDaily
          cards={cards}
          submitLabel='Registrar'
          onSaved={() => setOpen(false)}
        />
      </DialogContent>
    </Dialog>
  )
}
