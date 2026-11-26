import * as Slider from '@radix-ui/react-slider'
import { NumberField } from './NumberField'

interface Props {
  label: string
  unit: string
  value: number
  min: number
  max: number
  step: number
  decimals?: number
  onChange(value: number): void
}

/** Label + numeric input on one line, slider below; both edit the same value. */
export function SliderRow({ label, unit, value, min, max, step, decimals = 0, onChange }: Props) {
  const safe = Math.min(max, Math.max(min, value))
  return (
    <div className="grid gap-0.5 py-1.5">
      <div className="flex items-center justify-between gap-3">
        <span className="text-[13px] text-ink">{label}</span>
        <NumberField label={label} compact unit={unit} value={value} min={min} max={max} step={step} decimals={decimals} onCommit={onChange} className="w-[88px]" />
      </div>
      <Slider.Root
        className="relative flex h-5 w-full touch-none select-none items-center"
        min={min}
        max={max}
        step={step}
        value={[safe]}
        onValueChange={([v]) => v !== undefined && onChange(Math.round(v / step) * step)}
      >
        <Slider.Track className="relative h-[3px] grow rounded-full bg-[#ddd7c8]">
          <Slider.Range className="absolute h-full rounded-full bg-primary" />
        </Slider.Track>
        <Slider.Thumb
          aria-label={`${label} (${unit})`}
          className="block size-4 rounded-full border-[3px] border-forest bg-paper shadow-[0_1px_4px_rgb(25_28_20/0.25)] transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary active:scale-110"
        />
      </Slider.Root>
    </div>
  )
}
