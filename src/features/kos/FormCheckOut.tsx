import { useEffect, useState, type FormEvent } from 'react'
import { formatTanggal } from '../../lib/format'
import type { Lease, Room, Tenant } from '../../lib/types'
import { checkOut, hitungTagihanBelumLunas, pesanKos } from './api'
import { hariIni } from './util'

interface Props {
  kontrak: Lease
  penghuni: Tenant | undefined
  kamar: Room | undefined
  onSelesai: () => void
  onBatal: () => void
}

/** Alur check-out: akhiri kontrak, penghuni berstatus keluar, kamar kembali kosong. */
export default function FormCheckOut({ kontrak, penghuni, kamar, onSelesai, onBatal }: Props) {
  const [tanggal, setTanggal] = useState(hariIni())
  const [belumLunas, setBelumLunas] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [memproses, setMemproses] = useState(false)

  useEffect(() => {
    let aktif = true
    hitungTagihanBelumLunas(kontrak.id)
      .then((n) => {
        if (aktif) setBelumLunas(n)
      })
      .catch(() => undefined)
    return () => {
      aktif = false
    }
  }, [kontrak.id])

  async function proses(e: FormEvent) {
    e.preventDefault()
    if (!tanggal) {
      setError('Tanggal keluar wajib diisi.')
      return
    }
    if (tanggal < kontrak.tanggal_mulai.slice(0, 10)) {
      setError('Tanggal keluar tidak boleh sebelum tanggal masuk.')
      return
    }
    setMemproses(true)
    setError(null)
    try {
      await checkOut({
        leaseId: kontrak.id,
        tenantId: kontrak.tenant_id,
        roomId: kontrak.room_id,
        tanggalKeluar: tanggal,
      })
      onSelesai()
    } catch (err) {
      setError(pesanKos(err))
    } finally {
      setMemproses(false)
    }
  }

  return (
    <form className="kos-form" onSubmit={proses}>
      <p>
        Check-out <strong>{penghuni?.nama ?? 'penghuni'}</strong> dari kamar{' '}
        <strong>{kamar?.kode ?? '-'}</strong>. Masuk sejak {formatTanggal(kontrak.tanggal_mulai)}.
      </p>
      <label>
        Tanggal keluar
        <input
          type="date"
          value={tanggal}
          min={kontrak.tanggal_mulai.slice(0, 10)}
          onChange={(e) => setTanggal(e.target.value)}
          required
        />
      </label>

      {belumLunas !== null && belumLunas > 0 && (
        <p className="alert alert--warn">
          Masih ada {belumLunas} tagihan yang belum lunas untuk kontrak ini. Check-out tetap bisa dilanjutkan.
        </p>
      )}

      {error && (
        <p className="alert alert--error" role="alert">
          {error}
        </p>
      )}
      <div className="kos-form__aksi">
        <button type="button" className="btn btn--sekunder" onClick={onBatal} disabled={memproses}>
          Batal
        </button>
        <button type="submit" className="btn" disabled={memproses}>
          {memproses ? 'Memproses…' : 'Check-out sekarang'}
        </button>
      </div>
    </form>
  )
}
