import { formatTanggal } from '../../lib/format'
import KarakterPenghuni from './KarakterPenghuni'
import KartuLevel from './KartuLevel'
import type { RingkasanGame } from './tipe'
import { DAFTAR_ATURAN } from './xp-config'

interface Props {
  namaKos: string
  ringkasan: RingkasanGame
}

export default function PanelRingkasan({ namaKos, ringkasan }: Props) {
  return (
    <div className="gm-kolom">
      <KartuLevel nama={namaKos} level={ringkasan.level} />

      <section>
        <h2 className="gm-sub">Penghuni</h2>
        {ringkasan.karakter.length === 0 ? (
          <p className="gm-info">Belum ada penghuni aktif.</p>
        ) : (
          <ul className="gm-karakter">
            {ringkasan.karakter.map((k) => (
              <li key={k.penghuniId} className="gm-kartu gm-karakter__item">
                <KarakterPenghuni suasana={k.suasana} nama={k.nama} />
                <strong>{k.nama}</strong>
                <span className="gm-kecil">{k.kodeKamar ? `Kamar ${k.kodeKamar}` : 'Tanpa kamar'}</span>
                <span className="gm-kecil">{k.alasan}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h2 className="gm-sub">Riwayat XP</h2>
        {ringkasan.riwayat.length === 0 ? (
          <p className="gm-info">Belum ada XP. Catat pembayaran atau selesaikan perbaikan untuk memulai.</p>
        ) : (
          <ul className="gm-riwayat">
            {ringkasan.riwayat.map((e) => (
              <li key={e.id}>
                <div>
                  <div>{e.keterangan ?? e.sumber}</div>
                  <div className="gm-kecil">
                    {formatTanggal(e.created_at, { day: 'numeric', month: 'short', timeZone: 'Asia/Jakarta' })}
                  </div>
                </div>
                <strong className="gm-xp">+{e.poin} XP</strong>
              </li>
            ))}
          </ul>
        )}
      </section>

      <details className="gm-aturan">
        <summary>Cara dapat XP</summary>
        <ul className="gm-riwayat">
          {DAFTAR_ATURAN.map((a) => (
            <li key={a.sumber}>
              <div>
                <div>{a.label}</div>
                <div className="gm-kecil">{a.deskripsi}</div>
              </div>
              <strong className="gm-xp">+{a.poin} XP</strong>
            </li>
          ))}
        </ul>
      </details>
    </div>
  )
}
