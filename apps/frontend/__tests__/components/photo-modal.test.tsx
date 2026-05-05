import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import { PhotoModal } from '@/components/photo-modal';
import { CartProvider } from '@/lib/contexts/cart-context';
import type { Photo, Album } from '@/lib/types';
import { toast } from '@/lib/utils/toast';

function renderWithCart(ui: React.ReactElement) {
  return render(ui, { wrapper: ({ children }) => <CartProvider>{children}</CartProvider> });
}

// Mock download photo API
const mockDownloadPhoto = jest.fn();
jest.mock('@/lib/api/photos', () => ({
  downloadPhoto: (...args: unknown[]) => mockDownloadPhoto(...args),
}));

// Mock toast
jest.mock('@/lib/utils/toast', () => ({
  toast: { success: jest.fn(), error: jest.fn() },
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

const mockPhoto: Photo = {
  id: 'photo-1',
  albumId: 'album-1',
  thumbnailUrl: 'https://example.com/thumbnail.jpg',
  originalUrl: 'https://example.com/original.jpg',
  price: 15.5,
  isPurchased: false,
};

const mockAlbum: Album = {
  id: 'album-1',
  name: 'Álbum Teste',
  date: new Date(),
  location: '',
  coverImage: '',
  photographerId: '',
  photographerName: '',
  photographerSlug: '',
  totalPhotos: 10,
  pricePerPhoto: 15.5,
  category: 'festas',
  categoryGroup: 'festas',
  allowFreeDownload: false,
};

describe('PhotoModal Component', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockDownloadPhoto.mockResolvedValue(undefined);
  });

  it('renders modal when open', () => {
    renderWithCart(<PhotoModal isOpen={true} photo={mockPhoto} onClose={() => {}} />);

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByRole('img')).toHaveAttribute('src', 'https://example.com/original.jpg');
  });

  it('does not render when closed', () => {
    renderWithCart(<PhotoModal isOpen={false} photo={mockPhoto} onClose={() => {}} />);

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('displays photo price when not purchased', () => {
    renderWithCart(<PhotoModal isOpen={true} photo={mockPhoto} onClose={() => {}} />);

    expect(screen.getByText('R$ 15.50')).toBeInTheDocument();
  });

  it('shows purchased status when photo is bought', () => {
    const purchasedPhoto = { ...mockPhoto, isPurchased: true };
    renderWithCart(<PhotoModal isOpen={true} photo={purchasedPhoto} onClose={() => {}} />);

    expect(screen.getByText('Download')).toBeInTheDocument();
    expect(screen.queryByText('R$ 15.50')).not.toBeInTheDocument();
  });

  it('handles close button click', () => {
    const onClose = jest.fn();
    renderWithCart(<PhotoModal isOpen={true} photo={mockPhoto} onClose={onClose} />);

    const closeButton = screen.getByRole('button', { name: /fechar/i });
    fireEvent.click(closeButton);

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('handles escape key press', () => {
    const onClose = jest.fn();
    renderWithCart(<PhotoModal isOpen={true} photo={mockPhoto} onClose={onClose} />);

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('shows download button for purchased photos', () => {
    const purchasedPhoto = { ...mockPhoto, isPurchased: true };
    renderWithCart(<PhotoModal isOpen={true} photo={purchasedPhoto} onClose={() => {}} />);

    expect(screen.getByRole('button', { name: /download/i })).toBeInTheDocument();
  });

  it('calls downloadPhoto when Download button is clicked', async () => {
    const purchasedPhoto = { ...mockPhoto, isPurchased: true };
    renderWithCart(<PhotoModal isOpen={true} photo={purchasedPhoto} onClose={() => {}} />);

    fireEvent.click(screen.getByRole('button', { name: /download/i }));

    await waitFor(() => expect(mockDownloadPhoto).toHaveBeenCalledWith('photo-1'));
  });

  it('shows add to cart button for unpurchased photos', () => {
    const onAddToCart = jest.fn();
    renderWithCart(
      <PhotoModal isOpen={true} photo={mockPhoto} onClose={() => {}} onAddToCart={onAddToCart} />
    );

    const addToCartButton = screen.getByRole('button', { name: /adicionar ao carrinho/i });
    fireEvent.click(addToCartButton);

    expect(onAddToCart).toHaveBeenCalledWith(mockPhoto);
  });

  it('prevents event propagation on modal content click', () => {
    const onClose = jest.fn();
    renderWithCart(<PhotoModal isOpen={true} photo={mockPhoto} onClose={onClose} />);

    const modalContent = screen.getByRole('img').closest('div');
    if (modalContent) {
      fireEvent.click(modalContent);
      expect(onClose).not.toHaveBeenCalled();
    }
  });

  it('displays photo actions', () => {
    renderWithCart(<PhotoModal isOpen={true} photo={mockPhoto} onClose={() => {}} />);

    expect(screen.getByRole('button', { name: /fechar/i })).toBeInTheDocument();
  });

  it('calls toast.error when download fails', async () => {
    mockDownloadPhoto.mockRejectedValueOnce(new Error('Erro de rede'));
    const purchasedPhoto = { ...mockPhoto, isPurchased: true };
    renderWithCart(<PhotoModal isOpen={true} photo={purchasedPhoto} onClose={() => {}} />);

    fireEvent.click(screen.getByRole('button', { name: /download/i }));

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith('Erro ao fazer download', expect.any(Object));
    });
  });

  it('shows Download when album allows free download', () => {
    const albumFree = { ...mockAlbum, allowFreeDownload: true };
    renderWithCart(
      <PhotoModal
        isOpen={true}
        photo={mockPhoto}
        onClose={() => {}}
        album={albumFree}
      />
    );
    expect(screen.getByRole('button', { name: /download/i })).toBeInTheDocument();
  });

  it('shows Download when album pricePerPhoto is 0', () => {
    const albumZero = { ...mockAlbum, pricePerPhoto: 0 };
    renderWithCart(
      <PhotoModal
        isOpen={true}
        photo={{ ...mockPhoto, price: 0 }}
        onClose={() => {}}
        album={albumZero}
      />
    );
    expect(screen.getByRole('button', { name: /download/i })).toBeInTheDocument();
  });

  it('shows isPurchasedView as Comprada and Download', () => {
    renderWithCart(
      <PhotoModal
        isOpen={true}
        photo={mockPhoto}
        onClose={() => {}}
        isPurchasedView={true}
      />
    );
    expect(screen.getByText('Comprada')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /download/i })).toBeInTheDocument();
  });

  it('shows Remover do Carrinho when isInCart and calls onRemoveFromCart', () => {
    const onRemoveFromCart = jest.fn();
    renderWithCart(
      <PhotoModal
        isOpen={true}
        photo={mockPhoto}
        onClose={() => {}}
        onRemoveFromCart={onRemoveFromCart}
        isInCart={true}
      />
    );
    const btn = screen.getByRole('button', { name: /remover do carrinho/i });
    fireEvent.click(btn);
    expect(onRemoveFromCart).toHaveBeenCalledWith('photo-1');
  });

  it('shows owner badge and Selecionar Fotos when isOwner', () => {
    renderWithCart(
      <PhotoModal
        isOpen={true}
        photo={mockPhoto}
        onClose={() => {}}
        isOwner={true}
      />
    );
    expect(screen.getByText('Sua foto')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /selecionar fotos/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /deletar foto/i })).toBeInTheDocument();
  });

  it('calls onDelete when owner clicks Deletar Foto', () => {
    const onDelete = jest.fn();
    renderWithCart(
      <PhotoModal
        isOpen={true}
        photo={mockPhoto}
        onClose={() => {}}
        isOwner={true}
        onDelete={onDelete}
      />
    );
    fireEvent.click(screen.getByRole('button', { name: /deletar foto/i }));
    expect(onDelete).toHaveBeenCalledWith(mockPhoto);
  });

  it('enters multiSelect mode and shows selection count', () => {
    const { container } = renderWithCart(
      <PhotoModal
        isOpen={true}
        photo={mockPhoto}
        onClose={() => {}}
        isOwner={true}
      />
    );
    fireEvent.click(screen.getByRole('button', { name: /selecionar fotos/i }));
    expect(screen.getByRole('button', { name: /cancelar/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /excluir selecionadas/i })).toBeInTheDocument();
    const checkbox = screen.getByTestId('photo-modal-multiselect-checkbox');
    fireEvent.click(checkbox);
    expect(screen.getByText(/1 foto selecionada/)).toBeInTheDocument();
  });

  it('calls onDeleteMultiple when owner excludes selected in multiSelect', () => {
    const onDeleteMultiple = jest.fn();
    renderWithCart(
      <PhotoModal
        isOpen={true}
        photo={mockPhoto}
        onClose={() => {}}
        isOwner={true}
        onDeleteMultiple={onDeleteMultiple}
      />
    );
    fireEvent.click(screen.getByRole('button', { name: /selecionar fotos/i }));
    const checkbox = screen.getByTestId('photo-modal-multiselect-checkbox');
    fireEvent.click(checkbox);
    const deleteBtn = screen.getByRole('button', { name: /excluir selecionadas/i });
    fireEvent.click(deleteBtn);
    expect(onDeleteMultiple).toHaveBeenCalledWith(['photo-1']);
  });

  it('cancels multiSelect and clears selection', () => {
    renderWithCart(
      <PhotoModal
        isOpen={true}
        photo={mockPhoto}
        onClose={() => {}}
        isOwner={true}
      />
    );
    fireEvent.click(screen.getByRole('button', { name: /selecionar fotos/i }));
    fireEvent.click(screen.getByRole('button', { name: /cancelar/i }));
    expect(screen.queryByRole('button', { name: /excluir selecionadas/i })).not.toBeInTheDocument();
  });

  it('calls onImproveWithAI when owner with hasAiAccess clicks Melhorar com IA', () => {
    const onImproveWithAI = jest.fn();
    renderWithCart(
      <PhotoModal
        isOpen={true}
        photo={mockPhoto}
        onClose={() => {}}
        isOwner={true}
        hasAiAccess={true}
        onImproveWithAI={onImproveWithAI}
      />
    );
    const btn = screen.getByRole('button', { name: /melhorar com ia/i });
    fireEvent.click(btn);
    expect(onImproveWithAI).toHaveBeenCalledWith(mockPhoto);
  });

  it('does not show Melhorar com IA when not owner', () => {
    renderWithCart(
      <PhotoModal
        isOpen={true}
        photo={mockPhoto}
        onClose={() => {}}
        hasAiAccess={true}
        onImproveWithAI={jest.fn()}
      />
    );
    expect(screen.queryByRole('button', { name: /melhorar com ia/i })).not.toBeInTheDocument();
  });

  it('mostra partilhar na barra superior quando canDownload', () => {
    const albumFree = { ...mockAlbum, allowFreeDownload: true };
    renderWithCart(
      <PhotoModal
        isOpen={true}
        photo={mockPhoto}
        onClose={() => {}}
        album={albumFree}
      />
    );
    expect(screen.getByRole('button', { name: /partilhar foto ou link/i })).toBeInTheDocument();
  });

  it('abre painel Compartilhar com link e Copiar link', async () => {
    const shareUrl = 'https://example.com/album/abc';
    renderWithCart(
      <PhotoModal
        isOpen={true}
        photo={mockPhoto}
        onClose={() => {}}
        album={mockAlbum}
        sharePageUrl={shareUrl}
      />
    );
    fireEvent.click(screen.getByRole('button', { name: /partilhar foto ou link/i }));
    expect(screen.getByRole('heading', { name: /^compartilhar$/i })).toBeInTheDocument();
    const urlField = screen.getByRole('textbox', { name: /url para partilhar/i });
    expect(urlField).toHaveValue(shareUrl);
    const writeText = jest.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });
    fireEvent.click(screen.getByRole('button', { name: /^copiar link$/i }));
    await waitFor(() => {
      expect(writeText).toHaveBeenCalledWith(shareUrl);
      expect(toast.success).toHaveBeenCalled();
    });
  });

  it('fecha o painel Compartilhar com o segundo botão Fechar', () => {
    renderWithCart(
      <PhotoModal isOpen={true} photo={mockPhoto} onClose={() => {}} sharePageUrl="https://x.test/a" />
    );
    fireEvent.click(screen.getByRole('button', { name: /partilhar foto ou link/i }));
    const closeShareButtons = screen.getAllByRole('button', { name: /^fechar$/i });
    fireEvent.click(closeShareButtons[closeShareButtons.length - 1]);
    expect(screen.queryByRole('heading', { name: /^compartilhar$/i })).not.toBeInTheDocument();
  });
});
