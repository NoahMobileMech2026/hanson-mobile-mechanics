-- Run ONLY on the Hanson's Mobile Mechanics Supabase project.
-- Customer estimate shares are separate, revocable snapshots. Existing tables and RLS are unchanged.
begin;
create schema if not exists estimate_share_private;
revoke all on schema estimate_share_private from public, anon, authenticated;
grant usage on schema estimate_share_private to anon, authenticated;

create table if not exists estimate_share_private.links (
  estimate_id text primary key,
  token uuid not null unique default gen_random_uuid(),
  snapshot jsonb not null,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
alter table estimate_share_private.links enable row level security;
revoke all on estimate_share_private.links from public, anon, authenticated;

create or replace function estimate_share_private.manage(p_estimate_id text, p_action text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_snapshot jsonb;
  v_valid_until date;
  v_expiry timestamptz;
  v_token uuid;
begin
  if auth.uid() is null or not exists (
    select 1 from public.admin_users a
    where a.user_id = auth.uid() and a.role = 'owner' and a.active is distinct from false
  ) then raise exception 'Owner access required' using errcode='42501'; end if;
  if p_action = 'get' then
    select l.token, l.expires_at into v_token, v_expiry
    from estimate_share_private.links l
    where l.estimate_id = p_estimate_id and l.expires_at > now();
    if v_token is null then return null; end if;
    return jsonb_build_object('token',v_token,'expires_at',v_expiry);
  elsif p_action = 'revoke' then
    delete from estimate_share_private.links l where l.estimate_id = p_estimate_id;
    return null;
  elsif p_action is distinct from 'publish' then
    raise exception 'Invalid share action' using errcode='22023';
  end if;

  select jsonb_build_object(
    'number',e.estimate_number,
    'valid_until',e.valid_until,
    'customer',c.full_name,
    'vehicle',concat_ws(' ',v.year,v.make,v.model,v.trim,v.engine),
    'subtotal',e.subtotal,'tax',e.tax_amount,'total',e.total,
    'notes',e.customer_notes,
    'items',coalesce((select jsonb_agg(jsonb_build_object(
      'description',i.description,'type',i.item_type,'quantity',i.quantity,
      'unit_price',i.unit_price,'line_total',i.line_total
    ) order by i.sort_order,i.id) from public.estimate_items i where i.estimate_id=e.id),'[]'::jsonb)
  ), e.valid_until::date
  into v_snapshot,v_valid_until
  from public.estimates e
  left join public.jobs j on j.id=e.job_id
  left join public.customers c on c.id=j.customer_id
  left join public.vehicles v on v.id=j.vehicle_id
  where e.id::text=p_estimate_id;
  if v_snapshot is null then raise exception 'Estimate not found'; end if;
  if jsonb_array_length(v_snapshot->'items') = 0 then raise exception 'Add estimate items before sharing'; end if;
  v_expiry := least(now()+interval '30 days',
    coalesce((v_valid_until+1)::timestamp at time zone 'America/Chicago', now()+interval '14 days'));
  if v_expiry <= now() then raise exception 'Update the estimate valid-until date before sharing'; end if;
  v_token := gen_random_uuid();
  insert into estimate_share_private.links(estimate_id,token,snapshot,expires_at)
    values(p_estimate_id,v_token,v_snapshot,v_expiry)
    on conflict (estimate_id) do update set token=excluded.token,snapshot=excluded.snapshot,expires_at=excluded.expires_at,created_at=now();
  return jsonb_build_object('token',v_token,'expires_at',v_expiry);
end;
$$;

-- Only this narrowly scoped function can read a snapshot without an owner session.
-- The unguessable token is the customer's bearer credential.
create or replace function estimate_share_private.read_link(p_token uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select l.snapshot || jsonb_build_object('shared_at',l.created_at,'expires_at',l.expires_at)
  from estimate_share_private.links l
  where l.token=p_token and l.expires_at>now()
    and exists (select 1 from public.estimates e where e.id::text=l.estimate_id)
$$;

revoke all on function estimate_share_private.manage(text,text) from public,anon,authenticated;
grant execute on function estimate_share_private.manage(text,text) to authenticated;
revoke all on function estimate_share_private.read_link(uuid) from public,anon,authenticated;
grant execute on function estimate_share_private.read_link(uuid) to anon,authenticated;

create or replace function public.manage_estimate_share(p_estimate_id text,p_action text)
returns jsonb language sql security invoker set search_path = '' as $$
  select estimate_share_private.manage(p_estimate_id,p_action)
$$;
revoke all on function public.manage_estimate_share(text,text) from public,anon,authenticated;
grant execute on function public.manage_estimate_share(text,text) to authenticated;

create or replace function public.read_shared_estimate(p_token uuid)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select estimate_share_private.read_link(p_token)
$$;
revoke all on function public.read_shared_estimate(uuid) from public,anon,authenticated;
grant execute on function public.read_shared_estimate(uuid) to anon,authenticated;
notify pgrst, 'reload schema';
commit;
