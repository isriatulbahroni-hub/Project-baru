import BarProgres from './BarProgres'
import type { InfoLevel } from './level'

function angka(n: number): string {
  return n.toLocaleString('id-ID')
}

interface Props {
  nama: string
  level: InfoLevel
}

/** Kartu level kos: angka level, gelar, bar progres XP. Murni tampilan. */
export default function KartuLevel({ nama, level }: Props) {
  return (
    <section className="gm-kartu gm-level" aria-label={`Level ${nama}`}>
      <div className="gm-level__atas">
        <div className="gm-level__angka" aria-hidden="true">
          {level.level}
        </div>
        <div>
          <strong>{nama}</strong>
          <div className="gm-kecil">
            Level {level.level} · {level.nama}
          </div>
        </div>
      </div>
      <BarProgres persen={level.persen} label={`Progres menuju level ${level.level + 1}`} />
      <div className="gm-kecil">
        {angka(level.xpDiLevel)} / {angka(level.xpSelanjutnya)} XP menuju Level {level.level + 1} · Total{' '}
        {angka(level.totalXp)} XP
      </div>
    </section>
  )
}
