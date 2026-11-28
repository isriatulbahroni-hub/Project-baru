import { useCallback, useState } from 'react'
import { useMuatData } from '../../lib/useMuatData'
import { tautanWhatsApp } from '../../lib/whatsapp'
import { ambilInfoBayar, urlQris } from './api'
import type { InfoBayar } from './tipe'
import './infobayar.css'

interface Props {
  kampungId: string
  /** Isi pesan WhatsApp untuk mengirim bukti bayar ke pemilik. */
  pesanKonfirmasi?: string
}

interface Muatan {
  info: InfoBayar
  gambar: string | null
}

const PESAN_BAWAAN = 'Halo, saya sudah membayar tagihan kos. Berikut bukti pembayarannya.'

/** Cara bayar untuk penghuni: tunai, transfer bank, QRIS. Tidak menampilkan apa pun bila gagal dimuat. */
export default function CaraBayar({ kampungId, pesanKonfirmasi }: Props) {
  const [tersalin, setTersalin] = useState(false)

  const ambil = useCallback(async (): Promise<Muatan | null> => {
    const info = await ambilInfoBayar(kampungId)
    if (!info) return null
    let gambar: string | null = null
    if (info.qrisPath) {
      try {
        gambar = await urlQris(info.qrisPath)
      } catch {
        gambar = null
      }
    }
    return { info, gambar }
  }, [kampungId])
  const { data, loading, error } = useMuatData(ambil)

  if (loading || error) return null

  async function salin(teks: string) {
    try {
      await navigator.clipboard.writeText(teks)
      setTersalin(true)
      window.setTimeout(() => setTersalin(false), 2000)
    } catch {
      setTersalin(false)
    }
  }

  if (!data) {
    return (
      <section className="ib-cara">
        <h2 className="ib-judul">Cara bayar</h2>
        <p className="ib-info">Pemilik kos belum mengisi info pembayaran. Tanyakan langsung ke pemilik.</p>
      </section>
    )
  }

  const { info, gambar } = data
  const adaBank = info.bankRekening.trim() !== ''
  const tautanWa = info.kontakWa ? tautanWhatsApp(info.kontakWa, pesanKonfirmasi ?? PESAN_BAWAAN) : null

  return (
    <section className="ib-cara">
      <h2 className="ib-judul">Cara bayar</h2>

      <div className="ib-metode">
        <strong>Tunai</strong>
        <span className="ib-info">Bayar langsung ke pemilik kos dan minta bukti terima.</span>
      </div>

      {adaBank ? (
        <div className="ib-metode">
          <strong>Transfer bank</strong>
          <span>{info.bankNama}</span>
          <span className="ib-rekening">{info.bankRekening}</span>
          <span className="ib-info">a.n. {info.bankAtasNama}</span>
          <button type="button" className="btn btn--link ib-salin" onClick={() => salin(info.bankRekening.replace(/\s/g, ''))}>
            {tersalin ? 'Tersalin' : 'Salin nomor rekening'}
          </button>
        </div>
      ) : null}

      {gambar ? (
        <div className="ib-metode">
          <strong>QRIS</strong>
          <span className="ib-info">Scan dengan aplikasi bank atau e-wallet.</span>
          <a href={gambar} target="_blank" rel="noopener noreferrer">
            <img src={gambar} alt="Kode QRIS untuk membayar" className="ib-qris__gambar" />
          </a>
        </div>
      ) : null}

      {info.catatan ? <p className="ib-info">{info.catatan}</p> : null}

      {tautanWa ? (
        <a className="ib-wa" href={tautanWa} target="_blank" rel="noopener noreferrer">
          Kirim bukti bayar via WhatsApp
        </a>
      ) : null}
    </section>
  )
}
