import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';

// Componente de exemplo simples para teste
const ExampleComponent = () => {
  return (
    <div>
      <h1>Test Title</h1>
      <button>Click me</button>
    </div>
  );
};

describe('ExampleComponent', () => {
  it('renders title correctly', () => {
    render(<ExampleComponent />);
    expect(screen.getByText('Test Title')).toBeInTheDocument();
  });

  it('renders button correctly', () => {
    render(<ExampleComponent />);
    expect(screen.getByRole('button', { name: 'Click me' })).toBeInTheDocument();
  });
});
