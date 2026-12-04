'use client'

import { useSyncExternalStore } from 'react'
import { Moon, Sun } from 'lucide-react'

type Theme = 'light' | 'dark'
const key = 'zer0ne-theme'

function readTheme(): Theme {
  return document.documentElement.classList.contains('dark') ? 'dark' : 'light'
}

function subscribe(callback: () => void) {
  const sync = (event: StorageEvent) => {
    if (event.key !== key) return
    document.documentElement.classList.toggle('dark', event.newValue === 'dark')
    callback()
  }
  window.addEventListener('storage', sync)
  window.addEventListener('zer0ne-theme-change', callback)
  return () => {
    window.removeEventListener('storage', sync)
    window.removeEventListener('zer0ne-theme-change', callback)
  }
}

export function ThemeSetting() {
  const theme = useSyncExternalStore(subscribe, readTheme, () => 'light' as Theme)
  function changeTheme(next: Theme) {
    document.documentElement.classList.toggle('dark', next === 'dark')
    try { localStorage.setItem(key, next) } catch { /* Appearance still changes for this session. */ }
    window.dispatchEvent(new Event('zer0ne-theme-change'))
  }
  return (
    <fieldset className='rounded-2xl border bg-card p-4'>
      <legend className='px-1 text-base font-semibold'>Aparência</legend>
      <p className='mb-4 text-sm text-muted-foreground'>Escolha o tema neste dispositivo.</p>
      <div className='grid grid-cols-2 gap-3'>
        {([['light', 'Claro', Sun], ['dark', 'Escuro', Moon]] as const).map(([value, label, Icon]) => (
          <label key={value} className='flex min-h-14 cursor-pointer items-center gap-3 rounded-xl border px-4 text-sm font-medium has-checked:border-primary has-checked:bg-accent'>
            <input type='radio' name='theme' value={value} checked={theme === value} onChange={() => changeTheme(value)} className='accent-primary' />
            <Icon aria-hidden='true' className='size-4' />{label}
          </label>
        ))}
      </div>
    </fieldset>
  )
}
