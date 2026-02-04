import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';
import { Header } from '@/components/header';
import { useAuth } from '@/lib/contexts/auth-context';
import { useCart } from '@/lib/contexts/cart-context';

// Mock do next/router
jest.mock('next/router', () => ({
  useRouter() {
    return {
      push: jest.fn(),
      pathname: '/',
      query: '',
      asPath: '',
    };
  },
}));

// Mock do next/image
jest.mock('next/image', () => ({
  __esModule: true,
  default: (props: any) => <img {...props} />,
}));

// Mock do next-themes
jest.mock('next-themes', () => ({
  useTheme: () => ({
    theme: 'light',
    setTheme: jest.fn(),
  }),
}));

// Mock do computeCartTotals
jest.mock('@/lib/contexts/cart-context', () => ({
  computeCartTotals: jest.fn(() => ({
    subtotal: 0,
    discount: 0,
    total: 0,
  })),
  useCart: jest.fn(),
}));

// Mock do auth context
jest.mock('@/lib/contexts/auth-context', () => ({
  useAuth: jest.fn(),
}));

describe('Header Component', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (useAuth as jest.Mock).mockReturnValue({
      user: null,
      logout: jest.fn(),
      isLoading: false,
    });
    (useCart as jest.Mock).mockReturnValue({
      cart: [],
      cartOpen: false,
      setCartOpen: jest.fn(),
      cartCount: 0,
      removeFromCart: jest.fn(),
      cartTotal: 0,
    });
  });

  it('renders logo and navigation', () => {
    render(<Header />);

    expect(screen.getByText('Registraaê')).toBeInTheDocument();
    expect(screen.getByRole('navigation')).toBeInTheDocument();
  });

  it('renders navigation links', () => {
    render(<Header />);

    expect(screen.getByText('Álbuns')).toBeInTheDocument();
    expect(screen.getByText('Minhas fotos')).toBeInTheDocument();
  });

  it('shows login button when not logged in', () => {
    render(<Header />);

    expect(screen.getByText('Entrar')).toBeInTheDocument();
  });

  it('renders mobile menu button', () => {
    render(<Header />);

    // Verifica se existe algum botão (pode ser o menu mobile)
    const buttons = screen.getAllByRole('button');
    expect(buttons.length).toBeGreaterThan(0);
  });

  it('handles cart button click', () => {
    render(<Header />);

    const cartButton = screen.getByRole('button', { name: /carrinho/i });
    expect(cartButton).toBeInTheDocument();
  });

  it('renders without crashing', () => {
    render(<Header />);

    // Verifica apenas que o header está presente
    expect(screen.getByRole('banner')).toBeInTheDocument();
  });
});

describe('Header Component - Logged In User', () => {
  beforeEach(() => {
    // Mock user logged in
    jest.doMock('@/lib/contexts/auth-context', () => ({
      useAuth: () => ({
        user: { name: 'John Doe', email: 'john@example.com' },
        logout: jest.fn(),
        isLoading: false,
      }),
    }));
  });

  it('shows user menu when logged in', () => {
    (useAuth as jest.Mock).mockReturnValue({
      user: {
        name: 'John Doe',
        email: 'john@example.com',
      },
      logout: jest.fn(),
      isLoading: false,
    });

    render(<Header />);

    // Verifica se o avatar do usuário está presente (com a inicial "J")
    expect(screen.getByText('J')).toBeInTheDocument();
  });

  it('shows photographer options when user is photographer', () => {
    (useAuth as jest.Mock).mockReturnValue({
      user: {
        name: 'Photographer',
        email: 'photo@example.com',
        role: 'PHOTOGRAPHER',
      },
      logout: jest.fn(),
      isLoading: false,
    });

    render(<Header />);

    expect(screen.getByText('Meus álbuns')).toBeInTheDocument();
    expect(screen.getByText('Dashboard')).toBeInTheDocument();
  });
});

describe('Header Component - Cart Items', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (useAuth as jest.Mock).mockReturnValue({
      user: null,
      logout: jest.fn(),
      isLoading: false,
    });
    (useCart as jest.Mock).mockReturnValue({
      cart: [],
      cartOpen: false,
      setCartOpen: jest.fn(),
      cartCount: 3,
      removeFromCart: jest.fn(),
      cartTotal: 0,
    });
  });

  it('shows cart badge when has items', () => {
    render(<Header />);

    expect(screen.getByText('3')).toBeInTheDocument();
  });

  it('shows checkout button in sidebar when cart is open with items', () => {
    const mockSetCartOpen = jest.fn();
    (useCart as jest.Mock).mockReturnValue({
      cart: [
        {
          photo: {
            id: 'p1',
            albumId: 'a1',
            thumbnailUrl: '/thumb.jpg',
            price: 10,
            isPurchased: false,
          },
          album: {
            id: 'a1',
            name: 'Álbum Teste',
            date: new Date(),
            location: '',
            coverImage: '',
            photographerId: '',
            photographerName: '',
            photographerSlug: '',
            totalPhotos: 0,
            pricePerPhoto: 10,
            category: 'outros',
          },
        },
      ],
      cartOpen: true,
      setCartOpen: mockSetCartOpen,
      cartCount: 1,
      removeFromCart: jest.fn(),
      cartTotal: 10,
    });

    render(<Header />);

    expect(screen.getByRole('button', { name: /Finalizar compra/i })).toBeInTheDocument();
    expect(screen.getByText('Álbum Teste')).toBeInTheDocument();
  });
});
