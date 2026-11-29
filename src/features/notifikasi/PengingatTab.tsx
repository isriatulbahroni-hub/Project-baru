import { useState } from 'react'
import { pesanError } from '../../lib/errors'
import { formatRupiah, formatTanggal } from '../../lib/format'
import { ambilPenghuniPengingat } from './api'
import { useMuat } from './hooks'
import Lembar from './Lembar'
import { ambilPengirim } from './pengingat/pengirim'
import {
  VARIABEL_TEMPLAT,
  bacaTemplat,
  dataDariTagihan,
  hapusTemplat,
  isiTemplat,
  simpanTemplat,
  TEMPLAT_BAWAAN,
} from './pengingat/templat'
import { ambilRiwayat, catatPengingat, riwayatDisimpanLokal } from './riwayat'
import type { CatatanPengingat, TagihanPenghuni } from './tipe'
import { waktuLengkap } from './util'
import './pengingat-ringkas.css'

interface Props {
  kampungId: string
  namaKampung: string
  userId: string
}

interface Draf {
  tagihan: TagihanPenghuni
  noHp: string | null
  teks: string
}

function DaftarRiwayat({ catatan }: { catatan: CatatanPengingat[] }) {
  return (
    <ul>
      {catatan.map((c) => (
        <li key={c.id}>
          <div className="notif-kecil">{waktuLengkap(c.createdAt)}</div>
          <div className="notif-cuplikan">{c.pesan}</div>
        </li>
      ))}
    </ul>
  )
}

