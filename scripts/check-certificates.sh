#!/bin/bash
# Verifica validade dos certificados Let's Encrypt no servidor de produção.
# Uso no servidor: ./scripts/check-certificates.sh
# Ou via SSH: ssh root@64.23.143.175 'bash -s' < scripts/check-certificates.sh

set -e

CERT_DIR="${CERT_DIR:-./nginx/certbot/conf}"
REPO_PATH="${REPO_PATH:-/opt/repositories/photo-events-platform}"

echo "=============================================="
echo "  Verificação de certificados SSL/TLS"
echo "=============================================="
echo ""

# Se estiver no servidor, usar REPO_PATH
if [ -d "$REPO_PATH/nginx/certbot/conf" ]; then
  CERT_DIR="$REPO_PATH/nginx/certbot/conf"
fi

if [ ! -d "$CERT_DIR/live" ]; then
  echo "⚠️  Diretório de certificados não encontrado: $CERT_DIR/live"
  echo "   Certificados Let's Encrypt ficam em live/<dominio>/fullchain.pem"
  exit 1
fi

HOJEU=$(date +%s)
EXPIRADOS=0

for domain_dir in "$CERT_DIR/live"/*/; do
  [ -d "$domain_dir" ] || continue
  domain=$(basename "$domain_dir")
  # Ignorar README
  [ "$domain" = "README" ] && continue

  cert="$domain_dir/fullchain.pem"
  if [ ! -f "$cert" ]; then
    echo "❌ $domain: fullchain.pem não encontrado"
    continue
  fi

  not_after=$(openssl x509 -in "$cert" -noout -enddate 2>/dev/null | cut -d= -f2)
  expira_em=$(date -d "$not_after" +%s 2>/dev/null || date -j -f "%b %d %T %Y %Z" "$not_after" +%s 2>/dev/null)
  dias=$(( (expira_em - HOJEU) / 86400 ))

  if [ "$dias" -lt 0 ]; then
    echo "❌ $domain: EXPIRADO há $(( -dias )) dias (expirou em $not_after)"
    EXPIRADOS=$(( EXPIRADOS + 1 ))
  elif [ "$dias" -lt 30 ]; then
    echo "⚠️  $domain: expira em $dias dias ($not_after)"
    EXPIRADOS=$(( EXPIRADOS + 1 ))
  else
    echo "✅ $domain: válido por mais $dias dias (expira em $not_after)"
  fi
done

echo ""
if [ "$EXPIRADOS" -gt 0 ]; then
  echo "⚠️  Há certificados expirados ou próximos de expirar. Renove com:"
  echo "   certbot renew (no host) ou via container certbot"
  exit 1
fi

echo "✅ Todos os certificados encontrados estão válidos."
exit 0
