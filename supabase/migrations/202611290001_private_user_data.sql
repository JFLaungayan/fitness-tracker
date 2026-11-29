-- The app uses exercise names entered by each user, so remove the old shared catalog.
delete from public.exercises where not is_custom;
drop policy if exists exercises_read on public.exercises;
create policy exercises_read_self on public.exercises
  for select to authenticated using (is_custom and created_by = auth.uid());
drop policy if exists exercises_insert_self on public.exercises;
create policy exercises_insert_self on public.exercises
  for insert to authenticated with check (is_custom and created_by = auth.uid());
