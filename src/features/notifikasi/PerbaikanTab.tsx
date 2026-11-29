import { useState, type FormEvent } from 'react'
import { pesanError } from '../../lib/errors'
import type { PrioritasPerawatan, StatusPerawatan } from '../../lib/types'
import { ambilLaporan, buatLaporan, ubahStatusLaporan } from './api'
import { useMuat } from './hooks'
import { ambilPenghuniAktif, type PenghuniAktif } from './penghuniAktif'
import type { KonteksNotifikasi } from './tipe'
import { LABEL_PRIORITAS, LABEL_STATUS, STATUS_PILIHAN, waktuLengkap } from './util'

export default function PerbaikanTab({ konteks }: { konteks: KonteksNotifikasi }) {
  const pemilik = konteks.peran === 'pemilik'
  const daftar = useMuat(() => ambilLaporan(konteks.kampungId), konteks.kampungId)
  const penghuniAktif = useMuat(
    () => (pemilik ? ambilPenghuniAktif(konteks.kampungId) : Promise.resolve<PenghuniAktif[]>([])),
    `${konteks.kampungId}:${pemilik ? 'pemilik' : 'penghuni'}`,
  )
  const [saring, setSaring] = useState<StatusPerawatan | 'semua'>('semua')
  const [tenantPilih, setTenantPilih] = useState('')
  const [judul, setJudul] = useState('')
  const [deskripsi, setDeskripsi] = useState('')
  const [prioritas, setPrioritas] = useState<PrioritasPerawatan>('sedang')
  const [menyimpan, setMenyimpan] = useState(false)
  const [sedangUbah, setSedangUbah] = useState<string | null>(null)
  const [galat, setGalat] = useState<string | null>(null)

  async function lapor(e: FormEvent) {
    e.preventDefault()
    const tenantId = pemilik ? tenantPilih : konteks.tenantId
    if (!tenantId) {
      setGalat(pemilik ? 'Pilih penghuninya dulu.' : 'Akunmu belum tertaut ke data penghuni.')
      return
    }
    if (!judul.trim()) {
      setGalat('Judul laporan wajib diisi.')
      return
    }
    const roomId = pemilik ? (penghuniAktif.data?.find((p) => p.id === tenantId)?.room_id ?? null) : konteks.roomId
    setMenyimpan(true)
    setGalat(null)
    try {
      await buatLaporan({
        kampungId: konteks.kampungId,
        tenantId,
        roomId,
        judul: judul.trim(),
        deskripsi: deskripsi.trim(),
        prioritas,
      })
      setJudul('')
      setDeskripsi('')
      setPrioritas('sedang')
      setTenantPilih('')
      daftar.muatUlang()
    } catch (err) {
      setGalat(pesanError(err, 'Laporan gagal dikirim. Coba lagi.'))
    } finally {
      setMenyimpan(false)
    }
  }

  async function ubahStatus(id: string, status: StatusPerawatan) {
    setSedangUbah(id)
    setGalat(null)
    try {
      await ubahStatusLaporan(id, status)
      daftar.muatUlang()
    } catch (err) {
      setGalat(pesanError(err, 'Status gagal diubah. Coba lagi.'))
    } finally {
      setSedangUbah(null)
    }
  }

  const tampil = (daftar.data ?? []).filter((l) => saring === 'semua' || l.status === saring)

  const formLapor = (
    <form className={pemilik ? undefined : 'notif-kartu'} onSubmit={(e) => void lapor(e)}>
      {pemilik && (
        <label className="notif-field">
          <span>Penghuni</span>
          <select value={tenantPilih} onChange={(e) => setTenantPilih(e.target.value)}>
            <option value="">Pilih penghuni…</option>
            {(penghuniAktif.data ?? []).map((p) => (
              <option key={p.id} value={p.id}>
                {p.nama}
                {p.kodeKamar ? ` · Kamar ${p.kodeKamar}` : ''}
              </option>
            ))}
          </select>
        </label>
      )}
      <label className="notif-field">
        <span>Apa yang perlu diperbaiki?</span>
        <input value={judul} maxLength={120} onChange={(e) => setJudul(e.target.value)} placeholder="Mis. Keran kamar mandi bocor" />
      </label>
      <label className="notif-field">
        <span>Keterangan (opsional)</span>
        <textarea rows={3} value={deskripsi} maxLength={1000} onChange={(e) => setDeskripsi(e.target.value)} />
      </label>
      <label className="notif-field">
        <span>Prioritas</span>
        <select value={prioritas} onChange={(e) => setPrioritas(e.target.value as PrioritasPerawatan)}>
          {(Object.keys(LABEL_PRIORITAS) as PrioritasPerawatan[]).map((p) => (
            <option key={p} value={p}>
              {LABEL_PRIORITAS[p]}
            </option>
          ))}
        </select>
      </label>
      <button type="submit" className="btn" disabled={menyimpan}>
        {menyimpan ? 'Mengirim…' : pemilik ? 'Simpan laporan' : 'Kirim laporan'}
      </button>
    </form>
  )

  return (
    <section className="notif-bagian">
      {pemilik ? (
        <details className="notif-kartu">
          <summary>
            <strong>+ Catat laporan atas nama penghuni</strong>
          </summary>
          {formLapor}
        </details>
      ) : (
        formLapor
      )}

      {pemilik && (
        <div className="notif-baris notif-baris--gulir" role="group" aria-label="Saring status">
          {(['semua', ...STATUS_PILIHAN, 'ditolak'] as const).map((s) => (
            <button
              key={s}
              type="button"
              className={`notif-chip${saring === s ? ' is-aktif' : ''}`}
              onClick={() => setSaring(s)}
            >
              {s === 'semua' ? 'Semua' : LABEL_STATUS[s]}
            </button>
          ))}
        </div>
      )}

      {galat && <p className="alert alert--error">{galat}</p>}
      {daftar.loading && <p className="notif-kecil">Memuat laporan…</p>}
      {daftar.error && (
        <p className="alert alert--error">
          {daftar.error}{' '}
          <button type="button" className="btn btn--link" onClick={daftar.muatUlang}>
            Coba lagi
          </button>
        </p>
      )}
      {daftar.data && tampil.length === 0 && (
        <p className="alert alert--info">
          {saring !== 'semua'
            ? 'Tidak ada laporan dengan status ini.'
            : pemilik
              ? 'Belum ada laporan perbaikan. Laporan dari penghuni akan muncul di sini, atau catat sendiri lewat tombol di atas.'
              : 'Kamu belum membuat laporan perbaikan.'}
        </p>
      )}

      {tampil.map((l) => (
        <article key={l.id} className="notif-kartu">
          <header className="notif-kepala">
            <strong>{l.judul}</strong>
            <span className={`notif-badge notif-badge--${l.status}`}>{LABEL_STATUS[l.status]}</span>
          </header>
          <div className="notif-kecil">
            {pemilik && `${l.namaPenghuni} · `}
            {l.kodeKamar ? `Kamar ${l.kodeKamar} · ` : ''}
            Prioritas {LABEL_PRIORITAS[l.prioritas].toLowerCase()} · {waktuLengkap(l.created_at)}
          </div>
          {l.deskripsi && <p className="notif-isi">{l.deskripsi}</p>}
          {l.selesai_pada && <div className="notif-kecil">Selesai {waktuLengkap(l.selesai_pada)}</div>}
          {pemilik && (
            <label className="notif-field">
              <span>Ubah status</span>
              <select
                value={l.status}
                disabled={sedangUbah === l.id}
                onChange={(e) => void ubahStatus(l.id, e.target.value as StatusPerawatan)}
              >
                {(STATUS_PILIHAN.includes(l.status) ? STATUS_PILIHAN : [...STATUS_PILIHAN, l.status]).map((s) => (
                  <option key={s} value={s}>
                    {LABEL_STATUS[s]}
                  </option>
                ))}
              </select>
            </label>
          )}
        </article>
      ))}
    </section>
  )
}
