import { useAkses } from './AksesContext'
import { LABEL_PERAN } from './izin'

/**
 * Baris di bawah judul: kampung aktif, peran, dan pengalih mode Pengelola/Penghuni.
 * Tidak tampil untuk pemilik dengan satu kos yang bukan penghuni (tidak ada yang bisa dipilih).
 */
export default function PemilihAkses() {
  const { loading, keanggotaan, kampungAktif, peran, mode, bisaGantiMode, ubahMode, ubahKampung } = useAkses()
  if (loading || keanggotaan.length === 0) return null
  const banyakKampung = keanggotaan.length > 1
  if (!banyakKampung && !bisaGantiMode && peran === 'pemilik') return null

  return (
    <div className="akses-bar">
      {mode === 'kelola' && banyakKampung ? (
        <label className="akses-bar__kampung">
          <span className="akses-sr">Kos aktif</span>
          <select value={kampungAktif?.kampungId ?? ''} onChange={(e) => ubahKampung(e.target.value)}>
            {keanggotaan.map((k) => (
              <option key={k.kampungId} value={k.kampungId}>
                {k.namaKampung} ({LABEL_PERAN[k.peran]})
              </option>
            ))}
          </select>
        </label>
      ) : mode === 'kelola' && kampungAktif && peran ? (
        <span className="akses-bar__peran">
          {LABEL_PERAN[peran]} di {kampungAktif.namaKampung}
        </span>
      ) : (
        <span className="akses-bar__peran">Tampilan penghuni</span>
      )}

      {bisaGantiMode ? (
        <div className="akses-mode" role="group" aria-label="Mode tampilan">
          <button
            type="button"
            className={'akses-mode__tombol' + (mode === 'kelola' ? ' is-aktif' : '')}
            aria-pressed={mode === 'kelola'}
            onClick={() => ubahMode('kelola')}
          >
            Pengelola
          </button>
          <button
            type="button"
            className={'akses-mode__tombol' + (mode === 'penghuni' ? ' is-aktif' : '')}
            aria-pressed={mode === 'penghuni'}
            onClick={() => ubahMode('penghuni')}
          >
            Penghuni
          </button>
        </div>
      ) : null}
    </div>
  )
}