export default function PengingatTab({ kampungId, namaKampung, userId }: Props) {
  const penghuni = useMuat(() => ambilPenghuniPengingat(kampungId), kampungId)
  const riwayat = useMuat(() => ambilRiwayat(kampungId), kampungId)
  const [templat, setTemplat] = useState(() => bacaTemplat(kampungId))
  const [draf, setDraf] = useState<Draf | null>(null)
  const [pesan, setPesan] = useState<{ jenis: 'info' | 'error'; teks: string } | null>(null)

  function bukaDraf(tagihan: TagihanPenghuni, noHp: string | null) {
    setPesan(null)
    setDraf({ tagihan, noHp, teks: isiTemplat(templat, dataDariTagihan(tagihan, namaKampung)) })
  }

  function simpanTemplatKlik() {
    setPesan(
      simpanTemplat(kampungId, templat)
        ? { jenis: 'info', teks: 'Templat disimpan di perangkat ini.' }
        : { jenis: 'error', teks: 'Templat gagal disimpan di perangkat ini.' },
    )
  }

  function bawaanKlik() {
    hapusTemplat(kampungId)
    setTemplat(TEMPLAT_BAWAAN)
    setPesan({ jenis: 'info', teks: 'Templat dikembalikan ke bawaan.' })
  }

  async function kirim() {
    if (!draf) return
    const pengirim = ambilPengirim()
    // Panggil pengirim lebih dulu (sebelum await lain) agar jendela WhatsApp tidak diblokir browser.
    const hasil = await pengirim.kirim({
      tenantId: draf.tagihan.tenantId,
      invoiceId: draf.tagihan.invoiceId,
      noHp: draf.noHp,
      teks: draf.teks,
    })
    if (!hasil.ok) {
      setPesan({ jenis: 'error', teks: hasil.pesan ?? 'Pengingat gagal dibuka.' })
      return
    }
    try {
      await catatPengingat({
        kampungId,
        tenantId: draf.tagihan.tenantId,
        invoiceId: draf.tagihan.invoiceId,
        kanal: pengirim.kanal,
        pesan: draf.teks,
        dikirimOleh: userId,
      })
      setPesan({ jenis: 'info', teks: `WhatsApp untuk ${draf.tagihan.namaPenghuni} dibuka dan dicatat di riwayat.` })
    } catch (err) {
      setPesan({ jenis: 'error', teks: pesanError(err, 'WhatsApp dibuka, tetapi riwayat gagal dicatat.') })
    }
    setDraf(null)
    riwayat.muatUlang()
  }

  const catatanPerPenghuni = new Map<string, CatatanPengingat[]>()
  for (const c of riwayat.data ?? []) {
    const daftar = catatanPerPenghuni.get(c.tenantId) ?? []
    daftar.push(c)
    catatanPerPenghuni.set(c.tenantId, daftar)
  }

  // Yang punya tagihan telat di atas, lalu yang punya tagihan, lalu sisanya (urut nama dari server).
  const urut = [...(penghuni.data ?? [])].sort((a, b) => peringkat(a.tagihan) - peringkat(b.tagihan))
  const punyaTagihan = urut.filter((p) => p.tagihan.length > 0)
  // Penghuni tanpa tunggakan digabung dalam satu kartu agar daftar tidak penuh pesan yang sama.
  const tanpaTagihan = urut.filter((p) => p.tagihan.length === 0)

  return (
    <section className="notif-bagian">
      {pesan && <p className={`alert alert--${pesan.jenis === 'error' ? 'error' : 'info'}`}>{pesan.teks}</p>}

      <details className="notif-kartu">
        <summary>Templat pesan</summary>
        <label className="notif-field">
          <span>Isi templat</span>
          <textarea rows={6} value={templat} onChange={(e) => setTemplat(e.target.value)} />
        </label>
        <p className="notif-kecil">
          Variabel: {VARIABEL_TEMPLAT.map((v) => `{${v}}`).join(' ')}. Pesan masih bisa diedit sebelum dikirim.
        </p>
        <div className="notif-baris">
          <button type="button" className="btn" onClick={simpanTemplatKlik}>
            Simpan templat
          </button>
          <button type="button" className="btn btn--link" onClick={bawaanKlik}>
            Kembalikan bawaan
          </button>
        </div>
      </details>

      {penghuni.loading && <p className="notif-kecil">Memuat penghuni…</p>}
      {penghuni.error && (
        <p className="alert alert--error">
          {penghuni.error}{' '}
          <button type="button" className="btn btn--link" onClick={penghuni.muatUlang}>
            Coba lagi
          </button>
        </p>
      )}
      {penghuni.data && penghuni.data.length === 0 && (
        <p className="alert alert--info">Belum ada penghuni aktif. Tambahkan penghuni lewat menu Kos.</p>
      )}
      {riwayat.error && <p className="alert alert--warn">Riwayat pengingat gagal dimuat. {riwayat.error}</p>}
      {riwayat.data && riwayatDisimpanLokal() && (
        <p className="alert alert--warn">Riwayat pengingat sementara tersimpan di perangkat ini saja.</p>
      )}

      {punyaTagihan.map((p) => {
        const catatan = catatanPerPenghuni.get(p.tenantId) ?? []
        return (
          <article key={p.tenantId} className="notif-kartu">
            <header className="notif-kepala">
              <strong>{p.nama}</strong>
              <span className="notif-kecil">{p.kodeKamar ? `Kamar ${p.kodeKamar}` : 'Tanpa kamar'}</span>
            </header>

            {p.tagihan.map((t) => (
              <div key={t.invoiceId} className="notif-baris notif-baris--antar">
                <div>
                  <div>
                    {formatTanggal(t.periode, { month: 'long', year: 'numeric', timeZone: 'UTC' })} · sisa{' '}
                    <strong>{formatRupiah(t.sisa)}</strong>
                  </div>
                  <div className="notif-kecil">
                    Jatuh tempo {formatTanggal(t.jatuhTempo, { timeZone: 'UTC' })}
                    {t.telat && <span className="notif-badge notif-badge--telat">Telat</span>}
                  </div>
                </div>
                <button type="button" className="btn" onClick={() => bukaDraf(t, p.noHp)} disabled={!p.noHp}>
                  Ingatkan
                </button>
              </div>
            ))}
            {!p.noHp && <p className="notif-kecil">Nomor HP belum diisi, lengkapi di menu Kos.</p>}

            <details className="notif-riwayat">
              <summary>
                Riwayat pengingat ({catatan.length})
                {catatan[0] && <span className="notif-kecil"> · terakhir {waktuLengkap(catatan[0].createdAt)}</span>}
              </summary>
              {catatan.length === 0 && <p className="notif-kecil">Belum pernah diingatkan.</p>}
              <DaftarRiwayat catatan={catatan} />
            </details>
          </article>
        )
      })}

      {tanpaTagihan.length > 0 && (
        <section className="notif-kartu" aria-label="Penghuni tanpa tunggakan">
          <header className="notif-kepala">
            <strong>Tidak ada tunggakan</strong>
            <span className="notif-kecil">{tanpaTagihan.length} penghuni</span>
          </header>
          <ul className="notif-aman__daftar">
            {tanpaTagihan.map((p) => {
              const catatan = catatanPerPenghuni.get(p.tenantId) ?? []
              return (
                <li key={p.tenantId}>
                  <div className="notif-aman__baris">
                    <span>{p.nama}</span>
                    <span className="notif-kecil">{p.kodeKamar ? `Kamar ${p.kodeKamar}` : 'Tanpa kamar'}</span>
                  </div>
                  {catatan.length > 0 && (
                    <details className="notif-riwayat">
                      <summary>
                        Riwayat pengingat ({catatan.length})
                        <span className="notif-kecil"> · terakhir {waktuLengkap(catatan[0].createdAt)}</span>
                      </summary>
                      <DaftarRiwayat catatan={catatan} />
                    </details>
                  )}
                </li>
              )
            })}
          </ul>
        </section>
      )}

      {draf && (
        <Lembar judul={`Ingatkan ${draf.tagihan.namaPenghuni}`} onTutup={() => setDraf(null)}>
          <label className="notif-field">
            <span>Pesan (boleh diedit)</span>
            <textarea rows={8} value={draf.teks} onChange={(e) => setDraf({ ...draf, teks: e.target.value })} />
          </label>
          <p className="notif-kecil">Akan membuka WhatsApp; kamu tetap menekan kirim di sana.</p>
          <button type="button" className="btn" onClick={() => void kirim()} disabled={!draf.teks.trim()}>
            Buka WhatsApp
          </button>
        </Lembar>
      )}
    </section>
  )
}

function peringkat(tagihan: TagihanPenghuni[]): number {
  if (tagihan.some((t) => t.telat)) return 0
  return tagihan.length > 0 ? 1 : 2
}
