import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';
import { ConfirmDialog } from '@/components/confirm-dialog';

describe('ConfirmDialog Component', () => {
  const defaultProps = {
    open: true,
    onOpenChange: jest.fn(),
    title: 'Confirmar Ação',
    description: 'Tem certeza que deseja continuar?',
    onConfirm: jest.fn(),
  };

  it('renders dialog when open', () => {
    render(<ConfirmDialog {...defaultProps} />);

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText('Confirmar Ação')).toBeInTheDocument();
    expect(screen.getByText('Tem certeza que deseja continuar?')).toBeInTheDocument();
  });

  it('does not render when closed', () => {
    render(<ConfirmDialog {...defaultProps} open={false} />);

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('renders confirm and cancel buttons', () => {
    render(<ConfirmDialog {...defaultProps} />);

    expect(screen.getByRole('button', { name: /confirmar/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /cancelar/i })).toBeInTheDocument();
  });

  it('handles confirm button click', () => {
    const onConfirm = jest.fn();
    render(<ConfirmDialog {...defaultProps} onConfirm={onConfirm} />);

    const confirmButton = screen.getByRole('button', { name: /confirmar/i });
    fireEvent.click(confirmButton);

    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('handles cancel button click', () => {
    const onOpenChange = jest.fn();
    render(<ConfirmDialog {...defaultProps} onOpenChange={onOpenChange} />);

    const cancelButton = screen.getByRole('button', { name: /cancelar/i });
    fireEvent.click(cancelButton);

    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('uses custom button labels', () => {
    render(<ConfirmDialog {...defaultProps} confirmText="Sim" cancelText="Não" />);

    expect(screen.getByRole('button', { name: 'Sim' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Não' })).toBeInTheDocument();
  });

  it('shows destructive variant for dangerous actions', () => {
    render(<ConfirmDialog {...defaultProps} variant="destructive" />);

    const confirmButton = screen.getByRole('button', { name: /confirmar/i });
    expect(confirmButton).toHaveClass('bg-destructive');
  });

  it('renders custom description', () => {
    render(<ConfirmDialog {...defaultProps} description="Esta ação não pode ser desfeita." />);

    expect(screen.getByText('Esta ação não pode ser desfeita.')).toBeInTheDocument();
  });

  it('prevents event propagation on dialog content click', () => {
    const onOpenChange = jest.fn();
    render(<ConfirmDialog {...defaultProps} onOpenChange={onOpenChange} />);

    const dialogContent = screen.getByText('Confirmar Ação').closest('div');
    if (dialogContent) {
      fireEvent.click(dialogContent);
      expect(onOpenChange).not.toHaveBeenCalled();
    }
  });
});
