import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';

describe('Card Components', () => {
  it('renders card container', () => {
    render(<Card>Card content</Card>);
    expect(screen.getByText('Card content')).toBeInTheDocument();
  });

  it('renders card header with title', () => {
    render(
      <Card>
        <CardHeader>
          <CardTitle>Card Title</CardTitle>
        </CardHeader>
      </Card>
    );

    expect(screen.getByText('Card Title')).toBeInTheDocument();
  });

  it('renders card header with description', () => {
    render(
      <Card>
        <CardHeader>
          <CardDescription>Card description text</CardDescription>
        </CardHeader>
      </Card>
    );

    expect(screen.getByText('Card description text')).toBeInTheDocument();
  });

  it('renders card header with title and description', () => {
    render(
      <Card>
        <CardHeader>
          <CardTitle>Card Title</CardTitle>
          <CardDescription>Card description</CardDescription>
        </CardHeader>
      </Card>
    );

    expect(screen.getByText('Card Title')).toBeInTheDocument();
    expect(screen.getByText('Card description')).toBeInTheDocument();
  });

  it('renders card content', () => {
    render(
      <Card>
        <CardContent>Card content goes here</CardContent>
      </Card>
    );

    expect(screen.getByText('Card content goes here')).toBeInTheDocument();
  });

  it('renders card footer', () => {
    render(
      <Card>
        <CardFooter>
          <button>Cancel</button>
          <button>Submit</button>
        </CardFooter>
      </Card>
    );

    expect(screen.getByRole('button', { name: 'Cancel' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Submit' })).toBeInTheDocument();
  });

  it('renders complete card with all sections', () => {
    render(
      <Card>
        <CardHeader>
          <CardTitle>Complete Card</CardTitle>
          <CardDescription>This is a complete card example</CardDescription>
        </CardHeader>
        <CardContent>
          <p>This is the main content of the card.</p>
        </CardContent>
        <CardFooter>
          <button>Action Button</button>
        </CardFooter>
      </Card>
    );

    expect(screen.getByText('Complete Card')).toBeInTheDocument();
    expect(screen.getByText('This is a complete card example')).toBeInTheDocument();
    expect(screen.getByText('This is the main content of the card.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Action Button' })).toBeInTheDocument();
  });

  it('applies custom className to card', () => {
    render(
      <Card className="custom-card">
        <CardContent>Custom styled card</CardContent>
      </Card>
    );

    const card = screen.getByText('Custom styled card').parentElement;
    expect(card).toHaveClass('custom-card');
  });

  it('applies custom className to card sections', () => {
    render(
      <Card>
        <CardHeader className="custom-header">
          <CardTitle>Custom Header</CardTitle>
        </CardHeader>
        <CardContent className="custom-content">
          Custom content
        </CardContent>
        <CardFooter className="custom-footer">
          Custom footer
        </CardFooter>
      </Card>
    );

    expect(screen.getByText('Custom Header').closest('.custom-header')).toBeInTheDocument();
    expect(screen.getByText('Custom content').closest('.custom-content')).toBeInTheDocument();
    expect(screen.getByText('Custom footer').closest('.custom-footer')).toBeInTheDocument();
  });
});
