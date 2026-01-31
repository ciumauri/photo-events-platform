import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';
import { Switch } from '@/components/ui/switch';

describe('Switch Component', () => {
  it('renders switch element', () => {
    render(<Switch />);
    expect(screen.getByRole('switch')).toBeInTheDocument();
  });

  it('can be checked by default', () => {
    render(<Switch checked={true} />);
    const switchElement = screen.getByRole('switch');
    expect(switchElement).toBeChecked();
  });

  it('can be unchecked by default', () => {
    render(<Switch checked={false} />);
    const switchElement = screen.getByRole('switch');
    expect(switchElement).not.toBeChecked();
  });

  it('handles click events', () => {
    const handleClick = jest.fn();
    render(<Switch onClick={handleClick} />);
    
    const switchElement = screen.getByRole('switch');
    fireEvent.click(switchElement);
    expect(handleClick).toHaveBeenCalledTimes(1);
  });

  it('handles checked state changes', () => {
    const handleCheckedChange = jest.fn();
    render(<Switch onCheckedChange={handleCheckedChange} />);
    
    const switchElement = screen.getByRole('switch');
    fireEvent.click(switchElement);
    expect(handleCheckedChange).toHaveBeenCalledWith(true);
  });

  it('can be disabled', () => {
    render(<Switch disabled />);
    const switchElement = screen.getByRole('switch');
    expect(switchElement).toBeDisabled();
  });

  it('does not trigger change when disabled', () => {
    const handleCheckedChange = jest.fn();
    render(<Switch disabled onCheckedChange={handleCheckedChange} />);
    
    const switchElement = screen.getByRole('switch');
    fireEvent.click(switchElement);
    expect(handleCheckedChange).not.toHaveBeenCalled();
  });

  it('applies custom className', () => {
    render(<Switch className="custom-switch" />);
    const switchElement = screen.getByRole('switch');
    expect(switchElement).toHaveClass('custom-switch');
  });

  it('supports controlled mode', () => {
    const { rerender } = render(<Switch checked={false} />);
    let switchElement = screen.getByRole('switch');
    expect(switchElement).not.toBeChecked();

    rerender(<Switch checked={true} />);
    switchElement = screen.getByRole('switch');
    expect(switchElement).toBeChecked();
  });

  it('has proper accessibility attributes', () => {
    render(<Switch />);
    const switchElement = screen.getByRole('switch');
    expect(switchElement).toHaveAttribute('type', 'button');
    expect(switchElement).toHaveAttribute('role', 'switch');
  });
});
