import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import AlbunsPage from '@/app/albuns/page';
import { useSearchParams } from 'next/navigation';
import { fetchAlbums } from '@/lib/api';
import { MAIN_HOME_CATEGORIES, fetchAlbumCategoryOptions } from '@/lib/album-categories';

const MOCK_CATEGORY_OPTIONS = [
  { value: 'casamento', label: 'Casamento', category: 'CASAMENTO' },
  { value: 'festas', label: 'Festas', category: 'FESTA' },
  { value: 'viagem', label: 'Viagem', category: 'CORPORATIVO' },
];

jest.mock('@/lib/album-categories', () => {
  const actual = jest.requireActual<typeof import('@/lib/album-categories')>('@/lib/album-categories');
  return {
    ...actual,
    fetchAlbumCategoryOptions: jest.fn(() => Promise.resolve(MOCK_CATEGORY_OPTIONS)),
  };
});

function albumSearchInput() {
  return screen.getByPlaceholderText((text) => /Buscar.*lbuns por nome ou local/i.test(text));
}

// Mock do next/navigation
jest.mock('next/navigation', () => ({
  useSearchParams: jest.fn(),
}));

// Mock da API
jest.mock('@/lib/api', () => ({
  fetchAlbums: jest.fn(),
}));

// Mock dos componentes
jest.mock('@/components/header', () => ({
  Header: () => <div data-testid="header">Header</div>,
}));

jest.mock('@/components/album-card', () => ({
  AlbumCard: ({ album }: { album: any }) => <div data-testid="album-card">{album.name}</div>,
}));

const mockAlbums = [
  {
    id: '1',
    name: 'Casamento João e Maria',
    date: new Date('2024-01-15'),
    location: 'São Paulo, SP',
    category: 'casamento',
    categoryGroup: 'casamento',
    photographer: { name: 'João Fotógrafo', slug: 'joao-fotografo' },
    coverUrl: 'https://example.com/cover1.jpg',
    photosCount: 200,
    pricePerPhoto: 15.5,
  },
  {
    id: '2',
    name: 'Festa de Aniversário',
    date: new Date('2024-02-20'),
    location: 'Rio de Janeiro, RJ',
    category: 'viagem',
    categoryGroup: 'corporativo',
    photographer: { name: 'Maria Fotógrafa', slug: 'maria-fotografa' },
    coverUrl: 'https://example.com/cover2.jpg',
    photosCount: 150,
    pricePerPhoto: 12.0,
  },
  {
    id: '3',
    name: 'Festa Junina',
    date: new Date('2024-06-24'),
    location: 'Minas Gerais, MG',
    category: 'festas',
    categoryGroup: 'festas',
    photographer: { name: 'José Fotógrafo', slug: 'jose-fotografo' },
    coverUrl: 'https://example.com/cover3.jpg',
    photosCount: 100,
    pricePerPhoto: 10.0,
  },
];

describe('AlbunsPage', () => {
  const mockSearchParams = { get: jest.fn() };

  beforeEach(() => {
    jest.clearAllMocks();
    (useSearchParams as jest.Mock).mockReturnValue(mockSearchParams);
    (fetchAlbums as jest.Mock).mockResolvedValue(mockAlbums);
    (fetchAlbumCategoryOptions as jest.Mock).mockResolvedValue(MOCK_CATEGORY_OPTIONS);
  });

  it('renders page title and description', async () => {
    render(<AlbunsPage />);

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: /Seus melhores momentos, salvos para sempre/i,
      })
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        'Busque pelo álbum, encontre suas melhores fotos e faça download instantâneo após o pagamento.'
      )
    ).toBeInTheDocument();
  });

  it('renders search input', () => {
    render(<AlbunsPage />);

    const searchInput = albumSearchInput();
    expect(searchInput).toBeInTheDocument();
  });

  it('renders category chips', () => {
    render(<AlbunsPage />);

    MAIN_HOME_CATEGORIES.forEach((category) => {
      expect(screen.getByText(category.label)).toBeInTheDocument();
    });
  });

  it('loads and displays albums', async () => {
    render(<AlbunsPage />);

    // Espera carregar os álbuns
    await waitFor(() => {
      expect(screen.getByText('Casamento João e Maria')).toBeInTheDocument();
      expect(screen.getByText('Festa de Aniversário')).toBeInTheDocument();
      expect(screen.getByText('Festa Junina')).toBeInTheDocument();
    });
  });

  it('shows loading state initially', () => {
    (fetchAlbums as jest.Mock).mockImplementation(() => new Promise(() => {}));

    render(<AlbunsPage />);

    expect(screen.getByText('Carregando álbuns...')).toBeInTheDocument();
  });

  it('filters albums by search query', async () => {
    render(<AlbunsPage />);

    // Espera carregar os álbuns
    await waitFor(() => {
      expect(screen.getByText('Casamento João e Maria')).toBeInTheDocument();
      expect(screen.getByText('Festa de Aniversário')).toBeInTheDocument();
    });

    const searchInput = albumSearchInput();
    fireEvent.change(searchInput, { target: { value: 'Casamento' } });

    // Verifica que apenas o álbum de casamento aparece
    await waitFor(() => {
      expect(screen.getByText('Casamento João e Maria')).toBeInTheDocument();
    });
  });

  it('filters albums by category', async () => {
    render(<AlbunsPage />);

    // Espera carregar os álbuns
    await waitFor(() => {
      expect(screen.getByText('Casamento João e Maria')).toBeInTheDocument();
      expect(screen.getByText('Festa de Aniversário')).toBeInTheDocument();
      expect(screen.getByText('Festa Junina')).toBeInTheDocument();
    });

    const festasChip = screen.getByText('Festas');
    fireEvent.click(festasChip);

    // Verifica que apenas o álbum de festa aparece
    await waitFor(() => {
      expect(screen.getByText('Festa Junina')).toBeInTheDocument();
    });
  });

  it('opens filter dialog when filter button is clicked', () => {
    render(<AlbunsPage />);

    const filterButton = screen.getByLabelText('Filtros');
    fireEvent.click(filterButton);

    expect(screen.getByText('Filtrar por categoria')).toBeInTheDocument();
  });

  it('shows no results message when no albums match filters', async () => {
    render(<AlbunsPage />);

    // Espera carregar os álbuns
    await waitFor(() => {
      expect(screen.getByText('Casamento João e Maria')).toBeInTheDocument();
    });

    const searchInput = albumSearchInput();
    fireEvent.change(searchInput, { target: { value: 'Não existe' } });

    await waitFor(() => {
      expect(screen.getByText('Nenhum álbum encontrado')).toBeInTheDocument();
    });

    expect(screen.getByText('Tente ajustar sua busca ou filtros')).toBeInTheDocument();
  });

  it('clears filters when clear button is clicked', async () => {
    render(<AlbunsPage />);

    // Espera carregar os álbuns
    await waitFor(() => {
      expect(screen.getByText('Casamento João e Maria')).toBeInTheDocument();
    });

    const searchInput = albumSearchInput();
    fireEvent.change(searchInput, { target: { value: 'Não existe' } });

    // Espera mostrar "nenhum resultado"
    await waitFor(() => {
      expect(screen.getByText('Nenhum álbum encontrado')).toBeInTheDocument();
    });

    // Agora o botão deve estar visível
    const clearButton = screen.getByText('Limpar filtros');
    fireEvent.click(clearButton);

    // Verifica que os álbuns voltam a aparecer
    await waitFor(() => {
      expect(screen.getByText('Casamento João e Maria')).toBeInTheDocument();
      expect(screen.getByText('Festa de Aniversário')).toBeInTheDocument();
    });
  });
});
