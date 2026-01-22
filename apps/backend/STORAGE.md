# Armazenamento de Fotos

Este documento descreve a estratégia de armazenamento de fotos da plataforma.

## Estratégia de Armazenamento

### Fase Atual: Tebi
- **Tebi** é um serviço de armazenamento compatível com S3
- Usado para desenvolvimento e produção inicial
- Configuração via variáveis de ambiente

### Fase Futura: AWS S3
- Migração planejada para **AWS S3**
- Mesma interface (S3-compatible), apenas mudança de configuração
- Sem necessidade de alterações no código

## Estrutura de Armazenamento

As fotos são organizadas da seguinte forma:

```
s3://bucket-name/
  photos/
    {event_id}/
      {photo_id}/
        original.jpg    # Foto original (PRIVADA - apenas após compra)
        watermark.jpg   # Foto com watermark (PÚBLICA - para preview)
```

## Configuração

### Variáveis de Ambiente

```bash
# Para Tebi
# Endpoint oficial do Tebi: https://s3.tebi.io
# Documentação: https://docs.tebi.io/guides/python-boto3
S3_ENDPOINT_URL=https://s3.tebi.io
S3_ACCESS_KEY_ID=your-access-key
S3_SECRET_ACCESS_KEY=your-secret-key
S3_BUCKET_NAME=photo-events-bucket
S3_REGION=us-east-1

# Para AWS S3 (futuro)
# Deixe S3_ENDPOINT_URL vazio
S3_ACCESS_KEY_ID=your-aws-access-key
S3_SECRET_ACCESS_KEY=your-aws-secret-key
S3_BUCKET_NAME=photo-events-bucket
S3_REGION=us-east-1
```

## Tipos de Fotos

### Foto Original
- **Privada**: Apenas acessível após compra
- Armazenada em: `photos/{event_id}/{photo_id}/original.jpg`
- Acesso via URL pré-assinada (temporária)

### Foto com Watermark
- **Pública**: Visível para todos (preview)
- Armazenada em: `photos/{event_id}/{photo_id}/watermark.jpg`
- Acesso via URL pública direta

## Serviço de Storage

O `StorageService` (`app/services/storage_service.py`) fornece:

- `upload_photo()`: Upload de fotos (original e watermark)
- `get_presigned_url()`: Gera URL temporária para fotos privadas
- `get_public_url()`: Gera URL pública para fotos com watermark
- `delete_photo()`: Remove fotos do storage

## Migração Tebi → AWS S3

A migração é simples:

1. Atualizar variáveis de ambiente
2. Remover `S3_ENDPOINT_URL` (ou deixar vazio)
3. Atualizar credenciais para AWS
4. O código continua funcionando sem alterações

## Segurança

- Fotos originais são **sempre privadas**
- Apenas URLs pré-assinadas (temporárias) para acesso
- Fotos com watermark são públicas para preview
- ACL configurado automaticamente no upload
