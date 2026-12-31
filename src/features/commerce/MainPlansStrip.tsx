import * as React from 'react';
import { Link } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { Lock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/feedback';
import { useAuth } from '@/features/auth/auth-context';
import {
  useProducts, useProductQuote, usePurchase, useOwnedRank, formatBRL,
  type CommerceProduct,
} from './commerce-service';

/**
 * Trilha das três jornadas cumulativas (Matriz → Essência → Jornada)
 * com cotação personalizada: mostra o que o usuário já tem, o preço
 * final com abatimento de upgrade e o botão de compra em cada nível.
 * Usada dentro dos portões de acesso para que planos apareçam na
 * plataforma, não só o preço solto do produto bloqueado.
 */
export function MainPlansStrip({ title = 'Jornadas disponíveis' }: { title?: string }) {
  const { data: products } = useProducts();
  const main = (products ?? [])
    .filter((p) => p.kind === 'one_time' && p.rank > 0)
    .sort((a, b) => a.rank - b.rank);
  if (!main.length) return null;
  return (
    <div className="mt-5 text-left">
      <p className="t-eyebrow mb-3 text-center text-gold">{title}</p>
      <div className="grid gap-3 sm:grid-cols-3">
        {main.map((p) => (
          <PlanOptionCard key={p.id} product={p} />
        ))}
      </div>
    </div>
  );
}

function PlanOptionCard({ product }: { product: CommerceProduct }) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const ownedRank = useOwnedRank();
  const { data: quote } = useProductQuote(user ? product.id : null);
  const purchase = usePurchase();
  const [error, setError] = React.useState<string | null>(null);

  const owned = ownedRank >= product.rank;
  const price = quote?.final_cents ?? quote?.price_cents ?? product.price_cents;

  return (
    <div className="flex flex-col rounded-xl border border-line bg-obsidian-sunken/60 p-4">
      <p className="t-eyebrow text-gold">{product.pillar}</p>
      <p className="t-ui mt-1 text-ivory">{product.name}</p>
      <div className="mt-2 flex-1">
        {owned ? (
          <Badge variant="gold">Adquirido</Badge>
        ) : !user ? (
          <p className="t-body text-ivory">{formatBRL(product.price_cents)}</p>
        ) : quote?.eligible ? (
          <>
            <p className="t-body text-ivory">
              {formatBRL(price)}
              {quote.is_upgrade && !!quote.deduction_cents && (
                <span className="t-caption ml-1 text-lavender line-through">
                  {formatBRL(quote.price_cents ?? product.price_cents)}
                </span>
              )}
            </p>
            <p className="t-caption mt-0.5 text-lavender">
              {quote.is_upgrade && !!quote.deduction_cents
                ? `upgrade · abatido ${formatBRL(quote.deduction_cents)}`
                : 'pagamento único · acesso permanente'}
            </p>
          </>
        ) : (
          <p className="t-caption text-lavender">{quote?.reason ?? product.name}</p>
        )}
      </div>
      <div className="mt-3">
        {owned ? (
          <Button className="w-full" variant="outline" size="sm" disabled>
            Seu nível atual
          </Button>
        ) : !user ? (
          <Button className="w-full" size="sm" variant="outline" asChild>
            <Link to="/entrar">Entrar para adquirir</Link>
          </Button>
        ) : quote?.eligible ? (
          <>
            <Button
              className="w-full" size="sm"
              disabled={purchase.isPending}
              onClick={() => {
                setError(null);
                purchase.mutate({ productId: product.id }, {
                  onSuccess: () => void qc.invalidateQueries(),
                  onError: (e) => setError(e.message),
                });
              }}
            >
              {purchase.isPending ? 'Processando…' : quote.is_upgrade ? 'Fazer upgrade' : 'Adquirir'}
            </Button>
            {error && <p role="alert" className="t-caption mt-2 text-red-300">{error}</p>}
          </>
        ) : (
          <Button className="w-full" size="sm" variant="ghost" asChild>
            <Link to="/app/planos">Ver planos</Link>
          </Button>
        )}
      </div>
    </div>
  );
}

/** Versão compacta para espaços apertados (cards de upsell). */
export function PlansLink({ className }: { className?: string }) {
  const { user } = useAuth();
  return (
    <Link
      to={user ? '/app/planos' : '/planos'}
      className={`inline-flex items-center gap-1 text-gold underline-offset-2 hover:underline ${className ?? ''}`}
    >
      <Lock className="h-3 w-3" />
      {user ? 'ver planos e jornadas' : 'ver planos'}
    </Link>
  );
}
