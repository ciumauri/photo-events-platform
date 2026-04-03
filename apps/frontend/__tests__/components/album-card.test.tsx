import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';
import { AlbumCard } from '@/components/album-card';
import type { Album } from '@/lib/types';
import { useRouter } from 'next/navigation';
import {
  resetAlbumCategoryOptionsCache,
  setAlbumCategoryOptionsCacheForTests,
} from '@/lib/album-categories';

// Mock do next/navigation
jest.mock('next/navigation', () => ({
  useRouter: jest.fn(),
}));

// Mock do next/image
jest.mock('next/image', () => ({
  __esModule: true,
  default: (props: any) => <img {...props} />,
}));

const mockAlbum: Album = {
  id: '1',
  name: 'Casamento João e Maria',
  date: new Date('2024-01-15T10:00:00Z'),
  location: 'São Paulo, SP',
  coverImage: 'https://example.com/cover.jpg',
  photographerId: 'photographer-1',
  photographerName: 'Fotógrafo Teste',
  photographerSlug: 'fotografo-teste',
  totalPhotos: 200,
  pricePerPhoto: 10.5,
  category: 'casamento-civil',
  categoryGroup: 'casamento',
  allowFreeDownload: false,
  allowProgressiveDiscount: true,
};

describe('AlbumCard Component', () => {
  beforeEach(() => {
    resetAlbumCategoryOptionsCache();
    setAlbumCategoryOptionsCacheForTests([
      { value: 'casamento-civil', label: 'Casamento Civil', category: 'CASAMENTO' },
    ]);
  });

  it('renders album information correctly', () => {
    render(<AlbumCard album={mockAlbum} />);

    expect(screen.getByRole('heading', { level: 3 })).toHaveTextContent(mockAlbum.name);
    expect(screen.getByText('São Paulo, SP')).toBeInTheDocument();
  });

  it('não exibe preço no card da listagem (só na página do álbum)', () => {
    render(<AlbumCard album={mockAlbum} />);
    expect(screen.queryByText(/R\$ 10\.50\/foto/)).not.toBeInTheDocument();
  });

  it('exibe o nome do fotógrafo em destaque (pill claro)', () => {
    render(<AlbumCard album={mockAlbum} />);
    expect(screen.getByText(mockAlbum.photographerName)).toBeInTheDocument();
  });

  it('displays category correctly', () => {
    render(<AlbumCard album={mockAlbum} />);
    expect(screen.getByText('Casamento Civil')).toBeInTheDocument();
  });

  it('não exibe contagem de fotos no card da listagem', () => {
    render(<AlbumCard album={mockAlbum} />);
    expect(screen.queryByText('200 fotos')).not.toBeInTheDocument();
  });

  it('renders cover image when available', () => {
    render(<AlbumCard album={mockAlbum} />);
    const image = screen.getByRole('img', { name: /Casamento João e Maria/i });
    expect(image).toHaveAttribute('src', 'https://example.com/cover.jpg');
  });

  it('mostra ilustração quando não há capa remota (álbum sem fotos)', () => {
    render(
      <AlbumCard
        album={{
          ...mockAlbum,
          coverImage: '/album-empty-cover.svg',
          totalPhotos: 0,
        }}
      />,
    );
    expect(screen.getByLabelText(/ainda não tem fotos/i)).toBeInTheDocument();
    expect(screen.getByText(/Este álbum ainda não tem fotos/i)).toBeInTheDocument();
  });

  it('handles click events', () => {
    const mockPush = jest.fn();
    (useRouter as jest.Mock).mockReturnValue({
      push: mockPush,
    });

    render(<AlbumCard album={mockAlbum} />);
    fireEvent.click(screen.getByRole('img', { name: 'Casamento João e Maria' }));

    expect(mockPush).toHaveBeenCalledWith('/album/1');
  });

  it('formats date correctly', () => {
    render(<AlbumCard album={mockAlbum} />);
    // Verifica se a data formatada aparece (formato pode variar)
    expect(screen.getByText(/2024/)).toBeInTheDocument();
  });
});
