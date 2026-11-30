import { useCallback, useEffect, useState } from 'react'
import { pesanError } from '../../lib/errors'
import { useAkses } from './AksesContext'
import { ambilLogAudit, ambilNamaProfil } from './api'
import { LABEL_AKSI, LABEL_TABEL, labelTabel, ringkasPerubahan, type BarisAudit } from './audit'
import './akses.css'

function waktuLokal(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

/** Halaman Log Audit (rute /audit, pemilik dan auditor). Hanya baca. */
export default function LogAuditPage() {
  const { kampungAktif } = useAkses()
  const kampungId = kampungAktif?.kampungId ?? null
  const [tabel, setTabel] = useState<string>('')
  const [baris, setBaris] = useState<BarisAudit[]>([])
  const [adaLagi, setAdaLagi] = useState(false)
  const [nama, setNama] = useState<Record<string, string>>({})
  const [memuat, setMemuat] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const muat = useCallback(
    async (dari: number | null, ganti: boolean) => {
      if (!kampungId) return
      setMemuat(true)
      setError(null)
      try {
        const hasil = await ambilLogAudit(kampungId, tabel || null, dari)
        const peta = await ambilNamaProfil(hasil.baris.map((b) => b.diubahOleh).filter((x): x is string => Boolean(x)))
        setBaris((lama) => (ganti ? hasil.baris : [...lama, ...hasil.baris]))
        setNama((lama) => ({ ...lama, ...peta }))
        setAdaLagi(hasil.adaLagi)
      } catch (err) {
        setError(pesanError(err, 'Gagal memuat log audit. Coba lagi.'))
      } finally {
        setMemuat(false)
      }
    },
    [kampungId, tabel],
  )

  useEffect(() => {
    // Memuat dari server saat kos atau filter berganti; setState terjadi setelah await.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void muat(null, true)
  }, [muat])

  if (!kampungId) return <p className="akses-info">Belum ada kos yang terhubung dengan akunmu.</p>

  return (
    <section className="akses-halaman">
      <h1>Log Audit</h1>
      <p className="akses-info">Riwayat perubahan data di {kampungAktif?.namaKampung}. Tidak bisa diubah atau dihapus.</p>

      <label className="akses-filter">
        <span>Tampilkan</span>
        <select value={tabel} onChange={(e) => setTabel(e.target.value)}>
          <option value="">Semua perubahan</option>
          {Object.entries(LABEL_TABEL).map(([nilai, label]) => (
            <option key={nilai} value={nilai}>
              {label}
            </option>
          ))}
        </select>
      </label>

      {error ? (
        <p className="alert alert--error" role="alert">
          {error}
        </p>
      ) : null}

      <ul className="akses-daftar">
        {baris.map((b) => {
          const pelaku = b.diubahOleh ? (nama[b.diubahOleh] ?? `Pengguna ${b.diubahOleh.slice(0, 8)}`) : 'Sistem'
          const rincian = ringkasPerubahan(b)
          return (
            <li key={b.id} className="akses-audit">
              <div className="akses-audit__kepala">
                <strong>
                  {LABEL_AKSI[b.aksi]} {labelTabel(b.tabel).toLowerCase()}
                </strong>
                <small>{waktuLokal(b.waktu)}</small>
              </div>
              <small className="akses-audit__pelaku">oleh {pelaku}</small>
              {rincian.length > 0 ? (
                <ul className="akses-audit__rincian">
                  {rincian.map((r) => (
                    <li key={r}>{r}</li>
                  ))}
                </ul>
              ) : null}
            </li>
          )
        })}
      </ul>

      {memuat ? <p className="akses-info">Memuat…</p> : null}
      {!memuat && baris.length === 0 && !error ? <p className="akses-info">Belum ada perubahan tercatat.</p> : null}
      {!memuat && adaLagi ? (
        <button type="button" className="btn btn--sekunder" onClick={() => void muat(baris[baris.length - 1]?.id ?? null, false)}>
          Muat lebih banyak
        </button>
      ) : null}
    </section>
  )
}
