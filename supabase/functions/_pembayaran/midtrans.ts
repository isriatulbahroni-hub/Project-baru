// Modul Midtrans murni (tanpa dependensi) agar bisa diuji dengan `node --test` dan dipakai Edge Function (Deno).
// Kunci rahasia hanya dibaca dari env (supabase secrets); tidak pernah dikirim ke klien.

export type ModeMidtrans = 'sandbox' | 'production'
export type StatusInternal = 'menunggu' | 'berhasil' | 'gagal' | 'kedaluwarsa' | 'dibatalkan'
export type KanalOnline = 'qris' | 'virtual_account'
export type BankVa = 'bca' | 'bni' | 'bri' | 'permata' | 'cimb'

export const BANK_VA: readonly BankVa[] = ['bca', 'bni', 'bri', 'permata', 'cimb']

export interface KonfigMidtrans {
  mode: ModeMidtrans
  kunciServer: string
  urlApi: string
}

export class KonfigError extends Error {}
export class GatewayError extends Error {}

/** Baca konfigurasi dari env. Kunci sandbox (awalan SB-) tidak boleh dipakai di production dan sebaliknya. */
export function bacaKonfig(env: (nama: string) => string | undefined): KonfigMidtrans {
  const kunci = env('MIDTRANS_SERVER_KEY')?.trim()
  if (!kunci) throw new KonfigError('MIDTRANS_SERVER_KEY belum diatur.')
  const mode = (env('MIDTRANS_MODE') ?? 'sandbox').trim().toLowerCase()
  if (mode !== 'sandbox' && mode !== 'production') throw new KonfigError('MIDTRANS_MODE harus sandbox atau production.')
  const kunciUji = kunci.startsWith('SB-')
  if (mode === 'sandbox' && !kunciUji) throw new KonfigError('Mode sandbox membutuhkan server key sandbox (awalan SB-).')
  if (mode === 'production' && kunciUji) throw new KonfigError('Mode production tidak boleh memakai server key sandbox.')
  return {
    mode,
    kunciServer: kunci,
    urlApi: mode === 'sandbox' ? 'https://api.sandbox.midtrans.com' : 'https://api.midtrans.com',
  }
}

// ------------------------------------------------------------------ tanda tangan webhook

export async function hitungTandaTangan(orderId: string, statusCode: string, grossAmount: string, kunciServer: string): Promise<string> {
  const data = new TextEncoder().encode(orderId + statusCode + grossAmount + kunciServer)
  const hash = await crypto.subtle.digest('SHA-512', data)
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

/** Perbandingan waktu-konstan. */
export function samaAman(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  let selisih = 0
  for (let i = 0; i < a.length; i += 1) selisih |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return selisih === 0
}

export interface Notifikasi {
  order_id: string
  status_code: string
  gross_amount: string
  signature_key: string
  transaction_status: string
  transaction_id?: string
  payment_type?: string
  fraud_status?: string
}

/** Validasi bentuk isi webhook; null bila field wajib hilang / bukan string. */
export function bacaNotifikasi(isi: unknown): Notifikasi | null {
  if (!isi || typeof isi !== 'object') return null
  const o = isi as Record<string, unknown>
  for (const k of ['order_id', 'status_code', 'gross_amount', 'signature_key', 'transaction_status']) {
    if (typeof o[k] !== 'string' || (o[k] as string).length === 0 || (o[k] as string).length > 300) return null
  }
  const opsi = (k: string) => (typeof o[k] === 'string' ? (o[k] as string) : undefined)
  return {
    order_id: o.order_id as string,
    status_code: o.status_code as string,
    gross_amount: o.gross_amount as string,
    signature_key: o.signature_key as string,
    transaction_status: o.transaction_status as string,
    transaction_id: opsi('transaction_id'),
    payment_type: opsi('payment_type'),
    fraud_status: opsi('fraud_status'),
  }
}

export async function tandaTanganValid(n: Notifikasi, kunciServer: string): Promise<boolean> {
  const harapan = await hitungTandaTangan(n.order_id, n.status_code, n.gross_amount, kunciServer)
  return samaAman(harapan, n.signature_key.toLowerCase())
}

export function kunciEvent(n: Notifikasi): string {
  return `${n.order_id}|${n.transaction_status}|${n.status_code}|${n.transaction_id ?? ''}`
}

// ------------------------------------------------------------------ pemetaan

/** Status Midtrans -> status internal. null = abaikan (refund, chargeback, dll.). */
export function petaStatus(transactionStatus: string, fraudStatus?: string): StatusInternal | null {
  switch (transactionStatus) {
    case 'settlement':
      return fraudStatus === 'deny' || fraudStatus === 'challenge' ? 'menunggu' : 'berhasil'
    case 'pending':
      return 'menunggu'
    case 'expire':
      return 'kedaluwarsa'
    case 'cancel':
      return 'dibatalkan'
    case 'deny':
    case 'failure':
      return 'gagal'
    default:
      return null
  }
}

/** "1500000.00" -> 1500000. null bila bukan rupiah bulat. */
export function jumlahBulat(gross: unknown): number | null {
  if (typeof gross === 'number') return Number.isSafeInteger(gross) && gross >= 0 ? gross : null
  if (typeof gross !== 'string') return null
  const m = /^(\d{1,15})(?:\.(\d+))?$/.exec(gross.trim())
  if (!m) return null
  if (m[2] && /[1-9]/.test(m[2])) return null
  return Number(m[1])
}

/** "2026-12-01 10:30:00" (WIB, format Midtrans) -> ISO 8601 dengan offset +07:00. */
export function waktuKeIso(waktu: unknown): string | null {
  if (typeof waktu !== 'string') return null
  const m = /^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2}:\d{2})$/.exec(waktu.trim())
  if (!m) return null
  const iso = `${m[1]}T${m[2]}+07:00`
  return Number.isNaN(Date.parse(iso)) ? null : iso
}

