import { Link } from 'react-router-dom'
import { formatRupiah } from '../../lib/format'
import { IZIN_PERAN } from './akses'
import { bulanDepan, formatSingkat, persen, prediksiBulanDepan } from './hitung'
import { useIsiDasbor, useProperti, usePilihanProperti } from './hooks'
import PemilihProperti from './PemilihProperti'
import PerluPerhatian from './PerluPerhatian'
import { labelBulanPendek, namaBulan, tglDariWaktu } from './tanggal'
import TindakanCepat from './TindakanCepat'
import type { BarisAktivitas, Properti, RingkasanDasbor } from './tipe'
import './dasbor.css'
import './dasbor-aksi.css'

interface PropsKartu {
  judul: string
  nilai: string
  catatan?: string
  nada?: 'baik' | 'awas'
  lebar?: boolean
}

function Kartu({ judul, nilai, catatan, nada, lebar }: PropsKartu) {
  return (
    <div className={`dasbor-kartu${nada ? ` dasbor-kartu--${nada}` : ''}${lebar ? ' dasbor-kartu--lebar' : ''}`}>
      <span className="dasbor-kartu__judul">{judul}</span>
      <strong className="dasbor-kartu__nilai">{nilai}</strong>
      {catatan ? <span className="dasbor-kartu__catatan">{catatan}</span> : null}
    </div>
  )
}

function TrenPemasukan({ tren }: { tren: RingkasanDasbor['tren'] }) {
  const puncak = Math.max(0, ...tren.map((t) => t.jumlah))
  return (
    <div className="dasbor-tren" role="img" aria-label={`Pemasukan ${tren.length} bulan terakhir`}>
      {tren.map((t) => {
        const tinggi = t.jumlah > 0 && puncak > 0 ? Math.max(4, Math.round((t.jumlah / puncak) * 100)) : 0
        return (
          <div key={t.bulan} className="dasbor-tren__kolom" title={`${namaBulan(t.bulan)}: ${formatRupiah(t.jumlah)}`}>
            <span className="dasbor-tren__nilai">{t.jumlah > 0 ? formatSingkat(t.jumlah) : '-'}</span>
            <div className="dasbor-tren__batang">
              <div className="dasbor-tren__isi" style={{ height: `${tinggi}%` }} />
            </div>
            <span className="dasbor-tren__label">{labelBulanPendek(t.bulan)}</span>
          </div>
        )
      })}
    </div>
  )
}

function teksAktivitas(a: BarisAktivitas, tampilNominal: boolean): string {
  const nama = a.nama ?? 'Penghuni'
  if (a.jenis === 'pembayaran')
    return tampilNominal && a.nominal != null ? `${nama} membayar ${formatRupiah(a.nominal)}` : `${nama} melakukan pembayaran`
  if (a.jenis === 'perbaikan') return `${nama} melapor: ${a.judul ?? 'perbaikan'}`
  return tampilNominal && a.nominal != null
    ? `${nama} mengirim bukti transfer ${formatRupiah(a.nominal)}`
    : `${nama} mengirim bukti transfer`
}

interface PropsIsi {
  properti: Properti[]
  kampungIds: string[]
}

