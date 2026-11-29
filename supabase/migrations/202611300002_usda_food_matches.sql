alter table public.food_entries
  add column quantity_grams numeric(8,2) check (quantity_grams is null or quantity_grams > 0),
  add column source_fdc_id bigint;
