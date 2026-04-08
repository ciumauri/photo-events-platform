# Produção – HTTPS, certificados e CORS

Este documento descreve o que foi configurado em produção (servidor com `api.registraae.com` e `api.gameprophet.com.br`) para **HTTPS** e **CORS**, e como repetir ou corrigir se o problema voltar a acontecer.

---

## 1. Arquitetura em produção

- **Frontend:** hospedado em outro provedor (ex.: Vercel), domínio `https://registraae.com`
- **API:** servidor próprio, domínio `https://api.registraae.com`
- **No servidor:**
  - **Nginx no host** (portas 80 e 443) faz proxy para o Docker
  - **Docker Compose** sobe backend (FastAPI), PostgreSQL e Nginx interno (portas 8001 HTTP, 8443 HTTPS no host)
  - O tráfego público passa pelo **Nginx do host** (80/443), que encaminha para `localhost:8001`

Ou seja: **HTTPS e CORS são tratados no Nginx do host** (certificados e proxy), e **o backend é quem envia os headers CORS** (origem exata quando há credenciais).

---

## 2. HTTPS / certificados SSL

### O que foi feito

- Certificado **Let's Encrypt** para `api.registraae.com` usando **Certbot** no host.
- Nginx do host configurado com:
  - **Porta 80:** servir apenas `/.well-known/acme-challenge/` (para renovação) e proxy do resto para o backend.
  - **Porta 443:** bloco `server` com `ssl_certificate` e `ssl_certificate_key` e proxy para `http://localhost:8001`.

### Caminhos importantes no servidor

| Onde | Caminho |
|------|--------|
| Certificados (host) | `/etc/letsencrypt/live/api.registraae.com/fullchain.pem` e `privkey.pem` |
| Config Nginx (host) | `/etc/nginx/sites-available/api.registraae.com` |
| Webroot Certbot | `/var/www/certbot` (para desafio ACME) |

### Se HTTPS parar de funcionar ou certificado expirar

1. **Conectar no servidor**
   ```bash
   ssh root@64.23.143.175
   ```

2. **Verificar validade do certificado**
   ```bash
   sudo certbot certificates
   # ou
   openssl x509 -in /etc/letsencrypt/live/api.registraae.com/fullchain.pem -noout -dates
   ```

3. **Renovar certificado (se necessário)**
   ```bash
   sudo certbot renew
   sudo systemctl reload nginx
   ```

4. **Se for a primeira vez ou outro domínio:** emitir certificado
   ```bash
   sudo mkdir -p /var/www/certbot
   # Garantir que o Nginx tem location /.well-known/acme-challenge/ (root /var/www/certbot)
   sudo certbot certonly --webroot -w /var/www/certbot -d api.registraae.com \
     --non-interactive --agree-tos --email admin@registraae.com
   ```
   Depois adicionar no Nginx do host um `server { listen 443 ssl; ... }` com:
   - `ssl_certificate` e `ssl_certificate_key` apontando para os arquivos em `/etc/letsencrypt/live/api.registraae.com/`
   - `proxy_pass http://localhost:8001;` no `location /`

5. **Testar e recarregar Nginx**
   ```bash
   sudo nginx -t && sudo systemctl reload nginx
   ```

---

## 3. CORS – não configurar no Nginx do host

### O que causava o erro

- O frontend em `https://registraae.com` chama a API em `https://api.registraae.com` **com credenciais** (cookies, `Authorization`).
- O Nginx do host estava enviando `Access-Control-Allow-Origin: *`.
- Com credenciais, o navegador **não aceita** `*`: exige a **origem exata** (ex.: `https://registraae.com`).
- Isso gerava o erro: *"CORS Allow Origin Not Matching Origin"* e o corpo da resposta ficava bloqueado para o JS.

### Solução aplicada

- **Remover todos os headers CORS do Nginx do host** para o `api.registraae.com` (tanto no `server` 80 quanto no 443).
- **Não** tratar `OPTIONS` no Nginx; deixar o preflight ir para o backend.
- O **FastAPI** (backend) já está configurado com:
  - `CORSMiddleware` com `allow_origins` = lista que inclui `https://registraae.com` (e `https://www.registraae.com` se usar)
  - `allow_credentials=True`
