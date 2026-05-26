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

jest.mock('next/navigation', () => ({
  useSearchParams: jest.fn(),
}));

jest.mock('@/lib/api', () => ({
  fetchAlbums: jest.fn(),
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

async function applyFiltersFromDialog() {
  fireEvent.click(screen.getByLabelText('Filtros'));
  await waitFor(() => {
    expect(screen.getByText('Filtros')).toBeInTheDocument();
  });
  fireEvent.click(screen.getByRole('button', { name: 'Aplicar' }));
  await waitFor(() => {
    expect(screen.getByRole('heading', { level: 2 })).toBeInTheDocument();
  });
}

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

    expect(albumSearchInput()).toBeInTheDocument();
  });

  it('renders category chips', () => {
    render(<AlbunsPage />);

    MAIN_HOME_CATEGORIES.forEach((category) => {
      expect(screen.getByText(category.label)).toBeInTheDocument();
    });
  });

  it('loads and displays albums without count on initial view', async () => {
    render(<AlbunsPage />);

    await waitFor(() => {
      expect(screen.getByText('Casamento João e Maria')).toBeInTheDocument();
    });

    expect(screen.queryByText(/álbuns encontrados/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Exibindo/i)).not.toBeInTheDocument();
  });

  it('shows loading spinner without album count text', () => {
    (fetchAlbums as jest.Mock).mockImplementation(() => new Promise(() => {}));

    render(<AlbunsPage />);

    expect(screen.queryByText(/álbuns encontrados/i)).not.toBeInTheDocument();
    expect(screen.getByRole('status', { name: 'Carregando álbuns' })).toBeInTheDocument();
  });

  it('filters albums by search query', async () => {
    render(<AlbunsPage />);

    await waitFor(() => {
      expect(screen.getByText('Casamento João e Maria')).toBeInTheDocument();
    });

    fireEvent.change(albumSearchInput(), { target: { value: 'Casamento' } });

    await waitFor(() => {
      expect(screen.getByText('Casamento João e Maria')).toBeInTheDocument();
      expect(screen.queryByText('Festa de Aniversário')).not.toBeInTheDocument();
    });
  });

  it('filters albums by category chip', async () => {
    render(<AlbunsPage />);

    await waitFor(() => {
      expect(screen.getByText('Festa Junina')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText('Festas'));

    await waitFor(() => {
      expect(screen.getByText('Festa Junina')).toBeInTheDocument();
      expect(screen.queryByText('Casamento João e Maria')).not.toBeInTheDocument();
    });
  });

  it('opens filter dialog with city and date options', async () => {
    render(<AlbunsPage />);

    await waitFor(() => {
      expect(screen.getByText('Casamento João e Maria')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByLabelText('Filtros'));

    expect(screen.getByText('Filtros')).toBeInTheDocument();
    expect(screen.getByText('Cidade')).toBeInTheDocument();
    expect(screen.getByText('Data')).toBeInTheDocument();
  });

  it('shows competitor-style results heading after applying filters', async () => {
    render(<AlbunsPage />);

    await waitFor(() => {
      expect(screen.getByText('Casamento João e Maria')).toBeInTheDocument();
    });

    await applyFiltersFromDialog();

    expect(screen.getByRole('heading', { level: 2, name: /Exibindo 3 álbuns/i })).toBeInTheDocument();
  });

  it('shows no results message when no albums match filters', async () => {
    render(<AlbunsPage />);

    await waitFor(() => {
      expect(screen.getByText('Casamento João e Maria')).toBeInTheDocument();
    });

    fireEvent.change(albumSearchInput(), { target: { value: 'Não existe' } });

    await waitFor(() => {
      expect(screen.getByText('Nenhum álbum encontrado')).toBeInTheDocument();
    });

    expect(
      screen.getByText('Tente ajustar os termos de pesquisa ou remover os filtros selecionados.')
    ).toBeInTheDocument();
  });

  it('clears filters when clear button is clicked', async () => {
    render(<AlbunsPage />);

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
