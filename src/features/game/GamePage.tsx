import { useState } from 'react'
import './game.css'
import PanelBadge from './PanelBadge'
import PanelQuest from './PanelQuest'
import PanelRingkasan from './PanelRingkasan'
import { useGame } from './useGame'

type Tab = 'ringkasan' | 'quest' | 'badge'

const TAB: { nilai: Tab; label: string }[] = [
  { nilai: 'ringkasan', label: 'Ringkasan' },
  { nilai: 'quest', label: 'Quest' },
  { nilai: 'badge', label: 'Badge' },
]

export default function GamePage() {
  const { loading, error, kampung, ringkasan, peringatan, muatUlang } = useGame()
  const [tab, setTab] = useState<Tab>('ringkasan')

  if (loading) return <p className="gm-info">Memuat…</p>
  if (error) {
    return (
      <p className="alert alert--error" role="alert">
        {error}
      </p>
    )
  }
  if (!kampung || !ringkasan) {
    return (
      <section className="gm">
        <h1>Game</h1>
        <p className="alert alert--info">Belum ada kos yang terhubung dengan akunmu.</p>
      </section>
    )
  }
  if (!kampung.pemilik) {
    return (
      <section className="gm">
        <h1>Game</h1>
        <p className="alert alert--info">Level dan quest kos saat ini hanya tampil untuk pemilik kos.</p>
      </section>
    )
  }

  return (
    <section className="gm">
      <h1>Game</h1>

      {peringatan && (
        <p className="alert alert--warn" role="status">
          {peringatan}{' '}
          <button type="button" className="btn btn--link" onClick={muatUlang}>
            Muat ulang
          </button>
        </p>
      )}

      <div className="gm-tabs" role="tablist" aria-label="Bagian game">
        {TAB.map((t) => (
          <button
            key={t.nilai}
            type="button"
            role="tab"
            aria-selected={tab === t.nilai}
            className={tab === t.nilai ? 'gm-tab is-aktif' : 'gm-tab'}
            onClick={() => setTab(t.nilai)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'ringkasan' && <PanelRingkasan namaKos={kampung.nama} ringkasan={ringkasan} />}
      {tab === 'quest' && <PanelQuest quest={ringkasan.quest} />}
      {tab === 'badge' && <PanelBadge badge={ringkasan.badge} />}
    </section>
  )
}
