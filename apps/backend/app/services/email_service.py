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


# Instância global do serviço
email_service = EmailService()
