import '@testing-library/jest-dom/vitest';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { renderHook } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type { ReactElement } from 'react';
import { PaywallCard, usePaidPlan } from './paywall';

const auth = vi.hoisted(() => ({ user: null as { id: string } | null }));
const commerce = vi.hoisted(() => ({
  entitlements: [] as { key: string; status: string; valid_to: string | null }[],
  subscription: null as { plan_id: string; status: string; current_period_end: string } | null,
  privileged: false,
}));

vi.mock('@/features/auth/auth-context', () => ({ useAuth: () => ({ user: auth.user }) }));
vi.mock('./commerce-service', () => ({
  useEntitlements: () => ({ data: commerce.entitlements, isLoading: false }),
  useMySubscription: () => ({ data: commerce.subscription, isLoading: false }),
}));
vi.mock('./Gate', () => ({ useIsPrivileged: () => commerce.privileged }));

const tree = (ui: ReactElement) => render(<MemoryRouter>{ui}</MemoryRouter>);

describe('PaywallCard', () => {
  beforeEach(() => { auth.user = null; commerce.entitlements = []; commerce.subscription = null; commerce.privileged = false; });

  it('visitante é levado ao cadastro', () => {
    tree(<PaywallCard />);
    const link = screen.getByRole('link', { name: /criar conta/i });
    expect(link).toHaveAttribute('href', '/cadastro');
  });

  it('conta sem plano é levada aos planos', () => {
    auth.user = { id: 'u1' };
    tree(<PaywallCard />);
    const link = screen.getByRole('link', { name: /ver planos/i });
    expect(link).toHaveAttribute('href', '/planos');
  });
});

describe('usePaidPlan', () => {
  beforeEach(() => { auth.user = null; commerce.entitlements = []; commerce.subscription = null; commerce.privileged = false; });

  it('visitante nunca é pagante', () => {
    const { result } = renderHook(() => usePaidPlan());
    expect(result.current.paid).toBe(false);
  });

  it('conta sem compra não é pagante', () => {
    auth.user = { id: 'u1' };
    const { result } = renderHook(() => usePaidPlan());
    expect(result.current.paid).toBe(false);
  });

  it('qualquer entitlement ativo torna pagante', () => {
    auth.user = { id: 'u1' };
    commerce.entitlements = [{ key: 'matrix.full', status: 'active', valid_to: null }];
    const { result } = renderHook(() => usePaidPlan());
    expect(result.current.paid).toBe(true);
  });

  it('entitlement expirado não conta', () => {
    auth.user = { id: 'u1' };
    commerce.entitlements = [{ key: 'matrix.full', status: 'active', valid_to: '2000-01-01T00:00:00Z' }];
    const { result } = renderHook(() => usePaidPlan());
    expect(result.current.paid).toBe(false);
  });

  it('assinatura ativa de plano pago conta', () => {
    auth.user = { id: 'u1' };
    commerce.subscription = { plan_id: 'meu_universo', status: 'active', current_period_end: '2999-01-01T00:00:00Z' };
    const { result } = renderHook(() => usePaidPlan());
    expect(result.current.paid).toBe(true);
  });

  it('assinatura do plano free não conta', () => {
    auth.user = { id: 'u1' };
    commerce.subscription = { plan_id: 'free', status: 'active', current_period_end: '2999-01-01T00:00:00Z' };
    const { result } = renderHook(() => usePaidPlan());
    expect(result.current.paid).toBe(false);
  });

  it('assinatura expirada não conta', () => {
    auth.user = { id: 'u1' };
    commerce.subscription = { plan_id: 'meu_universo', status: 'active', current_period_end: '2000-01-01T00:00:00Z' };
    const { result } = renderHook(() => usePaidPlan());
    expect(result.current.paid).toBe(false);
  });

  it('owner/admin têm bypass', () => {
    auth.user = { id: 'u1' };
    commerce.privileged = true;
    const { result } = renderHook(() => usePaidPlan());
    expect(result.current.paid).toBe(true);
  });
});
