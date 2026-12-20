-- LUXCHINA customer-to-admin private chat
create table if not exists public.customer_chats (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null unique references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  last_message_at timestamptz not null default now()
);

create table if not exists public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  chat_id uuid not null references public.customer_chats(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 4000 and body = btrim(body)),
  created_at timestamptz not null default now()
);

create index if not exists chat_messages_chat_created_idx
  on public.chat_messages(chat_id, created_at);

alter table public.customer_chats enable row level security;
alter table public.chat_messages enable row level security;

revoke all on table public.customer_chats from anon, authenticated;
revoke all on table public.chat_messages from anon, authenticated;
grant select, insert on table public.customer_chats to authenticated;
grant select, insert on table public.chat_messages to authenticated;

drop policy if exists customer_chats_select_own_or_admin on public.customer_chats;
create policy customer_chats_select_own_or_admin
  on public.customer_chats for select to authenticated
  using (customer_id = (select auth.uid()) or (select public.is_admin()));

drop policy if exists customer_chats_insert_own on public.customer_chats;
create policy customer_chats_insert_own
  on public.customer_chats for insert to authenticated
  with check (
    customer_id = (select auth.uid())
    and not (select public.is_admin())
    and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.role = 'customer'
    )
  );

drop policy if exists chat_messages_select_participant on public.chat_messages;
create policy chat_messages_select_participant
  on public.chat_messages for select to authenticated
  using (
    exists (
      select 1 from public.customer_chats c
      where c.id = chat_id
        and (c.customer_id = (select auth.uid()) or (select public.is_admin()))
    )
  );

drop policy if exists chat_messages_insert_participant on public.chat_messages;
create policy chat_messages_insert_participant
  on public.chat_messages for insert to authenticated
  with check (
    sender_id = (select auth.uid())
    and exists (
      select 1 from public.customer_chats c
      where c.id = chat_id
        and (c.customer_id = (select auth.uid()) or (select public.is_admin()))
    )
  );

create or replace function public.set_customer_chat_last_message_at()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.customer_chats
  set last_message_at = new.created_at
  where id = new.chat_id;
  return new;
end;
$$;

revoke all on function public.set_customer_chat_last_message_at() from public, anon, authenticated;

drop trigger if exists trg_set_customer_chat_last_message_at on public.chat_messages;
create trigger trg_set_customer_chat_last_message_at
after insert on public.chat_messages
for each row execute function public.set_customer_chat_last_message_at();

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'chat_messages'
  ) then
    alter publication supabase_realtime add table public.chat_messages;
  end if;
end
$$;
