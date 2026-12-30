-- 0031 — Paywall por plano: prévia pública das fichas + leitura completa só para pagantes
--
-- Contexto: as políticas "published read" (0001/0021) permitem que qualquer
-- visitante — inclusive anônimo — leia todas as interpretações editoriais.
-- Este arquivo:
--   1) cria has_paid_plan(): assinatura ativa de plano != 'free' OU qualquer
--      entitlement ativo (o comércio é baseado em entitlements desde 0014 —
--      apenas a assinatura Meu Universo grava em subscriptions; os produtos
--      de leitura única concedem user_entitlements). Owner/admin/editor passam
--      por bypass, alinhado a has_entitlement().
--   2) cria get_house_preview(): RPC pública que devolve apenas título, resumo,
--      trechos curtos de luz/sombra e até 3 itens de comportamento — o corte
--      acontece no servidor, nunca o texto integral.
--   3) troca as políticas de leitura das tabelas de interpretação para exigir
--      has_paid_plan() (além de status='published').
--   4) revoga sandbox_checkout de authenticated (qualquer usuário logado
--      conseguia ativar plano sem pagar). Reative só em desenvolvimento:
--      grant execute on function public.sandbox_checkout(text) to authenticated;

-- ============================================================
-- 1) has_paid_plan — "cliente pagante" no modelo de entitlements
-- ============================================================
create or replace function public.has_paid_plan()
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select auth.uid() is not null and (
    exists (
      select 1 from public.profiles
      where id = auth.uid() and role in ('owner', 'admin', 'editor')
    )
    or exists (
      select 1 from public.subscriptions s
      where s.user_id = auth.uid()
        and s.status = 'active'
        and s.plan_id <> 'free'
        and (s.current_period_end is null or s.current_period_end > now())
    )
    or exists (
      select 1 from public.user_entitlements e
      where e.user_id = auth.uid()
        and e.status = 'active'
        and (e.valid_to is null or e.valid_to > now())
    )
  );
$$;

grant execute on function public.has_paid_plan() to anon, authenticated;

-- ============================================================
-- 2) get_house_preview — prévia pública e truncada da ficha
-- ============================================================

-- Trecho de ~p_max caracteres cortado no fim de uma frase.
create or replace function public.preview_excerpt(p_text text, p_max integer default 350)
returns text
language plpgsql
immutable
set search_path = public
as $$
declare
  v       text := btrim(coalesce(p_text, ''));
  v_head  text;
  v_last  int := 0;
  v_i     int;
  v_min   int := 120;
begin
  if v = '' then return ''; end if;
  if length(v) <= p_max then return v; end if;
  v_head := left(v, p_max);
  for v_i in 1 .. length(v_head) loop
    if substr(v_head, v_i, 1) in ('.', '!', '?')
       and (v_i = length(v_head) or substr(v_head, v_i + 1, 1) ~ '\s') then
      v_last := v_i;
    end if;
  end loop;
  if v_last >= v_min then
    return rtrim(substr(v, 1, v_last));
  end if;
  -- Sem fim de frase suficiente: corta na última palavra inteira que caiba.
  v_head := rtrim(left(v, p_max));
  v_last := length(v_head) - position(' ' in reverse(v_head));
  if v_last >= 80 then
    return substr(v, 1, v_last) || '…';
  end if;
  return v_head || '…';
end;
$$;

-- Devolve jsonb:
--   { found:false }                                    — sem ficha publicada
--   { found:true, title, summary, luz, sombra,
--     comportamentos: text[], truncated: bool }
-- Luz/sombra cobrem os dois schemas editoriais:
--   'Expressão luminosa'/'Expressão em sombra' (lote novo)
--   'Em positivo'/'Em negativo'       (lote antigo)
create or replace function public.get_house_preview(p_house_code text, p_arcana_id integer)
returns jsonb
language plpgsql
security definer
stable
set search_path = public
as $$
declare
  v_row    record;
  v_secs   jsonb;
  v_luz    text := '';
  v_sombra text := '';
  v_comp   text := '';
  v_items  jsonb := '[]'::jsonb;
  v_trunc  boolean := false;
