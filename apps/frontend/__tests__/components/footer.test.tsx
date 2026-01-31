import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import { Footer } from '@/components/footer';

// Mock do next/link
jest.mock('next/link', () => {
  return ({ children, href }: { children: React.ReactNode; href: string }) => (
    <a href={href}>{children}</a>
  );
});

// Mock do auth context
jest.mock('@/lib/contexts/auth-context', () => ({
  useAuth: () => ({
    user: null,
  }),
}));

describe('Footer Component', () => {
  it('renders footer with logo', () => {
    render(<Footer />);

    expect(screen.getByText('Registraaê')).toBeInTheDocument();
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
});
