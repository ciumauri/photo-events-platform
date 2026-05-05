# Integração de pagamentos (Registraaê)

Documentação técnica do fluxo de checkout: **Mercado Pago** (PIX e cartão) e **Stripe** (cartão), encaminhamento administrável, webhooks, sessões de compra e criação de pedidos.

---

## 1. Visão geral

| Camada | Tecnologia |
|--------|------------|
| Chamadas aos PSPs | **HTTP direto** (`httpx`) — não há SDK oficial obrigatório; MP usa `POST https://api.mercadopago.com/v1/payments`, Stripe usa `POST https://api.stripe.com/v1/payment_intents`. |
| Credenciais | Guardadas na **base de dados** (painel Admin: Stripe / Mercado Pago), não só em `.env`. |
| Encaminhamento | Tabela `platform_payment_routing`: qual PSP trata **PIX** e qual trata **cartão** (podem ser diferentes). |
| Conclusão do pedido | **Webhook** (preferencial) + **polling** no cliente (reforço se o webhook atrasar). |

O domínio é **compra de fotos por álbum**: carrinho → sessão (`PhotoCheckoutSession` **ou** `PhotoCheckoutGroupSession`) → cobrança no gateway → verificação → um ou mais `Order` PAID + liberação de downloads.

---

## 2. Conceitos

### 2.1 `PhotoCheckoutSession`

- Criada **antes** ou **junto** da criação da cobrança (quando o body inclui `photo_purchase`).
- Guarda: `album_id`, itens em JSON, total esperado (`expected_total`), email do pagador, utilizador opcional (`user_id`).
- Ligação ao gateway: `mercado_pago_payment_id` ou `stripe_payment_intent_id`.
- Estados: `PENDING` → `FULFILLED` após criar o `Order`.

**Mercado Pago:** o `external_reference` do pagamento é o **UUID da sessão** (string), para o webhook localizar a sessão se o ID do pagamento ainda não estiver gravado.

**Stripe:** o `PaymentIntent` recebe `metadata[photo_checkout_session_id]` com o UUID da sessão.

### 2.2 `PhotoCheckoutGroupSession` (vários álbuns, **um** pagamento)

- Usada quando o body traz **`photo_purchase_group`**: itens de **vários** `album_id` no mesmo carrinho; o cliente paga **uma vez**; o backend, ao confirmar o pagamento, cria **N pedidos** (um por álbum) em `photo_checkout_fulfillment._fulfill_group` e grava `order_ids_json` na sessão de grupo.
- **Não** misturar no mesmo request `photo_purchase` e `photo_purchase_group`.
- **Mercado Pago (PIX):** `external_reference` / fluxo de grupo associa o pagamento à sessão de grupo; reutilização de QR pendente via `reuse_group_session_id` no body do PIX.
- **Stripe:** `metadata` inclui identificador da sessão de grupo (`photo_checkout_group_session_id`).
- **Rascunho / retenção:** `upsert_photo_checkout_group_draft` mantém um rascunho aberto por **email + hash do documento** (CPF/CNPJ não fica em claro na BD). O cliente pode retomar em **Minhas Fotos** com o mesmo email + documento ou com cabeçalho **`X-Checkout-Identity`** (token JWT assinado pelo servidor).

### 2.3 `Order` e `payment_provider`

- O pedido final é criado em `OrderService.create_order` / `create_guest_order` com `payment_method` (`pix` | `card`) e IDs do PSP quando aplicável.
- `PaymentRoutingService.resolve_provider(payment_method)` define se o pedido fica com `MERCADO_PAGO` ou `STRIPE` consoante o encaminhamento.

### 2.4 Encaminhamento (routing)

- Serviço: `app/services/payment_routing_service.py`.
- Modelo: `PlatformPaymentRouting` (linha singleton `id=1`): `pix_provider`, `card_provider` ∈ `mercado_pago` | `stripe` | `none`.
- API pública: `GET /api/checkout/payment-config` devolve métodos ativos, `display_name`, chaves **publicáveis** (Stripe publishable key, MP public key) para o frontend.

