import { DALAM_KOS, LEBAR_KOS_MAKS, POS_KOS } from './peta'
import type { KamarDunia } from './tipe'

const WARNA_STATUS: Record<KamarDunia['status'], string> = {
  terisi: '#f59e0b',
  kosong: '#22c55e',
  perawatan: '#ef4444',
}
const TINGGI_LANTAI = 3
const LANTAI_MAKS = 6

/** Bangunan kos pengguna. Tiap kamar nyata menjadi satu jendela berwarna sesuai statusnya. */
export default function KosBangunan({ kamar }: { kamar: KamarDunia[] }) {
  const jumlahLantai = Math.min(LANTAI_MAKS, Math.max(1, ...kamar.map((k) => k.lantai)))
  const perLantai: KamarDunia[][] = Array.from({ length: jumlahLantai }, () => [])
  for (const k of kamar) {
    const indeks = Math.min(jumlahLantai, Math.max(1, k.lantai)) - 1
    perLantai[indeks].push(k)
  }

  const terbanyak = Math.max(1, ...perLantai.map((l) => l.length))
  const lebar = Math.min(LEBAR_KOS_MAKS, Math.max(8, terbanyak * 2.4 + 2))
  const slot = (lebar - 2) / terbanyak
  const lebarJendela = Math.min(1.6, slot * 0.75)
  const tinggi = jumlahLantai * TINGGI_LANTAI

  return (
    <group position={[POS_KOS.x, 0, POS_KOS.z]}>
      <mesh position={[0, tinggi / 2, 0]}>
        <boxGeometry args={[lebar, tinggi, DALAM_KOS]} />
        <meshStandardMaterial color="#fef3c7" />
      </mesh>
      <mesh position={[0, tinggi + 0.2, 0]}>
        <boxGeometry args={[lebar + 0.6, 0.4, DALAM_KOS + 0.6]} />
        <meshStandardMaterial color="#92400e" />
      </mesh>

      {perLantai.flatMap((daftar, lantai) =>
        daftar.map((k, j) => (
          <mesh
            key={k.id}
            position={[-((daftar.length - 1) * slot) / 2 + j * slot, lantai * TINGGI_LANTAI + 1.7, DALAM_KOS / 2 + 0.07]}
          >
            <boxGeometry args={[lebarJendela, 1.4, 0.12]} />
            <meshStandardMaterial color={WARNA_STATUS[k.status]} emissive={WARNA_STATUS[k.status]} emissiveIntensity={0.25} />
          </mesh>
        )),
      )}

      {/* Bendera hijau penanda kos milik pengguna */}
      <mesh position={[lebar / 2 - 1, tinggi + 2, 0]}>
        <cylinderGeometry args={[0.08, 0.08, 3, 8]} />
        <meshStandardMaterial color="#374151" />
      </mesh>
      <mesh position={[lebar / 2 - 0.2, tinggi + 3, 0]}>
        <boxGeometry args={[1.6, 0.9, 0.05]} />
        <meshStandardMaterial color="#16a34a" />
      </mesh>
    </group>
  )
}
