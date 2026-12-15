import { MinusIcon, PlusIcon } from './Icons.jsx'

const SIZES = {
  sm: { wrap: 'h-10', button: 'w-[1.9rem] sm:w-8', value: 'w-6 text-[14px]' },
  lg: { wrap: 'h-12', button: 'w-11', value: 'w-8 text-[16px]' },
}

export default function Stepper({ value, onMinus, onPlus, label, size = 'sm', minusDisabled = false }) {
  const s = SIZES[size]
  return (
    <div role="group" aria-label={`Menge ${label}`} className={`flex shrink-0 items-center justify-between rounded-full bg-black/[0.055] ${s.wrap}`}>
      <button type="button" onClick={onMinus} disabled={minusDisabled} aria-label={`${label}: eins weniger`} className={`grid h-full place-items-center rounded-l-full text-ink transition-opacity active:opacity-50 disabled:opacity-25 ${s.button}`}>
        <MinusIcon className="h-3.5 w-3.5" />
      </button>
      <span aria-live="polite" className={`text-center font-semibold tabular-nums ${s.value}`}>{value}</span>
      <button type="button" onClick={onPlus} aria-label={`${label}: eins mehr`} className={`grid h-full place-items-center rounded-r-full text-ink transition-opacity active:opacity-50 ${s.button}`}>
        <PlusIcon className="h-3.5 w-3.5" />
      </button>
    </div>
  )
}
