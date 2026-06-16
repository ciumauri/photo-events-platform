import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import { AlbunsHomePage } from '@/components/albuns-home-page';
import { useSearchParams } from 'next/navigation';
import { fetchAlbumsPage, fetchAlbumFacets } from '@/lib/api';
import { MAIN_HOME_CATEGORIES, fetchAlbumCategoryOptions } from '@/lib/album-categories';

const MOCK_CATEGORY_OPTIONS = [
  { value: 'casamento', label: 'Casamento', category: 'CASAMENTO' },
  { value: 'festas', label: 'Festas', category: 'FESTA' },
  { value: 'viagem', label: 'Viagem', category: 'CORPORATIVO' },
];

jest.mock('@/lib/album-categories', () => {
  const actual =
    jest.requireActual<typeof import('@/lib/album-categories')>('@/lib/album-categories');
  return {
    ...actual,
    fetchAlbumCategoryOptions: jest.fn(() => Promise.resolve(MOCK_CATEGORY_OPTIONS)),
  };
});

function albumSearchInput() {
  return screen.getByPlaceholderText((text) => /Buscar.*lbuns por nome ou local/i.test(text));
}

jest.mock('next/navigation', () => ({
  useSearchParams: jest.fn(),
}));

jest.mock('@/lib/api', () => ({
  fetchAlbumsPage: jest.fn(),
  fetchAlbumFacets: jest.fn(),
}));

jest.mock('@/components/header', () => ({
  Header: () => <div data-testid="header">Header</div>,
}));

jest.mock('@/components/album-card', () => ({
  AlbumCard: ({ album }: { album: { name: string } }) => (
    <div data-testid="album-card">{album.name}</div>
  ),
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

describe('AlbunsHomePage', () => {
  const mockSearchParams = { get: jest.fn() };

  beforeEach(() => {
    jest.clearAllMocks();
    (useSearchParams as jest.Mock).mockReturnValue(mockSearchParams);
    (fetchAlbumFacets as jest.Mock).mockResolvedValue({
      locations: ['São Paulo, SP', 'Rio de Janeiro, RJ', 'Minas Gerais, MG'],
      dateMonths: ['2024-06', '2024-02', '2024-01'],
      categorySlugs: ['casamento', 'festas', 'viagem'],
    });
    (fetchAlbumsPage as jest.Mock).mockImplementation(async (query?: {
      search?: string;
      categories?: string[];
    }) => {
      let items = [...mockAlbums];
      if (query?.categories?.includes('festas')) {
        items = items.filter((a) => a.categoryGroup === 'festas');
      }
      if (query?.search?.toLowerCase().includes('casamento')) {
        items = items.filter((a) => a.name.toLowerCase().includes('casamento'));
      }
      if (query?.search === 'Não existe') {
        items = [];
      }
      return { items, total: items.length, skip: 0, limit: 24 };
    });
    (fetchAlbumCategoryOptions as jest.Mock).mockResolvedValue(MOCK_CATEGORY_OPTIONS);
  });

  it('renders page title and description', async () => {
    render(<AlbunsHomePage />);

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: /Seus melhores momentos, salvos para sempre/i,
      })
    ).toBeInTheDocument();
  });

  it('renders category chips without Todos', () => {
    render(<AlbunsHomePage />);

    expect(screen.queryByText('Todos')).not.toBeInTheDocument();
    MAIN_HOME_CATEGORIES.forEach((category) => {
      expect(screen.getByText(category.label)).toBeInTheDocument();
    });
  });

  it('hides city and date filters when showing all albums', async () => {
    render(<AlbunsHomePage />);

    await waitFor(() => {
      expect(screen.getByText('Casamento João e Maria')).toBeInTheDocument();
    });

    expect(screen.queryByText('Cidade')).not.toBeInTheDocument();
    expect(screen.queryByText('Data')).not.toBeInTheDocument();
  });

  it('shows city and date filters when a category chip is active', async () => {
    render(<AlbunsHomePage />);

    await waitFor(() => {
      expect(screen.getByText('Festa Junina')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText('Festas'));

    await waitFor(() => {
      expect(screen.getByText('Cidade')).toBeInTheDocument();
      expect(screen.getByText('Data')).toBeInTheDocument();
    });
  });

  it('loads albums without count on initial view', async () => {
    render(<AlbunsHomePage />);

    await waitFor(() => {
      expect(screen.getByText('Casamento João e Maria')).toBeInTheDocument();
    });

    expect(screen.queryByText(/Exibindo/i)).not.toBeInTheDocument();
  });

  it('filters albums by category chip and clears on second click', async () => {
    render(<AlbunsHomePage />);

    await waitFor(() => {
      expect(screen.getByText('Festa Junina')).toBeInTheDocument();
    });

    const festasChip = screen.getByText('Festas');
    fireEvent.click(festasChip);

    await waitFor(() => {
      expect(screen.getByText('Festa Junina')).toBeInTheDocument();
      expect(screen.queryByText('Casamento João e Maria')).not.toBeInTheDocument();
      expect(
        screen.getByRole('heading', { level: 2, name: /Exibindo 1 álbum/i })
      ).toBeInTheDocument();
    });

    fireEvent.click(festasChip);

    await waitFor(() => {
      expect(screen.getByText('Casamento João e Maria')).toBeInTheDocument();
      expect(screen.getByText('Festa de Aniversário')).toBeInTheDocument();
      expect(screen.queryByText(/Exibindo/i)).not.toBeInTheDocument();
    });
  });

  it('shows results heading when searching', async () => {
    render(<AlbunsHomePage />);

    await waitFor(() => {
      expect(screen.getByText('Casamento João e Maria')).toBeInTheDocument();
    });

    fireEvent.change(albumSearchInput(), { target: { value: 'Casamento' } });

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { level: 2, name: /Exibindo 1 álbum de 'Casamento'/i })
      ).toBeInTheDocument();
    });
  });

  it('opens filter dialog for categories', async () => {
    render(<AlbunsHomePage />);

    fireEvent.click(screen.getByLabelText('Filtros'));

    expect(screen.getByText('Filtrar por categoria')).toBeInTheDocument();
  });

  it('clears filters when clear button is clicked', async () => {
    render(<AlbunsHomePage />);

    await waitFor(() => {
      expect(screen.getByText('Casamento João e Maria')).toBeInTheDocument();
    });

    fireEvent.change(albumSearchInput(), { target: { value: 'Não existe' } });

    await waitFor(() => {
      expect(screen.getByText('Nenhum álbum encontrado')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText('Limpar filtros'));

    await waitFor(() => {
      expect(screen.getByText('Casamento João e Maria')).toBeInTheDocument();
      expect(screen.queryByText(/Exibindo/i)).not.toBeInTheDocument();
    });
  });
});
