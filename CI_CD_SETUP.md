# 🚀 Configuração CI/CD - GitHub Actions

Este guia mostra como configurar o deploy automático via GitHub Actions.

## 📋 Pré-requisitos

1. Repositório no GitHub: `https://github.com/ciumauri/photo-events-platform`
2. Servidor Digital Ocean: `root@64.23.143.175`
3. Chave SSH configurada no servidor

## 🔑 Configurar Secrets no GitHub

1. Vá em **Settings > Secrets and variables > Actions** no seu repositório
2. Clique em **New repository secret**
3. Adicione os seguintes secrets:

### `SSH_PRIVATE_KEY`
Chave privada SSH para acesso ao servidor.

**Como gerar (se não tiver):**
```bash
ssh-keygen -t ed25519 -C "deploy@photo-events" -f ~/.ssh/photo-events-deploy
```

**Copiar chave privada:**
```bash
cat ~/.ssh/photo-events-deploy
```

**Adicionar chave pública ao servidor:**
```bash
# No servidor
mkdir -p ~/.ssh
echo "SUA_CHAVE_PUBLICA_AQUI" >> ~/.ssh/authorized_keys
chmod 600 ~/.ssh/authorized_keys
```

### `SERVER_USER`
```
root
```

### `SERVER_HOST`
```
64.23.143.175
```

## ✅ Como Funciona

1. **Push para `main` ou `master`** → Trigger automático
2. **GitHub Actions** executa o workflow
3. **Conecta no servidor** via SSH
4. **Atualiza código** (git pull)
5. **Faz build** e **inicia containers**
6. **Health check** para verificar se está funcionando

## 🎯 Workflow Manual

Você também pode executar manualmente:

1. Vá em **Actions** no GitHub
2. Selecione **Deploy Photo Events Platform**
3. Clique em **Run workflow**
4. Selecione a branch e clique em **Run workflow**

## 📝 Primeira Execução

Na primeira vez, você precisa:

1. **Configurar `.env` no servidor:**
   ```bash
   ssh root@64.23.143.175
   cd /opt/repositories/photo-events-platform
   nano .env
   # Configure todas as variáveis necessárias
   ```

2. **Executar deploy manualmente uma vez:**
   ```bash
   cd /opt/repositories/photo-events-platform
   docker-compose -f docker-compose.photo-events.yml up -d --build
   ```

3. **Depois disso, o CI/CD fará tudo automaticamente!**

## 🔍 Verificar Logs

### No GitHub Actions:
- Vá em **Actions** > Clique no workflow > Veja os logs

### No Servidor:
```bash
ssh root@64.23.143.175
cd /opt/repositories/photo-events-platform
docker-compose -f docker-compose.photo-events.yml logs -f
```

## 🐛 Troubleshooting

### Erro: "Permission denied (publickey)"

- Verifique se a chave SSH está correta no secret `SSH_PRIVATE_KEY`
- Verifique se a chave pública está no servidor: `~/.ssh/authorized_keys`

### Erro: "Connection refused"

- Verifique se o servidor está acessível: `ping 64.23.143.175`
- Verifique firewall do servidor

### Container não inicia

- Verifique logs: `docker-compose -f docker-compose.photo-events.yml logs`
- Verifique se `.env` está configurado corretamente

### Health check falha

- Aguarde mais tempo (containers podem demorar para iniciar)
- Verifique se a porta 8001 está acessível
- Verifique logs do container

## 🔄 Atualizar Código

Agora é só fazer push:

```bash
git add .
git commit -m "Sua mensagem"
git push origin main
```

O deploy acontece automaticamente! 🎉
