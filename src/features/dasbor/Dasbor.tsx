import type { ReactNode } from 'react'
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

/** Rupiah dengan spasi tak-patah supaya "Rp" tidak terpisah dari angkanya saat teks turun baris. */
function rp(nilai: number): string {
  return formatRupiah(nilai).replace(/ /g, '\u00A0')
}

interface PropsPetak {
  judul: string
  nilai: string
  catatan?: string
}

function Petak({ judul, nilai, catatan }: PropsPetak) {
  return (
    <div className="dasbor-petak">
      <span className="dasbor-petak__judul">{judul}</span>
      <strong className="dasbor-petak__nilai">{nilai}</strong>
      {catatan ? <span className="dasbor-petak__catatan">{catatan}</span> : null}
    </div>
  )
}

interface PropsBaris {
  judul: string
  catatan?: string
  nilai?: string
  nada?: 'baik' | 'awas'
  redup?: boolean
  aksi?: ReactNode
}

function Baris({ judul, catatan, nilai, nada, redup, aksi }: PropsBaris) {
  return (
    <li className={`dasbor-baris${nada ? ` dasbor-baris--${nada}` : ''}`}>
      <span className="dasbor-baris__teks">
        <span className="dasbor-baris__judul">{judul}</span>
        {catatan ? <small>{catatan}</small> : null}
      </span>
      {aksi ?? <strong className={`dasbor-baris__nilai${redup ? ' dasbor-baris__nilai--redup' : ''}`}>{nilai}</strong>}
    </li>
  )
}

function TrenPemasukan({ tren }: { tren: RingkasanDasbor['tren'] }) {
  const puncak = Math.max(0, ...tren.map((t) => t.jumlah))
  const bulanBerisi = tren.filter((t) => t.jumlah > 0).length
  return (
    <>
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
      {bulanBerisi < 2 ? (
        <p className="dasbor-info">Perbandingan antarbulan muncul setelah ada pemasukan di lebih dari satu bulan.</p>
      ) : null}
    </>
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

      {izin.keuangan ? (
        <div className="dasbor-hero">
          <span className="dasbor-hero__judul">Diterima {namaBulan(r.bulan)}</span>
          <strong className="dasbor-hero__nilai">{rp(r.diterimaBulanIni)}</strong>
          {r.ditagihBulanIni > 0 ? (
            <>
              <div
                className="dasbor-hero__bar"
                role="progressbar"
                aria-label="Persentase diterima dari tagihan bulan ini"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={persenDiterima}
              >
                <div style={{ width: `${persenDiterima}%` }} />
              </div>
              <span className="dasbor-hero__catatan">
                {persenDiterima}% dari {rp(r.ditagihBulanIni)}; belum diterima {rp(belumDiterima)}
              </span>
            </>
          ) : (
            <span className="dasbor-hero__catatan">Belum ada tagihan bulan ini</span>
          )}
        </div>
      ) : null}

      <div className="dasbor-petak-baris">
        <Petak
          judul="Okupansi"
          nilai={`${kamar.okupansiPersen}%`}
          catatan={`${kamar.terisi} terisi, ${kamar.kosong} kosong${kamar.dipesan > 0 ? `, ${kamar.dipesan} dipesan` : ''}`}
        />
        <Petak judul="Penghuni aktif" nilai={String(r.penghuniAktif)} catatan={`${kamar.total} kamar`} />
      </div>

      <ul className="dasbor-ringkas" aria-label="Ringkasan">
        <Baris
          judul="Tunggakan"
          catatan={r.jumlahTelat > 0 ? `${r.jumlahTelat} tagihan telat` : 'Tidak ada yang telat'}
          nilai={rp(r.tunggakanTotal)}
          nada={r.jumlahTelat > 0 ? 'awas' : 'baik'}
        />
        {izin.keuangan ? (
          r.labaBersih == null ? (
            <Baris
              judul="Laba bersih"
              catatan="Belum bisa dihitung. Catat pengeluaran untuk melihat laba."
              nilai="Belum tersedia"
              redup
              aksi={
                izin.tindakan ? (
                  <Link className="dasbor-aksi" to="/tagihan?tab=keuangan">
                    Catat pengeluaran
                  </Link>
                ) : undefined
              }
            />
          ) : (
            <Baris judul="Laba bersih" catatan={namaBulan(r.bulan)} nilai={rp(r.labaBersih)} />
          )
        ) : null}
        {izin.keuangan ? (
          <Baris
            judul={`Prediksi ${namaBulan(bulanDepan(r.bulan))}`}
            catatan={
              prediksi
                ? `Rata-rata pemasukan ${prediksi.bulanDipakai.length} bulan lengkap terakhir (${prediksi.bulanDipakai.map(labelBulanPendek).join(', ')}). Perkiraan, bukan jaminan.`
                : 'Butuh pemasukan minimal 2 bulan lengkap.'
            }
            nilai={prediksi ? rp(prediksi.nilai) : 'Belum tersedia'}
            redup={!prediksi}
          />
        ) : null}
      </ul>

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
