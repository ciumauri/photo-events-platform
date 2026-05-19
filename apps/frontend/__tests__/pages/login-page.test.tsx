import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import LoginPage from '@/app/login/page';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '@/lib/contexts/auth-context';
import { toast } from '@/lib/utils/toast';

// Mock do next/navigation
jest.mock('next/navigation', () => ({
  useRouter: jest.fn(),
  useSearchParams: jest.fn(),
}));

// Mock do auth context
jest.mock('@/lib/contexts/auth-context', () => ({
  useAuth: jest.fn(),
}));

// Mock do toast
jest.mock('@/lib/utils/toast', () => ({
  toast: {
    error: jest.fn(),
  },
}));

// Mock dos componentes
jest.mock('@/components/header', () => ({
  Header: () => <div data-testid="header">Header</div>,
}));

// Mock config para Google OAuth
jest.mock('@/lib/api/config', () => ({
  getApiBaseUrl: jest.fn(() => 'http://test.api'),
}));

describe('LoginPage', () => {
  const mockPush = jest.fn();
  const mockSearchParams = { get: jest.fn() };

  beforeEach(() => {
    jest.clearAllMocks();
    (useRouter as jest.Mock).mockReturnValue({
      push: mockPush,
    });
    (useSearchParams as jest.Mock).mockReturnValue(mockSearchParams);
  });

  it('renders login form correctly', () => {
    (useAuth as jest.Mock).mockReturnValue({
      login: jest.fn(),
      isAuthenticated: false,
      isLoading: false,
    });

    render(<LoginPage />);

    expect(screen.getAllByText('Entrar').length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText('Entre com sua conta para continuar')).toBeInTheDocument();
    expect(screen.getByLabelText('Email')).toBeInTheDocument();
    expect(screen.getByLabelText('Senha')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Entrar' })).toBeInTheDocument();
    expect(screen.getByText('Não tem uma conta?')).toBeInTheDocument();
    expect(screen.getByText('Cadastre-se')).toBeInTheDocument();
  });

  it('redirects authenticated users to home', () => {
    (useAuth as jest.Mock).mockReturnValue({
      login: jest.fn(),
      isAuthenticated: true,
      isLoading: false,
    });

    render(<LoginPage />);

    expect(mockPush).toHaveBeenCalledWith('/');
  });

  it('redirects authenticated users to safe redirect query param', () => {
    (useAuth as jest.Mock).mockReturnValue({
      login: jest.fn(),
      isAuthenticated: true,
      isLoading: false,
    });
    mockSearchParams.get.mockImplementation((key: string) =>
      key === "redirect" ? "/minhas-fotos" : null,
    );

    render(<LoginPage />);

    expect(mockPush).toHaveBeenCalledWith("/minhas-fotos");
  });

  it('shows success message when user comes from registration', () => {
    (useAuth as jest.Mock).mockReturnValue({
      login: jest.fn(),
      isAuthenticated: false,
      isLoading: false,
    });
    mockSearchParams.get.mockReturnValue('true');

    render(<LoginPage />);

    expect(
      screen.getByText('Cadastro realizado com sucesso! Faça login para continuar.')
    ).toBeInTheDocument();
  });

  it('updates email and password fields correctly', () => {
    (useAuth as jest.Mock).mockReturnValue({
      login: jest.fn(),
      isAuthenticated: false,
      isLoading: false,
    });

    render(<LoginPage />);

    const emailInput = screen.getByLabelText('Email');
    const passwordInput = screen.getByLabelText('Senha');

    fireEvent.change(emailInput, { target: { value: 'test@example.com' } });
    fireEvent.change(passwordInput, { target: { value: 'password123' } });

    expect(emailInput).toHaveValue('test@example.com');
    expect(passwordInput).toHaveValue('password123');
  });

  it('submits form with correct credentials', async () => {
    const mockLogin = jest.fn().mockResolvedValue(undefined);
    (useAuth as jest.Mock).mockReturnValue({
      login: mockLogin,
      isAuthenticated: false,
      isLoading: false,
    });

    render(<LoginPage />);

    const emailInput = screen.getByLabelText('Email');
    const passwordInput = screen.getByLabelText('Senha');
    const submitButton = screen.getByRole('button', { name: 'Entrar' });

    fireEvent.change(emailInput, { target: { value: 'test@example.com' } });
    fireEvent.change(passwordInput, { target: { value: 'password123' } });
    fireEvent.click(submitButton);

    await waitFor(() => {
      expect(mockLogin).toHaveBeenCalledWith({
        email: 'test@example.com',
        password: 'password123',
      });
    });

    expect(mockPush).toHaveBeenCalledWith('/');
  });

  it('shows loading state during submission', async () => {
    const mockLogin = jest.fn(() => new Promise(() => {}));
    (useAuth as jest.Mock).mockReturnValue({
      login: mockLogin,
      isAuthenticated: false,
      isLoading: false,
    });

    render(<LoginPage />);

    const emailInput = screen.getByLabelText('Email');
    const passwordInput = screen.getByLabelText('Senha');
    const submitButton = screen.getByRole('button', { name: 'Entrar' });

    fireEvent.change(emailInput, { target: { value: 'test@example.com' } });
    fireEvent.change(passwordInput, { target: { value: 'password123' } });
    fireEvent.click(submitButton);

    expect(screen.getByText('Entrando...')).toBeInTheDocument();
    expect(submitButton).toBeDisabled();
  });

  it('shows error message when login fails', async () => {
    const mockLogin = jest.fn().mockRejectedValue(new Error('Credenciais inválidas'));
    (useAuth as jest.Mock).mockReturnValue({
      login: mockLogin,
      isAuthenticated: false,
      isLoading: false,
    });

    render(<LoginPage />);

    const emailInput = screen.getByLabelText('Email');
    const passwordInput = screen.getByLabelText('Senha');
    const submitButton = screen.getByRole('button', { name: 'Entrar' });

    fireEvent.change(emailInput, { target: { value: 'test@example.com' } });
    fireEvent.change(passwordInput, { target: { value: 'wrongpassword' } });
    fireEvent.click(submitButton);

    await waitFor(() => {
      expect(screen.getByText('Credenciais inválidas')).toBeInTheDocument();
    });

    expect(toast.error).toHaveBeenCalledWith('Erro ao fazer login', {
      description: 'Credenciais inválidas',
    });
  });

  it('disables inputs during loading', async () => {
    const mockLogin = jest.fn(() => new Promise(() => {}));
    (useAuth as jest.Mock).mockReturnValue({
      login: mockLogin,
      isAuthenticated: false,
      isLoading: false,
    });

    render(<LoginPage />);

    const emailInput = screen.getByLabelText('Email');
    const passwordInput = screen.getByLabelText('Senha');
    const submitButton = screen.getByRole('button', { name: 'Entrar' });

    fireEvent.change(emailInput, { target: { value: 'test@example.com' } });
    fireEvent.change(passwordInput, { target: { value: 'password123' } });
    fireEvent.click(submitButton);

    expect(emailInput).toBeDisabled();
    expect(passwordInput).toBeDisabled();
    expect(submitButton).toBeDisabled();
  });

  it('does not redirect when auth is loading', () => {
    (useAuth as jest.Mock).mockReturnValue({
      login: jest.fn(),
      isAuthenticated: false,
      isLoading: true,
    });

    render(<LoginPage />);

    expect(mockPush).not.toHaveBeenCalled();
  });

  it('handles generic login error', async () => {
    const mockLogin = jest.fn().mockRejectedValue('Generic error');
    (useAuth as jest.Mock).mockReturnValue({
      login: mockLogin,
      isAuthenticated: false,
      isLoading: false,
    });

    render(<LoginPage />);

    const emailInput = screen.getByLabelText('Email');
    const passwordInput = screen.getByLabelText('Senha');
    const submitButton = screen.getByRole('button', { name: 'Entrar' });

    fireEvent.change(emailInput, { target: { value: 'test@example.com' } });
    fireEvent.change(passwordInput, { target: { value: 'password123' } });
    fireEvent.click(submitButton);

    await waitFor(() => {
      expect(screen.getByText('Erro ao fazer login. Tente novamente.')).toBeInTheDocument();
    });
  });

  it('renders Entrar com Google button', () => {
    (useAuth as jest.Mock).mockReturnValue({
      login: jest.fn(),
      isAuthenticated: false,
      isLoading: false,
    });

    render(<LoginPage />);

    expect(screen.getByRole('button', { name: /Entrar com Google/i })).toBeInTheDocument();
  });

  it('calls API to get Google OAuth URL when Entrar com Google is clicked', async () => {
    (useAuth as jest.Mock).mockReturnValue({
      login: jest.fn(),
      isAuthenticated: false,
      isLoading: false,
    });
    mockSearchParams.get.mockReturnValue(null);

    // Retornar sem authorization_url para não executar window.location.href (não implementado no jsdom)
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({}),
    });

    render(<LoginPage />);

    const googleButton = screen.getByRole('button', { name: /Entrar com Google/i });
    fireEvent.click(googleButton);

    await waitFor(() => {
      expect(global.fetch).toHaveBeenCalledWith('http://test.api/api/auth/google/authorization-url');
    });
  });

  it('shows error and toast when Google OAuth fails', async () => {
    (useAuth as jest.Mock).mockReturnValue({
      login: jest.fn(),
      isAuthenticated: false,
      isLoading: false,
    });

    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({}), // sem authorization_url
    });

    render(<LoginPage />);

    const googleButton = screen.getByRole('button', { name: /Entrar com Google/i });
    fireEvent.click(googleButton);

    await waitFor(() => {
      expect(screen.getByText(/Não foi possível obter a URL de autorização do Google/)).toBeInTheDocument();
    });

    expect(toast.error).toHaveBeenCalledWith('Erro ao fazer login com Google', expect.any(Object));
  });

  it('shows error when fetch for Google OAuth throws', async () => {
    (useAuth as jest.Mock).mockReturnValue({
      login: jest.fn(),
      isAuthenticated: false,
      isLoading: false,
    });

    global.fetch = jest.fn().mockRejectedValue(new Error('Network error'));

    render(<LoginPage />);

    const googleButton = screen.getByRole('button', { name: /Entrar com Google/i });
    fireEvent.click(googleButton);

    await waitFor(() => {
      expect(screen.getByText('Network error')).toBeInTheDocument();
    });

    expect(toast.error).toHaveBeenCalledWith('Erro ao fazer login com Google', expect.any(Object));
  });
});
