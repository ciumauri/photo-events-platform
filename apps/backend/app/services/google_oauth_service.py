"""
Serviço de Google OAuth 2.0 para Nano Banana
Gerencia autenticação e tokens Google do usuário
"""

import logging
from typing import Optional, Dict, Any
from datetime import datetime, timedelta, timezone
from uuid import UUID

import httpx
from sqlalchemy.orm import Session
from fastapi import HTTPException, status

from app.core.config import settings
from app.models.user import User

logger = logging.getLogger(__name__)


class GoogleOAuthService:
    """Serviço para gerenciar OAuth 2.0 com Google"""
    
    TOKEN_ENDPOINT = "https://oauth2.googleapis.com/token"
    USERINFO_ENDPOINT = "https://www.googleapis.com/oauth2/v2/userinfo"
    REVOKE_ENDPOINT = "https://oauth2.googleapis.com/revoke"
    
    def __init__(self):
        """Inicializa serviço OAuth"""
        # Se não estiverem configuradas, usar valores padrão (para desenvolvimento)
        if not settings.google_oauth_client_id:
            logger.warning("GOOGLE_OAUTH_CLIENT_ID não configurada. Usar valores padrão para desenvolvimento.")
            # Usar valores que você pode obter em https://console.cloud.google.com
            self.client_id = "YOUR_GOOGLE_OAUTH_CLIENT_ID"
        else:
            self.client_id = settings.google_oauth_client_id
        
        if not settings.google_oauth_client_secret:
            logger.warning("GOOGLE_OAUTH_CLIENT_SECRET não configurada. Usar valores padrão para desenvolvimento.")
            self.client_secret = "YOUR_GOOGLE_OAUTH_CLIENT_SECRET"
        else:
            self.client_secret = settings.google_oauth_client_secret
        
        self.redirect_uri = settings.google_oauth_redirect_uri
        self.timeout = httpx.Timeout(30.0)
    
    def get_authorization_url(self, state: str) -> str:
        """
        Gera URL para redirecionamento do usuário ao Google
        
        Args:
            state: Token CSRF para validação
            
        Returns:
            URL de autorização do Google
        """
        params = {
            "client_id": self.client_id,
            "redirect_uri": self.redirect_uri,
            "response_type": "code",
            "scope": "openid email profile",  # OAuth apenas para login, não para Gemini
            "state": state,
            "access_type": "offline",  # Para obter refresh token
            "prompt": "consent"
        }
        
        query_string = "&".join([f"{k}={v}" for k, v in params.items()])
        return f"https://accounts.google.com/o/oauth2/v2/auth?{query_string}"
    
    def exchange_code_for_tokens(self, code: str) -> Dict[str, Any]:
        """
        Troca código de autorização por access token
        
        Args:
            code: Código de autorização do Google
            
        Returns:
            Dicionário com access_token, refresh_token, expires_in, etc
            
        Raises:
            HTTPException: Se falhar a troca
        """
        try:
            payload = {
                "code": code,
                "client_id": self.client_id,
                "client_secret": self.client_secret,
                "redirect_uri": self.redirect_uri,
                "grant_type": "authorization_code"
            }
            
            with httpx.Client(timeout=self.timeout) as client:
                response = client.post(self.TOKEN_ENDPOINT, data=payload)
                response.raise_for_status()
            
            result = response.json()
            
            logger.info("Código trocado por tokens com sucesso")
            
            return result
        
        except httpx.HTTPError as e:
            logger.error(f"Erro ao trocar código por tokens: {str(e)}")
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Erro ao autenticar com Google"
            )
    
    def refresh_access_token(self, refresh_token: str) -> Dict[str, Any]:
        """
        Renova access token usando refresh token
        
        Args:
            refresh_token: Refresh token do Google
            
        Returns:
            Novo access_token e expires_in
            
        Raises:
            HTTPException: Se falhar a renovação
        """
        try:
            payload = {
                "client_id": self.client_id,
                "client_secret": self.client_secret,
                "refresh_token": refresh_token,
                "grant_type": "refresh_token"
            }
            
            with httpx.Client(timeout=self.timeout) as client:
                response = client.post(self.TOKEN_ENDPOINT, data=payload)
                response.raise_for_status()
            
            result = response.json()
            
            logger.info("Access token renovado com sucesso")
            
            return result
        
        except httpx.HTTPError as e:
            logger.error(f"Erro ao renovar access token: {str(e)}")
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Erro ao renovar autenticação Google"
            )
    
    def get_user_info(self, access_token: str) -> Dict[str, Any]:
        """
        Obtém informações do usuário do Google
        
        Args:
            access_token: Access token válido
            
        Returns:
            Dicionário com id, email, name, picture, etc
            
        Raises:
            HTTPException: Se token inválido
        """
        try:
            headers = {
                "Authorization": f"Bearer {access_token}"
            }
            
            with httpx.Client(timeout=self.timeout) as client:
                response = client.get(self.USERINFO_ENDPOINT, headers=headers)
                response.raise_for_status()
            
            result = response.json()
            
            logger.info(f"Informações do usuário obtidas: {result.get('email')}")
            
            return result
        
        except httpx.HTTPError as e:
            logger.error(f"Erro ao obter informações do usuário: {str(e)}")
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Token Google inválido ou expirado"
            )
    
    def validate_access_token(self, access_token: str) -> bool:
        """
        Valida se um access token é válido
        
        Args:
            access_token: Token a validar
            
        Returns:
            True se válido, False caso contrário
        """
        try:
            self.get_user_info(access_token)
            return True
        except HTTPException:
            return False
    
    def revoke_token(self, token: str) -> bool:
        """
        Revoga um token Google (logout)
        
        Args:
            token: Token a revogar
            
        Returns:
            True se revogado com sucesso
        """
        try:
            payload = {"token": token}
            
            with httpx.Client(timeout=self.timeout) as client:
                response = client.post(self.REVOKE_ENDPOINT, data=payload)
                response.raise_for_status()
            
            logger.info("Token revogado com sucesso")
            return True
        
        except httpx.HTTPError as e:
            logger.warning(f"Erro ao revogar token: {str(e)}")
            return False
    
    def ensure_valid_google_token(
        self,
        user: User,
        db: Session
    ) -> Optional[str]:
        """
        Garante que o usuário tem um access token válido
        Renova automaticamente se expirado
        
        Args:
            user: Usuário
            db: Sessão do banco
            
        Returns:
            Access token válido ou None
            
        Raises:
            HTTPException: Se não conseguir renovar
        """
        # Se não tem token, retornar None
        if not user.google_access_token:
            logger.warning(f"Usuário {user.email} não tem token Google")
            return None
        
        # Verificar se token expirou
        if user.google_token_expires_at:
            now = datetime.now(timezone.utc)
            expires_at = user.google_token_expires_at
            
            # Converter para aware se for naive
            if expires_at.tzinfo is None:
                # Se for naive, assumir que é UTC
                expires_at = expires_at.replace(tzinfo=timezone.utc)
            
            # Se expira em menos de 5 minutos, renovar
            if expires_at <= now + timedelta(minutes=5):
                logger.info(f"Token expirou ou vai expirar em breve. Renovando...")
                
                if not user.google_refresh_token:
                    logger.error(f"Usuário {user.email} não tem refresh token")
                    return None
                
                try:
                    # Renovar token
                    result = self.refresh_access_token(user.google_refresh_token)
                    new_access_token = result.get("access_token")
                    
                    # Atualizar no banco
                    user.google_access_token = new_access_token
                    expires_in = result.get("expires_in", 3600)
                    user.google_token_expires_at = datetime.now(timezone.utc) + timedelta(seconds=expires_in)
                    
                    # Se retornar novo refresh token, atualizar também
                    if "refresh_token" in result:
                        user.google_refresh_token = result.get("refresh_token")
                    
                    db.add(user)
                    db.commit()
                    
                    logger.info(f"✅ Token renovado para {user.email}")
                    return new_access_token
                
                except Exception as e:
                    logger.error(f"Erro ao renovar token: {str(e)}")
                    return None
        
        # Token válido
        logger.info(f"✅ Token válido para {user.email}")
        return user.google_access_token


# Instância global
_oauth_service: Optional[GoogleOAuthService] = None


def get_oauth_service() -> GoogleOAuthService:
    """
    Obtém instância do serviço OAuth (singleton)
    
    Returns:
        Instância do GoogleOAuthService
    """
    global _oauth_service
    
    if _oauth_service is None:
        _oauth_service = GoogleOAuthService()
    
    return _oauth_service
