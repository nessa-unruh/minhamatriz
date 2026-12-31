-- ============================================================
-- 0032_arquetipos_paywall.sql
-- Conexão Arquetípica (22 energias) passa a exigir plano pago:
-- perfis, representações, manifestações artísticas e práticas
-- associadas às energias. Mesmo critério de public.has_paid_plan()
-- da migração 0031 (assinatura ativa != 'free' OU entitlement ativo,
-- com bypass owner/admin/editor).
-- ============================================================

-- arcana_profiles
drop policy if exists "arcana profiles published read" on public.arcana_profiles;
drop policy if exists "arcana profiles paid read" on public.arcana_profiles;
create policy "arcana profiles paid read" on public.arcana_profiles
  for select using (status = 'published' and public.has_paid_plan());

-- arcana_representations
drop policy if exists "arcana rep published read" on public.arcana_representations;
drop policy if exists "arcana rep paid read" on public.arcana_representations;
create policy "arcana rep paid read" on public.arcana_representations
  for select using (status = 'published' and public.has_paid_plan());

-- energy_manifestations
drop policy if exists "energy manifestations published read" on public.energy_manifestations;
drop policy if exists "energy manifestations paid read" on public.energy_manifestations;
create policy "energy manifestations paid read" on public.energy_manifestations
  for select using (status = 'published' and public.has_paid_plan());

-- practices (meditações/afirmações exibidas no perfil da energia e no Templo)
drop policy if exists "practices published read" on public.practices;
drop policy if exists "practices paid read" on public.practices;
create policy "practices paid read" on public.practices
  for select using (status = 'published' and public.has_paid_plan());
