import { supabase } from '../../lib/supabase'
import type { CatatanPengingat } from './tipe'

/** Riwayat pengingat disimpan di tabel `reminder_logs` (hanya pemilik kampung yang bisa membaca dan menulis). */

const TABEL = 'reminder_logs'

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

export async function catatPengingat(c: CatatanBaru): Promise<void> {
  const { error } = await supabase.from(TABEL).insert({
    kampung_id: c.kampungId,
    tenant_id: c.tenantId,
    invoice_id: c.invoiceId,
    kanal: c.kanal,
    pesan: c.pesan,
    dikirim_oleh: c.dikirimOleh,
  })
  if (error) throw error
}

/** Riwayat terbaru dulu. Isi `tenantId` untuk satu penghuni saja. */
export async function ambilRiwayat(kampungId: string, tenantId?: string): Promise<CatatanPengingat[]> {
  let kueri = supabase
    .from(TABEL)
    .select('id, tenant_id, invoice_id, kanal, pesan, created_at')
    .eq('kampung_id', kampungId)
    .order('created_at', { ascending: false })
    .limit(200)
  if (tenantId) kueri = kueri.eq('tenant_id', tenantId)
  const { data, error } = await kueri
  if (error) throw error
  return (data as BarisLog[]).map((b) => ({
    id: b.id,
    tenantId: b.tenant_id,
    invoiceId: b.invoice_id,
    kanal: b.kanal,
    pesan: b.pesan,
    createdAt: b.created_at,
  }))
}
