import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import HomePage from '@/app/page';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/contexts/auth-context';

// Mock do next/navigation
jest.mock('next/navigation', () => ({
  useRouter: jest.fn(),
}));

// Mock do auth context
jest.mock('@/lib/contexts/auth-context', () => ({
  useAuth: jest.fn(),
}));

describe('HomePage', () => {
  const mockReplace = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    (useRouter as jest.Mock).mockReturnValue({
      replace: mockReplace,
    });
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

  it('redirects photographer to /meus-albuns when user is photographer', () => {
    (useAuth as jest.Mock).mockReturnValue({
      user: { role: 'PHOTOGRAPHER' },
      isLoading: false,
    });

    render(<HomePage />);

    expect(mockReplace).toHaveBeenCalledWith('/meus-albuns');
  });

  it('redirects regular user to /albuns when user is not photographer', () => {
    (useAuth as jest.Mock).mockReturnValue({
      user: { role: 'CLIENT' },
      isLoading: false,
    });

    render(<HomePage />);

    expect(mockReplace).toHaveBeenCalledWith('/albuns');
  });

  it('redirects to /albuns when user has no role', () => {
    (useAuth as jest.Mock).mockReturnValue({
      user: {},
      isLoading: false,
    });

    render(<HomePage />);

    expect(mockReplace).toHaveBeenCalledWith('/albuns');
  });

  it('redirects to /albuns when user is null', () => {
    (useAuth as jest.Mock).mockReturnValue({
      user: null,
      isLoading: false,
    });

    render(<HomePage />);

    expect(mockReplace).toHaveBeenCalledWith('/albuns');
  });
});
