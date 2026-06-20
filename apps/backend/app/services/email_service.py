"""
Serviço de envio de emails usando SendGrid
"""
import logging
from uuid import UUID

from sendgrid import SendGridAPIClient
from sendgrid.helpers.mail import Mail, Email, To, Content

from app.core.auth import create_post_purchase_login_token, create_password_reset_token
from app.core.config import settings

log = logging.getLogger(__name__)


def _site_url() -> str:
    explicit = (settings.frontend_url or "").strip().rstrip("/")
    if explicit:
        return explicit
    for origin in settings.cors_origins_list:
        if origin.startswith("https://"):
            return origin.rstrip("/")
    if settings.cors_origins_list:
        return settings.cors_origins_list[0].rstrip("/")
    return "http://localhost:3000"


class EmailService:
    def __init__(self):
        self._client: SendGridAPIClient | None = None
        self._client_api_key: str | None = None

    def _get_client(self) -> SendGridAPIClient | None:
        api_key = (settings.sendgrid_api_key or "").strip()
        if not api_key:
            return None
        if self._client is None or self._client_api_key != api_key:
            self._client = SendGridAPIClient(api_key)
            self._client_api_key = api_key
        return self._client

    @property
    def from_email(self) -> str:
        return settings.sendgrid_from_email

    @property
    def from_name(self) -> str:
        return settings.sendgrid_from_name

    def is_configured(self) -> bool:
        return bool((settings.sendgrid_api_key or "").strip())

    def _response_body_text(self, body) -> str:
        if body is None:
            return ""
        if isinstance(body, bytes):
            return body.decode("utf-8", errors="replace")
        return str(body)

    def _send(
        self,
        *,
        to_email: str,
        subject: str,
        content_text: str,
        content_html: str,
        context: str,
    ) -> bool:
        client = self._get_client()
        if not client:
            log.warning(
                "%s: SendGrid não configurado (SENDGRID_API_KEY). Email não enviado para %s",
                context,
                to_email,
            )
            return False

        try:
            message = Mail(
                from_email=Email(self.from_email, self.from_name),
                to_emails=To(to_email),
                subject=subject,
                plain_text_content=Content("text/plain", content_text),
                html_content=Content("text/html", content_html),
            )
            response = client.send(message)
            if response.status_code in (200, 201, 202):
                log.info("%s: email enviado para %s", context, to_email)
                return True
            log.error(
                "%s: SendGrid retornou %s para %s — %s",
                context,
                response.status_code,
                to_email,
                self._response_body_text(response.body),
            )
            return False
        except Exception as exc:
            status_code = getattr(exc, "status_code", None)
            body = self._response_body_text(getattr(exc, "body", None))
            if status_code == 401:
                log.error(
                    "%s: SendGrid rejeitou a API key (401 Unauthorized). "
                    "Gere uma nova chave com permissão Mail Send em https://app.sendgrid.com/settings/api_keys",
                )
            elif status_code == 403:
                log.error(
                    "%s: SendGrid recusou o envio (403). Verifique se o remetente %s está verificado no SendGrid.",
                    context,
                    self.from_email,
                )
            else:
                log.exception(
                    "%s: falha ao enviar email para %s (HTTP %s%s)",
                    context,
                    to_email,
                    status_code or "?",
                    f" — {body}" if body else "",
                )
            return False

    def send_welcome_email(self, email: str, temp_password: str, is_new_user: bool = True) -> bool:
        """Email de boas-vindas com senha temporária (checkout guest)."""
        site = _site_url()
        subject = "Bem-vindo ao Registraaê!" if is_new_user else "Sua conta foi vinculada - Registraaê"
        intro = (
            "Sua conta foi criada com sucesso"
            if is_new_user
            else "Sua compra foi vinculada à sua conta existente"
        )

        content_text = f"""
Olá!

{intro} no Registraaê.

Para acessar sua conta, use:
Email: {email}
Senha temporária: {temp_password}

IMPORTANTE: Por favor, altere sua senha ao fazer login pela primeira vez.

Acesse: {site}/login

Suas fotos compradas estão disponíveis em "Minhas Fotos".

Atenciosamente,
Equipe Registraaê
"""

        content_html = f"""
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"></head>
<body style="font-family:Arial,sans-serif;line-height:1.6;color:#333;">
  <div style="max-width:600px;margin:0 auto;padding:20px;">
    <div style="background:#f97316;color:white;padding:20px;text-align:center;">
      <h1 style="margin:0;">Registraaê</h1>
    </div>
    <div style="padding:20px;background:#f9fafb;">
      <h2>{'Bem-vindo!' if is_new_user else 'Sua conta foi vinculada!'}</h2>
      <p>{intro} no Registraaê.</p>
      <div style="background:white;padding:15px;border-radius:5px;margin:20px 0;">
        <p><strong>Email:</strong> {email}</p>
        <p><strong>Senha temporária:</strong> {temp_password}</p>
      </div>
      <p><strong>IMPORTANTE:</strong> Altere sua senha ao fazer login pela primeira vez.</p>
      <p><a href="{site}/login" style="display:inline-block;padding:12px 24px;background:#f97316;color:white;text-decoration:none;border-radius:5px;">Fazer login</a></p>
      <p>Suas fotos compradas estão disponíveis em Minhas Fotos.</p>
    </div>
  </div>
</body>
</html>
"""

        return self._send(
            to_email=email,
            subject=subject,
            content_text=content_text,
            content_html=content_html,
            context="welcome_checkout",
        )

    def send_registration_confirmation(self, email: str, role_label: str = "cliente") -> bool:
        """Confirma cadastro feito pelo usuário (senha escolhida no formulário)."""
        site = _site_url()
        subject = "Conta criada — Registraaê"
        content_text = f"""
Olá!

Sua conta de {role_label} foi criada com sucesso no Registraaê.

Email: {email}

Faça login para acessar seus álbuns, compras e fotos:
{site}/login

Atenciosamente,
Equipe Registraaê
"""
        content_html = f"""
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"></head>
<body style="font-family:Arial,sans-serif;line-height:1.6;color:#333;">
  <div style="max-width:600px;margin:0 auto;padding:20px;">
    <div style="background:#f97316;color:white;padding:20px;text-align:center;">
      <h1 style="margin:0;">Registraaê</h1>
    </div>
    <div style="padding:20px;background:#f9fafb;">
      <h2>Conta criada!</h2>
      <p>Sua conta de <strong>{role_label}</strong> foi criada com sucesso.</p>
      <p><strong>Email:</strong> {email}</p>
      <p><a href="{site}/login" style="display:inline-block;padding:12px 24px;background:#f97316;color:white;text-decoration:none;border-radius:5px;">Fazer login</a></p>
    </div>
  </div>
</body>
</html>
"""
        return self._send(
            to_email=email,
            subject=subject,
            content_text=content_text,
            content_html=content_html,
            context="registration",
        )

    def send_password_reset_email(self, email: str, user_id: UUID) -> bool:
        """Envia link para redefinir senha (válido por 1 hora)."""
        site = _site_url()
        token = create_password_reset_token(user_id)
        reset_url = f"{site}/redefinir-senha?token={token}"
        subject = "Redefinir senha — Registraaê"
        content_text = f"""
Olá!

Recebemos um pedido para redefinir a senha da sua conta no Registraaê.

Se foi você, clique no link abaixo para escolher uma nova senha:
{reset_url}

O link é válido por 1 hora.

Se você não solicitou esta alteração, ignore este e-mail. Sua senha permanece a mesma.

Atenciosamente,
Equipe Registraaê
"""
        content_html = f"""
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"></head>
<body style="font-family:Arial,sans-serif;line-height:1.6;color:#333;">
  <div style="max-width:600px;margin:0 auto;padding:20px;">
    <div style="background:#f97316;color:white;padding:20px;text-align:center;">
      <h1 style="margin:0;">Redefinir senha</h1>
    </div>
    <div style="padding:20px;background:#f9fafb;">
      <p>Recebemos um pedido para redefinir a senha da conta <strong>{email}</strong>.</p>
      <p><a href="{reset_url}" style="display:inline-block;padding:12px 24px;background:#f97316;color:white;text-decoration:none;border-radius:5px;">Escolher nova senha</a></p>
      <p style="font-size:13px;color:#666;">Link válido por 1 hora. Se não foi você, ignore este e-mail.</p>
    </div>
  </div>
</body>
</html>
"""
        return self._send(
            to_email=email,
            subject=subject,
            content_text=content_text,
            content_html=content_html,
            context="password_reset",
        )

    def send_post_purchase_access_email(
        self,
        *,
        email: str,
        order_id: str,
        photos_count: int,
        user_id: UUID,
        is_new_account: bool = False,
        temp_password: str | None = None,
    ) -> bool:
        """E-mail único pós-compra: magic link + senha temporária quando conta nova."""
        token = create_post_purchase_login_token(user_id)
        photos_access_url = f"{_site_url()}/auth/compra?token={token}"
        return self.send_purchase_confirmation(
            email=email,
            order_id=order_id,
            photos_count=photos_count,
            photos_access_url=photos_access_url,
            is_new_account=is_new_account,
            temp_password=temp_password,
        )

    def send_purchase_confirmation(
        self,
        email: str,
        order_id: str,
        photos_count: int,
        *,
        photos_access_url: str,
        is_new_account: bool = False,
        temp_password: str | None = None,
    ) -> bool:
        """Confirma compra de fotos com link de acesso direto (auto-login)."""
        site = _site_url()
        subject = f"Compra confirmada — {photos_count} foto(s) — Registraaê"

        account_block_text = ""
        account_block_html = ""
        if is_new_account and temp_password:
            account_block_text = f"""
Conta criada automaticamente para você:
Email: {email}
Senha temporária: {temp_password}

Altere sua senha após o primeiro acesso em Configurações da conta.
"""
            account_block_html = f"""
      <div style="background:white;padding:15px;border-radius:5px;margin:20px 0;">
        <p><strong>Conta criada para você</strong></p>
        <p><strong>Email:</strong> {email}</p>
        <p><strong>Senha temporária:</strong> {temp_password}</p>
        <p style="font-size:14px;color:#666;">Altere sua senha após o primeiro acesso.</p>
      </div>
"""
        elif not is_new_account:
            account_block_text = """
Você também pode acessar com seu email e senha habituais em /login.
"""
            account_block_html = """
      <p style="font-size:14px;color:#666;">Você também pode acessar com seu email e senha habituais.</p>
"""

        content_text = f"""
Olá!

Sua compra foi confirmada com sucesso!

Pedido: {order_id}
Fotos: {photos_count}
{account_block_text}
Clique no link abaixo para ver e baixar suas fotos (login automático):
{photos_access_url}

O link é válido por 7 dias.

Atenciosamente,
Equipe Registraaê
"""
        content_html = f"""
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"></head>
<body style="font-family:Arial,sans-serif;line-height:1.6;color:#333;">
  <div style="max-width:600px;margin:0 auto;padding:20px;">
    <div style="background:#f97316;color:white;padding:20px;text-align:center;">
      <h1 style="margin:0;">Compra confirmada!</h1>
    </div>
    <div style="padding:20px;background:#f9fafb;">
      <p>Sua compra foi confirmada com sucesso!</p>
      <div style="background:white;padding:15px;border-radius:5px;margin:20px 0;">
        <p><strong>Pedido:</strong> {order_id}</p>
        <p><strong>Fotos:</strong> {photos_count}</p>
      </div>
      {account_block_html}
      <p><a href="{photos_access_url}" style="display:inline-block;padding:12px 24px;background:#f97316;color:white;text-decoration:none;border-radius:5px;">Ver e baixar minhas fotos</a></p>
      <p style="font-size:13px;color:#666;">Link válido por 7 dias. Depois, acesse {site}/login</p>
    </div>
  </div>
</body>
</html>
"""
        return self._send(
            to_email=email,
            subject=subject,
            content_text=content_text,
            content_html=content_html,
            context="purchase_confirmation",
        )

    def send_withdrawal_request_admin_notification(
        self,
        *,
        photographer_email: str,
        album_name: str,
        amount_brl: str,
        pix_key: str,
        pix_type: str,
        account_holder: str,
        request_id: str,
    ) -> bool:
        """Notifica o administrador financeiro para efetuar o PIX manual ao fotógrafo."""
        admin_to = (settings.platform_finance_notification_email or "").strip()
        if not admin_to:
            log.warning(
                "PLATFORM_FINANCE_NOTIFICATION_EMAIL não configurado — email de saque ao admin não enviado."
            )
            return False
        base = _site_url()
        subject = f"[Registraaê] Pedido de saque PIX — R$ {amount_brl} — {photographer_email}"
        content_text = f"""
Novo pedido de saque (repasse ao fotógrafo).

ID do pedido: {request_id}
Fotógrafo: {photographer_email}
Álbum: {album_name}
Valor (líquido a pagar): R$ {amount_brl}

Dados PIX informados:
Titular: {account_holder or '(não informado)'}
Tipo de chave: {pix_type or '(não informado)'}
Chave PIX: {pix_key}

Painel: {base}/admin
"""
        content_html = f"""<!DOCTYPE html><html><body style="font-family:Arial,sans-serif;">
<p><strong>Pedido de saque PIX</strong></p>
<p><b>ID:</b> {request_id}<br/>
<b>Fotógrafo:</b> {photographer_email}<br/>
<b>Álbum:</b> {album_name}<br/>
<b>Valor:</b> R$ {amount_brl}</p>
<p><a href="{base}/admin">Abrir painel admin</a></p>
</body></html>"""
        return self._send(
            to_email=admin_to,
            subject=subject,
            content_text=content_text,
            content_html=content_html,
            context="withdrawal_admin",
        )

    def send_withdrawal_request_confirmation_photographer(
        self,
        *,
        photographer_email: str,
        album_name: str,
        amount_brl: str,
    ) -> bool:
        """Confirma ao fotógrafo que o pedido foi registado."""
        subject = f"Pedido de saque recebido — {album_name} — Registraaê"
        content_text = f"""
Olá!

Recebemos seu pedido de saque.

Álbum: {album_name}
Valor solicitado: R$ {amount_brl}

A equipe financeira irá analisar e efetuar o PIX na chave informada.

Atenciosamente,
Equipe Registraaê
"""
        content_html = f"""<!DOCTYPE html><html><body style="font-family:Arial,sans-serif;">
<p>Recebemos seu <strong>pedido de saque</strong>.</p>
<p><b>Álbum:</b> {album_name}<br/><b>Valor:</b> R$ {amount_brl}</p>
</body></html>"""
        return self._send(
            to_email=photographer_email,
            subject=subject,
            content_text=content_text,
            content_html=content_html,
            context="withdrawal_photographer",
        )

    def send_withdrawal_status_update_photographer(
        self,
        *,
        photographer_email: str,
        album_name: str,
        amount_brl: str,
        new_status: str,
        notes: str,
    ) -> bool:
        """Avisa o fotógrafo que o pedido de saque foi pago ou recusado."""
        label = "Pagamento enviado" if new_status == "PAID" else "Pedido atualizado"
        subject = f"{label} — saque {album_name} — Registraaê"
        content_text = f"""
Olá!

Seu pedido de saque foi atualizado.

Estado: {new_status}
Álbum: {album_name}
Valor: R$ {amount_brl}
{f'Observação: {notes}' if notes else ''}

Atenciosamente,
Equipe Registraaê
"""
        return self._send(
            to_email=photographer_email,
            subject=subject,
            content_text=content_text,
            content_html=f"<p>{content_text.replace(chr(10), '<br/>')}</p>",
            context="withdrawal_status",
        )


email_service = EmailService()
