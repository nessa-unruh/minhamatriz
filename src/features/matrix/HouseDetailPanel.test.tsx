import '@testing-library/jest-dom/vitest';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type { MatrixPositions } from '@domain/index';
import { HouseDetailPanel } from './HouseDetailPanel';

const auth = vi.hoisted(() => ({ user: null as { id: string } | null }));
const paid = vi.hoisted(() => ({ value: false }));
const content = vi.hoisted(() => ({
  interpretation: null as unknown,
  preview: null as unknown,
}));

vi.mock('@/features/auth/auth-context', () => ({ useAuth: () => ({ user: auth.user }) }));
vi.mock('@/features/commerce/commerce-service', () => ({
  useEntitlements: () => ({ data: [], isLoading: false }),
  useMySubscription: () => ({ data: null, isLoading: false }),
}));
vi.mock('@/features/commerce/Gate', () => ({ useIsPrivileged: () => false }));
vi.mock('@/features/commerce/paywall', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/features/commerce/paywall')>();
  return { ...mod, usePaidPlan: () => ({ paid: paid.value, loading: false }) };
});
vi.mock('@/features/reading/content-service', () => ({
  useHouseInterpretation: () => ({ data: content.interpretation, isLoading: false }),
  useHousePreview: () => ({ data: content.preview, isLoading: false }),
}));

// HouseDetailPanel só acessa positions[code] — objeto parcial basta.
const positions = { E: 5, A: 3, D: 7, B: 11 } as unknown as MatrixPositions;

const renderPanel = (code: 'E' | 'A' | 'D' | 'B') =>
  render(
    <MemoryRouter>
      <HouseDetailPanel code={code} positions={positions} />
    </MemoryRouter>,
  );

describe('HouseDetailPanel — trava por plano', () => {
  beforeEach(() => {
    auth.user = null;
    paid.value = false;
    content.interpretation = null;
    content.preview = null;
  });

  it('sem plano, casa fora de E/A/D mostra só referência + cartão de desbloqueio', () => {
    renderPanel('B');
    expect(screen.getByText(/Desbloqueie a leitura completa/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /criar conta/i })).toHaveAttribute('href', '/cadastro');
    expect(screen.queryByText(/Abrir leitura completa/i)).not.toBeInTheDocument();
  });

  it('sem plano, casa E/A/D mostra a prévia e o chamado "Ler a ficha completa"', () => {
    content.preview = {
      found: true,
      title: 'Título da ficha',
      summary: 'Resumo.',
      luz: 'Trecho de luz.',
      sombra: 'Trecho de sombra.',
      comportamentos: ['Comportamento um.', 'Comportamento dois.'],
      truncated: true,
    };
    renderPanel('E');
    expect(screen.getByText('Título da ficha')).toBeInTheDocument();
    expect(screen.getByText('Trecho de luz.')).toBeInTheDocument();
    expect(screen.getByText(/Comportamento um/i)).toBeInTheDocument();
    expect(screen.getByText(/Ler a ficha completa/i)).toBeInTheDocument();
  });

  it('com plano pago, mostra a interpretação completa', () => {
    paid.value = true;
    content.interpretation = {
      title: 'Ficha completa',
      summary: 'Resumo completo.',
      sections: [{ heading: 'Significado central', text: 'Texto integral.' }],
      revision: 3,
    };
    renderPanel('B');
    expect(screen.getByText('Ficha completa')).toBeInTheDocument();
    expect(screen.queryByText(/Desbloqueie a leitura completa/i)).not.toBeInTheDocument();
  });
});
