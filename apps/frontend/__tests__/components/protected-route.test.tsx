import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import { ProtectedRoute } from '@/components/protected-route';
import { useAuth } from '@/lib/contexts/auth-context';

// Mock do next/router
jest.mock('next/navigation', () => ({
  useRouter() {
    return {
      push: jest.fn(),
      pathname: '/protected-page',
    };
  },
}));

// Mock do auth context
jest.mock('@/lib/contexts/auth-context', () => ({
  useAuth: jest.fn(),
}));

describe('ProtectedRoute Component', () => {
  it('renders children when user is authenticated', () => {
    (useAuth as jest.Mock).mockReturnValue({
      user: { id: '1', name: 'John Doe', email: 'john@example.com' },
      isLoading: false,
      isAuthenticated: true,
    });

    render(
      <ProtectedRoute>
        <div>Protected Content</div>
      </ProtectedRoute>
    );

    expect(screen.getByText('Protected Content')).toBeInTheDocument();
  });

  it('redirects to login when user is not authenticated', () => {
    (useAuth as jest.Mock).mockReturnValue({
      user: null,
      isLoading: false,
      isAuthenticated: false,
    });

    render(
      <ProtectedRoute redirectToLogin={true}>
        <div>Protected Content</div>
      </ProtectedRoute>
    );

    // Componente não renderiza nada quando não autenticado e redirectToLogin=true
    expect(screen.queryByText('Protected Content')).not.toBeInTheDocument();
  });

  it('shows loading state when authentication is loading', () => {
    (useAuth as jest.Mock).mockReturnValue({
      user: null,
      isLoading: true,
      isAuthenticated: false,
    });

    render(
      <ProtectedRoute>
        <div>Protected Content</div>
      </ProtectedRoute>
    );

    expect(screen.getAllByRole('generic')).toHaveLength(2);
  });

  it('denies access when user role is not allowed', () => {
    (useAuth as jest.Mock).mockReturnValue({
      user: { id: '1', name: 'Client', email: 'client@example.com', role: 'CLIENT' },
      isLoading: false,
      isAuthenticated: true,
    });

    render(
      <ProtectedRoute allowedRoles={['ADMIN']}>
        <div>Admin Content</div>
      </ProtectedRoute>
    );

    // Componente não renderiza nada quando role não permitida
    expect(screen.queryByText('Admin Content')).not.toBeInTheDocument();
  });
});
