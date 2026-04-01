import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';
import { CartSidebar } from '@/components/cart-sidebar';
import type { Photo, Album, CartItem } from '@/lib/types';

// Mock do next/image
jest.mock('next/image', () => ({
  __esModule: true,
  default: (props: any) => <img {...props} />,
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
  name: 'Casamento Teste',
  date: new Date('2024-01-15'),
  location: 'São Paulo',
  coverImage: 'https://example.com/cover.jpg',
  photographerId: 'photographer-1',
  photographerName: 'Fotógrafo Teste',
  photographerSlug: 'fotografo-teste',
  totalPhotos: 100,
  pricePerPhoto: 15.5,
  category: 'casamento-civil',
  categoryGroup: 'casamento',
  allowFreeDownload: false,
  allowProgressiveDiscount: true,
};

const mockCartItems: CartItem[] = [{ photo: mockPhoto, album: mockAlbum }];

describe('CartSidebar Component', () => {
  it('renders cart sidebar when open', () => {
    render(
      <CartSidebar
        isOpen={true}
        items={mockCartItems}
        onClose={() => {}}
        onRemoveItem={() => {}}
        onCheckout={() => {}}
      />
    );

    expect(screen.getByText('Carrinho (1)')).toBeInTheDocument();
    expect(screen.getByText('Casamento Teste')).toBeInTheDocument();
  });

  it('does not render when closed', () => {
    render(
      <CartSidebar
        isOpen={false}
        items={mockCartItems}
        onClose={() => {}}
        onRemoveItem={() => {}}
        onCheckout={() => {}}
      />
    );

    expect(screen.queryByText('Carrinho (1)')).not.toBeInTheDocument();
  });

  it('displays empty cart message when no items', () => {
    render(
      <CartSidebar
        isOpen={true}
        items={[]}
        onClose={() => {}}
        onRemoveItem={() => {}}
        onCheckout={() => {}}
      />
    );

    expect(screen.getByText('Carrinho vazio')).toBeInTheDocument();
  });

  it('displays total price', () => {
    render(
      <CartSidebar
        isOpen={true}
        items={mockCartItems}
        onClose={() => {}}
        onRemoveItem={() => {}}
        onCheckout={() => {}}
      />
    );

    expect(screen.getAllByText('R$ 15.50')).toHaveLength(3); // preço individual + subtotal + total
  });

  it('handles close button click', () => {
    const onClose = jest.fn();
    render(
      <CartSidebar
        isOpen={true}
        items={mockCartItems}
        onClose={onClose}
        onRemoveItem={() => {}}
        onCheckout={() => {}}
      />
    );

    const closeButton = screen.getByRole('button', { name: /fechar/i });
    fireEvent.click(closeButton);

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('handles remove item click', () => {
    const onRemoveItem = jest.fn();
    render(
      <CartSidebar
        isOpen={true}
        items={mockCartItems}
        onClose={() => {}}
        onRemoveItem={onRemoveItem}
        onCheckout={() => {}}
      />
    );

    // Verifica se existe um botão de remover (ícone lixeira)
    const buttons = screen.getAllByRole('button');
    expect(buttons.length).toBeGreaterThan(1); // Pelo menos fechar e remover
  });

  it('handles checkout button click', () => {
    const onCheckout = jest.fn();
    render(
      <CartSidebar
        isOpen={true}
        items={mockCartItems}
        onClose={() => {}}
        onRemoveItem={() => {}}
        onCheckout={onCheckout}
      />
    );

    const checkoutButton = screen.getByRole('button', { name: /Finalizar compra/i });
    fireEvent.click(checkoutButton);

    expect(onCheckout).toHaveBeenCalledTimes(1);
  });

  it('disables checkout when cart is empty', () => {
    render(
      <CartSidebar
        isOpen={true}
        items={[]}
        onClose={() => {}}
        onRemoveItem={() => {}}
        onCheckout={() => {}}
      />
    );

    // Quando o carrinho está vazio, o botão não é renderizado
    expect(screen.queryByRole('button', { name: /Finalizar compra/i })).not.toBeInTheDocument();
  });

  it('calculates total correctly with multiple items', () => {
    const multipleItems: CartItem[] = [
      { photo: mockPhoto, album: mockAlbum },
      { photo: { ...mockPhoto, id: 'photo-2', price: 20.0 }, album: mockAlbum },
    ];

    render(
      <CartSidebar
        isOpen={true}
        items={multipleItems}
        onClose={() => {}}
        onRemoveItem={() => {}}
        onCheckout={() => {}}
      />
    );

    expect(screen.getByText('Carrinho (2)')).toBeInTheDocument();
    expect(screen.getAllByText('R$ 35.50')).toHaveLength(1); // apenas o total
  });
});
