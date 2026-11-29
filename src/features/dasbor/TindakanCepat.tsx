import { Link } from 'react-router-dom'
import Ikon from '../../lib/Ikon'
import { tautanPengingat } from './pesan'
import type { RingkasanDasbor } from './tipe'

interface Props {
  ringkasan: RingkasanDasbor
  namaProperti: (kampungId: string) => string
}

/** Tindakan cepat: empat ikon dengan label pendek. Hanya dirender untuk peran yang boleh bertindak. */
export default function TindakanCepat({ ringkasan, namaProperti }: Props) {
  const telatPertama = ringkasan.telat[0]
  const tautanWa = telatPertama ? tautanPengingat(telatPertama, namaProperti(telatPertama.kampungId)) : null

  return (
    <nav className="dasbor-cepat" aria-label="Tindakan cepat">
      <Link className="dasbor-cepat__item" to="/tagihan" aria-label="Catat pembayaran">
        <Ikon nama="pembayaran" />
        Pembayaran
      </Link>
      <Link className="dasbor-cepat__item" to="/kos" aria-label="Tambah penghuni">
        <Ikon nama="penghuni" />
        Penghuni
      </Link>
      <Link className="dasbor-cepat__item" to="/notifikasi?tab=pengumuman" aria-label="Buat pengumuman">
        <Ikon nama="pengumuman" />
        Pengumuman
      </Link>
      {tautanWa ? (
        <a
          className="dasbor-cepat__item"
          href={tautanWa}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Ingatkan via WhatsApp"
        >
          <Ikon nama="whatsapp" />
          WhatsApp
        </a>
      ) : (
        <Link className="dasbor-cepat__item" to="/notifikasi?tab=pengingat" aria-label="Ingatkan via WhatsApp">
          <Ikon nama="whatsapp" />
          WhatsApp
        </Link>
      )}
    </nav>
  )
}
