interface Props<T extends string | number> {
  options: readonly T[]
  value: T[]
  onChange: (v: T[]) => void
  label?: (o: T) => string
  swatch?: (o: T) => string | undefined
  /** CSS třída pro vybraný čip (barevné štítky) */
  tone?: (o: T) => string
}

/** Vícenásobný výběr dotykovými "čipy". */
export default function Chips<T extends string | number>({
  options,
  value,
  onChange,
  label = (o) => String(o),
  swatch,
  tone,
}: Props<T>) {
  const toggle = (o: T) =>
    onChange(value.includes(o) ? value.filter((v) => v !== o) : [...value, o])
  return (
    <div className="chips">
      {options.map((o) => (
        <button
          type="button"
          key={String(o)}
          className={value.includes(o) ? `chip on ${tone?.(o) ?? ''}` : 'chip'}
          onClick={() => toggle(o)}
        >
          {swatch?.(o) && <i className="swatch" style={{ background: swatch(o) }} />}
          {label(o)}
        </button>
      ))}
    </div>
  )
}
