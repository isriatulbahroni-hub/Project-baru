/**
 * Tipe database Kampung Master (Supabase, skema `public`).
 * Dibuat dari migrasi di supabase/migrations (bentuk sama dengan `supabase gen types typescript`).
 * Setelah skema berubah, buat ulang:
 *   npx supabase gen types typescript --local > src/lib/types.ts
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
      xp_events: {
        Row: {
          id: string
          kampung_id: string
          profile_id: string
          sumber: string
          poin: number
          keterangan: string | null
          ref_id: string | null
          created_at: string
        }
        Insert: {
          id?: string
          kampung_id: string
          profile_id: string
          sumber: string
          poin: number
          keterangan?: string | null
          ref_id?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          kampung_id?: string
          profile_id?: string
          sumber?: string
          poin?: number
          keterangan?: string | null
          ref_id?: string | null
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "xp_events_kampung_id_fkey"
            columns: ["kampung_id"]
            isOneToOne: false
            referencedRelation: "kampung"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "xp_events_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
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
    }
    Enums: {
      kampung_type: "kos" | "rt"
      metode_bayar: "tunai" | "transfer" | "qris" | "lainnya"
      peran_pengguna: "pemilik" | "penghuni"
      prioritas_perawatan: "rendah" | "sedang" | "tinggi"
      status_kamar: "kosong" | "terisi" | "perawatan"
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
export type XpEvent = Tables<"xp_events">
export type Tagihan = PublicSchema["Views"]["v_tagihan"]["Row"]

export type KampungType = Enums<"kampung_type">
export type PeranPengguna = Enums<"peran_pengguna">
export type StatusKamar = Enums<"status_kamar">
export type StatusPenghuni = Enums<"status_penghuni">
export type StatusKontrak = Enums<"status_kontrak">
export type StatusTagihan = Enums<"status_tagihan">
export type MetodeBayar = Enums<"metode_bayar">
export type StatusPerawatan = Enums<"status_perawatan">
export type PrioritasPerawatan = Enums<"prioritas_perawatan">