// ------------------------------------------------------------------ permintaan charge

export interface InputCharge {
  orderId: string
  jumlah: number
  kanal: KanalOnline
  bank?: BankVa
}

/** Tidak mengirim data penghuni ke gateway (minimisasi data). */
export function susunMuatanCharge(i: InputCharge): Record<string, unknown> {
  if (!Number.isSafeInteger(i.jumlah) || i.jumlah <= 0) throw new RangeError('Jumlah harus rupiah bulat > 0.')
  const dasar = { transaction_details: { order_id: i.orderId, gross_amount: i.jumlah } }
  if (i.kanal === 'qris') {
    return { ...dasar, payment_type: 'qris', qris: { acquirer: 'gopay' }, custom_expiry: { expiry_duration: 60, unit: 'minute' } }
  }
  if (!i.bank || !BANK_VA.includes(i.bank)) throw new RangeError('Bank virtual account tidak didukung.')
  return { ...dasar, payment_type: 'bank_transfer', bank_transfer: { bank: i.bank }, custom_expiry: { expiry_duration: 24, unit: 'hour' } }
}

export function lamaBerlakuMenit(kanal: KanalOnline): number {
  return kanal === 'qris' ? 60 : 24 * 60
}

export interface HasilCharge {
  trxId: string | null
  kodeBayar: string | null
  urlQr: string | null
  kedaluwarsaIso: string | null
}

export function bacaHasilCharge(resp: Record<string, unknown>): HasilCharge {
  const kode = String(resp.status_code ?? '')
  if (!kode.startsWith('2')) throw new GatewayError(`Gateway menolak transaksi (${kode || 'tanpa kode'}).`)
  let kodeBayar: string | null = null
  const va = resp.va_numbers
  if (Array.isArray(va) && va[0] && typeof (va[0] as Record<string, unknown>).va_number === 'string') {
    kodeBayar = (va[0] as Record<string, string>).va_number
  } else if (typeof resp.permata_va_number === 'string') {
    kodeBayar = resp.permata_va_number
  } else if (typeof resp.qr_string === 'string') {
    kodeBayar = resp.qr_string
  }
  let urlQr: string | null = null
  if (Array.isArray(resp.actions)) {
    const aksi = (resp.actions as Record<string, unknown>[]).find((a) => a?.name === 'generate-qr-code')
    if (aksi && typeof aksi.url === 'string' && aksi.url.startsWith('https://')) urlQr = aksi.url
  }
  return {
    trxId: typeof resp.transaction_id === 'string' ? resp.transaction_id : null,
    kodeBayar,
    urlQr,
    kedaluwarsaIso: waktuKeIso(resp.expiry_time),
  }
}

// ------------------------------------------------------------------ klien HTTP

async function panggil(k: KonfigMidtrans, metode: 'GET' | 'POST', path: string, isi?: unknown): Promise<Record<string, unknown>> {
  let res: Response
  try {
    res = await fetch(`${k.urlApi}${path}`, {
      method: metode,
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        Authorization: `Basic ${btoa(`${k.kunciServer}:`)}`,
      },
      body: isi === undefined ? undefined : JSON.stringify(isi),
    })
  } catch {
    throw new GatewayError('Gateway pembayaran tidak dapat dihubungi.')
  }
  if (res.status >= 500) throw new GatewayError('Gateway pembayaran sedang bermasalah.')
  try {
    return (await res.json()) as Record<string, unknown>
  } catch {
    throw new GatewayError('Balasan gateway tidak dapat dibaca.')
  }
}

export const buatCharge = (k: KonfigMidtrans, i: InputCharge) => panggil(k, 'POST', '/v2/charge', susunMuatanCharge(i))
export const ambilStatus = (k: KonfigMidtrans, orderId: string) => panggil(k, 'GET', `/v2/${encodeURIComponent(orderId)}/status`)
export const batalkanOrder = (k: KonfigMidtrans, orderId: string) => panggil(k, 'POST', `/v2/${encodeURIComponent(orderId)}/cancel`)
