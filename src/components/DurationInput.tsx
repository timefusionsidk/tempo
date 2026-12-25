import type { Parts } from '../lib/time'

const FIELDS = [
  { key: 'h', label: 'Hours', short: 'hr' },
  { key: 'm', label: 'Minutes', short: 'min' },
  { key: 's', label: 'Seconds', short: 'sec' }
] as const

/** Three big number fields that look like the clock they turn into. */
export default function DurationInput({ value, onChange, onEnter }: { value: Parts; onChange: (parts: Parts) => void; onEnter: () => void }) {
  return (
    <div className="digits" role="group" aria-label="Duration">
      {FIELDS.map(({ key, label, short }) => (
        <label key={key}>
          <input
            inputMode="numeric"
            autoComplete="off"
            aria-label={label}
            value={String(value[key]).padStart(2, '0')}
            onFocus={(e) => e.target.select()}
            onChange={(e) => {
              const digits = e.target.value.replace(/\D/g, '').slice(-2)
              onChange({ ...value, [key]: Number(digits) })
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') onEnter()
              const step = e.key === 'ArrowUp' ? 1 : e.key === 'ArrowDown' ? -1 : 0
              if (step) {
                e.preventDefault()
                onChange({ ...value, [key]: Math.max(0, Math.min(99, value[key] + step)) })
              }
            }}
          />
          <small aria-hidden="true">{short}</small>
        </label>
      ))}
    </div>
  )
}
