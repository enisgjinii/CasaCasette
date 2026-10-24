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
    <div className="grid gap-1.5 py-2">
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm text-ink">{label}</span>
        <NumberField label={label} compact unit={unit} value={value} min={min} max={max} step={step} decimals={decimals} onCommit={onChange} className="w-[104px]" />
      </div>
      <Slider.Root
        className="relative flex h-6 w-full touch-none select-none items-center"
        min={min}
        max={max}
        step={step}
        value={[safe]}
        onValueChange={([v]) => v !== undefined && onChange(Math.round(v / step) * step)}
      >
        <Slider.Track className="relative h-1 grow rounded-full bg-[#e3e3e3]">
          <Slider.Range className="absolute h-full rounded-full bg-primary" />
        </Slider.Track>
        <Slider.Thumb
          aria-label={`${label} (${unit})`}
          className="block size-[22px] rounded-full bg-white shadow-[0_0_0_0.5px_rgb(0_0_0/0.12),0_2px_6px_rgb(0_0_0/0.25)] transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary active:scale-110"
        />
      </Slider.Root>
    </div>
  )
}