---

## 3. Configuração (Admin)

1. **Gateways** (aba no painel `/admin`): credenciais **Stripe** (modo test/live, publishable + secret, webhook secret) e **Mercado Pago** (modo test/produção, public key, access token, webhook secret).
2. **Encaminhamento**: definir qual gateway recebe **PIX** e qual recebe **cartão** (ex.: PIX no MP, cartão no Stripe).

Sem encaminhamento válido, as rotas de checkout respondem **400** com mensagem a indicar que o método não está configurado para aquele PSP.

**Webhooks (URLs públicas HTTPS):**

| PSP | Método | Caminho |
|-----|--------|---------|
| Mercado Pago | GET (IPN legado) | `https://<API>/api/webhooks/mercadopago?topic=payment&id=<payment_id>` |
| Mercado Pago | POST (notificações) | `https://<API>/api/webhooks/mercadopago` |
| Stripe | POST | `https://<API>/api/webhooks/stripe` |

O router está montado em `app/main.py` (`webhooks.router` com prefixo `/api/webhooks`).

---

## 4. API de checkout (backend)

Prefixo: **`/api/checkout`** (`app/api/checkout.py`).

| Método | Rota | Função |
|--------|------|--------|
| GET | `/payment-config` | Config pública + chaves publicáveis conforme routing. |
| POST | `/mercadopago/pix-payment` | Cria pagamento PIX no MP; opcionalmente cria sessão e associa `payment_id`. |
| POST | `/mercadopago/card-payment` | Pagamento com cartão MP (token do Brick no cliente). |
| POST | `/stripe/payment-intent` | Cria `PaymentIntent`; opcionalmente cria sessão e metadados. |
| GET | `/photo-sessions/{session_id}/poll` | Estado da sessão; tenta fulfillment se ainda pendente. |
| GET | `/mercadopago/payments/{payment_id}/session-poll` | Poll pela sessão usando só o ID do pagamento MP (fallback). |
| POST | `/identity-token` | Gera `identity_token` (checkout) a partir de `email` + `payer_document` — usado em **Minhas Fotos** / cabeçalho `X-Checkout-Identity`. |
| POST | `/group-draft` | Grava ou atualiza rascunho multi-álbum; resposta inclui `identity_token` e dados da sessão de grupo em aberto. |
| GET | `/my-group-sessions` | Lista sessões de grupo do utilizador autenticado **ou** do par email+documento codificado em `X-Checkout-Identity`. |
| GET | `/group-sessions/{id}/resume` | Itens do carrinho para retomar checkout (`/pagamento?resume=…`). |
| POST | `/group-sessions/{id}/cancel` | Cancela rascunho se ainda **não** houver pagamento iniciado no gateway. |

Schemas de body/resposta: `app/schemas/checkout_pix.py`, `checkout_card.py`, `checkout_config.py`, `photo_checkout_session_poll.py`, `checkout_group_draft.py`, `photo_purchase_group_draft.py`.

**Corpo PIX / Stripe:** além de `photo_purchase` (um álbum), pode ir **`photo_purchase_group`** com lista de itens por álbum. Campo opcional **`reuse_group_session_id`** no PIX reutiliza sessão (incl. QR ainda pendente).

---

## 5. Fluxo: PIX (Mercado Pago)

1. Frontend chama `GET /api/checkout/payment-config` → confirma `pix.enabled` e `pix.provider === "mercado_pago"`.
2. `POST /api/checkout/mercadopago/pix-payment` com valor, **email**, **`payer_full_name`**, **`payer_document`** (CPF/CNPJ validado), `description`, e **`photo_purchase`** *ou* **`photo_purchase_group`** para criar sessão (simples ou multi-álbum). O payload envia ao MP `payer.first_name`, `payer.last_name` e `payer.identification` (tipo CPF/CNPJ), conforme boas práticas de integração.
3. Backend: `create_photo_checkout_session` valida total vs carrinho; `create_pix_payment` (`mercado_pago_pix_service.py`) faz POST MP com `payment_method_id: "pix"` e `external_reference = session.id`.
4. Resposta inclui `payment_id`, QR code, copia-e-cola, `checkout_session_id`.
5. Cliente paga no banco.
6. **Webhook** MP chama `try_fulfill_mercadopago_payment` → GET pagamento na API MP → valida estado (`approved`/`authorized`), valor e método → `_fulfill` cria `Order` e marca sessão `FULFILLED`.
7. Frontend faz **polling** em `/photo-sessions/{id}/poll` (e pode usar `/mercadopago/payments/{id}/session-poll`) para obter tokens de convidado / `order_id` quando aplicável.

