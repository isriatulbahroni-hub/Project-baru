import { supabase } from '../../lib/supabase'
import type { CatatanPengingat } from './tipe'

/**
 * Riwayat pengingat. Tabel `reminder_logs` belum ada di skema (lihat
 * usulan-migrasi-reminder_logs.sql). Selama tabel belum ada, riwayat disimpan
 * di perangkat ini (localStorage) supaya fitur tetap berjalan; begitu migrasi
 * diterapkan, otomatis memakai Supabase tanpa perubahan kode.
 */

const TABEL = 'reminder_logs'
const BATAS_LOKAL = 500

let pakaiLokal = false

interface BarisLog {
  id: string
  tenant_id: string
  invoice_id: string | null
  kanal: string
  pesan: string
  created_at: string
}

export interface CatatanBaru {
  kampungId: string
  tenantId: string
  invoiceId: string | null
  kanal: string
  pesan: string
  dikirimOleh: string | null
}

/** True bila galat berarti tabel belum dibuat (PostgREST PGRST205 / Postgres 42P01). */
function tabelBelumAda(err: { code?: string }): boolean {
  return err.code === 'PGRST205' || err.code === '42P01'
}

/** Untuk menampilkan catatan "tersimpan di perangkat ini" di UI. */
export function riwayatDisimpanLokal(): boolean {
  return pakaiLokal
}

const kunciLokal = (kampungId: string) => `km:riwayat-pengingat:${kampungId}`

function bacaLokal(kampungId: string): CatatanPengingat[] {
  try {
    const mentah = localStorage.getItem(kunciLokal(kampungId))
    return mentah ? (JSON.parse(mentah) as CatatanPengingat[]) : []
  } catch {
    return []
  }
}

function tulisLokal(kampungId: string, daftar: CatatanPengingat[]): void {
  try {
    localStorage.setItem(kunciLokal(kampungId), JSON.stringify(daftar.slice(0, BATAS_LOKAL)))
  } catch {
    /* penyimpanan penuh atau dimatikan: abaikan */
  }
}

export async function catatPengingat(c: CatatanBaru): Promise<void> {
  if (!pakaiLokal) {
    const { error } = await supabase.from(TABEL).insert({
      kampung_id: c.kampungId,
      tenant_id: c.tenantId,
      invoice_id: c.invoiceId,
      kanal: c.kanal,
      pesan: c.pesan,
      dikirim_oleh: c.dikirimOleh,
    })
    if (!error) return
    if (!tabelBelumAda(error)) throw error
    pakaiLokal = true
  }
  const daftar = bacaLokal(c.kampungId)
  daftar.unshift({
    id: globalThis.crypto?.randomUUID?.() ?? String(Date.now()),
    tenantId: c.tenantId,
    invoiceId: c.invoiceId,
    kanal: c.kanal,
    pesan: c.pesan,
    createdAt: new Date().toISOString(),
  })
  tulisLokal(c.kampungId, daftar)
}

/** Riwayat terbaru dulu. Isi `tenantId` untuk satu penghuni saja. */
export async function ambilRiwayat(kampungId: string, tenantId?: string): Promise<CatatanPengingat[]> {
  if (!pakaiLokal) {
    let kueri = supabase
      .from(TABEL)
      .select('id, tenant_id, invoice_id, kanal, pesan, created_at')
      .eq('kampung_id', kampungId)
      .order('created_at', { ascending: false })
      .limit(200)
    if (tenantId) kueri = kueri.eq('tenant_id', tenantId)
    const { data, error } = await kueri
    if (!error) {
      return (data as BarisLog[]).map((b) => ({
        id: b.id,
        tenantId: b.tenant_id,
        invoiceId: b.invoice_id,
        kanal: b.kanal,
        pesan: b.pesan,
        createdAt: b.created_at,
      }))
    }
    if (!tabelBelumAda(error)) throw error
    pakaiLokal = true
  }
  const semua = bacaLokal(kampungId)
  return tenantId ? semua.filter((c) => c.tenantId === tenantId) : semua
}
