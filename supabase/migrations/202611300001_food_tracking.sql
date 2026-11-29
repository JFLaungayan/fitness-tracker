create table public.food_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  logged_on date not null default current_date,
  food_name text not null check (length(trim(food_name)) > 0),
  calories numeric(8,2) not null default 0 check (calories >= 0),
  protein_grams numeric(8,2) not null default 0 check (protein_grams >= 0),
  carbs_grams numeric(8,2) not null default 0 check (carbs_grams >= 0),
  fat_grams numeric(8,2) not null default 0 check (fat_grams >= 0),
  created_at timestamptz not null default now()
);

create index food_entries_owner_date_idx on public.food_entries(user_id, logged_on desc, created_at desc);
alter table public.food_entries enable row level security;

create policy food_entries_read_self on public.food_entries
  for select to authenticated using (user_id = auth.uid());
create policy food_entries_insert_self on public.food_entries
  for insert to authenticated with check (user_id = auth.uid());
create policy food_entries_update_self on public.food_entries
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy food_entries_delete_self on public.food_entries
  for delete to authenticated using (user_id = auth.uid());

grant select,insert,update,delete on public.food_entries to authenticated;
