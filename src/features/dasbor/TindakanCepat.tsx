import { Link } from 'react-router-dom'
import { tautanPengingat } from './pesan'
import type { RingkasanDasbor } from './tipe'

interface Props {
  ringkasan: RingkasanDasbor
  namaProperti: (kampungId: string) => string
}

/** Tindakan cepat. Hanya dirender untuk peran yang boleh bertindak. */
export default function TindakanCepat({ ringkasan, namaProperti }: Props) {
  const telatPertama = ringkasan.telat[0]
  const tautanWa = telatPertama ? tautanPengingat(telatPertama, namaProperti(telatPertama.kampungId)) : null

  return (
    <nav className="dasbor-cepat" aria-label="Tindakan cepat">
      <Link className="dasbor-cepat__item" to="/tagihan">
        Catat pembayaran
      </Link>
      <Link className="dasbor-cepat__item" to="/kos">
        Tambah penghuni
      </Link>
      <Link className="dasbor-cepat__item" to="/notifikasi?tab=pengumuman">
        Buat pengumuman
      </Link>
      {tautanWa ? (
        <a className="dasbor-cepat__item" href={tautanWa} target="_blank" rel="noopener noreferrer">
          Ingatkan via WA
        </a>
      ) : (
        <Link className="dasbor-cepat__item" to="/notifikasi?tab=pengingat">
          Ingatkan via WA
        </Link>
      )}
    </nav>
  )
}
