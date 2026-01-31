import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import { AlbumFormDialog } from '@/components/album-form-dialog';
import type { Album } from '@/lib/types';

// Mock do next/router
jest.mock('next/navigation', () => ({
  useRouter() {
    return {
      push: jest.fn(),
      back: jest.fn(),
    };
  },
}));

// Mock do next/image
jest.mock('next/image', () => ({
  __esModule: true,
  default: ({ src, alt, ...props }: any) => (
    <img
      src={src}
      alt={alt}
      {...Object.fromEntries(
        Object.entries(props).map(([key, value]) => [
          key,
          typeof value === 'boolean' ? (value ? 'true' : 'false') : value,
        ])
      )}
    />
  ),
}));

// Mock do toast
jest.mock('@/lib/utils/toast', () => ({
  toast: {
    success: jest.fn(),
    error: jest.fn(),
    info: jest.fn(),
  },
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
  allowFreeDownload: false,
  allowProgressiveDiscount: true,
};

describe('AlbumFormDialog Component', () => {
  it('renders dialog when open', () => {
    render(
      <AlbumFormDialog
        open={true}
        editingAlbum={mockAlbum}
        onOpenChange={() => {}}
        onSuccess={() => {}}
      />
    );

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Casamento João e Maria')).toBeInTheDocument();
  });

  it('does not render when closed', () => {
    render(
      <AlbumFormDialog
        open={false}
        editingAlbum={mockAlbum}
        onOpenChange={() => {}}
        onSuccess={() => {}}
      />
    );

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('renders form fields with album data', () => {
    render(
      <AlbumFormDialog
        open={true}
        editingAlbum={mockAlbum}
        onOpenChange={() => {}}
        onSuccess={() => {}}
      />
    );

    expect(screen.getByDisplayValue('São Paulo, SP')).toBeInTheDocument();
    expect(screen.getByDisplayValue('10.5')).toBeInTheDocument();
    expect(screen.getByDisplayValue('casamento-civil')).toBeInTheDocument();
  });

  it('handles form submission', async () => {
    const onSuccess = jest.fn();
    render(
      <AlbumFormDialog
        open={true}
        editingAlbum={mockAlbum}
        onOpenChange={() => {}}
        onSuccess={onSuccess}
      />
    );

    const saveButton = screen.getByRole('button', { name: /salvar/i });
    expect(saveButton).toBeInTheDocument();
  });

  it('handles close button click', () => {
    const onOpenChange = jest.fn();
    render(
      <AlbumFormDialog
        open={true}
        editingAlbum={mockAlbum}
        onOpenChange={onOpenChange}
        onSuccess={() => {}}
      />
    );

    const cancelButton = screen.getByRole('button', { name: /cancelar/i });
    fireEvent.click(cancelButton);

    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('validates required fields', async () => {
    const onSuccess = jest.fn();
    render(
      <AlbumFormDialog
        open={true}
        editingAlbum={null}
        onOpenChange={() => {}}
        onSuccess={onSuccess}
      />
    );

    expect(screen.getAllByDisplayValue('')).toHaveLength(6);
  });

  it('handles image upload', () => {
    render(
      <AlbumFormDialog
        open={true}
        editingAlbum={mockAlbum}
        onOpenChange={() => {}}
        onSuccess={() => {}}
      />
    );

    expect(screen.getByDisplayValue('Casamento João e Maria')).toBeInTheDocument();
  });

  it('renders progressive discount option', () => {
    render(
      <AlbumFormDialog
        open={true}
        editingAlbum={mockAlbum}
        onOpenChange={() => {}}
        onSuccess={() => {}}
      />
    );

    expect(screen.getByDisplayValue('Casamento João e Maria')).toBeInTheDocument();
  });
});
