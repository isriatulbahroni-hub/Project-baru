import { rincianLunas } from './tagihan-util'
import type { DataGame } from './tipe'
import { ATURAN_XP, keteranganXp, type SumberXp } from './xp-config'

/** Baris yang siap dimasukkan ke tabel xp_events. */
export interface BarisXpBaru {
  kampung_id: string
  profile_id: string
  sumber: SumberXp
  poin: number
  keterangan: string
  ref_id: string
}

function kunci(sumber: string, refId: string | null, keterangan: string | null): string {
  return `${sumber}|${refId ?? ''}|${keterangan ?? ''}`
}

/**
 * Hitung kejadian XP yang BELUM tercatat, dari data nyata. Fungsi murni.
 * Aman dipanggil berulang: kejadian yang sama (sumber + ref_id + keterangan) tidak dibuat dua kali.
 *
 * @param profileId profil pemilik kos (xp_events.profile_id)
 * @param bulan     bulan berjalan YYYY-MM (untuk aturan bulanan)
 */
export function hitungXpBaru(data: DataGame, profileId: string, bulan: string): BarisXpBaru[] {
  const sudahAda = new Set(data.xp.map((e) => kunci(e.sumber, e.ref_id, e.keterangan)))
  const calon: BarisXpBaru[] = []

  const tambah = (sumber: SumberXp, refId: string, bulanAturan?: string) => {
    const aturan = ATURAN_XP[sumber]
    calon.push({
      kampung_id: data.kampung.id,
      profile_id: profileId,
      sumber,
      poin: aturan.poin,
      keterangan: keteranganXp(aturan, bulanAturan),
      ref_id: refId,
    })
  }

  for (const l of rincianLunas(data.tagihan, data.pembayaran)) {
    tambah(l.tepatWaktu ? 'bayar_tepat_waktu' : 'bayar_telat', l.tagihan.id)
  }
  for (const p of data.perawatan) {
    if (p.status === 'selesai') tambah('perbaikan_selesai', p.id)
  }
  for (const k of data.kontrak) {
    if (k.status === 'aktif') tambah('penghuni_baru', k.id)
  }

  const kamarAktif = data.kamar.filter((k) => k.status !== 'perawatan')
  if (kamarAktif.length > 0 && kamarAktif.every((k) => k.status === 'terisi')) {
    tambah('kamar_terisi_penuh', data.kampung.id, bulan)
  }

  return calon.filter((c) => !sudahAda.has(kunci(c.sumber, c.ref_id, c.keterangan)))
}
