import { Input } from '@/components/ui/input'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import type { RecurrenceRule, RecurrenceUnit } from '@/recurrence/occurrences'

export const repeatUnits: Record<RecurrenceUnit, string> = {
  day: 'dias', week: 'semanas', month: 'meses', year: 'anos',
}

export function RepetitionFields({ rule }: { rule?: Pick<RecurrenceRule, 'every' | 'endDate'> }) {
  return (
    <fieldset className='flex flex-col gap-2 text-sm'>
      <legend className='mb-1 text-muted-foreground'>{rule ? 'Repetição' : 'Repetir (deixe em branco para não repetir)'}</legend>
      <div className='flex items-center gap-2'>
        <span>A cada</span>
        <Input name='every' type='number' min={1} max={999} placeholder='—' className='w-20'
          defaultValue={rule?.every.count} required={!!rule} aria-label='Repetir a cada' />
        <NativeSelect name='unit' defaultValue={rule?.every.unit ?? 'month'} aria-label='Unidade da repetição'>
          {Object.entries(repeatUnits).map(([unit, label]) => <NativeSelectOption key={unit} value={unit}>{label}</NativeSelectOption>)}
        </NativeSelect>
      </div>
      <label className='flex items-center gap-2'>
        <span className='shrink-0'>Até</span>
        <Input name='endDate' type='date' defaultValue={rule?.endDate ?? ''} aria-label='Data final (opcional)' />
      </label>
    </fieldset>
  )
}
