/**
 * Tipe database Kampung Master (Supabase, skema `public`).
 * Cermin SEBAGIAN skema: tabel inti (kos, penghuni, tagihan, pembayaran) ditambah bukti transfer, info bayar,
 * pengingat, push, dan kampung_members. Tabel fitur lain (kontrak, perawatan tiket, inventaris, meter, gateway,
 * dan seterusnya) belum dimasukkan karena klien Supabase belum memakai tipe ini.
 * Untuk salinan lengkap dari database:
 *   npx supabase gen types typescript --project-id <ref> > src/lib/types.ts
 * lalu tambahkan kembali bagian "Alias praktis" di bagian bawah berkas ini.
 */

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  public: {
    Tables: {
      announcements: {
        Row: {
          id: string
          kampung_id: string
          author_id: string | null
          judul: string
          isi: string
          created_at: string
        }
        Insert: {
          id?: string
          kampung_id: string
          author_id?: string | null
          judul: string
          isi: string
          created_at?: string
        }
        Update: {
          id?: string
          kampung_id?: string
          author_id?: string | null
          judul?: string
          isi?: string
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "announcements_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "announcements_kampung_id_fkey"
            columns: ["kampung_id"]
            isOneToOne: false
            referencedRelation: "kampung"
            referencedColumns: ["id"]
          }
        ]
      }
      invoices: {
        Row: {
          id: string
          kampung_id: string
          lease_id: string
          tenant_id: string
          periode: string
          jumlah: number
          jatuh_tempo: string
          status: Database["public"]["Enums"]["status_tagihan"]
          catatan: string | null
          created_at: string
        }
        Insert: {
          id?: string
          kampung_id: string
          lease_id: string
          tenant_id: string
          periode: string
          jumlah: number
          jatuh_tempo: string
          status?: Database["public"]["Enums"]["status_tagihan"]
          catatan?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          kampung_id?: string
          lease_id?: string
          tenant_id?: string
          periode?: string
          jumlah?: number
          jatuh_tempo?: string
          status?: Database["public"]["Enums"]["status_tagihan"]
          catatan?: string | null
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "invoices_kampung_id_fkey"
            columns: ["kampung_id"]
            isOneToOne: false
            referencedRelation: "kampung"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_lease_id_kampung_id_fkey"
            columns: ["lease_id", "kampung_id"]
            isOneToOne: false
            referencedRelation: "leases"
            referencedColumns: ["id", "kampung_id"]
          },
          {
            foreignKeyName: "invoices_tenant_id_kampung_id_fkey"
            columns: ["tenant_id", "kampung_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id", "kampung_id"]
          }
        ]
      }
      kampung: {
        Row: {
          id: string
          kampung_id: string | null
          owner_id: string
          nama: string
          type: Database["public"]["Enums"]["kampung_type"]
          alamat: string | null
          kota: string | null
          created_at: string
        }
        Insert: {
          id?: string
          kampung_id?: never
          owner_id: string
          nama: string
          type?: Database["public"]["Enums"]["kampung_type"]
          alamat?: string | null
          kota?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          kampung_id?: never
          owner_id?: string
          nama?: string
          type?: Database["public"]["Enums"]["kampung_type"]
          alamat?: string | null
          kota?: string | null
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "kampung_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          }
        ]
      }
      kampung_members: {
        Row: {
          id: string
          kampung_id: string
          profile_id: string
          peran: string
          dibuat_oleh: string | null
          created_at: string
        }
        Insert: {
          id?: string
          kampung_id: string
          profile_id: string
          peran: string
          dibuat_oleh?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          kampung_id?: string
          profile_id?: string
          peran?: string
          dibuat_oleh?: string | null
          created_at?: string
        }
        Relationships: []
      }
      leases: {
        Row: {
          id: string
          kampung_id: string
          tenant_id: string
          room_id: string
          tanggal_mulai: string
          tanggal_selesai: string | null
          harga_bulanan: number
          deposit: number
          status: Database["public"]["Enums"]["status_kontrak"]
          created_at: string
        }
        Insert: {
          id?: string
          kampung_id: string
          tenant_id: string
          room_id: string
          tanggal_mulai: string
          tanggal_selesai?: string | null
          harga_bulanan: number
          deposit?: number
          status?: Database["public"]["Enums"]["status_kontrak"]
          created_at?: string
        }
        Update: {
          id?: string
          kampung_id?: string
          tenant_id?: string
          room_id?: string
          tanggal_mulai?: string
          tanggal_selesai?: string | null
          harga_bulanan?: number
          deposit?: number
          status?: Database["public"]["Enums"]["status_kontrak"]
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "leases_kampung_id_fkey"
            columns: ["kampung_id"]
            isOneToOne: false
            referencedRelation: "kampung"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leases_room_id_kampung_id_fkey"
            columns: ["room_id", "kampung_id"]
            isOneToOne: false
            referencedRelation: "rooms"
            referencedColumns: ["id", "kampung_id"]
          },
          {
            foreignKeyName: "leases_tenant_id_kampung_id_fkey"
            columns: ["tenant_id", "kampung_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id", "kampung_id"]
          }
        ]
      }
      maintenance_requests: {
        Row: {
          id: string
          kampung_id: string
          tenant_id: string
          room_id: string | null
          judul: string
          deskripsi: string | null
          prioritas: Database["public"]["Enums"]["prioritas_perawatan"]
          status: Database["public"]["Enums"]["status_perawatan"]
          selesai_pada: string | null
          created_at: string
        }
        Insert: {
          id?: string
          kampung_id: string
          tenant_id: string
          room_id?: string | null
          judul: string
          deskripsi?: string | null
          prioritas?: Database["public"]["Enums"]["prioritas_perawatan"]
          status?: Database["public"]["Enums"]["status_perawatan"]
          selesai_pada?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          kampung_id?: string
          tenant_id?: string
          room_id?: string | null
          judul?: string
          deskripsi?: string | null
          prioritas?: Database["public"]["Enums"]["prioritas_perawatan"]
          status?: Database["public"]["Enums"]["status_perawatan"]
          selesai_pada?: string | null
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "maintenance_requests_kampung_id_fkey"
            columns: ["kampung_id"]
            isOneToOne: false
            referencedRelation: "kampung"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "maintenance_requests_room_id_kampung_id_fkey"
            columns: ["room_id", "kampung_id"]
            isOneToOne: false
            referencedRelation: "rooms"
            referencedColumns: ["id", "kampung_id"]
          },
          {
            foreignKeyName: "maintenance_requests_tenant_id_kampung_id_fkey"
            columns: ["tenant_id", "kampung_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id", "kampung_id"]
          }
        ]
      }
      payment_info: {
        Row: {
          kampung_id: string
          bank_nama: string | null
          bank_rekening: string | null
          bank_atas_nama: string | null
          kontak_wa: string | null
          catatan: string | null
          qris_path: string | null
          updated_at: string
        }
        Insert: {
          kampung_id: string
          bank_nama?: string | null
          bank_rekening?: string | null
          bank_atas_nama?: string | null
          kontak_wa?: string | null
          catatan?: string | null
          qris_path?: string | null
          updated_at?: string
        }
        Update: {
          kampung_id?: string
          bank_nama?: string | null
          bank_rekening?: string | null
          bank_atas_nama?: string | null
          kontak_wa?: string | null
          catatan?: string | null
          qris_path?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_info_kampung_id_fkey"
            columns: ["kampung_id"]
            isOneToOne: true
            referencedRelation: "kampung"
            referencedColumns: ["id"]
          }
        ]
      }
      payment_proofs: {
        Row: {
          id: string
          kampung_id: string
          invoice_id: string
          tenant_id: string
          file_path: string | null
          jumlah_klaim: number | null
          metode: Database["public"]["Enums"]["metode_bayar"]
          catatan: string | null
          status: Database["public"]["Enums"]["status_bukti"]
          alasan_tolak: string | null
          payment_id: string | null
          diputuskan_oleh: string | null
          diputuskan_pada: string | null
          file_dihapus_pada: string | null
          created_at: string
        }
        Insert: {
          id?: string
          kampung_id: string
          invoice_id: string
          tenant_id: string
          file_path?: string | null
          jumlah_klaim?: number | null
          metode?: Database["public"]["Enums"]["metode_bayar"]
          catatan?: string | null
          status?: Database["public"]["Enums"]["status_bukti"]
          alasan_tolak?: string | null
          payment_id?: string | null
          diputuskan_oleh?: string | null
          diputuskan_pada?: string | null
          file_dihapus_pada?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          kampung_id?: string
          invoice_id?: string
          tenant_id?: string
          file_path?: string | null
          jumlah_klaim?: number | null
          metode?: Database["public"]["Enums"]["metode_bayar"]
          catatan?: string | null
          status?: Database["public"]["Enums"]["status_bukti"]
          alasan_tolak?: string | null
          payment_id?: string | null
          diputuskan_oleh?: string | null
          diputuskan_pada?: string | null
          file_dihapus_pada?: string | null
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_proofs_kampung_id_fkey"
            columns: ["kampung_id"]
            isOneToOne: false
            referencedRelation: "kampung"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_proofs_invoice_id_kampung_id_fkey"
            columns: ["invoice_id", "kampung_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id", "kampung_id"]
          },
          {
            foreignKeyName: "payment_proofs_tenant_id_kampung_id_fkey"
            columns: ["tenant_id", "kampung_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id", "kampung_id"]
          },
          {
            foreignKeyName: "payment_proofs_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "payments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_proofs_diputuskan_oleh_fkey"
            columns: ["diputuskan_oleh"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          }
        ]
      }
      payments: {
        Row: {
          id: string
          kampung_id: string
          invoice_id: string
          jumlah: number
          metode: Database["public"]["Enums"]["metode_bayar"]
          dibayar_pada: string
          catatan: string | null
          created_at: string
          bukti_url: string | null
        }
        Insert: {
          id?: string
          kampung_id: string
          invoice_id: string
          jumlah: number
          metode?: Database["public"]["Enums"]["metode_bayar"]
          dibayar_pada?: string
          catatan?: string | null
          created_at?: string
          bukti_url?: string | null
        }
        Update: {
          id?: string
          kampung_id?: string
          invoice_id?: string
          jumlah?: number
          metode?: Database["public"]["Enums"]["metode_bayar"]
          dibayar_pada?: string
          catatan?: string | null
          created_at?: string
          bukti_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payments_invoice_id_kampung_id_fkey"
            columns: ["invoice_id", "kampung_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id", "kampung_id"]
          },
          {
            foreignKeyName: "payments_kampung_id_fkey"
            columns: ["kampung_id"]
            isOneToOne: false
            referencedRelation: "kampung"
            referencedColumns: ["id"]
          }
        ]
      }
      profiles: {
        Row: {
          id: string
          kampung_id: string | null
          nama_lengkap: string
          no_hp: string | null
          peran: Database["public"]["Enums"]["peran_pengguna"]
          created_at: string
        }
        Insert: {
          id: string
          kampung_id?: string | null
          nama_lengkap?: string
          no_hp?: string | null
          peran?: Database["public"]["Enums"]["peran_pengguna"]
          created_at?: string
        }
        Update: {
          id?: string
          kampung_id?: string | null
          nama_lengkap?: string
          no_hp?: string | null
          peran?: Database["public"]["Enums"]["peran_pengguna"]
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_id_fkey"
            columns: ["id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "profiles_kampung_id_fkey"
            columns: ["kampung_id"]
            isOneToOne: false
            referencedRelation: "kampung"
            referencedColumns: ["id"]
          }
        ]
      }
      push_subscriptions: {
        Row: {
          id: string
          profile_id: string
          endpoint: string
          p256dh_key: string
          auth_key: string
          user_agent: string | null
          created_at: string
        }
        Insert: {
          id?: string
          profile_id: string
          endpoint: string
          p256dh_key: string
          auth_key: string
          user_agent?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          profile_id?: string
          endpoint?: string
          p256dh_key?: string
          auth_key?: string
          user_agent?: string | null
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "push_subscriptions_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          }
        ]
      }
      reminder_logs: {
        Row: {
          id: string
          kampung_id: string
          tenant_id: string
          invoice_id: string | null
          kanal: string
          pesan: string
          dikirim_oleh: string | null
          created_at: string
        }
        Insert: {
          id?: string
          kampung_id: string
          tenant_id: string
          invoice_id?: string | null
          kanal?: string
          pesan: string
          dikirim_oleh?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          kampung_id?: string
          tenant_id?: string
          invoice_id?: string | null
          kanal?: string
          pesan?: string
          dikirim_oleh?: string | null
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "reminder_logs_kampung_id_fkey"
            columns: ["kampung_id"]
            isOneToOne: false
            referencedRelation: "kampung"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reminder_logs_tenant_id_kampung_id_fkey"
            columns: ["tenant_id", "kampung_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id", "kampung_id"]
          },
          {
            foreignKeyName: "reminder_logs_invoice_id_kampung_id_fkey"
            columns: ["invoice_id", "kampung_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id", "kampung_id"]
          },
          {
            foreignKeyName: "reminder_logs_dikirim_oleh_fkey"
            columns: ["dikirim_oleh"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          }
        ]
      }
      reminder_settings: {
        Row: {
          kampung_id: string
          aktif: boolean
          hari_offset: number[]
          kirim_push: boolean
          kirim_email: boolean
          updated_at: string
        }
        Insert: {
          kampung_id: string
          aktif?: boolean
          hari_offset?: number[]
          kirim_push?: boolean
          kirim_email?: boolean
          updated_at?: string
        }
        Update: {
          kampung_id?: string
          aktif?: boolean
          hari_offset?: number[]
          kirim_push?: boolean
          kirim_email?: boolean
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "reminder_settings_kampung_id_fkey"
            columns: ["kampung_id"]
            isOneToOne: true
            referencedRelation: "kampung"
            referencedColumns: ["id"]
          }
        ]
      }
      rooms: {
        Row: {
          id: string
          kampung_id: string
          kode: string
          lantai: number | null
          harga_bulanan: number
          status: Database["public"]["Enums"]["status_kamar"]
          fasilitas: string | null
          created_at: string
        }
        Insert: {
          id?: string
          kampung_id: string
          kode: string
          lantai?: number | null
          harga_bulanan: number
          status?: Database["public"]["Enums"]["status_kamar"]
          fasilitas?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          kampung_id?: string
          kode?: string
          lantai?: number | null
          harga_bulanan?: number
          status?: Database["public"]["Enums"]["status_kamar"]
          fasilitas?: string | null
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "rooms_kampung_id_fkey"
            columns: ["kampung_id"]
            isOneToOne: false
            referencedRelation: "kampung"
            referencedColumns: ["id"]
          }
        ]
      }
      tenants: {
        Row: {
          id: string
          kampung_id: string
          profile_id: string | null
          room_id: string | null
          nama: string
          no_hp: string | null
          status: Database["public"]["Enums"]["status_penghuni"]
          created_at: string
        }
        Insert: {
          id?: string
          kampung_id: string
          profile_id?: string | null
          room_id?: string | null
          nama: string
          no_hp?: string | null
          status?: Database["public"]["Enums"]["status_penghuni"]
          created_at?: string
        }
        Update: {
          id?: string
          kampung_id?: string
          profile_id?: string | null
          room_id?: string | null
          nama?: string
          no_hp?: string | null
          status?: Database["public"]["Enums"]["status_penghuni"]
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tenants_kampung_id_fkey"
            columns: ["kampung_id"]
            isOneToOne: false
            referencedRelation: "kampung"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tenants_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tenants_room_id_kampung_id_fkey"
            columns: ["room_id", "kampung_id"]
            isOneToOne: false
            referencedRelation: "rooms"
            referencedColumns: ["id", "kampung_id"]
          }
        ]
      }
    }
    Views: {
      v_tagihan: {
        Row: {
          id: string | null
          kampung_id: string | null
          lease_id: string | null
          tenant_id: string | null
          periode: string | null
          jumlah: number | null
          jatuh_tempo: string | null
          status: Database["public"]["Enums"]["status_tagihan"] | null
          catatan: string | null
          created_at: string | null
          dibayar: number | null
          sisa: number | null
          telat: boolean | null
        }
        Relationships: []
      }
    }
    Functions: {
      is_kampung_owner: { Args: { p_kampung: string }; Returns: boolean }
      my_tenant_ids: { Args: never; Returns: string[] }
      my_tenant_kampung_ids: { Args: never; Returns: string[] }
      my_room_ids: { Args: never; Returns: string[] }
      setujui_bukti: { Args: { p_bukti: string; p_jumlah?: number }; Returns: string }
      tolak_bukti: { Args: { p_bukti: string; p_alasan?: string }; Returns: string }
      tandai_file_bukti_dihapus: { Args: { p_bukti: string }; Returns: undefined }
      daftar_push: {
        Args: { p_endpoint: string; p_p256dh_key: string; p_auth_key: string; p_user_agent?: string }
        Returns: undefined
      }
      generate_tagihan_bulanan: { Args: { p_periode?: string }; Returns: number }
    }
    Enums: {
      kampung_type: "kos" | "rt"
      metode_bayar: "tunai" | "transfer" | "qris" | "lainnya"
      peran_pengguna: "pemilik" | "penghuni"
      prioritas_perawatan: "rendah" | "sedang" | "tinggi"
      status_kamar: "kosong" | "terisi" | "perawatan"
      status_bukti: "menunggu" | "disetujui" | "ditolak"
      status_kontrak: "aktif" | "selesai" | "dibatalkan"
      status_penghuni: "aktif" | "keluar"
      status_perawatan: "baru" | "diproses" | "selesai" | "ditolak"
      status_tagihan: "belum_bayar" | "sebagian" | "lunas" | "dibatalkan"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type PublicSchema = Database["public"]

export type Tables<T extends keyof PublicSchema["Tables"]> = PublicSchema["Tables"][T]["Row"]
export type TablesInsert<T extends keyof PublicSchema["Tables"]> = PublicSchema["Tables"][T]["Insert"]
export type TablesUpdate<T extends keyof PublicSchema["Tables"]> = PublicSchema["Tables"][T]["Update"]
export type Enums<T extends keyof PublicSchema["Enums"]> = PublicSchema["Enums"][T]

// Alias praktis untuk fitur-fitur
export type Profile = Tables<"profiles">
export type Kampung = Tables<"kampung">
export type Room = Tables<"rooms">
export type Tenant = Tables<"tenants">
export type Lease = Tables<"leases">
export type Invoice = Tables<"invoices">
export type Payment = Tables<"payments">
export type MaintenanceRequest = Tables<"maintenance_requests">
export type Announcement = Tables<"announcements">
export type Tagihan = PublicSchema["Views"]["v_tagihan"]["Row"]
export type PaymentProof = Tables<"payment_proofs">
export type PaymentInfo = Tables<"payment_info">
export type ReminderLog = Tables<"reminder_logs">
export type ReminderSettings = Tables<"reminder_settings">
export type PushSubscription = Tables<"push_subscriptions">
export type KampungMember = Tables<"kampung_members">

export type KampungType = Enums<"kampung_type">
export type PeranPengguna = Enums<"peran_pengguna">
export type StatusKamar = Enums<"status_kamar">
export type StatusPenghuni = Enums<"status_penghuni">
export type StatusKontrak = Enums<"status_kontrak">
export type StatusBukti = Enums<"status_bukti">
export type StatusTagihan = Enums<"status_tagihan">
export type MetodeBayar = Enums<"metode_bayar">
export type StatusPerawatan = Enums<"status_perawatan">
export type PrioritasPerawatan = Enums<"prioritas_perawatan">
