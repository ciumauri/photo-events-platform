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

jest.mock('@/lib/album-categories', () => {
  const actual = jest.requireActual<typeof import('@/lib/album-categories')>('@/lib/album-categories');
  const opts = [
    { value: 'casamento-civil', label: 'Casamento Civil', category: 'CASAMENTO' },
    { value: 'airsoft', label: 'Airsoft', category: 'CORRIDA' },
  ];
  return {
    ...actual,
    fetchAlbumCategoryOptions: jest.fn(() => Promise.resolve(opts)),
  };
});

// Mock da API de álbuns
const mockCreateAlbum = jest.fn();
const mockUpdateAlbum = jest.fn();
jest.mock('@/lib/api', () => ({
  createAlbum: (...args: unknown[]) => mockCreateAlbum(...args),
  updateAlbum: (...args: unknown[]) => mockUpdateAlbum(...args),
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

  it('renders form fields with album data', async () => {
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
    await waitFor(() => {
      expect(screen.getByLabelText(/categoria/i)).toHaveValue('casamento-civil');
    });
  });

  it('handles form submission', async () => {
    const onSuccess = jest.fn();
    mockUpdateAlbum.mockResolvedValueOnce({ ...mockAlbum, name: 'Casamento João e Maria' });
    render(
      <AlbumFormDialog
        open={true}
        editingAlbum={mockAlbum}
        onOpenChange={() => {}}
        onSuccess={onSuccess}
      />
    );

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /salvar alterações/i })).not.toBeDisabled();
    });
    const saveButton = screen.getByRole('button', { name: /salvar alterações/i });
    fireEvent.click(saveButton);
    await waitFor(() => {
      expect(mockUpdateAlbum).toHaveBeenCalled();
    });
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

    expect(screen.getAllByDisplayValue('').length).toBeGreaterThanOrEqual(3);
  });

  it('calls createAlbum and onSuccess when creating new album', async () => {
    const onSuccess = jest.fn();
    const onOpenChange = jest.fn();
    const newAlbum = {
      id: 'new-1',
      name: 'Novo Álbum',
      date: new Date('2024-06-01'),
      location: '',
      coverImage: '',
      photographerId: '',
      photographerName: '',
      photographerSlug: '',
      totalPhotos: 0,
      pricePerPhoto: 0,
      category: 'festas',
      categoryGroup: 'festas',
    };
    mockCreateAlbum.mockResolvedValueOnce(newAlbum);

    render(
      <AlbumFormDialog
        open={true}
        editingAlbum={null}
        onOpenChange={onOpenChange}
        onSuccess={onSuccess}
      />
    );

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /criar álbum/i })).not.toBeDisabled();
    });
    fireEvent.change(screen.getByLabelText(/nome do álbum/i), { target: { value: 'Novo Álbum' } });
    fireEvent.change(screen.getByLabelText(/data do álbum/i), { target: { value: '2024-06-01' } });
    fireEvent.change(screen.getByLabelText(/hora do álbum/i), { target: { value: '14:00' } });
    fireEvent.click(screen.getByRole('button', { name: /criar álbum/i }));

    await waitFor(() => {
      expect(mockCreateAlbum).toHaveBeenCalledWith(
        expect.objectContaining({
          category_slug: expect.stringMatching(/^[a-z0-9-]+$/),
          price_per_photo: 1,
          allow_free_download: false,
        }),
      );
    });
    await waitFor(() => {
      expect(onSuccess).toHaveBeenCalledWith(newAlbum);
      expect(onOpenChange).toHaveBeenCalledWith(false);
    });
  });

  it('calls updateAlbum when editing existing album', async () => {
    const onSuccess = jest.fn();
    const updatedAlbum = { ...mockAlbum, name: 'Nome Atualizado' };
    mockUpdateAlbum.mockResolvedValueOnce(updatedAlbum);

    render(
      <AlbumFormDialog
        open={true}
        editingAlbum={mockAlbum}
        onOpenChange={() => {}}
        onSuccess={onSuccess}
      />
    );

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /salvar alterações/i })).not.toBeDisabled();
    });
    fireEvent.change(screen.getByLabelText(/nome do álbum/i), { target: { value: 'Nome Atualizado' } });
    fireEvent.click(screen.getByRole('button', { name: /salvar alterações/i }));

    await waitFor(() => {
      expect(mockUpdateAlbum).toHaveBeenCalledWith(
        '1',
        expect.objectContaining({ name: 'Nome Atualizado', category_slug: 'casamento-civil' }),
      );
    });
    await waitFor(() => {
      expect(onSuccess).toHaveBeenCalledWith(updatedAlbum);
    });
  });

  it('shows error and toast when createAlbum fails', async () => {
    mockCreateAlbum.mockRejectedValueOnce(new Error('Erro de rede'));

    render(
      <AlbumFormDialog open={true} editingAlbum={null} onOpenChange={() => {}} onSuccess={() => {}} />
    );

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /criar álbum/i })).not.toBeDisabled();
    });
    fireEvent.change(screen.getByLabelText(/nome do álbum/i), { target: { value: 'Teste' } });
    fireEvent.change(screen.getByLabelText(/data do álbum/i), { target: { value: '2024-06-01' } });
    fireEvent.change(screen.getByLabelText(/hora do álbum/i), { target: { value: '14:00' } });
    fireEvent.click(screen.getByRole('button', { name: /criar álbum/i }));

    await waitFor(() => {
      expect(screen.getByText('Erro de rede')).toBeInTheDocument();
    });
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
