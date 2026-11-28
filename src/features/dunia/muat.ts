import { supabase } from '../../lib/supabase'
import type { StatusKamar } from '../../lib/types'
import type { DataKos } from './tipe'

type BarisKampung = { id: string; nama: string }
type BarisKamar = { id: string; kode: string; lantai: number | null; status: StatusKamar }

/**
 * Memuat kampung pertama milik pengguna beserta kamarnya.
 * RLS membatasi hasil ke kampung milik pengguna (pemilik atau penghuni).
 */
export async function muatDataKos(): Promise<DataKos> {
  const { data: kampung, error: galatKampung } = await supabase
    .from('kampung')
    .select('id, nama')
    .order('created_at', { ascending: true })
    .limit(1)
    .maybeSingle()
  if (galatKampung) throw galatKampung

  const baris = kampung as unknown as BarisKampung | null
  if (!baris) return { namaKampung: null, kamar: [] }

  const { data: kamar, error: galatKamar } = await supabase
    .from('rooms')
    .select('id, kode, lantai, status')
    .eq('kampung_id', baris.id)
    .order('kode', { ascending: true })
  if (galatKamar) throw galatKamar

  const daftar = (kamar ?? []) as unknown as BarisKamar[]
  return {
    namaKampung: baris.nama,
    kamar: daftar.map((k) => ({ id: k.id, kode: k.kode, lantai: k.lantai ?? 1, status: k.status })),
  }
}
