import KosBangunan from './KosBangunan'
import {
  BANGUNAN,
  JALAN_SILANG,
  LEBAR_JALAN_UTAMA,
  POHON,
  POS_MASJID,
  POS_WARUNG,
  SAWAH,
  X_MAX,
  X_MIN,
  Z_MAX,
  Z_MIN,
  type Bangunan,
  type Pohon,
} from './peta'
import type { DataKos } from './tipe'

type Vek = [number, number, number]

function Kotak({ pos, ukuran, warna }: { pos: Vek; ukuran: Vek; warna: string }) {
  return (
    <mesh position={pos}>
      <boxGeometry args={ukuran} />
      <meshStandardMaterial color={warna} />
    </mesh>
  )
}

type PropsDatar = { x: number; z: number; lebar: number; dalam: number; warna: string; y: number }

/** Bidang datar di atas tanah (jalan, sawah, paving). */
function Datar({ x, z, lebar, dalam, warna, y }: PropsDatar) {
  return (
    <mesh position={[x, y, z]} rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[lebar, dalam]} />
      <meshStandardMaterial color={warna} />
    </mesh>
  )
}

function Tanah() {
  const lebar = X_MAX - X_MIN
  const dalam = Z_MAX - Z_MIN
  return (
    <>
      {/* Rumput kampung di seluruh dunia, paving kota di sisi kanan, dan jalur peralihan di antaranya */}
      <Datar x={0} z={0} lebar={lebar} dalam={dalam} warna="#7fb069" y={0} />
      <Datar x={4} z={0} lebar={8} dalam={dalam} warna="#a8c48a" y={0.015} />
      <Datar x={(8 + X_MAX) / 2} z={0} lebar={X_MAX - 8} dalam={dalam} warna="#b8bcc4" y={0.02} />
    </>
  )
}

const MARKA = Array.from({ length: 20 }, (_, i) => X_MIN + 4 + i * 8)

/** Satu jalan raya yang menghubungkan kampung dan kota, plus gang dan jalan silang. */
function Jalan() {
  return (
    <>
      <Datar x={0} z={0} lebar={X_MAX - X_MIN} dalam={LEBAR_JALAN_UTAMA} warna="#4b5563" y={0.04} />
      {MARKA.map((x) => (
        <Kotak key={x} pos={[x, 0.07, 0]} ukuran={[3, 0.02, 0.25]} warna="#f9fafb" />
      ))}
      {JALAN_SILANG.map((j) => (
        <Datar key={j.x} x={j.x} z={j.z} lebar={j.lebar} dalam={j.panjang} warna={j.warna} y={j.x < 0 ? 0.03 : 0.035} />
      ))}
    </>
  )
}

function BangunanUmum({ b }: { b: Bangunan }) {
  const arah = b.z > 0 ? -1 : 1

  if (b.jenis === 'rumah') {
    return (
      <group position={[b.x, 0, b.z]}>
        <Kotak pos={[0, b.tinggi / 2, 0]} ukuran={[b.lebar, b.tinggi, b.dalam]} warna={b.warna} />
        <mesh position={[0, b.tinggi + 0.9, 0]} rotation={[0, Math.PI / 4, 0]}>
          <coneGeometry args={[Math.max(b.lebar, b.dalam) * 0.78, 1.8, 4]} />
          <meshStandardMaterial color={b.atap} />
        </mesh>
      </group>
    )
  }

  if (b.jenis === 'ruko') {
    return (
      <group position={[b.x, 0, b.z]}>
        <Kotak pos={[0, b.tinggi / 2, 0]} ukuran={[b.lebar, b.tinggi, b.dalam]} warna={b.warna} />
        <Kotak pos={[0, b.tinggi + 0.25, 0]} ukuran={[b.lebar + 0.3, 0.5, b.dalam + 0.3]} warna="#6b7280" />
        <Kotak pos={[0, 3, arah * (b.dalam / 2 + 0.6)]} ukuran={[b.lebar * 0.9, 0.25, 1.4]} warna={b.atap} />
      </group>
    )
  }

  return (
    <group position={[b.x, 0, b.z]}>
      <Kotak pos={[0, b.tinggi / 2, 0]} ukuran={[b.lebar, b.tinggi, b.dalam]} warna={b.warna} />
      {[0.3, 0.55, 0.8].map((f) => (
        <Kotak key={f} pos={[0, b.tinggi * f, 0]} ukuran={[b.lebar + 0.05, 0.6, b.dalam + 0.05]} warna="#334155" />
      ))}
      <Kotak pos={[0, b.tinggi + 0.75, 0]} ukuran={[b.lebar * 0.6, 1.5, b.dalam * 0.6]} warna={b.atap} />
    </group>
  )
}

function PohonKecil({ p }: { p: Pohon }) {
  return (
    <group position={[p.x, 0, p.z]} scale={p.skala}>
      <mesh position={[0, 1, 0]}>
        <cylinderGeometry args={[0.25, 0.35, 2, 8]} />
        <meshStandardMaterial color="#78350f" />
      </mesh>
      <mesh position={[0, 3, 0]}>
        <sphereGeometry args={[1.6, 12, 10]} />
        <meshStandardMaterial color="#2f7d32" />
      </mesh>
    </group>
  )
}

function Masjid() {
  return (
    <group position={[POS_MASJID.x, 0, POS_MASJID.z]}>
      <Kotak pos={[0, 2.5, 0]} ukuran={[10, 5, 10]} warna="#f3f4f6" />
      <mesh position={[0, 5, 0]}>
        <sphereGeometry args={[3.4, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color="#15803d" />
      </mesh>
      <Kotak pos={[6.5, 5, -3]} ukuran={[1.4, 10, 1.4]} warna="#e5e7eb" />
      <mesh position={[6.5, 10.9, -3]}>
        <coneGeometry args={[1.1, 1.8, 12]} />
        <meshStandardMaterial color="#15803d" />
      </mesh>
    </group>
  )
}

function Warung() {
  return (
    <group position={[POS_WARUNG.x, 0, POS_WARUNG.z]}>
      <Kotak pos={[0, 1.5, 0]} ukuran={[5, 3, 4]} warna="#fbbf24" />
      <Kotak pos={[0, 3.15, 0]} ukuran={[5.6, 0.3, 4.6]} warna="#dc2626" />
      <Kotak pos={[0, 0.5, 2.1]} ukuran={[4, 1, 0.3]} warna="#92400e" />
    </group>
  )
}

/** Isi dunia. Bangunan kos diambil dari data nyata; sisanya tata letak tetap (lihat peta.ts). */
export default function Dunia({ data }: { data: DataKos }) {
  return (
    <>
      <hemisphereLight args={['#ffffff', '#6b8e4e', 1.1]} />
      <directionalLight position={[40, 70, 30]} intensity={1.6} />

      <Tanah />
      {SAWAH.map((s) => (
        <Datar key={s.id} x={s.x} z={s.z} lebar={s.lebar} dalam={s.dalam} warna={s.warna} y={0.02} />
      ))}
      <Jalan />

      <KosBangunan kamar={data.kamar} />
      <Masjid />
      <Warung />

      {BANGUNAN.map((b) => (
        <BangunanUmum key={b.id} b={b} />
      ))}
      {POHON.map((p) => (
        <PohonKecil key={p.id} p={p} />
      ))}
    </>
  )
}