begin
  select h.title, h.summary, h.body -> 'sections' as sections
    into v_row
    from public.house_interpretations h
   where h.house_code = p_house_code
     and h.arcana_id = p_arcana_id
     and h.locale = 'pt-BR'
     and h.status = 'published'
   order by h.revision desc
   limit 1;

  if not found then
    return jsonb_build_object('found', false);
  end if;

  v_secs := coalesce(v_row.sections, '[]'::jsonb);

  -- Remove marcação markdown de título (####) para a prévia renderizar como texto corrido.
  select coalesce(regexp_replace(s ->> 'text', '#{1,6}\s*', '', 'g'), '') into v_luz
    from jsonb_array_elements(v_secs) s
   where lower(s ->> 'heading') in ('expressão luminosa', 'em positivo')
   limit 1;

  select coalesce(regexp_replace(s ->> 'text', '#{1,6}\s*', '', 'g'), '') into v_sombra
    from jsonb_array_elements(v_secs) s
   where lower(s ->> 'heading') in ('expressão em sombra', 'em negativo')
   limit 1;

  select coalesce(regexp_replace(s ->> 'text', '#{1,6}\s*', '', 'g'), '') into v_comp
    from jsonb_array_elements(v_secs) s
   where lower(s ->> 'heading') like '%comportamental%'
   limit 1;

  -- Comportamentos: achata quebras de parágrafo para a divisão em frases sair limpa.
  v_comp := regexp_replace(v_comp, '\s+', ' ', 'g');

  if v_luz <> '' and length(v_luz) > 350 then v_trunc := true; end if;
  if v_sombra <> '' and length(v_sombra) > 350 then v_trunc := true; end if;
  if length(v_comp) > 700 then v_trunc := true; end if;

  -- Até 3 itens de comportamento/cenas: primeiras frases da seção.
  if v_comp <> '' then
    select coalesce(jsonb_agg(t.txt order by t.ord), '[]'::jsonb) into v_items
      from (
        select snt.ord, public.preview_excerpt(btrim(snt.sent[1]), 220) as txt
          from regexp_matches(v_comp, '[^.!?]*[.!?]+|[^.!?]+$', 'g') with ordinality as snt(sent, ord)
         where btrim(snt.sent[1]) <> ''
         order by snt.ord
         limit 3
      ) t;
  end if;

  return jsonb_build_object(
    'found', true,
    'title', v_row.title,
    'summary', coalesce(v_row.summary, ''),
    'luz', public.preview_excerpt(v_luz, 350),
    'sombra', public.preview_excerpt(v_sombra, 350),
    'comportamentos', v_items,
    'truncated', v_trunc
  );
end;
$$;

grant execute on function public.get_house_preview(text, integer) to anon, authenticated;

-- ============================================================
-- 3) RLS — interpretações completas só para pagantes
-- ============================================================
drop policy if exists "house interp published read" on public.house_interpretations;
drop policy if exists "house interp paid read" on public.house_interpretations;
create policy "house interp paid read" on public.house_interpretations
  for select using (status = 'published' and public.has_paid_plan());

drop policy if exists "karmic content published read" on public.karmic_program_content;
drop policy if exists "karmic content paid read" on public.karmic_program_content;
create policy "karmic content paid read" on public.karmic_program_content
  for select using (status = 'published' and public.has_paid_plan());

drop policy if exists "cycle interp published read" on public.cycle_interpretations;
drop policy if exists "cycle interp paid read" on public.cycle_interpretations;
create policy "cycle interp paid read" on public.cycle_interpretations
  for select using (status = 'published' and public.has_paid_plan());

drop policy if exists "relationship cores published read" on public.relationship_cores;
drop policy if exists "relationship cores paid read" on public.relationship_cores;
create policy "relationship cores paid read" on public.relationship_cores
  for select using (status = 'published' and public.has_paid_plan());

drop policy if exists "purpose interp published read" on public.purpose_interpretations;
drop policy if exists "purpose interp paid read" on public.purpose_interpretations;
create policy "purpose interp paid read" on public.purpose_interpretations
  for select using (status = 'published' and public.has_paid_plan());

drop policy if exists "chakra interp published read" on public.chakra_interpretations;
drop policy if exists "chakra interp paid read" on public.chakra_interpretations;
create policy "chakra interp paid read" on public.chakra_interpretations
  for select using (status = 'published' and public.has_paid_plan());

drop policy if exists "cycle energies published read" on public.cycle_energies;
drop policy if exists "cycle energies paid read" on public.cycle_energies;
create policy "cycle energies paid read" on public.cycle_energies
  for select using (status = 'published' and public.has_paid_plan());

-- Permanecem públicas (conteúdo de referência das 22 energias, vitrine
-- Conexão Arquetípica, práticas do Templo e imagens editoriais):
--   arcana_profiles, arcana_representations, practices,
--   energy_manifestations, mesa_protocols (só o worker consome).

-- ============================================================
-- 4) sandbox_checkout — desativar auto-ativação de plano sem pagamento
-- ============================================================
revoke execute on function public.sandbox_checkout(text) from authenticated;