function IsiDasbor({ properti, kampungIds }: PropsIsi) {
  const { data, loading, error, muatUlang } = useIsiDasbor(kampungIds)
  const namaProperti = (id: string) => properti.find((p) => p.id === id)?.nama ?? 'Kos'

  if (loading) return <p className="dasbor-info">Memuat dasbor...</p>
  if (error)
    return (
      <p className="alert alert--error">
        {error}{' '}
        <button type="button" className="btn btn--link" onClick={muatUlang}>
          Coba lagi
        </button>
      </p>
    )
  if (!data?.ringkasan) return null

  const { ringkasan: r, peran } = data
  const izin = IZIN_PERAN[peran]
  const { kamar } = r

  if (kamar.total === 0) {
    return (
      <p className="dasbor-info">
        Belum ada kamar. Mulai dengan menambah kamar di <Link to="/kos">Kos</Link>.
      </p>
    )
  }

  const belumDiterima = Math.max(0, r.ditagihBulanIni - r.diterimaBulanIni)
  const persenDiterima = persen(r.diterimaBulanIni, r.ditagihBulanIni)
  const prediksi = prediksiBulanDepan(r.tren, r.bulan)

  return (
    <>
      {izin.tindakan ? <TindakanCepat ringkasan={r} namaProperti={namaProperti} /> : null}

      <div className="dasbor-kartu-grid">
        <Kartu
          judul="Okupansi"
          nilai={`${kamar.okupansiPersen}%`}
          catatan={`${kamar.terisi} terisi, ${kamar.kosong} kosong${kamar.dipesan > 0 ? `, ${kamar.dipesan} dipesan` : ''}`}
        />
        <Kartu judul="Penghuni aktif" nilai={String(r.penghuniAktif)} catatan={`${kamar.total} kamar`} />
        {izin.keuangan ? (
          <Kartu
            judul={`Diterima ${namaBulan(r.bulan)}`}
            nilai={formatRupiah(r.diterimaBulanIni)}
            catatan={
              r.ditagihBulanIni > 0
                ? `${persenDiterima}% dari ${formatRupiah(r.ditagihBulanIni)}; belum diterima ${formatRupiah(belumDiterima)}`
                : 'Belum ada tagihan bulan ini'
            }
          />
        ) : null}
        <Kartu
          judul="Tunggakan"
          nilai={formatRupiah(r.tunggakanTotal)}
          catatan={r.jumlahTelat > 0 ? `${r.jumlahTelat} tagihan telat` : 'Tidak ada yang telat'}
          nada={r.jumlahTelat > 0 ? 'awas' : 'baik'}
        />
        {izin.keuangan ? (
          <Kartu
            judul="Laba bersih"
            nilai={r.labaBersih == null ? '-' : formatRupiah(r.labaBersih)}
            catatan={r.labaBersih == null ? 'Belum tersedia: menunggu data pengeluaran' : namaBulan(r.bulan)}
          />
        ) : null}
        {izin.keuangan ? (
          <Kartu
            judul={`Prediksi ${namaBulan(bulanDepan(r.bulan))}`}
            nilai={prediksi ? formatRupiah(prediksi.nilai) : '-'}
            catatan={
              prediksi
                ? `Rata-rata pemasukan ${prediksi.bulanDipakai.length} bulan lengkap terakhir (${prediksi.bulanDipakai.map(labelBulanPendek).join(', ')}). Perkiraan, bukan jaminan.`
                : 'Belum cukup data: butuh pemasukan minimal 2 bulan lengkap'
            }
            lebar
          />
        ) : null}
      </div>

      <PerluPerhatian ringkasan={r} izin={izin} namaProperti={namaProperti} />

      {izin.keuangan ? (
        <div className="dasbor-blok">
          <h2 className="dasbor-judul">Pemasukan 6 bulan terakhir</h2>
          <TrenPemasukan tren={r.tren} />
        </div>
      ) : null}

      {r.jumlahPerbaikanTerbuka > 0 ? (
        <div className="dasbor-blok">
          <h2 className="dasbor-subjudul dasbor-judul">
            Perbaikan terbuka ({r.jumlahPerbaikanTerbuka})
            {izin.tindakan ? <Link to="/notifikasi?tab=perbaikan">Buka</Link> : null}
          </h2>
          <ul className="dasbor-daftar">
            {r.perbaikan.map((p) => (
              <li key={p.id}>
                <span>
                  <strong>{p.judul}</strong>
                  <small>
                    {p.kodeKamar ? `Kamar ${p.kodeKamar}` : 'Tanpa kamar'}, {p.status}
                  </small>
                </span>
                <span className={`dasbor-label dasbor-label--${p.prioritas}`}>{p.prioritas}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {r.aktivitas.length > 0 ? (
        <div className="dasbor-blok">
          <h2 className="dasbor-judul">Aktivitas terbaru</h2>
          <ul className="dasbor-daftar">
            {r.aktivitas.map((a, i) => (
              <li key={`${a.waktu}-${i}`}>
                <span>
                  <strong>{teksAktivitas(a, izin.keuangan)}</strong>
                  <small>{tglDariWaktu(a.waktu)}</small>
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </>
  )
}

/** Dasbor pengelola di Beranda. Tidak menampilkan apa pun untuk pengguna yang bukan pengelola (mis. penghuni). */
export default function Dasbor() {
  const { data: properti, loading, error, userId } = useProperti()
  if (loading) return <p className="dasbor-info">Memuat dasbor...</p>
  if (error) return <p className="alert alert--error">{error}</p>
  if (!properti || properti.length === 0) return null
  return <DasborProperti properti={properti} userId={userId} />
}

function DasborProperti({ properti, userId }: { properti: Properti[]; userId: string | null }) {
  const { pilihan, ubah, kampungIds } = usePilihanProperti(userId, properti)
  return (
    <section className="dasbor" aria-label="Dasbor">
      <PemilihProperti properti={properti} nilai={pilihan} onUbah={ubah} />
      <IsiDasbor properti={properti} kampungIds={kampungIds} />
    </section>
  )
}
