import { useState } from 'react'
import PanelLabaRugi from './PanelLabaRugi'
import PanelPengeluaran from './PanelPengeluaran'
import './keuangan.css'

type Bagian = 'laporan' | 'pengeluaran'

/** Keuangan pemilik: laba rugi, arus kas, buku kas, pengeluaran, hutang vendor. */
export default function KeuanganPanel({ kampungId }: { kampungId: string }) {
  const [bagian, setBagian] = useState<Bagian>('laporan')
  return (
    <div className="tg">
      <div className="tg-chips" role="group" aria-label="Bagian keuangan">
        <button type="button" className={bagian === 'laporan' ? 'tg-chip is-aktif' : 'tg-chip'} onClick={() => setBagian('laporan')}>Laba rugi &amp; kas</button>
        <button type="button" className={bagian === 'pengeluaran' ? 'tg-chip is-aktif' : 'tg-chip'} onClick={() => setBagian('pengeluaran')}>Pengeluaran</button>
      </div>
      {bagian === 'laporan' ? <PanelLabaRugi kampungId={kampungId} /> : <PanelPengeluaran kampungId={kampungId} />}
    </div>
  )
}
