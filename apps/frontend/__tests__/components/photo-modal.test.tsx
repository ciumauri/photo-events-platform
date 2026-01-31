import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';
import { PhotoModal } from '@/components/photo-modal';
import type { Photo } from '@/lib/types';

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

describe('PhotoModal Component', () => {
  it('renders modal when open', () => {
    render(<PhotoModal isOpen={true} photo={mockPhoto} onClose={() => {}} />);

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByRole('img')).toHaveAttribute('src', 'https://example.com/original.jpg');
  });

  it('does not render when closed', () => {
    render(<PhotoModal isOpen={false} photo={mockPhoto} onClose={() => {}} />);

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('displays photo price when not purchased', () => {
    render(<PhotoModal isOpen={true} photo={mockPhoto} onClose={() => {}} />);

    expect(screen.getByText('R$ 15.50')).toBeInTheDocument();
  });

  it('shows purchased status when photo is bought', () => {
    const purchasedPhoto = { ...mockPhoto, isPurchased: true };
    render(<PhotoModal isOpen={true} photo={purchasedPhoto} onClose={() => {}} />);

    expect(screen.getByText('Download')).toBeInTheDocument();
    expect(screen.queryByText('R$ 15.50')).not.toBeInTheDocument();
  });

  it('handles close button click', () => {
    const onClose = jest.fn();
    render(<PhotoModal isOpen={true} photo={mockPhoto} onClose={onClose} />);

    const closeButton = screen.getByRole('button', { name: /fechar/i });
    fireEvent.click(closeButton);

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('handles escape key press', () => {
    const onClose = jest.fn();
    render(<PhotoModal isOpen={true} photo={mockPhoto} onClose={onClose} />);

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('shows download button for purchased photos', () => {
    const purchasedPhoto = { ...mockPhoto, isPurchased: true };
    render(<PhotoModal isOpen={true} photo={purchasedPhoto} onClose={() => {}} />);

    expect(screen.getByRole('button', { name: /download/i })).toBeInTheDocument();
  });

  it('shows add to cart button for unpurchased photos', () => {
    const onAddToCart = jest.fn();
    render(
      <PhotoModal isOpen={true} photo={mockPhoto} onClose={() => {}} onAddToCart={onAddToCart} />
    );

    const addToCartButton = screen.getByRole('button', { name: /adicionar ao carrinho/i });
    fireEvent.click(addToCartButton);

    expect(onAddToCart).toHaveBeenCalledWith(mockPhoto);
  });

  it('prevents event propagation on modal content click', () => {
    const onClose = jest.fn();
    render(<PhotoModal isOpen={true} photo={mockPhoto} onClose={onClose} />);

    const modalContent = screen.getByRole('img').closest('div');
    if (modalContent) {
      fireEvent.click(modalContent);
      expect(onClose).not.toHaveBeenCalled();
    }
  });

  it('displays photo actions', () => {
    render(<PhotoModal isOpen={true} photo={mockPhoto} onClose={() => {}} />);

    expect(screen.getByRole('button', { name: /fechar/i })).toBeInTheDocument();
  });
});
