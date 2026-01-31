import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import { StatsCard } from '@/components/stats-card';
import { Camera, Users, TrendingUp, AlertCircle, Eye, Star } from 'lucide-react';

describe('StatsCard Component', () => {
  it('renders stats card with title and value', () => {
    render(<StatsCard title="Total de Álbuns" value="150" icon={Camera} />);

    expect(screen.getByText('Total de Álbuns')).toBeInTheDocument();
    expect(screen.getByText('150')).toBeInTheDocument();
  });

  it('renders with description', () => {
    render(
      <StatsCard
        title="Vendas do Mês"
        value="R$ 5.000"
        description="15% acima do mês anterior"
        icon={TrendingUp}
      />
    );

    expect(screen.getByText('Vendas do Mês')).toBeInTheDocument();
    expect(screen.getByText('R$ 5.000')).toBeInTheDocument();
    expect(screen.getByText('15% acima do mês anterior')).toBeInTheDocument();
  });

  it('renders with upward trend', () => {
    render(
      <StatsCard
        title="Novos Clientes"
        value="45"
        trend={{ value: 12, isPositive: true }}
        icon={Users}
      />
    );

    expect(screen.getByText('45')).toBeInTheDocument();
    expect(screen.getByText('+12% em relacao ao mes anterior')).toBeInTheDocument();
  });

  it('renders with downward trend', () => {
    render(
      <StatsCard
        title="Taxa de Rejeição"
        value="2.3%"
        trend={{ value: 0.5, isPositive: false }}
        icon={AlertCircle}
      />
    );

    expect(screen.getByText('2.3%')).toBeInTheDocument();
    expect(screen.getByText('0.5% em relacao ao mes anterior')).toBeInTheDocument();
  });

  it('renders different icon types', () => {
    const { rerender } = render(<StatsCard title="Teste Camera" value="1" icon={Camera} />);

    expect(screen.getByText('Teste Camera')).toBeInTheDocument();

    rerender(<StatsCard title="Teste Users" value="2" icon={Users} />);

    expect(screen.getByText('Teste Users')).toBeInTheDocument();
  });

  it('renders with numeric value', () => {
    render(<StatsCard title="Visualizações" value={1500000} icon={Eye} />);

    expect(screen.getByText('1500000')).toBeInTheDocument();
  });

  it('renders with trend icon', () => {
    render(
      <StatsCard title="Destaque" value="999" trend={{ value: 5, isPositive: true }} icon={Star} />
    );

    expect(screen.getByText('Destaque')).toBeInTheDocument();
    expect(screen.getByText('999')).toBeInTheDocument();
    expect(screen.getByText('+5% em relacao ao mes anterior')).toBeInTheDocument();
  });

  it('has proper card structure', () => {
    render(<StatsCard title="Teste Estrutura" value="100" icon={Camera} />);

    const card = screen.getByText('Teste Estrutura').closest('div');
    expect(card).toBeInTheDocument();
  });
});