---

## 6. Fluxo: cartão (Stripe)

1. `payment-config` → `card.provider === "stripe"` e publishable key preenchida.
2. `POST /api/checkout/stripe/payment-intent` com `transaction_amount`, `payer_email`, `photo_purchase` ou `photo_purchase_group` opcional; `payer_document` opcional para gravar hash na sessão de grupo.
3. Backend cria sessão, depois `stripe_payment_intent_service.create_payment_intent` (valor em centavos BRL, `automatic_payment_methods`).
4. Frontend usa **Stripe Elements** com o `client_secret` e `publishable_key` devolvidos (`stripe-card-checkout.tsx`).
5. Webhook Stripe `POST /api/webhooks/stripe`: valida `Stripe-Signature` com o webhook secret ativo; extrai `payment_intent` id; `try_fulfill_stripe_payment_intent`.
6. Fulfillment: verifica estado do PI (`succeeded` / etc.), montante, liga à sessão por `stripe_payment_intent_id` ou `metadata.photo_checkout_session_id` → cria pedido.

---

## 7. Fluxo: cartão (Mercado Pago)

1. Encaminhamento com `card.provider === "mercado_pago"`.
2. Cliente tokeniza com **Mercado Pago Bricks** (public key do `payment-config`).
3. `POST /api/checkout/mercadopago/card-payment` com `token`, valores, email, parcelas, etc. (`mercado_pago_card_service`).
4. Conclusão pode ser imediata conforme status devolvido; webhooks MP tratam o mesmo `try_fulfill_mercadopago_payment` (PIX ou cartão), com verificação adequada do método.

---

## 8. Webhooks — segurança e comportamento

### Mercado Pago (`app/api/webhooks.py`)

- **POST:** corpo JSON com `data.id` do pagamento (ou variações); extrai `payment_id` e chama `try_fulfill_mercadopago_payment`.
- Se existir **webhook secret** configurado, valida cabeçalhos `x-signature` / `x-request-id` com `verify_mercado_pago_x_signature` (em produção, falha fecham com 400 se assinatura inválida, salvo `settings.debug`).
- **GET:** compatível com **IPN** antigo `?topic=payment&id=<id>` para instalações que só configuraram URL de notificação GET.

### Stripe

- Exige cabeçalho `Stripe-Signature`; validação HMAC em `_stripe_check_sig` com o webhook secret do modo ativo.
- Processa eventos que tragam `payment_intent` id (`pi_...`).

---

## 9. Fulfillment central

Ficheiro: **`app/services/photo_checkout_fulfillment.py`**.

- `try_fulfill_mercadopago_payment(db, payment_id)` — idempotente se sessão já `FULFILLED`.
- `try_fulfill_stripe_payment_intent(db, payment_intent_id)` — idem.
- `_fulfill` invoca `OrderService` com `OrderCreate` ou `GuestOrderCreate` e preenche `order_id` na sessão.
- Sessão **de grupo:** `_fulfill_group` cria **vários** pedidos (um por álbum) e persiste a lista em `order_ids_json`.

Verificações de valor e consistência: `mercado_pago_payment_verify`, `stripe_payment_intent_verify`.

---

## 10. Pedidos fora da sessão de fotos

A API **`/api/orders`** também aceita criação de pedido com `mercado_pago_payment_id` ou `stripe_payment_intent_id` quando o cliente já concluiu o pagamento noutro fluxo — desde que respeite o encaminhamento e duplicados de `mercado_pago_payment_id`. O fluxo principal do checkout de fotos passa pela **sessão + webhook/poll**.

