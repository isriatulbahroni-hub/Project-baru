import type { PaymentGateway } from './payment-gateway'

const daftar = new Map<string, PaymentGateway>()

/** Daftarkan implementasi gateway. Nama yang sama akan menimpa yang lama. */
export function daftarkanGateway(gateway: PaymentGateway): void {
  daftar.set(gateway.nama, gateway)
}

/** Ambil gateway terdaftar; error bila belum ada (saat ini memang belum ada satu pun). */
export function ambilGateway(nama: string): PaymentGateway {
  const gateway = daftar.get(nama)
  if (!gateway) throw new Error(`Gateway pembayaran "${nama}" belum terdaftar.`)
  return gateway
}

export function daftarNamaGateway(): string[] {
  return [...daftar.keys()]
}
