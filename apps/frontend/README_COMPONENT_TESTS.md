# Testes dos Componentes de Negócio

Este documento descreve os testes criados para os componentes de negócio do projeto RegistraAE.

## Componentes Testados

### 1. AlbumCard (`album-card.test.tsx`)
- **Descrição**: Componente que exibe informações de um álbum de fotos
- **Testes**:
  - Renderização correta das informações do álbum
  - Exibição do preço por foto
  - Exibição do slug do fotógrafo
  - Exibição da categoria
  - Contagem de fotos
  - Renderização da imagem de capa
  - Manipulação de cliques
  - Formatação de data

### 2. PhotoCard (`photo-card.test.tsx`)
- **Descrição**: Componente que exibe uma foto individual
- **Testes**:
  - Renderização do thumbnail
  - Exibição do preço quando não comprada
  - Status de comprada
  - Manipulação de cliques
  - Toggle de seleção
  - Estado selecionado
  - Ações do dono (view/delete)
  - Estado no carrinho

### 3. CartSidebar (`cart-sidebar.test.tsx`)
- **Descrição**: Sidebar do carrinho de compras
- **Testes**:
  - Renderização quando aberto
  - Não renderização quando fechado
  - Mensagem de carrinho vazio
  - Exibição do preço total
  - Botão de fechar
  - Botões de remover itens
  - Botão de checkout
  - Cálculo de totais com múltiplos itens

### 4. Header (`header.test.tsx`)
- **Descrição**: Cabeçalho principal do site
- **Testes**:
  - Renderização do logo e navegação
  - Links de navegação
  - Botão de login quando não logado
  - Menu mobile
  - Busca
  - Badge do carrinho

### 5. BottomNav (`bottom-nav.test.tsx`)
- **Descrição**: Navegação inferior para mobile
- **Testes**:
  - Renderização dos itens de navegação
  - Navegação para fotógrafos
  - Badge do carrinho
  - Estado ativo
  - Cliques no carrinho
  - Ícones de navegação
  - Visibilidade em mobile

## Como Executar os Testes

```bash
# Executar todos os testes dos componentes
pnpm test --testPathPatterns="components"

# Executar um componente específico
pnpm test album-card.test.tsx

# Executar com coverage
pnpm test --testPathPatterns="components" --coverage
```

## Estrutura dos Arquivos

```
__tests__/
└── components/
    ├── album-card.test.tsx
    ├── photo-card.test.tsx
    ├── cart-sidebar.test.tsx
    ├── header.test.tsx
    ├── bottom-nav.test.tsx
    └── ui/  # Componentes da biblioteca UI
```

## Boas Práticas Utilizadas

1. **Mocks**: Utilização de mocks para dependências externas (Next.js, contextos)
2. **Tipagem**: Uso de TypeScript para garantir type safety
3. **Testes Isolados**: Cada teste é independente e limpo
4. **Cobertura**: Testes cobrem os principais casos de uso
5. **Nomenclatura**: Nomes descritivos para os testes

## Melhorias Futuras

- [ ] Adicionar testes de acessibilidade
- [ ] Testar estados de loading
- [ ] Adicionar testes de integração
- [ ] Testar casos de erro
- [ ] Adicionar testes visuais (snapshots)

## Coverage Atual

- **AlbumCard**: 97.34%
- **PhotoCard**: 83.68%
- **CartSidebar**: 100%
- **Header**: 35.88%
- **BottomNav**: 86.25%

## Notas Importantes

1. Os testes utilizam React Testing Library para simular interações do usuário
2. Contextos (Auth, Cart, Theme) são mockados para isolar os testes
3. Componentes do Next.js (Image, Router) são mockados para evitar dependências externas
4. Alguns testes podem precisar de ajustes quando os componentes forem modificados
