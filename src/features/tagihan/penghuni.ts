import { supabase } from '../../lib/supabase'
import type { Tagihan } from '../../lib/types'
import type { TagihanItem } from './types'

/** Tagihan terbaru (maks. 12, tanpa yang dibatalkan) milik satu penghuni, terbaru dulu. */
export async function tagihanPenghuni(
  kampungId: string,
  tenantId: string,
  namaPenghuni: string,
  kodeKamar: string | null,
): Promise<TagihanItem[]> {
  const { data, error } = await supabase
    .from('v_tagihan')
    .select('*')
    .eq('kampung_id', kampungId)
    .eq('tenant_id', tenantId)
    .neq('status', 'dibatalkan')
    .order('jatuh_tempo', { ascending: false })
    .limit(12)
  if (error) throw error

  const hasil: TagihanItem[] = []
  for (const row of (data ?? []) as Tagihan[]) {
    if (!row.id || !row.periode || !row.jatuh_tempo || !row.status) continue
    hasil.push({
      id: row.id,
      kampungId: row.kampung_id ?? kampungId,
      tenantId: row.tenant_id ?? tenantId,
      periode: row.periode,
      jumlah: row.jumlah ?? 0,
      dibayar: row.dibayar ?? 0,
      sisa: row.sisa ?? 0,
      jatuhTempo: row.jatuh_tempo,
      status: row.status,
      telat: row.telat ?? false,
      namaPenghuni,
      kodeKamar,
    })
  }
  return hasil
}