- Assim, o backend responde com `Access-Control-Allow-Origin: https://registraae.com` (origem exata), e o navegador aceita.

### Regra para o futuro

**No Nginx do host (api.registraae.com):**

- **Não** adicionar `add_header 'Access-Control-Allow-Origin' ...` nem outros headers CORS.
- **Não** implementar `if ($request_method = OPTIONS) { ... return 204; }` para CORS.
- Deixar **todo** o tráfego (incluindo OPTIONS) ser proxy para o backend (`proxy_pass http://localhost:8001`).
- CORS deve ser configurado **apenas no backend** (FastAPI), via `CORS_ORIGINS` / `PHOTO_EVENTS_CORS_ORIGINS` no `.env` do servidor.

### Se o erro de CORS voltar

1. **Conferir que o Nginx do host não envia CORS**
   ```bash
   ssh root@64.23.143.175
   grep -n 'Access-Control\|CORS' /etc/nginx/sites-available/api.registraae.com
   ```
   Não deve aparecer nenhuma linha com `Access-Control-Allow-Origin` (nem `*` nem outra origem). Se aparecer, remover e recarregar o Nginx.

2. **Conferir origens no backend**
   No servidor, no `.env` do projeto (ex.: `/opt/repositories/photo-events-platform/.env`):
   ```bash
   PHOTO_EVENTS_CORS_ORIGINS=http://localhost:3000,https://registraae.com,https://www.registraae.com
   ```
   O Docker Compose repassa isso como `CORS_ORIGINS` para o container do backend. Reiniciar o stack se tiver alterado o `.env`:
   ```bash
   cd /opt/repositories/photo-events-platform
   docker compose -f docker-compose.photo-events.yml up -d
   ```

3. **Testar resposta CORS**
   ```bash
   curl -I -X OPTIONS -H "Origin: https://registraae.com" \
     -H "Access-Control-Request-Method: POST" \
     -H "Access-Control-Request-Headers: Authorization, Content-Type" \
     https://api.registraae.com/login
   ```
   Na resposta deve aparecer `Access-Control-Allow-Origin: https://registraae.com` (e não `*`).

---

## 4. Resumo rápido (checklist)

| Problema | Onde verificar | Ação |
|----------|----------------|------|
| HTTPS não funciona / certificado expirado | Host: `certbot certificates`, Nginx 443 | `certbot renew` ou `certbot certonly ...` e `nginx -t && systemctl reload nginx` |
| CORS "Allow Origin Not Matching" | Nginx host: headers CORS | Remover todos os `add_header` CORS e blocos OPTIONS do Nginx; deixar só o backend enviar CORS |
| CORS ainda falha | Backend: variável no container | Garantir `PHOTO_EVENTS_CORS_ORIGINS` no `.env` com `https://registraae.com` e reiniciar os containers |

---

## 5. Script de verificação de certificados

No repositório existe o script `scripts/check-certificates.sh`, que verifica os certificados no diretório do projeto (ex.: `nginx/certbot/conf`). Em produção, os certificados ficam no **host** em `/etc/letsencrypt/`; para checá-los use no servidor:

```bash
sudo certbot certificates
# ou
openssl x509 -in /etc/letsencrypt/live/api.registraae.com/fullchain.pem -noout -dates
```

---

---

## 6. api.gameprophet.com.br (mesmo servidor)

No **mesmo host** existe o vhost `api.gameprophet.com.br`, que faz proxy para o backend **GameProphet** na porta **4000** (container `backend`).

- **Config Nginx (host):** `/etc/nginx/sites-available/api.gameprophet.com.br`
- **Certificados:** `/etc/letsencrypt/live/api.gameprophet.com.br/`
- **Backend:** `http://localhost:4000` (Django)
- **Regras iguais:** não adicionar headers CORS no Nginx; certificado via Certbot; renovar com `certbot renew` ou `certbot certonly --webroot -w /var/www/certbot -d api.gameprophet.com.br ...`.

Se HTTPS ou CORS falharem de novo, seguir as mesmas etapas das seções 2 e 3, trocando o domínio e a porta do backend (4000).

---

*Última atualização: fevereiro de 2026 – reflete a configuração aplicada em api.registraae.com e api.gameprophet.com.br (HTTPS + CORS).*
