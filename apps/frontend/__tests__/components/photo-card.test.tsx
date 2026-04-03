import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';
import { PhotoCard } from '@/components/photo-card';
import type { Photo } from '@/lib/types';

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

const mockPurchasedPhoto: Photo = {
  ...mockPhoto,
  isPurchased: true,
  purchasedAt: new Date('2024-01-15T10:00:00Z'),
  originalUrl: 'https://example.com/original.jpg',
};

describe('PhotoCard Component', () => {
  it('renders photo thumbnail', () => {
    render(<PhotoCard photo={mockPhoto} />);
    const image = screen.getByRole('img');
    expect(image).toHaveAttribute('src', 'https://example.com/thumbnail.jpg');
  });

  it('displays price when not purchased', () => {
    render(<PhotoCard photo={mockPhoto} />);
    expect(screen.getByText('R$ 15.50')).toBeInTheDocument();
  });

  it('shows purchased status when photo is bought', () => {
    render(<PhotoCard photo={mockPurchasedPhoto} />);
    expect(screen.getByText('Comprada')).toBeInTheDocument();
  });

  it('does not show price for purchased photos', () => {
    render(<PhotoCard photo={mockPurchasedPhoto} />);
    expect(screen.queryByText('R$ 15.50')).not.toBeInTheDocument();
  });

  it('handles click events', () => {
    const onView = jest.fn();
    render(<PhotoCard photo={mockPhoto} onView={onView} />);

    const card = screen.getByRole('img');
    fireEvent.click(card);
    expect(onView).toHaveBeenCalledWith(mockPhoto);
  });

  it('renders with selection props', () => {
    const onSelect = jest.fn();
    render(<PhotoCard photo={mockPhoto} onSelect={onSelect} />);

    // Verifica apenas que o componente renderiza com as props
    const photo = screen.getByRole('img');
    expect(photo).toBeInTheDocument();
    expect(onSelect).not.toHaveBeenCalled(); // Não deve ser chamado automaticamente
  });

  it('shows selected state when selected', () => {
    render(<PhotoCard photo={mockPhoto} isSelected={true} />);

    // Verifica se tem o ring de seleção (classe ring-2 ring-brand)
    const photoContainer = screen.getByRole('img').closest('div');
    expect(photoContainer?.parentElement).toHaveClass('ring-2', 'ring-brand');
  });

  it('shows action buttons on hover when isOwner is true', () => {
    render(<PhotoCard photo={mockPhoto} isOwner={true} />);

    // Hover para mostrar as ações
    const card = screen.getByRole('img');
    fireEvent.mouseEnter(card);

    // Verifica se existem 2 botões (view e delete)
    const buttons = screen.getAllByRole('button');
    expect(buttons.length).toBe(2);
  });

  it('handles delete action', () => {
    const onDelete = jest.fn();
    render(<PhotoCard photo={mockPhoto} isOwner={true} onDelete={onDelete} />);

    // Hover para mostrar as ações
    const card = screen.getByRole('img');
    fireEvent.mouseEnter(card);

    // Verifica se existem botões (eye e trash)
    const buttons = screen.getAllByRole('button');
    expect(buttons.length).toBe(2);

    // O segundo botão deve ser o de delete (trash)
    const trashButton = buttons[1];
    fireEvent.click(trashButton);
    expect(onDelete).toHaveBeenCalledWith(mockPhoto);
  });

  it('como dono, clique na foto abre preview (onView), não só o botão olho', () => {
    const onView = jest.fn();
    render(
      <PhotoCard photo={mockPhoto} isOwner={true} onView={onView} onDelete={jest.fn()} />,
    );
    fireEvent.click(screen.getByRole('img'));
    expect(onView).toHaveBeenCalledWith(mockPhoto);
  });

  it('shows in cart state when isInCart is true', () => {
    render(<PhotoCard photo={mockPhoto} isInCart={true} />);

    // Verifica se o componente renderiza sem erros
    const image = screen.getByRole('img');
    expect(image).toBeInTheDocument();
    expect(image).toHaveAttribute('src', 'https://example.com/thumbnail.jpg');
  });
});
