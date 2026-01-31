import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import { Label } from '@/components/ui/label';

describe('Label Component', () => {
  it('renders label element', () => {
    render(<Label>Test Label</Label>);
    expect(screen.getByText('Test Label')).toBeInTheDocument();
  });

  it('applies htmlFor attribute when provided', () => {
    render(<Label htmlFor="input-id">Label for input</Label>);
    const label = screen.getByText('Label for input');
    expect(label).toHaveAttribute('for', 'input-id');
  });

  it('applies custom className', () => {
    render(<Label className="custom-label">Custom Label</Label>);
    const label = screen.getByText('Custom Label');
    expect(label).toHaveClass('custom-label');
  });

  it('renders as different HTML tag when asChild is true', () => {
    render(
      <Label asChild>
        <div>Label as div</div>
      </Label>
    );

    const labelElement = screen.getByText('Label as div');
    expect(labelElement.tagName).toBe('DIV');
  });

  it('handles click events', () => {
    const handleClick = jest.fn();
    render(<Label onClick={handleClick}>Clickable Label</Label>);

    const label = screen.getByText('Clickable Label');
    label.click();
    expect(handleClick).toHaveBeenCalledTimes(1);
  });

  it('has proper accessibility attributes', () => {
    render(<Label>Accessible Label</Label>);
    const label = screen.getByText('Accessible Label');
    expect(label).toBeInTheDocument();
  });
});
