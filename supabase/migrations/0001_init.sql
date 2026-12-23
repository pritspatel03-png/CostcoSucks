-- costosucks schema. Run once: Supabase dashboard -> SQL Editor (or `supabase db push`).
-- Browsers get READ access only (row-level security). Every write goes through the
-- server with the service-role key, after a permission check in lib/actions.

create table profiles (
  id uuid primary key references auth.users on delete cascade,
  name text not null default '',
  email text not null,
  platform_role text not null default 'member' check (platform_role in ('admin','member')),
  active boolean not null default true,
  notify jsonb not null default '{"added":true,"expense":true,"edited":true,"settled":true,"weekly":true}',
  created_at timestamptz not null default now()
);
create unique index one_platform_admin on profiles (platform_role) where platform_role = 'admin';

create table site_settings (
  id boolean primary key default true check (id),
  currency text not null default 'CAD',
  categories text[] not null default '{Groceries,Household,Dining,Transport,Utilities,Health,Fun,Other}',
  email_enabled boolean not null default true
);
insert into site_settings default values;

create table groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(name) between 1 and 60),
  currency text not null default 'CAD',
  categories text[] not null,
  owner_id uuid not null references profiles,
  archived boolean not null default false,
  created_at timestamptz not null default now()
);

create table group_members (
  group_id uuid references groups on delete cascade,
  user_id uuid references profiles on delete cascade,
  role text not null default 'member' check (role in ('owner','admin','member')),
  status text not null default 'active' check (status in ('active','removed')),
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id)
);

create table invites (
  id uuid primary key default gen_random_uuid(),
  group_id uuid references groups on delete cascade, -- null: site invite from platform admin
  email text not null,
  name text not null default '',
  role text not null default 'member' check (role in ('admin','member')),
  token_hash text not null unique,
  invited_by uuid not null references profiles,
  expires_at timestamptz not null,
  accepted_at timestamptz,
  created_at timestamptz not null default now()
);

create table expenses (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references groups on delete cascade,
  store text not null,
  expense_date date not null,
  category text not null,
  subtotal_cents bigint not null,
  tax_cents bigint not null default 0,
  tip_cents bigint not null default 0,
  discount_cents bigint not null default 0,
  total_cents bigint not null,
  receipt_path text,
  created_by uuid not null references profiles,
  settled_locked boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index on expenses (group_id, expense_date desc);

create table expense_items (
  id uuid primary key default gen_random_uuid(),
  expense_id uuid not null references expenses on delete cascade,
  position int not null default 0,
  name text not null,
  qty numeric not null default 1,
  price_cents bigint not null,
  category text not null,
  taxable boolean
);
create index on expense_items (expense_id);

-- pre-tax share of each item
create table item_splits (
  item_id uuid references expense_items on delete cascade,
  user_id uuid references profiles on delete cascade,
  share_cents bigint not null,
  primary key (item_id, user_id)
);

-- each person's final share of the bill (items + tax + tip - discount); sums to total
create table expense_shares (
  expense_id uuid references expenses on delete cascade,
  user_id uuid references profiles on delete cascade,
  share_cents bigint not null,
  primary key (expense_id, user_id)
);

create table expense_payments (
  expense_id uuid references expenses on delete cascade,
  user_id uuid references profiles on delete cascade,
  amount_cents bigint not null check (amount_cents <> 0),
  method text not null default 'card',
  primary key (expense_id, user_id)
);

create table settlements (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references groups on delete cascade,
  from_user uuid not null references profiles,
  to_user uuid not null references profiles,
  amount_cents bigint not null check (amount_cents > 0),
  method text not null default 'e-transfer',
  created_at timestamptz not null default now(),
  check (from_user <> to_user)
);

create table recurring_expenses (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references groups on delete cascade,
  name text not null,
  amount_cents bigint not null check (amount_cents > 0),
  split_json jsonb not null, -- {userIds: [], payerId}
  day_of_month int not null check (day_of_month between 1 and 28),
  active boolean not null default true,
  last_run date
);

create table activity_log (
  id uuid primary key default gen_random_uuid(),
  group_id uuid references groups on delete cascade,
  actor_id uuid references profiles on delete set null,
  action text not null,
  entity text not null,
  entity_id uuid,
  detail_json jsonb not null default '{}',
  created_at timestamptz not null default now()
);

create table scan_log (
  id bigint generated always as identity primary key,
  user_id uuid references profiles on delete cascade,
  ok boolean not null default false,
  created_at timestamptz not null default now()
);

create function handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, email, name)
  values (new.id, lower(new.email), coalesce(new.raw_user_meta_data->>'name', split_part(new.email, '@', 1)));
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function handle_new_user();

-- ---------- row-level security ----------
create function is_member(g uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from group_members m join profiles p on p.id = m.user_id
                 where m.group_id = g and m.user_id = auth.uid() and m.status = 'active' and p.active)
$$;
create function is_group_admin(g uuid) returns boolean language sql stable security definer set search_path = public as $$
  select is_member(g) and exists (select 1 from group_members
    where group_id = g and user_id = auth.uid() and role in ('owner','admin'))
$$;
create function is_platform_admin() returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and platform_role = 'admin' and active)
$$;
-- former members stay visible by name so old bills still read correctly
create function shares_group(u uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from group_members m where m.user_id = u and is_member(m.group_id))
$$;

