# Exemplos de Uso do Sonner

## Configuração Atual

O Toaster está configurado com:
- Duração padrão: 1 segundo
- Posição: top-right
- Rich colors habilitado
- Botão de fechar habilitado
- Máximo de 5 toasts visíveis

## Helper de Toast (Opcional)

Criado em `lib/utils/toast.ts` para padronizar mensagens:

```typescript
import { toast } from "@/lib/utils/toast"

// Uso básico
toast.success("Operação realizada com sucesso")
toast.error("Erro ao processar")
toast.info("Informação importante")
toast.warning("Atenção necessária")

// Com descrição
toast.success("Foto deletada", "A foto foi removida do evento")
```

## Usando toast.promise para Operações Assíncronas

Para operações que demoram, use `toast.promise` para mostrar loading automaticamente:

```typescript
import { toast } from "sonner"

// Exemplo: Deletar foto
toast.promise(
  deletePhoto(photoId),
  {
    loading: "Deletando foto...",
    success: "Foto deletada com sucesso!",
    error: "Erro ao deletar foto",
  }
)

// Com descrição dinâmica
toast.promise(
  uploadPhotos(files),
  {
    loading: "Enviando fotos...",
    success: (data) => `${data.length} foto(s) enviada(s)`,
    error: (error) => error.message || "Erro ao enviar",
  },
  {
    description: (data) => `Total: ${data.length} foto(s)`,
  }
)
```

## Padrões Recomendados

1. **Sucesso**: 1 segundo (padrão)
2. **Erro**: 2 segundos (mais tempo para ler)
3. **Info**: 1 segundo (padrão)
4. **Warning**: 1.5 segundos

## Melhorias Implementadas

✅ Configuração melhorada do Toaster
✅ Helper de toast padronizado (opcional)
✅ Documentação de uso
✅ Exemplos com toast.promise