---

## 11. Frontend

| Ficheiro | Papel |
|----------|--------|
| `lib/api/checkout.ts` | Chamadas REST ao `/api/checkout/*`. |
| `components/payment-methods.tsx` | Escolha PIX/cartão, QR MP, polling. |
| `components/stripe-card-checkout.tsx` | Elements + PaymentIntent. |
| `components/mercadopago-card-checkout.tsx` | Brick cartão MP. |
| `app/pagamento/page.tsx` | Página de checkout; consome poll e conclusão; `?resume=` para retomar grupo; rascunho com debounce. |
| `app/minhas-fotos/page.tsx` | Compras concluídas + sessões de grupo pendentes; recuperação por email/CPF; filtros tipo/status. |

O frontend **nunca** envia secret keys; só chaves publicáveis vindas de `payment-config`.

---

## 12. Ficheiros-chave (mapa rápido)

| Área | Caminho |
|------|---------|
| Rotas checkout | `apps/backend/app/api/checkout.py` |
| Webhooks | `apps/backend/app/api/webhooks.py` |
| Sessão + fulfillment | `apps/backend/app/services/photo_checkout_fulfillment.py` |
| Sessão de grupo | `apps/backend/app/models/photo_checkout_group_session.py` |
| Identidade checkout | `apps/backend/app/utils/checkout_identity.py` |
| Routing | `apps/backend/app/services/payment_routing_service.py` |
| PIX MP | `apps/backend/app/services/mercado_pago_pix_service.py` |
| Cartão MP | `apps/backend/app/services/mercado_pago_card_service.py` |
| PaymentIntent Stripe | `apps/backend/app/services/stripe_payment_intent_service.py` |
| Settings MP / Stripe | `mercado_pago_settings_service.py`, `stripe_settings_service.py` |
| Pedidos | `apps/backend/app/services/order_service.py`, `app/api/orders.py` |
| Schemas | `app/schemas/order.py`, `checkout_*.py` |

---

## 13. Testes vs produção

- **Stripe:** `stripe_mode` e chaves test/live na mesma tabela de settings; webhook secret **diferente** por modo — configurar endpoint de teste no dashboard Stripe.
- **Mercado Pago:** `mp_mode` test vs `production`; tokens e public keys correspondentes. Misturar ambiente do token com URL de produção da API é causa frequente de falha no fulfillment.

---

## 14. Problemas comuns

| Sintoma | Verificar |
|---------|-----------|
| PIX pago mas pedido não fecha | Webhook MP a apontar para a URL certa; secret/assinatura; IPN GET se só GET estiver configurado; logs `try_fulfill_mercadopago_payment`. |
| Stripe não conclui | Webhook secret do **mesmo** modo (test/live); eventos a chegar ao endpoint; metadata / `payment_intent_id` na sessão. |
| 400 «não está configurado para Mercado Pago» | Encaminhamento no admin (PIX/cartão) e credenciais do PSP. |
| Total não bate | `photo_purchase` / `photo_purchase_group` no create PIX/PI deve refletir os mesmos preços que o backend calcula (`create_photo_checkout_session` / `build_group_items_and_total`). |
| Pendentes não aparecem em Minhas Fotos | Mesmo email + CPF/CNPJ do checkout; ou token em `localStorage` após `group-draft` / `identity-token`; cabeçalho `X-Checkout-Identity` nas rotas de sessão. |

---

## 15. Extensão para outro PSP

Hoje só **Mercado Pago** e **Stripe** estão ligados ao routing e ao fulfillment. Para um terceiro gateway seria necessário: novo valor no routing (e enum se aplicável), rotas de criação de pagamento, verificação + webhook, e alteração em `photo_checkout_fulfillment` / modelo de sessão para guardar o ID externo.

---

*Última atualização alinhada ao código em `apps/backend` (FastAPI) e `apps/frontend` (Next.js).*
