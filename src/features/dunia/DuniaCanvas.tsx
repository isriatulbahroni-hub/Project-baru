import { useState } from 'react'
import { Canvas } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import Dunia from './Dunia'
import type { DataKos } from './tipe'

const LANGIT = '#bfe3f7'

/** Kanvas 3D. Dimuat malas (lazy) supaya three.js tidak membebani halaman lain. */
export default function DuniaCanvas({ data }: { data: DataKos }) {
  const [kunci, setKunci] = useState(0)
  const terisi = data.kamar.filter((k) => k.status === 'terisi').length
  const kosong = data.kamar.filter((k) => k.status === 'kosong').length
  const perawatan = data.kamar.filter((k) => k.status === 'perawatan').length

  return (
    <div className="dunia__kanvas">
      <Canvas key={kunci} frameloop="demand" dpr={[1, 1.5]} camera={{ position: [-10, 42, 58], fov: 50, near: 0.5, far: 400 }}>
        <color attach="background" args={[LANGIT]} />
        <fog attach="fog" args={[LANGIT, 110, 260]} />
        <Dunia data={data} />
        <OrbitControls
          makeDefault
          enableDamping={false}
          target={[-10, 0, 0]}
          minDistance={12}
          maxDistance={120}
          maxPolarAngle={Math.PI / 2.15}
        />
      </Canvas>

      <div className="dunia__info">
        <strong>{data.namaKampung ?? 'Kampung Master'}</strong>
        {data.kamar.length > 0 ? (
          <span className="dunia__legenda">
            <i className="dunia__titik dunia__titik--terisi" /> {terisi} terisi
            <i className="dunia__titik dunia__titik--kosong" /> {kosong} kosong
            <i className="dunia__titik dunia__titik--perawatan" /> {perawatan} perawatan
          </span>
        ) : (
          <span className="dunia__legenda">Belum ada kamar. Tambahkan di menu Kos.</span>
        )}
      </div>

      <button type="button" className="dunia__pusat" onClick={() => setKunci((k) => k + 1)}>
        Pusatkan
      </button>
    </div>
  )
}
