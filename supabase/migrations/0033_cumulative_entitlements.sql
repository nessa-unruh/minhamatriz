-- ============================================================
-- 0033_cumulative_entitlements.sql
-- Os três níveis principais são cumulativos ("cada nível contempla
-- o anterior"), mas os grants só entregavam as chaves do próprio
-- produto: quem comprava Essência ou Jornada ficava sem matrix.full
-- e levava "requisitos não atendidos" nos produtos relacionais
-- (Conexão de Almas, Nossa Essência/Jornada, Memórias, Mesa da Vida).
--
-- 1) grants passam a incluir os entitlements dos níveis inferiores
-- 2) backfill para quem já comprou (source_type 'migration')
-- ============================================================

-- Minha Essência passa a contemplar Minha Matriz Completa
update public.commerce_products
set grants = grants || jsonb_build_object(
      'entitlements', jsonb_build_array(
        'matrix.full', 'archetypes.standard', 'temple.standard',
        'essence.report', 'karma.full'
      )
    )
where id = 'essencia';

-- Minha Jornada passa a contemplar Matriz + Essência
update public.commerce_products
set grants = grants || jsonb_build_object(
      'entitlements', jsonb_build_array(
        'matrix.full', 'archetypes.standard', 'temple.standard',
        'essence.report', 'karma.full', 'journey.report',
        'cycle.chapter:1','cycle.chapter:2','cycle.chapter:3','cycle.chapter:4',
        'cycle.chapter:5','cycle.chapter:6','cycle.chapter:7','cycle.chapter:8',
        'cycle.chapter:9','cycle.chapter:10','cycle.chapter:11','cycle.chapter:12',
        'cycle.chapter:13','cycle.chapter:14','cycle.chapter:15','cycle.chapter:16'
      )
    )
where id = 'jornada';

-- Backfill: quem já possui essence.report recebe as chaves do nível 1;
-- quem possui journey.report recebe os níveis 1 e 2. Idempotente.
with owner as (
  select e.user_id,
         max(case e.key
               when 'journey.report' then 3
               when 'essence.report' then 2
               when 'matrix.full' then 1
               else 0 end) as rk
  from public.user_entitlements e
  where e.status = 'active'
    and e.key in ('matrix.full', 'essence.report', 'journey.report')
  group by e.user_id
),
needed as (
  select o.user_id, k.key
  from owner o
  cross join (values
    ('matrix.full', 1),
    ('archetypes.standard', 1),
    ('temple.standard', 1),
    ('essence.report', 2),
    ('karma.full', 2)
  ) as k(key, rkmin)
  where o.rk >= k.rkmin
)
insert into public.user_entitlements (user_id, key, source_type, source_id)
select n.user_id, n.key, 'migration', '0033_cumulative'
from needed n
where not exists (
  select 1 from public.user_entitlements x
  where x.user_id = n.user_id and x.key = n.key and x.status = 'active'
);
