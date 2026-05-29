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

  it('usa placeholder quando thumbnail é s3://', () => {
    const s3Photo: Photo = {
      ...mockPhoto,
      thumbnailUrl: 's3://bucket/key.jpg',
    };
    render(<PhotoCard photo={s3Photo} />);
    expect(screen.getByRole('img')).toHaveAttribute('src', '/placeholder.svg');
  });

  it('em erro da imagem tenta originalUrl e depois placeholder', () => {
    const photo: Photo = {
      ...mockPhoto,
      thumbnailUrl: 'https://example.com/broken-thumb.jpg',
      originalUrl: 'https://example.com/fallback.jpg',
    };
    render(<PhotoCard photo={photo} />);
    const img = screen.getByRole('img');
    expect(img).toHaveAttribute('src', 'https://example.com/broken-thumb.jpg');

    fireEvent.error(img);
    expect(img).toHaveAttribute('src', 'https://example.com/fallback.jpg');

    fireEvent.error(img);
    expect(img).toHaveAttribute('src', '/placeholder.svg');
  });

  it('em erro sem originalUrl vai direto ao placeholder', () => {
    const photo: Photo = {
      id: mockPhoto.id,
      albumId: mockPhoto.albumId,
      thumbnailUrl: 'https://example.com/broken.jpg',
      price: mockPhoto.price,
      isPurchased: false,
    };
    render(<PhotoCard photo={photo} />);
    const img = screen.getByRole('img');
    fireEvent.error(img);
    expect(img).toHaveAttribute('src', '/placeholder.svg');
  });

  it('handleSelect chama onToggleSelection quando definido', () => {
    const onToggleSelection = jest.fn();
    render(
      <PhotoCard photo={mockPhoto} onToggleSelection={onToggleSelection} />,
    );
    fireEvent.click(screen.getByTestId('photo-card-select'));
    expect(onToggleSelection).toHaveBeenCalledWith('photo-1');
  });

  it('handleSelect chama onDeselect quando já selecionada', () => {
    const onDeselect = jest.fn();
    render(
      <PhotoCard photo={mockPhoto} isSelected onDeselect={onDeselect} />,
    );
    fireEvent.click(screen.getByTestId('photo-card-select'));
    expect(onDeselect).toHaveBeenCalledWith('photo-1');
  });

  it('handleSelect chama onSelect quando não selecionada', () => {
    const onSelect = jest.fn();
    render(<PhotoCard photo={mockPhoto} onSelect={onSelect} />);
    fireEvent.click(screen.getByTestId('photo-card-select'));
    expect(onSelect).toHaveBeenCalledWith(mockPhoto);
  });

  it('clique na área de seleção não abre a prévia', () => {
    const onView = jest.fn();
    const onToggleSelection = jest.fn();
    render(
      <PhotoCard
        photo={mockPhoto}
        onView={onView}
        onToggleSelection={onToggleSelection}
      />,
    );
    fireEvent.click(screen.getByTestId('photo-card-select'));
    expect(onToggleSelection).toHaveBeenCalledWith('photo-1');
    expect(onView).not.toHaveBeenCalled();
  });

  it('botão Eye no overlay do dono chama onView', () => {
    const onView = jest.fn();
    render(<PhotoCard photo={mockPhoto} isOwner onView={onView} onDelete={jest.fn()} />);
    fireEvent.mouseEnter(screen.getByRole('img'));
    const buttons = screen.getAllByRole('button');
    fireEvent.click(buttons[0]);
    expect(onView).toHaveBeenCalledWith(mockPhoto);
  });

  it('sem thumbnailUrl usa placeholder inicial', () => {
    const photo: Photo = { ...mockPhoto, thumbnailUrl: '' };
    render(<PhotoCard photo={photo} />);
    expect(screen.getByRole('img')).toHaveAttribute('src', '/placeholder.svg');
  });

  it('overlay do dono visível com showActions sem depender só do hover', () => {
    render(
      <PhotoCard photo={mockPhoto} isOwner showActions onView={jest.fn()} onDelete={jest.fn()} />,
    );
    expect(screen.getAllByRole('button').length).toBeGreaterThanOrEqual(2);
  });

  it('checkbox no carrinho: selecionada e não selecionada', () => {
    const { rerender } = render(
      <PhotoCard photo={mockPhoto} isInCart isSelected={false} onToggleSelection={jest.fn()} />,
    );
    let box = screen.getByTestId('photo-card-select').querySelector('span');
    expect(box?.className).toMatch(/border-border/);

    rerender(
      <PhotoCard photo={mockPhoto} isInCart isSelected onToggleSelection={jest.fn()} />,
    );
    box = screen.getByTestId('photo-card-select').querySelector('span');
    expect(box?.className).toMatch(/bg-brand/);
  });

  it('previne menu de contexto e arrastar na imagem', () => {
    const { container } = render(<PhotoCard photo={mockPhoto} />);
    const img = screen.getByRole('img');
    const ctx = fireEvent.contextMenu(img);
    expect(ctx).toBe(false);
    const drag = fireEvent.dragStart(img);
    expect(drag).toBe(false);
    const outer = container.firstElementChild;
    if (outer) expect(fireEvent.contextMenu(outer)).toBe(false);
  });
});
