import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import { Footer } from '@/components/footer';

// Mock do next/link
jest.mock('next/link', () => {
  return ({ children, href }: { children: React.ReactNode; href: string }) => (
    <a href={href}>{children}</a>
  );
});

const mockUseAuth = jest.fn(() => ({
  user: null as { role?: string } | null,
}));

jest.mock('@/lib/contexts/auth-context', () => ({
  useAuth: () => mockUseAuth(),
}));

jest.mock('next/image', () => ({
  __esModule: true,
  default: (props: React.ImgHTMLAttributes<HTMLImageElement>) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img {...props} />
  ),
}));

describe('Footer Component', () => {
  beforeEach(() => {
    mockUseAuth.mockReturnValue({ user: null });
  });

  it('renders footer with logo', () => {
    render(<Footer />);

    expect(screen.getByRole('img', { name: 'Registraaê' })).toBeInTheDocument();
  });

  it('renders quick links section', () => {
    render(<Footer />);

    expect(screen.getByText('Links Rápidos')).toBeInTheDocument();
    expect(screen.getByText('Álbuns')).toBeInTheDocument();
    expect(screen.getByText('Minhas Fotos')).toBeInTheDocument();
    expect(screen.getByText('Suporte')).toBeInTheDocument();
  });

  it('renders contact information', () => {
    render(<Footer />);

    expect(screen.getByText('suporte@registraae.com')).toBeInTheDocument();
  });

  it('renders copyright information', () => {
    render(<Footer />);

    const currentYear = new Date().getFullYear();
    expect(
      screen.getByText(`© ${currentYear} Registraaê. Todos os direitos reservados.`)
    ).toBeInTheDocument();
  });

  it('has proper semantic HTML structure', () => {
    render(<Footer />);

    const footer = screen.getByRole('contentinfo');
    expect(footer).toBeInTheDocument();
  });

  it('renders responsive design classes', () => {
    render(<Footer />);

    const footer = screen.getByRole('contentinfo');
    expect(footer).toHaveClass('border-t', 'bg-background');
  });

  it('renders legal section', () => {
    render(<Footer />);

    expect(screen.getByText('Legal')).toBeInTheDocument();
    expect(screen.getByText('Termos de Uso')).toBeInTheDocument();
    expect(screen.getByText('Política de Privacidade')).toBeInTheDocument();
  });

  it('com fotógrafo logado mostra links de meus álbuns e dashboard', () => {
    mockUseAuth.mockReturnValue({ user: { role: 'PHOTOGRAPHER' } });
    render(<Footer />);

    const logoLink = screen.getByRole('img', { name: 'Registraaê' }).closest('a');
    expect(logoLink).toHaveAttribute('href', '/meus-albuns');

    expect(screen.getByRole('link', { name: 'Meus álbuns' })).toHaveAttribute('href', '/meus-albuns');
    expect(screen.getByRole('link', { name: 'Dashboard' })).toHaveAttribute('href', '/dashboard');
    expect(screen.queryByRole('link', { name: 'Minhas Fotos' })).not.toBeInTheDocument();
  });
});
