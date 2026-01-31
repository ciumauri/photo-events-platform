# Guia de Testes Frontend

Este documento explica como executar e escrever testes para o frontend do projeto.

## 📋 Sumário

- [Instalação](#instalação)
- [Executando Testes](#executando-testes)
- [Estrutura dos Testes](#estrutura-dos-testes)
- [Componentes Testados](#componentes-testados)
- [Escrevendo Novos Testes](#escrevendo-novos-testes)
- [Boas Práticas](#boas-práticas)

## 🚀 Instalação

As dependências de teste já estão instaladas, mas caso precise reinstalar:

```bash
pnpm add -D jest jest-environment-jsdom @testing-library/react @testing-library/jest-dom @testing-library/user-event ts-jest @types/jest ts-node identity-obj-proxy
```

## 🏃‍♂️ Executando Testes

### Executar todos os testes
```bash
pnpm test
```

### Executar em modo watch (reexecuta automaticamente)
```bash
pnpm test:watch
```

### Gerar relatório de cobertura
```bash
pnpm test:coverage
```

### Executar testes específicos
```bash
# Testar um arquivo específico
pnpm test __tests__/components/ui/button.test.tsx

# Testar por padrão
pnpm test --testNamePattern="Button"
```

## 📁 Estrutura dos Testes

```
__tests__/
├── components/
│   ├── ui/              # Testes de componentes UI
│   │   ├── button.test.tsx
│   │   ├── card.test.tsx
│   │   ├── dialog.test.tsx
│   │   ├── input.test.tsx
│   │   ├── label.test.tsx
│   │   ├── select.test.tsx
│   │   └── switch.test.tsx
│   └── [outros componentes]
├── lib/                 # Testes de utilitários
│   ├── utils.test.ts
│   └── album-categories.test.ts
└── example.test.tsx     # Teste de exemplo
```

## 🧩 Componentes Testados

### UI Components
- **Button** - Testa renderização, cliques, variantes e estados
- **Card** - Testa todas as seções (header, content, footer)
- **Dialog** - Testa abertura/fechamento e conteúdo
- **Input** - Testa input, mudanças de valor e estados
- **Label** - Testa associação com inputs e acessibilidade
- **Select** - Testa seleção de opções e callbacks
- **Switch** - Testa toggle e estados

### Utilitários
- **utils** - Testa função `cn` de merge de classes
- **album-categories** - Testa categorias e função `getCategoryLabel`

## ✍️ Escrevendo Novos Testes

### Template para Componentes React

```typescript
import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';
import { SeuComponent } from '@/components/seu-component';

describe('SeuComponent', () => {
  it('renders correctly', () => {
    render(<SeuComponent />);
    expect(screen.getByText('texto esperado')).toBeInTheDocument();
  });

  it('handles user interactions', () => {
    const handleClick = jest.fn();
    render(<SeuComponent onClick={handleClick} />);
    
    fireEvent.click(screen.getByRole('button'));
    expect(handleClick).toHaveBeenCalledTimes(1);
  });
});
```

### Template para Utilitários

```typescript
import { suaFuncao } from '@/lib/seu-modulo';

describe('suaFuncao', () => {
  it('returns expected result', () => {
    const result = suaFuncao('input');
    expect(result).toBe('expected output');
  });

  it('handles edge cases', () => {
    expect(suaFuncao('')).toBe('default');
    expect(suaFuncao(null as any)).toBe('default');
  });
});
```

## 📝 Boas Práticas

### 1. **Testes Descritivos**
- Use `describe` para agrupar testes relacionados
- Use `it` com descrições claras do que está sendo testado
- Descreva o comportamento esperado, não a implementação

### 2. **Seletores de Elementos**
- Prefira `getByRole` para acessibilidade
- Use `getByText` para conteúdo textual
- Evite seletores CSS quando possível

### 3. **Mocks**
- Mock dependências externas (APIs, router, etc.)
- Use `jest.mock()` no topo do arquivo
- Mock componentes complexos que não estão sendo testados

### 4. **Testes Isolados**
- Cada teste deve ser independente
- Use `beforeEach` para setup comum
- Limpe mocks após cada teste se necessário

### 5. **Cobertura**
- Foque em testar comportamento crítico
- Não se preocupe com 100% de cobertura
- Teste casos de uso reais dos usuários

## 🔧 Configuração

### jest.config.ts
Configuração principal do Jest com suporte TypeScript e mapeamento de paths.

### jest.setup.ts
Setup global com mocks para:
- `fetch` global
- `sessionStorage`
- `window.matchMedia`
- `IntersectionObserver`
- `ResizeObserver`

## 📊 Cobertura Atual

A cobertura de testes atual é de aproximadamente **79%** com foco em:
- Componentes UI essenciais
- Utilitários críticos
- Funções de negócio

## 🚨 Erros Comuns

### 1. "act() warnings"
Adicione `await` para operações assíncronas:
```typescript
await user.click(button);
```

### 2. Mocks faltando
Adicione mocks para dependências:
```typescript
jest.mock('next/image', () => ({
  __esModule: true,
  default: (props: any) => <img {...props} />,
}));
```

### 3. Tipos incorretos
Verifique se os mocks correspondem às interfaces reais dos componentes.

## 🎯 Próximos Passos

1. Adicionar testes para componentes de negócio (PhotoCard, AlbumCard)
2. Criar testes de integração para fluxos críticos
3. Adicionar testes E2E com Playwright ou Cypress
4. Configurar CI/CD para executar testes automaticamente
