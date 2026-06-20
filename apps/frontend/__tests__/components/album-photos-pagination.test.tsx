import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';
import { AlbumPhotosPagination } from '@/components/album-photos-pagination';

describe('AlbumPhotosPagination', () => {
  it('renders nothing when only one page', () => {
    const { container } = render(
      <AlbumPhotosPagination page={1} total={50} pageSize={100} onPageChange={jest.fn()} />
    );
    expect(container).toBeEmptyDOMElement();
  });

  it('shows page info and calls onPageChange', () => {
    const onPageChange = jest.fn();
    render(
      <AlbumPhotosPagination page={2} total={250} pageSize={100} onPageChange={onPageChange} />
    );

    expect(screen.getByText(/Página 2 de 3/i)).toBeInTheDocument();
    expect(screen.getByText(/Exibindo 101–200 de 250 fotos/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Anterior/i }));
    expect(onPageChange).toHaveBeenCalledWith(1);

    fireEvent.click(screen.getByRole('button', { name: /Próxima/i }));
    expect(onPageChange).toHaveBeenCalledWith(3);

    onPageChange.mockClear();
    fireEvent.click(screen.getByRole('button', { name: /Primeira página/i }));
    expect(onPageChange).toHaveBeenCalledWith(1);

    fireEvent.click(screen.getByRole('button', { name: /Última página/i }));
    expect(onPageChange).toHaveBeenCalledWith(3);
  });

  it('disables first and previous on page 1', () => {
    render(
      <AlbumPhotosPagination page={1} total={250} pageSize={100} onPageChange={jest.fn()} />
    );

    expect(screen.getByRole('button', { name: /Primeira página/i })).toBeDisabled();
    expect(screen.getByRole('button', { name: /Anterior/i })).toBeDisabled();
    expect(screen.getByRole('button', { name: /Próxima/i })).toBeEnabled();
    expect(screen.getByRole('button', { name: /Última página/i })).toBeEnabled();
  });

  it('disables next and last on final page', () => {
    render(
      <AlbumPhotosPagination page={3} total={250} pageSize={100} onPageChange={jest.fn()} />
    );

    expect(screen.getByRole('button', { name: /Primeira página/i })).toBeEnabled();
    expect(screen.getByRole('button', { name: /Anterior/i })).toBeEnabled();
    expect(screen.getByRole('button', { name: /Próxima/i })).toBeDisabled();
    expect(screen.getByRole('button', { name: /Última página/i })).toBeDisabled();
  });
});
