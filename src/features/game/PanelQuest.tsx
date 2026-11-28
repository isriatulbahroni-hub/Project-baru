import BarProgres from './BarProgres'
import type { Quest } from './tipe'

function DaftarQuest({ judul, quest }: { judul: string; quest: Quest[] }) {
  if (quest.length === 0) return null
  return (
    <section>
      <h2 className="gm-sub">{judul}</h2>
      <ul className="gm-daftar">
        {quest.map((q) => (
          <li key={q.id} className={q.selesai ? 'gm-kartu gm-quest is-selesai' : 'gm-kartu gm-quest'}>
            <div className="gm-baris">
              <strong>{q.judul}</strong>
              {q.selesai && <span className="gm-chip">Selesai</span>}
            </div>
            <div className="gm-kecil">{q.deskripsi}</div>
            <BarProgres persen={q.target > 0 ? (q.progres / q.target) * 100 : 0} label={q.judul} />
            <div className="gm-kecil">
              {q.progres} / {q.target}
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}

/** Quest harian dan mingguan yang dibentuk otomatis dari data nyata. */
export default function PanelQuest({ quest }: { quest: Quest[] }) {
  if (quest.length === 0) {
    return (
      <p className="gm-info">
        Belum ada quest. Quest muncul otomatis saat ada kamar, tagihan, atau laporan perbaikan.
      </p>
    )
  }
  return (
    <div className="gm-kolom">
      <DaftarQuest judul="Harian" quest={quest.filter((q) => q.jenis === 'harian')} />
      <DaftarQuest judul="Mingguan" quest={quest.filter((q) => q.jenis === 'mingguan')} />
    </div>
  )
}
