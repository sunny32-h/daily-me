-- Daily Me — chạy 1 lần trong Supabase → SQL Editor → New query → dán hết → Run.
-- Tạo bảng lưu dữ liệu + kho ảnh. Mỗi người chỉ đọc/ghi được dữ liệu của chính mình (RLS).

create table if not exists public.records (
  user_id uuid not null references auth.users (id) on delete cascade,
  tbl text not null,          -- tên bảng trong app (tasks, dayLogs, photos…)
  key text not null,          -- mã của dòng đó
  data jsonb,                 -- nội dung
  deleted boolean not null default false,
  seq bigint not null default 0,          -- số thứ tự thay đổi, để máy khác biết lấy từ đâu
  updated_at timestamptz not null default now(),
  primary key (user_id, tbl, key)
);

create sequence if not exists public.records_seq;
grant usage, select on sequence public.records_seq to authenticated;
create index if not exists records_user_seq on public.records (user_id, seq);

create or replace function public.records_touch() returns trigger
language plpgsql set search_path = public as $$
begin
  new.seq := nextval('public.records_seq');
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists records_touch on public.records;
create trigger records_touch before insert or update on public.records
  for each row execute function public.records_touch();

alter table public.records enable row level security;
drop policy if exists "records_owner" on public.records;
create policy "records_owner" on public.records for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Kho ảnh riêng tư: ảnh nằm trong thư mục mang mã người dùng
insert into storage.buckets (id, name, public) values ('photos', 'photos', false)
  on conflict (id) do nothing;

drop policy if exists "photos_owner_select" on storage.objects;
drop policy if exists "photos_owner_insert" on storage.objects;
drop policy if exists "photos_owner_update" on storage.objects;
drop policy if exists "photos_owner_delete" on storage.objects;
create policy "photos_owner_select" on storage.objects for select to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "photos_owner_insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "photos_owner_update" on storage.objects for update to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "photos_owner_delete" on storage.objects for delete to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- Đếm lượt hỏi Bông AI mỗi người mỗi ngày (giờ Việt Nam)
create table if not exists public.ai_usage (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,
  n int not null default 0,
  primary key (user_id, day)
);
alter table public.ai_usage enable row level security;
drop policy if exists "ai_usage_read_own" on public.ai_usage;
create policy "ai_usage_read_own" on public.ai_usage for select to authenticated
  using ((select auth.uid()) = user_id);

create or replace function public.ai_hit() returns int
language sql security definer set search_path = public as $$
  insert into public.ai_usage (user_id, day, n)
  values (auth.uid(), (now() at time zone 'Asia/Ho_Chi_Minh')::date, 1)
  on conflict (user_id, day) do update set n = public.ai_usage.n + 1
  returning n;
$$;
revoke execute on function public.ai_hit() from public, anon;
grant execute on function public.ai_hit() to authenticated;

-- Supabase bản mới không tự cấp quyền bảng cho người đã đăng nhập → cấp tay (RLS vẫn giới hạn mỗi người chỉ thấy dữ liệu của mình)
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.records to authenticated;
grant select on public.ai_usage to authenticated;
