import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';
import { BottomNav } from '@/components/bottom-nav';
import { useAuth } from '@/lib/contexts/auth-context';
import { useCart } from '@/lib/contexts/cart-context';
import { usePathname } from 'next/navigation';

// Mock do next/navigation
jest.mock('next/navigation', () => ({
  usePathname: jest.fn(),
}));

// Mock do cart context
jest.mock('@/lib/contexts/cart-context', () => ({
  useCart: jest.fn(),
}));

// Mock do auth context
jest.mock('@/lib/contexts/auth-context', () => ({
  useAuth: jest.fn(),
}));

describe('BottomNav Component', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (usePathname as jest.Mock).mockReturnValue('/');
    (useAuth as jest.Mock).mockReturnValue({ user: null });
    (useCart as jest.Mock).mockReturnValue({
      cartCount: 0,
      setCartOpen: jest.fn(),
    });
  });

  it('renders navigation items', () => {
    render(<BottomNav />);

    expect(screen.getByText('Home')).toBeInTheDocument();
    expect(screen.getByText('Buscar')).toBeInTheDocument();
    expect(screen.getByText('Carrinho')).toBeInTheDocument();
    expect(screen.getByText('Fotos')).toBeInTheDocument();
    expect(screen.getByText('Suporte')).toBeInTheDocument();
  });

  it('shows photographer navigation when user is photographer', () => {
    (useAuth as jest.Mock).mockReturnValue({ user: { role: 'PHOTOGRAPHER' } });

    render(<BottomNav />);

    // Usa getAllByText pois existem múltiplos elementos com o texto "Álbuns"
    expect(screen.getAllByText('Álbuns')).toHaveLength(2);
  });

  it('shows cart badge when has items', () => {
    (useCart as jest.Mock).mockReturnValue({
      cartCount: 3,
      setCartOpen: jest.fn(),
    });

    render(<BottomNav />);

    expect(screen.getByText('3')).toBeInTheDocument();
  });

  it('does not show cart badge when empty', () => {
    render(<BottomNav />);

    expect(screen.queryByText('0')).not.toBeInTheDocument();
  });

  it('highlights active navigation item', () => {
    (usePathname as jest.Mock).mockReturnValue('/albuns');

    render(<BottomNav />);

    const albunsLink = screen.getByText('Home');
    expect(albunsLink.closest('a')).toHaveClass('text-foreground');
  });

  it('handles cart button click', () => {
    const mockSetCartOpen = jest.fn();
    (useCart as jest.Mock).mockReturnValue({
      cartCount: 0,
      setCartOpen: mockSetCartOpen,
    });

    render(<BottomNav />);

    const cartButton = screen.getByRole('button', { name: 'Carrinho' });
    fireEvent.click(cartButton);

    expect(mockSetCartOpen).toHaveBeenCalledWith(true);
  });

  it('shows different icons for each navigation item', () => {
    render(<BottomNav />);

    // Verifica se os ícones estão presentes - 4 links + 1 botão do carrinho
    const navItems = screen.getAllByRole('link');
    const cartButton = screen.getByRole('button', { name: 'Carrinho' });

    expect(navItems).toHaveLength(4);
    expect(cartButton).toBeInTheDocument();
  });

  it('is hidden on desktop', () => {
    render(<BottomNav />);

    const nav = screen.getByRole('navigation');
    expect(nav).toHaveClass('sm:hidden');
  });

  it('shows photographer links when photographer is logged in', () => {
    (useAuth as jest.Mock).mockReturnValue({ user: { role: 'PHOTOGRAPHER' } });
    (usePathname as jest.Mock).mockReturnValue('/meus-albuns');

    render(<BottomNav />);

    // Usa getAllByText pois existem múltiplos elementos com o texto "Álbuns"
    expect(screen.getAllByText('Álbuns')).toHaveLength(2);
  });
});
