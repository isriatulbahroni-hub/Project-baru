-- Indeks untuk foreign key yang belum tercakup (saran advisor performa). Aman dijalankan ulang.
create index if not exists inventory_events_dicatat_oleh_fkey_idx on public.inventory_events (dicatat_oleh);
create index if not exists inventory_events_item_id_kampung_id_fkey_idx on public.inventory_events (item_id, kampung_id);
create index if not exists inventory_items_room_id_kampung_id_fkey_idx on public.inventory_items (room_id, kampung_id);

create index if not exists maintenance_schedules_room_id_kampung_id_fkey_idx on public.maintenance_schedules (room_id, kampung_id);
create index if not exists maintenance_schedules_teknisi_id_kampung_id_fkey_idx on public.maintenance_schedules (teknisi_id, kampung_id);
create index if not exists maintenance_schedules_vendor_id_kampung_id_fkey_idx on public.maintenance_schedules (vendor_id, kampung_id);

create index if not exists maintenance_ticket_events_aktor_id_fkey_idx on public.maintenance_ticket_events (aktor_id);
create index if not exists maintenance_ticket_events_kampung_id_fkey_idx on public.maintenance_ticket_events (kampung_id);
create index if not exists maintenance_ticket_events_ticket_id_kampung_id_fkey_idx on public.maintenance_ticket_events (ticket_id, kampung_id);

create index if not exists maintenance_ticket_media_diunggah_oleh_fkey_idx on public.maintenance_ticket_media (diunggah_oleh);
create index if not exists maintenance_ticket_media_kampung_id_fkey_idx on public.maintenance_ticket_media (kampung_id);
create index if not exists maintenance_ticket_media_ticket_id_kampung_id_fkey_idx on public.maintenance_ticket_media (ticket_id, kampung_id);

create index if not exists maintenance_tickets_diverifikasi_oleh_fkey_idx on public.maintenance_tickets (diverifikasi_oleh);
create index if not exists maintenance_tickets_inventory_item_id_kampung_id_fkey_idx on public.maintenance_tickets (inventory_item_id, kampung_id);
create index if not exists maintenance_tickets_request_id_fkey_idx on public.maintenance_tickets (request_id);
create index if not exists maintenance_tickets_room_id_kampung_id_fkey_idx on public.maintenance_tickets (room_id, kampung_id);
create index if not exists maintenance_tickets_schedule_id_kampung_id_fkey_idx on public.maintenance_tickets (schedule_id, kampung_id);
create index if not exists maintenance_tickets_teknisi_id_kampung_id_fkey_idx on public.maintenance_tickets (teknisi_id, kampung_id);
create index if not exists maintenance_tickets_tenant_id_kampung_id_fkey_idx on public.maintenance_tickets (tenant_id, kampung_id);
create index if not exists maintenance_tickets_vendor_id_kampung_id_fkey_idx on public.maintenance_tickets (vendor_id, kampung_id);

create index if not exists meter_readings_dicatat_oleh_fkey_idx on public.meter_readings (dicatat_oleh);
create index if not exists meter_readings_room_id_kampung_id_fkey_idx on public.meter_readings (room_id, kampung_id);

create index if not exists technicians_profile_id_fkey_idx on public.technicians (profile_id);