create or replace function public.verify_veterinarian(p_query text)
returns table (
  id uuid,
  full_name text,
  registration_number text,
  membership_status text,
  subscription_status text,
  photo_path text
)
language sql
stable
security definer
set search_path = ''
as $$
  with search_query as (
    select
      btrim(coalesce(p_query, '')) as query_text,
      regexp_replace(coalesce(p_query, ''), '[^0-9]', '', 'g') as phone_digits,
      coalesce(p_query, '') ~ '^[+()0-9 -]+$' as is_phone_query
  )
  select
    m.id,
    m.full_name,
    m.registration_number,
    m.membership_status::text,
    m.subscription_status::text,
    case
      when exists (
        select 1
        from storage.objects so
        where so.bucket_id = 'vet-profile-photos'
          and so.name = m.id::text || '/profile/photo.jpg'
      ) then m.id::text || '/profile/photo.jpg'
      else null
    end
  from public.members m
  cross join search_query q
  where m.membership_status = 'active'
    and m.subscription_status = 'paid'
    and m.paid_until is not null
    and m.paid_until >= current_date
    and q.query_text <> ''
    and (
      strpos(lower(coalesce(m.full_name, '')), lower(q.query_text)) > 0
      or strpos(lower(coalesce(m.registration_number, '')), lower(q.query_text)) > 0
      or (
        q.is_phone_query
        and length(q.phone_digits) >= 9
        and right(regexp_replace(coalesce(m.phone, ''), '[^0-9]', '', 'g'), 9)
          = right(q.phone_digits, 9)
      )
    )
  order by m.full_name
  limit 20;
$$;
