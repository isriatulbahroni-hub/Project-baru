interface Props {
  /** 0-100 */
  persen: number
  label?: string
}

export default function BarProgres({ persen, label }: Props) {
  const nilai = Math.min(100, Math.max(0, Math.round(persen)))
  return (
    <div
      className="gm-bar"
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={nilai}
      aria-label={label}
    >
      <div className="gm-bar__isi" style={{ width: `${nilai}%` }} />
    </div>
  )
}
