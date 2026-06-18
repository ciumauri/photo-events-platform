import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import HomePage from '@/app/page';
import { useAuth } from '@/lib/contexts/auth-context';

jest.mock('@/lib/contexts/auth-context', () => ({
  useAuth: jest.fn(),
}));

jest.mock('@/components/albuns-home-page', () => ({
  AlbunsHomePage: () => <div data-testid="albuns-home">Álbuns home</div>,
}));

describe('HomePage', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('shows loading spinner when auth is loading', () => {
    (useAuth as jest.Mock).mockReturnValue({
      user: null,
      isLoading: true,
    });

    render(<HomePage />);

    const spinner = document.querySelector('.animate-spin');
    expect(spinner).toBeInTheDocument();
  });

  it('renders albums home for photographer', () => {
    (useAuth as jest.Mock).mockReturnValue({
      user: { role: 'PHOTOGRAPHER' },
      isLoading: false,
    });

    render(<HomePage />);

    expect(screen.getByTestId('albuns-home')).toBeInTheDocument();
  });

  it('renders albums home for regular user', () => {
    (useAuth as jest.Mock).mockReturnValue({
      user: { role: 'CLIENT' },
      isLoading: false,
    });

    render(<HomePage />);

    expect(screen.getByTestId('albuns-home')).toBeInTheDocument();
  });

  it('renders albums home when user is null', () => {
    (useAuth as jest.Mock).mockReturnValue({
      user: null,
      isLoading: false,
    });

    render(<HomePage />);

    expect(screen.getByTestId('albuns-home')).toBeInTheDocument();
  });
});
