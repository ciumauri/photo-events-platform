"""
Serviço de envio de emails usando SendGrid
"""
from sendgrid import SendGridAPIClient
from sendgrid.helpers.mail import Mail, Email, To, Content
from app.core.config import settings
import secrets
import string


class EmailService:
    def __init__(self):
        self.api_key = settings.sendgrid_api_key
        self.from_email = settings.sendgrid_from_email
        self.from_name = settings.sendgrid_from_name
        self.client = SendGridAPIClient(self.api_key) if self.api_key else None

    def _generate_temp_password(self) -> str:
        """Gera uma senha temporária aleatória"""
        alphabet = string.ascii_letters + string.digits
        return "".join(secrets.choice(alphabet) for i in range(12))

    def send_welcome_email(self, email: str, temp_password: str, is_new_user: bool = True) -> bool:
        """
        Envia email de boas-vindas com senha temporária
        
        Args:
            email: Email do destinatário
            temp_password: Senha temporária gerada
            is_new_user: Se True, conta foi criada. Se False, foi vinculada a conta existente
        """
        if not self.client:
            print(f"[Email Service] SendGrid não configurado. Email não enviado para {email}")
            return False

        try:
            subject = "Bem-vindo ao Registraaê!" if is_new_user else "Sua conta foi vinculada - Registraaê"
            
            content_text = f"""
Olá!

{'Sua conta foi criada com sucesso' if is_new_user else 'Sua compra foi vinculada à sua conta existente'} no Registraaê.

Para acessar sua conta, use:
Email: {email}
Senha temporária: {temp_password}

IMPORTANTE: Por favor, altere sua senha ao fazer login pela primeira vez.

Acesse: {settings.cors_origins_list[0] if settings.cors_origins_list else 'http://localhost:3000'}/login

Suas fotos compradas estão disponíveis em "Minhas Fotos".

Atenciosamente,
Equipe Registraaê
            """

            content_html = f"""
<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <style>
        body {{ font-family: Arial, sans-serif; line-height: 1.6; color: #333; }}
        .container {{ max-width: 600px; margin: 0 auto; padding: 20px; }}
        .header {{ background-color: #f97316; color: white; padding: 20px; text-align: center; }}
        .content {{ padding: 20px; background-color: #f9fafb; }}
        .credentials {{ background-color: white; padding: 15px; border-radius: 5px; margin: 20px 0; }}
        .button {{ display: inline-block; padding: 12px 24px; background-color: #f97316; color: white; text-decoration: none; border-radius: 5px; margin: 20px 0; }}
        .footer {{ text-align: center; padding: 20px; color: #666; font-size: 12px; }}
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>Registraaê</h1>
        </div>
        <div class="content">
            <h2>{'Bem-vindo!' if is_new_user else 'Sua conta foi vinculada!'}</h2>
            <p>{'Sua conta foi criada com sucesso' if is_new_user else 'Sua compra foi vinculada à sua conta existente'} no Registraaê.</p>
            
            <div class="credentials">
                <p><strong>Email:</strong> {email}</p>
                <p><strong>Senha temporária:</strong> {temp_password}</p>
            </div>
            
            <p><strong>IMPORTANTE:</strong> Por favor, altere sua senha ao fazer login pela primeira vez.</p>
            
            <a href="{settings.cors_origins_list[0] if settings.cors_origins_list else 'http://localhost:3000'}/login" class="button">Fazer Login</a>
            
            <p>Suas fotos compradas estão disponíveis em "Minhas Fotos".</p>
        </div>
        <div class="footer">
            <p>Atenciosamente,<br>Equipe Registraaê</p>
        </div>
    </div>
</body>
</html>
            """

            message = Mail(
                from_email=Email(self.from_email, self.from_name),
                to_emails=To(email),
                subject=subject,
                plain_text_content=Content("text/plain", content_text),
                html_content=Content("text/html", content_html)
            )

            response = self.client.send(message)
            
            if response.status_code in [200, 201, 202]:
                print(f"[Email Service] Email enviado com sucesso para {email}")
                return True
            else:
                print(f"[Email Service] Erro ao enviar email: {response.status_code} - {response.body}")
                return False

        except Exception as e:
            print(f"[Email Service] Erro ao enviar email para {email}: {str(e)}")
            return False

    def send_purchase_confirmation(self, email: str, order_id: str, photos_count: int) -> bool:
        """
        Envia email de confirmação de compra
        
        Args:
            email: Email do destinatário
            order_id: ID do pedido
            photos_count: Número de fotos compradas
        """
        if not self.client:
            print(f"[Email Service] SendGrid não configurado. Email não enviado para {email}")
            return False

        try:
            subject = f"Compra confirmada - {photos_count} foto(s) - Registraaê"
            
            content_text = f"""
Olá!

Sua compra foi confirmada com sucesso!

Pedido: {order_id}
Fotos: {photos_count}

Suas fotos estão disponíveis para download em "Minhas Fotos".

Acesse: {settings.cors_origins_list[0] if settings.cors_origins_list else 'http://localhost:3000'}/minhas-fotos

Atenciosamente,
Equipe Registraaê
            """

            content_html = f"""
<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <style>
        body {{ font-family: Arial, sans-serif; line-height: 1.6; color: #333; }}
        .container {{ max-width: 600px; margin: 0 auto; padding: 20px; }}
        .header {{ background-color: #f97316; color: white; padding: 20px; text-align: center; }}
        .content {{ padding: 20px; background-color: #f9fafb; }}
        .info {{ background-color: white; padding: 15px; border-radius: 5px; margin: 20px 0; }}
        .button {{ display: inline-block; padding: 12px 24px; background-color: #f97316; color: white; text-decoration: none; border-radius: 5px; margin: 20px 0; }}
        .footer {{ text-align: center; padding: 20px; color: #666; font-size: 12px; }}
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>Compra Confirmada!</h1>
        </div>
        <div class="content">
            <p>Sua compra foi confirmada com sucesso!</p>
            
            <div class="info">
                <p><strong>Pedido:</strong> {order_id}</p>
                <p><strong>Fotos:</strong> {photos_count}</p>
            </div>
            
            <p>Suas fotos estão disponíveis para download em "Minhas Fotos".</p>
            
            <a href="{settings.cors_origins_list[0] if settings.cors_origins_list else 'http://localhost:3000'}/minhas-fotos" class="button">Ver Minhas Fotos</a>
        </div>
        <div class="footer">
            <p>Atenciosamente,<br>Equipe Registraaê</p>
        </div>
    </div>
</body>
</html>
            """

            message = Mail(
                from_email=Email(self.from_email, self.from_name),
                to_emails=To(email),
                subject=subject,
                plain_text_content=Content("text/plain", content_text),
                html_content=Content("text/html", content_html)
            )

            response = self.client.send(message)
            
            if response.status_code in [200, 201, 202]:
                print(f"[Email Service] Email de confirmação enviado para {email}")
                return True
            else:
                print(f"[Email Service] Erro ao enviar email: {response.status_code} - {response.body}")
                return False

        except Exception as e:
            print(f"[Email Service] Erro ao enviar email para {email}: {str(e)}")
            return False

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
            print(
                "[Email Service] PLATFORM_FINANCE_NOTIFICATION_EMAIL não configurado — "
                "email ao admin sobre saque não enviado."
            )
            return False
        if not self.client:
            print("[Email Service] SendGrid não configurado.")
            return False
        base = settings.cors_origins_list[0] if settings.cors_origins_list else "http://localhost:3000"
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

