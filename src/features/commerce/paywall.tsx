import { Link } from 'react-router-dom';
import { Lock, ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/features/auth/auth-context';
import { useIsPrivileged } from './Gate';
import { useEntitlements, useMySubscription } from './commerce-service';

/**
 * Espelho client-side de public.has_paid_plan() (migração 0031):
 * assinatura ativa de plano != 'free' OU qualquer entitlement ativo,
 * com bypass de owner/admin/editor — mesmo critério do RLS no servidor.
 */
export function usePaidPlan(): { paid: boolean; loading: boolean } {
  const { user } = useAuth();
  const privileged = useIsPrivileged();
  const { data: entitlements, isLoading: entLoading } = useEntitlements();
  const { data: subscription, isLoading: subLoading } = useMySubscription();

  if (!user) return { paid: false, loading: false };
  if (privileged) return { paid: true, loading: false };

  const hasEntitlement = (entitlements ?? []).some(
    (e) => !e.valid_to || new Date(e.valid_to) > new Date(),
  );
  const hasSubscription =
    !!subscription &&
    subscription.status === 'active' &&
    subscription.plan_id !== 'free' &&
    new Date(subscription.current_period_end) > new Date();

  return {
    paid: hasEntitlement || hasSubscription,
    loading: entLoading || subLoading,
  };
}

/** Casas com prévia editorial pública (E, A e D) — demais ficam só com a referência da casa. */
export const PREVIEW_HOUSE_CODES = new Set(['E', 'A', 'D']);

/**
 * Cartão único de desbloqueio — mesmo em toda a plataforma.
 * Visitante → /cadastro; conta sem plano → /planos.
 */
export function PaywallCard({
  title = 'Desbloqueie a leitura completa',
  description = 'Esta interpretação faz parte de uma jornada de leitura. Escolha um plano para acessar as fichas integrais, as leituras de IA e todo o conteúdo editorial.',
  className,
}: {
  title?: string;
  description?: string;
  className?: string;
}) {
  const { user } = useAuth();
  const to = user ? '/planos' : '/cadastro';
  const label = user ? 'Ver planos' : 'Criar conta para continuar';
  return (
    <div className={`rounded-2xl border border-gold/30 bg-gold/5 p-5 text-center ${className ?? ''}`}>
      <Lock className="mx-auto h-5 w-5 text-gold" />
      <h3 className="t-card mt-2 text-ivory">{title}</h3>
      <p className="t-caption mx-auto mt-2 max-w-md text-lavender">{description}</p>
      <Button className="mt-4" asChild>
        <Link to={to}>
          {label}
          <ArrowRight className="h-4 w-4" />
        </Link>
      </Button>
    </div>
  );
}
