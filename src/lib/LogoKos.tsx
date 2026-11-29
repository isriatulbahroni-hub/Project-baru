import { useId } from 'react'

/** Logo Kos Kosan: rumah dengan dua jendela (kamar) dan pintu, di atas kotak hijau. */
export default function LogoKos({ ukuran = 48, className }: { ukuran?: number; className?: string }) {
  const id = `latar-${useId().replace(/:/g, '')}`
  return (
    <svg
      width={ukuran}
      height={ukuran}
      viewBox="0 0 512 512"
      role="img"
      aria-label="Kos Kosan"
      className={className}
      style={{ display: 'block', flexShrink: 0 }}
    >
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#34d399" />
          <stop offset="1" stopColor="#15803d" />
        </linearGradient>
      </defs>
      <rect width="512" height="512" rx="112" fill={`url(#${id})`} />
      <path d="M96 252 256 112 416 252" fill="none" stroke="#fff" strokeWidth="36" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M140 224 256 123 372 224V388a24 24 0 0 1-24 24H164a24 24 0 0 1-24-24Z" fill="#fff" />
      <rect x="176" y="262" width="64" height="56" rx="12" fill="#15803d" />
      <rect x="272" y="262" width="64" height="56" rx="12" fill="#15803d" />
      <path d="M226 412V366a30 30 0 0 1 60 0V412Z" fill="#15803d" />
    </svg>
  )
}