Confira no painel Admin → Financeiro e efetue o PIX pelo seu banco.

Painel: {base}/admin

Atenciosamente,
Sistema Registraaê
"""
        content_html = f"""<!DOCTYPE html><html><head><meta charset="utf-8"/></head><body style="font-family:Arial,sans-serif;">
<p><strong>Pedido de saque PIX</strong></p>
<p><b>ID:</b> {request_id}<br/>
<b>Fotógrafo:</b> {photographer_email}<br/>
<b>Álbum:</b> {album_name}<br/>
<b>Valor:</b> R$ {amount_brl}</p>
<p><b>Titular:</b> {account_holder or "—"}<br/>
<b>Tipo:</b> {pix_type or "—"}<br/>
<b>Chave PIX:</b> {pix_key}</p>
<p><a href="{base}/admin">Abrir painel admin</a></p>
</body></html>"""
        try:
            message = Mail(
                from_email=Email(self.from_email, self.from_name),
                to_emails=To(admin_to),
                subject=subject,
                plain_text_content=Content("text/plain", content_text),
                html_content=Content("text/html", content_html),
            )
            response = self.client.send(message)
            return response.status_code in [200, 201, 202]
        except Exception as e:
            print(f"[Email Service] Erro ao notificar admin do saque: {e}")
            return False

    def send_withdrawal_request_confirmation_photographer(
        self,
        *,
        photographer_email: str,
        album_name: str,
        amount_brl: str,
    ) -> bool:
        """Confirma ao fotógrafo que o pedido foi registado."""
        if not self.client:
            print("[Email Service] SendGrid não configurado.")
            return False
        subject = f"Pedido de saque recebido — {album_name} — Registraaê"
        content_text = f"""
Olá!

Recebemos seu pedido de saque.

Álbum: {album_name}
Valor solicitado: R$ {amount_brl}

A equipe financeira irá analisar e efetuar o PIX na chave informada. Você receberá outro aviso quando o pagamento for concluído.

Atenciosamente,
Equipe Registraaê
"""
        content_html = f"""<!DOCTYPE html><html><body style="font-family:Arial,sans-serif;">
<p>Recebemos seu <strong>pedido de saque</strong>.</p>
<p><b>Álbum:</b> {album_name}<br/><b>Valor:</b> R$ {amount_brl}</p>
<p>O repasse será feito na chave PIX que você informou.</p>
</body></html>"""
        try:
            message = Mail(
                from_email=Email(self.from_email, self.from_name),
                to_emails=To(photographer_email),
                subject=subject,
                plain_text_content=Content("text/plain", content_text),
                html_content=Content("text/html", content_html),
            )
            response = self.client.send(message)
            return response.status_code in [200, 201, 202]
        except Exception as e:
            print(f"[Email Service] Erro ao confirmar saque ao fotógrafo: {e}")
            return False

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
        if not self.client:
            return False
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
        try:
            message = Mail(
                from_email=Email(self.from_email, self.from_name),
                to_emails=To(photographer_email),
                subject=subject,
                plain_text_content=Content("text/plain", content_text),
                html_content=Content("text/html", f"<p>{content_text.replace(chr(10), '<br/>')}</p>"),
            )
            response = self.client.send(message)
            return response.status_code in [200, 201, 202]
        except Exception as e:
            print(f"[Email Service] Erro status saque: {e}")
            return False


# Instância global do serviço
email_service = EmailService()
