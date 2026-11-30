import type { ReactNode, SVGProps } from 'react'

export type NamaIkon =
  | 'beranda'
  | 'kos'
  | 'tagihan'
  | 'notifikasi'
  | 'pembayaran'
  | 'penghuni'
  | 'pengumuman'
  | 'whatsapp'
  | 'tim'
  | 'audit'

/** Bentuk ikon garis 24x24. Warna mengikuti currentColor sehingga tampil sama di semua perangkat (beda dengan emoji). */
const BENTUK: Record<NamaIkon, ReactNode> = {
  beranda: (
    <>
      <path d="M3 11.5 12 4l9 7.5" />
      <path d="M5.5 10v9.5h13V10" />
      <path d="M10 19.5v-5h4v5" />
    </>
  ),
  kos: (
    <>
      <path d="M3 18V7" />
      <path d="M3 14h18v4" />
      <path d="M21 14v-2.5A2.5 2.5 0 0 0 18.5 9H11v5" />
      <circle cx="7" cy="11" r="1.6" />
    </>
  ),
  tagihan: (
    <>
      <path d="M6 3h12v18l-3-2-3 2-3-2-3 2z" />
      <path d="M9 8h6M9 12h6" />
    </>
  ),
  notifikasi: (
    <>
      <path d="M6 16v-5a6 6 0 0 1 12 0v5l1.5 2h-15z" />
      <path d="M10 20.5a2 2 0 0 0 4 0" />
    </>
  ),
  pembayaran: (
    <>
      <rect x="3" y="6.5" width="18" height="11" rx="2" />
      <circle cx="12" cy="12" r="2.5" />
      <path d="M6.5 12h.01M17.5 12h.01" />
    </>
  ),
  penghuni: (
    <>
      <circle cx="10" cy="8" r="3.5" />
      <path d="M3.5 20a6.5 6.5 0 0 1 13 0" />
      <path d="M19 8v6M16 11h6" />
    </>
  ),
  pengumuman: (
    <>
      <path d="M4 10v4h3l7 4V6l-7 4z" />
      <path d="M17.5 9.5a4 4 0 0 1 0 5" />
    </>
  ),
  tim: (
    <>
      <circle cx="9" cy="8" r="3.2" />
      <path d="M3 19.5a6 6 0 0 1 12 0" />
      <circle cx="17" cy="9" r="2.4" />
      <path d="M16.5 14.2a4.8 4.8 0 0 1 4.5 5.3" />
    </>
  ),
  audit: (
    <>
      <path d="M12 3 5 6v5.5c0 4.2 2.9 7.4 7 9 4.1-1.6 7-4.8 7-9V6z" />
      <path d="M9 12l2.2 2.2L15.5 10" />
    </>
  ),
  whatsapp: (
    <>
      <path d="M4 20l1.2-4A8 8 0 1 1 8 18.8z" />
      <path d="M9.5 9.5c.4 2.2 2.8 4.5 5 5l1.2-1.3-2-1-1 .9c-.9-.4-1.7-1.3-2.1-2.2l.9-1-1-2z" />
    </>
  ),
}

interface Props extends Omit<SVGProps<SVGSVGElement>, 'children'> {
  nama: NamaIkon
  ukuran?: number
}

export default function Ikon({ nama, ukuran = 22, ...sisa }: Props) {
  return (
    <svg
      width={ukuran}
      height={ukuran}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...sisa}
    >
      {BENTUK[nama]}
    </svg>
  )
}
