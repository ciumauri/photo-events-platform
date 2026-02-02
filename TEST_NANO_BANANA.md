# 🧪 Como Testar Nano Banana

## 1. Verificar Endpoint da API

```bash
# Informações sobre Nano Banana
curl http://localhost:8000/api/nano-banana/

# Deve retornar:
{
  "name": "Nano Banana",
  "description": "Google Gemini Image Editing (Free AI, Subscription-based)",
  "version": "2.0.0",
  "endpoints": {
    "usage": "GET /api/nano-banana/usage",
    "batch_process": "POST /api/nano-banana/albums/{album_id}/import-batch",
    "process_single": "POST /api/nano-banana/photos/{photo_id}/process"
  }
}
```

## 2. Testar Uso Mensal (com autenticação)

```bash
# Obter token do usuário (você precisa fazer login primeiro via web)
# Então copiar o token do localStorage ou header Authorization

curl -H "Authorization: Bearer YOUR_TOKEN" \
  http://localhost:8000/api/nano-banana/usage

# Deve retornar:
{
  "photos_processed_this_month": 0,
  "monthly_limit": 500,    # depende do plano
  "remaining": 500,
  "percentage_used": 0,
  "plan": "pro",
  "last_reset": "2026-02-02T00:00:00"
}
```

## 3. Verificar Fotos Processadas

### No Frontend:
- Vá para seu álbum
- Procure por um badge **"✨ IA"** no canto superior direito das fotos
- Se aparecer = foto foi processada com sucesso!

### No Banco de Dados:
```bash
# Conectar ao postgres dentro do container
docker-compose exec postgres psql -U user -d photo_events

# Verificar fotos processadas
SELECT id, ai_processed FROM photos WHERE ai_processed = true;

# Ver contador de uso
SELECT photos_processed_this_month, monthly_limit FROM nano_banana_usage WHERE user_id = 'seu-user-id';
```

## 4. Testar Upload com IA

1. Vá para "Meus Álbuns"
2. Clique em "Enviar" em um álbum
3. **Marque o checkbox** "Tratar imagens com IA"
4. Clique "Selecionar e Enviar Fotos"
5. Após sucesso, você verá:
   - ✓ "Fotos enviadas com sucesso!"
   - ✨ "Tratamento com IA ativado"
   - "Status: IA processando..."

6. Volte para o álbum e procure pelo badge **"✨ IA"**

## 5. Verificar Logs do Backend

```bash
docker-compose logs backend | grep -i "nano\|process\|ai"
```

## ⚠️ Importante

- **Google Gemini API é gratuita** para Nano Banana Fast
- O campo `ai_processed` será setado como `true` após sucesso
- O contador mensal aumentará em 1 por foto processada
- Se atingir o limite mensal, não conseguirá processar mais fotos

## Próximos Testes

- [ ] Upload com IA ativado
- [ ] Verificar badge "IA" nas fotos
- [ ] Verificar contador de uso mensal
- [ ] Testar com plano Free (não deve processar)
- [ ] Testar com plano Pro (deve processar até 500)
- [ ] Verificar que fotos mantêm qualidade após IA
