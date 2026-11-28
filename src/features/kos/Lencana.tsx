interface Props {
  /** Nama varian warna: kosong | terisi | perawatan | aktif | keluar | selesai | dibatalkan */
  gaya: string
  teks: string
}

export default function Lencana({ gaya, teks }: Props) {
  return <span className={`kos-lencana kos-lencana--${gaya}`}>{teks}</span>
}