do $$ declare t text; begin
  foreach t in array array['profiles','site_settings','groups','group_members','invites','expenses','expense_items',
    'item_splits','expense_shares','expense_payments','settlements','recurring_expenses','activity_log','scan_log'] loop
    execute format('alter table %I enable row level security', t);
  end loop;
end $$;

create policy read on profiles for select to authenticated using (id = auth.uid() or shares_group(id) or is_platform_admin());
create policy read on site_settings for select to authenticated using (true);
create policy read on groups for select to authenticated using (is_member(id));
create policy read on group_members for select to authenticated using (is_member(group_id));
create policy read on invites for select to authenticated using (is_group_admin(group_id));
create policy read on expenses for select to authenticated using (is_member(group_id));
create policy read on expense_items for select to authenticated using (exists (select 1 from expenses e where e.id = expense_id));
create policy read on item_splits for select to authenticated using (exists (select 1 from expense_items i where i.id = item_id));
create policy read on expense_shares for select to authenticated using (exists (select 1 from expenses e where e.id = expense_id));
create policy read on expense_payments for select to authenticated using (exists (select 1 from expenses e where e.id = expense_id));
create policy read on settlements for select to authenticated using (is_member(group_id));
create policy read on recurring_expenses for select to authenticated using (is_member(group_id));
create policy read on activity_log for select to authenticated using (is_member(group_id));

grant usage on schema public to anon, authenticated, service_role;
grant select on all tables in schema public to authenticated;
grant all on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;

-- ---------- atomic expense save (server only) ----------
create function save_expense(p jsonb) returns uuid language plpgsql security definer set search_path = public as $$
declare
  eid uuid := nullif(p->>'id','')::uuid;
  gid uuid := (p->>'group_id')::uuid;
  actor uuid := (p->>'actor')::uuid;
  total bigint := (p->>'total')::bigint;
  is_new boolean := eid is null;
  it jsonb; iid uuid; n int := 0;
begin
  if (select coalesce(sum((x->>'cents')::bigint),0) from jsonb_array_elements(p->'payments') x) <> total then
    raise exception 'payments do not add up to the total';
  end if;
  if (select coalesce(sum((x->>'cents')::bigint),0) from jsonb_array_elements(p->'shares') x) <> total then
    raise exception 'shares do not add up to the total';
  end if;

  if is_new then
    insert into expenses (group_id, store, expense_date, category, subtotal_cents, total_cents, created_by)
    values (gid, p->>'store', (p->>'date')::date, p->>'category', 0, total, actor) returning id into eid;
  else
    perform 1 from expenses where id = eid and group_id = gid and deleted_at is null and not settled_locked for update;
    if not found then raise exception 'expense is missing or locked'; end if;
    delete from expense_items where expense_id = eid;
    delete from expense_shares where expense_id = eid;
    delete from expense_payments where expense_id = eid;
  end if;

  update expenses set store = p->>'store', expense_date = (p->>'date')::date, category = p->>'category',
    subtotal_cents = (p->>'subtotal')::bigint, tax_cents = (p->>'tax')::bigint, tip_cents = (p->>'tip')::bigint,
    discount_cents = (p->>'discount')::bigint, total_cents = total,
    receipt_path = coalesce(p->>'receipt_path', receipt_path), updated_at = now()
  where id = eid;

  for it in select * from jsonb_array_elements(p->'items') loop
    if (select coalesce(sum((x->>'cents')::bigint),0) from jsonb_array_elements(it->'splits') x) <> (it->>'price')::bigint then
      raise exception 'item split does not add up to the item price';
    end if;
    n := n + 1;
    insert into expense_items (expense_id, position, name, qty, price_cents, category, taxable)
    values (eid, n, it->>'name', (it->>'qty')::numeric, (it->>'price')::bigint, it->>'category', (it->>'taxable')::boolean)
    returning id into iid;
    insert into item_splits select iid, (x->>'user')::uuid, (x->>'cents')::bigint from jsonb_array_elements(it->'splits') x;
  end loop;
  insert into expense_shares select eid, (x->>'user')::uuid, (x->>'cents')::bigint from jsonb_array_elements(p->'shares') x;
  insert into expense_payments select eid, (x->>'user')::uuid, (x->>'cents')::bigint, coalesce(x->>'method','card')
    from jsonb_array_elements(p->'payments') x;

  insert into activity_log (group_id, actor_id, action, entity, entity_id, detail_json)
  values (gid, actor, case when is_new then 'added' else 'edited' end, 'expense', eid,
          jsonb_build_object('store', p->>'store', 'total', total));
  return eid;
end $$;
revoke execute on function save_expense(jsonb) from public, anon, authenticated;
grant execute on function save_expense(jsonb) to service_role;

-- ---------- private receipt photos: path is <group_id>/<file> ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('receipts', 'receipts', false, 5242880, '{image/jpeg}') on conflict do nothing;
create policy receipts_read on storage.objects for select to authenticated
  using (bucket_id = 'receipts' and public.is_member(((storage.foldername(name))[1])::uuid));
create policy receipts_add on storage.objects for insert to authenticated
  with check (bucket_id = 'receipts' and public.is_member(((storage.foldername(name))[1])::uuid));
