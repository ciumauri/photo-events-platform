# Reconhecimento Facial - Documentação

## Visão Geral

O sistema de reconhecimento facial permite que os usuários encontrem fotos onde aparecem enviando uma selfie ou foto de referência. O sistema usa a biblioteca `face_recognition` que é baseada no dlib.

## Funcionamento

1. **Durante o Upload**: Quando uma foto é enviada, o sistema extrai automaticamente o embedding facial (vetor de 128 dimensões) e armazena no banco de dados.

2. **Durante a Busca**: O usuário envia uma selfie, o sistema extrai o embedding dessa foto e compara com todos os embeddings das fotos do evento.

3. **Resultado**: Retorna as fotos que têm faces similares (dentro da tolerância configurada).

## Instalação das Dependências

### Requisitos do Sistema

A biblioteca `face_recognition` requer `dlib`, que por sua vez requer:
- CMake
- Compilador C++ (gcc/g++)
- Python development headers

### Linux (Ubuntu/Debian)

```bash
# Instalar dependências do sistema
sudo apt-get update
sudo apt-get install -y build-essential cmake
sudo apt-get install -y libopenblas-dev liblapack-dev
sudo apt-get install -y libx11-dev libgtk-3-dev
sudo apt-get install -y python3-dev

# Instalar dlib e face_recognition
pip install dlib
pip install face_recognition
```

### macOS

```bash
# Instalar CMake via Homebrew
brew install cmake

# Instalar dlib e face_recognition
pip install dlib
pip install face_recognition
```

### Docker

Se estiver usando Docker, adicione ao Dockerfile:

```dockerfile
# Instalar dependências do sistema
RUN apt-get update && apt-get install -y \
    build-essential \
    cmake \
    libopenblas-dev \
    liblapack-dev \
    libx11-dev \
    libgtk-3-dev \
    python3-dev \
    && rm -rf /var/lib/apt/lists/*

# Instalar dlib e face_recognition
RUN pip install dlib face_recognition
```

## Configuração

### Tolerância de Match

A tolerância padrão é `0.6` (0.0 a 1.0):
- **Menor tolerância (ex: 0.4)**: Mais estrito, menos falsos positivos, mas pode perder matches válidos
- **Maior tolerância (ex: 0.7)**: Mais permissivo, encontra mais matches, mas pode ter falsos positivos

Recomendação: Começar com `0.6` e ajustar conforme necessário.

### Performance

- **Extração de embedding**: ~0.5-2 segundos por foto (depende do tamanho)
- **Comparação**: ~0.001 segundos por comparação
- **Busca em 100 fotos**: ~0.1 segundos + tempo de extração da selfie

## Uso da API

### Endpoint de Busca

```
POST /api/facial-search/event/{event_id}
Content-Type: multipart/form-data

Parâmetros:
- file: Arquivo de imagem (selfie)
- tolerance: float (opcional, padrão 0.6)

Resposta:
[
  {
    "id": "uuid",
    "event_id": "uuid",
    "watermark_url": "https://...",
    ...
  }
]
```

### Exemplo de Uso (Frontend)

```typescript
import { searchFacesInEvent } from "@/lib/api/facial-search"

const handleSearch = async (file: File) => {
  try {
    const results = await searchFacesInEvent(eventId, file, 0.6)
    console.log(`Encontradas ${results.length} fotos`)
  } catch (error) {
    console.error("Erro:", error)
  }
}
```

## Limitações

1. **Múltiplas Faces**: Atualmente, apenas a primeira face encontrada é usada. Para melhorar, podemos:
   - Usar a maior face (por área)
   - Usar a face mais central
   - Processar múltiplas faces e retornar matches para qualquer uma

2. **Qualidade da Imagem**: Fotos muito pequenas ou de baixa qualidade podem não detectar faces corretamente.

3. **Orientação**: Faces muito rotacionadas podem não ser detectadas.

4. **Performance**: Para eventos com muitas fotos (1000+), a busca pode ser lenta. Considerar:
   - Processamento assíncrono
   - Cache de embeddings
   - Índices no banco de dados

## Melhorias Futuras

1. **Múltiplas Faces por Foto**: Extrair embeddings de todas as faces e armazenar múltiplos embeddings por foto.

2. **Busca por Múltiplas Pessoas**: Permitir buscar por várias pessoas na mesma selfie.

3. **Processamento Assíncrono**: Processar embeddings em background durante upload.

4. **Cache**: Cachear embeddings processados para evitar reprocessamento.

5. **Índices Vetoriais**: Usar PostgreSQL com pgvector ou similar para busca mais rápida.

6. **Treinamento Personalizado**: Permitir que usuários "treinem" o sistema com múltiplas fotos suas.

## Troubleshooting

### Erro: "No module named 'dlib'"

Instale dlib seguindo as instruções acima.

### Erro: "CMake not found"

Instale CMake:
```bash
# Ubuntu/Debian
sudo apt-get install cmake

# macOS
brew install cmake
```

### Performance Lenta

- Reduza o tamanho das imagens antes de processar
- Use processamento assíncrono
- Considere usar GPU (se disponível)

### Nenhuma Face Detectada

- Verifique se a imagem tem uma face visível
- Tente com uma foto de melhor qualidade
- Verifique se a face não está muito pequena na imagem
