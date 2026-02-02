"""
Serviço de Nano Banana - Orquestração de processamento de fotos
"""

import logging
from datetime import datetime
from typing import Optional, Tuple
from uuid import UUID

from sqlalchemy.orm import Session
from fastapi import HTTPException, status

from app.models.nano_banana import NanoBananaTokens, NanoBananaTransaction
from app.models.photo import Photo
from app.models.user import User
from app.services.quality_filter_service import QualityFilterService
from app.core.google_gemini import get_gemini_client
from app.core.config import settings

logger = logging.getLogger(__name__)


# Tabela de custos de tokens por operação
TOKEN_COSTS = {
    "nano_banana_basic": 50,      # Edição simples
    "nano_banana_pro": 100,       # Nano Banana Pro com Thinking
    "batch_processing": 250,      # Processar lote de fotos
}

# Limites de tokens por plano (tokens/mês)
PLAN_LIMITS = {
    "free": 50,           # Trial
    "basic": 500,         # R$ 9,90
    "pro": 2000,          # R$ 29,90
    "enterprise": 10000,  # R$ 99,90
}


class NanoBananaService:
    """Serviço central para Nano Banana"""
    
    def __init__(self, db: Session):
        self.db = db
    
    # ============ TOKEN MANAGEMENT ============
    
    def get_or_create_token_balance(self, user_id: UUID) -> NanoBananaTokens:
        """Obtém ou cria saldo de tokens para usuário"""
        tokens = self.db.query(NanoBananaTokens).filter_by(user_id=user_id).first()
        
        if not tokens:
            tokens = NanoBananaTokens(
                user_id=user_id,
                balance=50,  # Free tier padrão
                plan="free"
            )
            self.db.add(tokens)
            self.db.commit()
            logger.info(f"Criado saldo de tokens para usuário {user_id}")
        
        return tokens
    
    def get_balance(self, user_id: UUID) -> dict:
        """Retorna saldo de tokens do usuário"""
        tokens = self.get_or_create_token_balance(user_id)
        
        return {
            "balance": tokens.balance,
            "plan": tokens.plan,
            "total_used": tokens.total_used,
            "monthly_limit": PLAN_LIMITS.get(tokens.plan, 0),
            "last_reset": tokens.last_reset
        }
    
    def has_sufficient_tokens(
        self,
        user_id: UUID,
        tokens_needed: int
    ) -> Tuple[bool, int]:
        """
        Verifica se usuário tem tokens suficientes
        
        Returns:
            (has_tokens, balance)
        """
        tokens = self.get_or_create_token_balance(user_id)
        has_tokens = tokens.balance >= tokens_needed
        
        return has_tokens, tokens.balance
    
    def deduct_tokens(
        self,
        user_id: UUID,
        amount: int,
        photo_id: UUID,
        prompt: str
    ) -> NanoBananaTransaction:
        """Deduz tokens e cria registro de transação"""
        
        tokens = self.get_or_create_token_balance(user_id)
        
        if tokens.balance < amount:
            raise HTTPException(
                status_code=status.HTTP_402_PAYMENT_REQUIRED,
                detail=f"Saldo insuficiente. Você tem {tokens.balance} tokens, precisava de {amount}"
            )
        
        # Criar transação
        transaction = NanoBananaTransaction(
            user_id=user_id,
            photo_id=photo_id,
            tokens_used=amount,
            prompt=prompt,
            status="pending"
        )
        
        # Atualizar saldo
        tokens.balance -= amount
        tokens.total_used += amount
        tokens.updated_at = datetime.utcnow()
        
        self.db.add(transaction)
        self.db.add(tokens)
        self.db.commit()
        
        logger.info(f"Tokens deduzidos: user={user_id}, amount={amount}, new_balance={tokens.balance}")
        
        return transaction
    
    def refund_tokens(self, user_id: UUID, amount: int, transaction_id: UUID):
        """Reembolsa tokens em caso de erro"""
        
        tokens = self.get_or_create_token_balance(user_id)
        transaction = self.db.query(NanoBananaTransaction).filter_by(id=transaction_id).first()
        
        if not transaction:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Transação não encontrada"
            )
        
        # Reembolsar
        tokens.balance += amount
        tokens.total_used -= amount
        tokens.updated_at = datetime.utcnow()
        
        transaction.status = "refunded"
        
        self.db.add(tokens)
        self.db.add(transaction)
        self.db.commit()
        
        logger.info(f"Tokens reembolsados: user={user_id}, amount={amount}")
    
    # ============ QUALITY CHECK ============
    
    def check_photo_quality(
        self,
        user_id: UUID,
        photo_id: UUID
    ) -> dict:
        """
        Verifica qualidade da foto antes de processar
        """
        
        # Validar que foto existe e pertence ao usuário
        photo = self.db.query(Photo).filter_by(id=photo_id).first()
        
        if not photo:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Foto não encontrada"
            )
        
        # TODO: Implementar download de S3 e análise de qualidade
        # Por enquanto, retornar mock
        
        quality_report = {
            "photo_id": str(photo_id),
            "passed": True,
            "can_process": True,
            "issues": [],
            "recommendation": None
        }
        
        return quality_report
    
    # ============ PROCESSING ============
    
    def process_photo(
        self,
        user_id: UUID,
        photo_id: UUID,
        prompt: str,
        style: Optional[str] = None,
        advanced_options: Optional[dict] = None
    ) -> dict:
        """
        Processa foto com Nano Banana
        
        Fluxo:
        1. Validar foto
        2. Verificar qualidade
        3. Verificar saldo de tokens
        4. Chamar API Gemini
        5. Deduzir tokens
        6. Salvar resultado
        """
        
        # 1. Validar foto
        photo = self.db.query(Photo).filter_by(id=photo_id).first()
        
        if not photo:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Foto não encontrada"
            )
        
        # Verificar se foto pertence ao usuário (através do álbum)
        # TODO: Implementar validação de propriedade
        
        # 2. Verificar qualidade
        quality_check = self.check_photo_quality(user_id, photo_id)
        
        if not quality_check["can_process"]:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail={
                    "error": "Foto não passou na verificação de qualidade",
                    "issues": quality_check["issues"],
                    "recommendation": quality_check["recommendation"]
                }
            )
        
        # 3. Verificar saldo
        tokens_needed = TOKEN_COSTS["nano_banana_pro"]
        has_tokens, balance = self.has_sufficient_tokens(user_id, tokens_needed)
        
        if not has_tokens:
            raise HTTPException(
                status_code=status.HTTP_402_PAYMENT_REQUIRED,
                detail=f"Saldo insuficiente. Você tem {balance} tokens, precisa de {tokens_needed}"
            )
        
        # 4. Deduzir tokens e criar transação
        transaction = self.deduct_tokens(
            user_id=user_id,
            amount=tokens_needed,
            photo_id=photo_id,
            prompt=prompt
        )
        
        try:
            # 5. Chamar API Gemini
            result = self._call_gemini_api(
                photo_data=photo.original_path,  # TODO: Download do S3
                prompt=prompt,
                style=style,
                advanced_options=advanced_options
            )
            
            if result.get("error"):
                raise Exception(result["error"])
            
            # Atualizar tokens reais utilizados
            actual_tokens_used = result.get("tokens_used", tokens_needed)
            token_difference = tokens_needed - actual_tokens_used
            
            if token_difference > 0:
                # Se usou menos tokens, reembolsar a diferença
                tokens_obj = self.get_or_create_token_balance(user_id)
                tokens_obj.balance += token_difference
                tokens_obj.total_used -= token_difference
                self.db.add(tokens_obj)
            
            # Mock: salvar resultado (TODO: Upload para S3)
            result_photo_id = None
            
            # 6. Atualizar transação como completa
            transaction.status = "completed"
            transaction.result_photo_id = result_photo_id
            transaction.tokens_used = actual_tokens_used
            transaction.completed_at = datetime.utcnow()
            self.db.add(transaction)
            self.db.commit()
            
            logger.info(f"Foto processada com sucesso. User: {user_id}, Tokens: {actual_tokens_used}")
            
            return {
                "success": True,
                "photo_id": str(photo_id),
                "processed_photo_url": "https://placeholder.com/processed.jpg",  # TODO: URL real do S3
                "tokens_used": actual_tokens_used,
                "tokens_remaining": self.get_or_create_token_balance(user_id).balance,
                "processing_time_ms": 3000
            }
            
        except Exception as e:
            # Em caso de erro, reembolsar tokens
            logger.error(f"Erro ao processar foto: {str(e)}")
            self.refund_tokens(user_id, tokens_needed, transaction.id)
            
            transaction.status = "failed"
            transaction.error_message = str(e)
            self.db.add(transaction)
            self.db.commit()
            
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"Erro ao processar foto: {str(e)}"
            )
    
    def _call_gemini_api(
        self,
        photo_data: bytes,
        prompt: str,
        style: Optional[str] = None,
        advanced_options: Optional[dict] = None
    ) -> dict:
        """
        Chama Google Gemini API para processar foto
        
        Args:
            photo_data: Dados binários da foto
            prompt: Prompt de processamento
            style: Estilo opcional
            advanced_options: Opções avançadas
            
        Returns:
            Dicionário com resultado ou erro
        """
        try:
            gemini = get_gemini_client()
            
            result = gemini.process_image(
                image_data=photo_data,
                prompt=prompt,
                style=style,
                advanced_options=advanced_options
            )
            
            return result
            
        except Exception as e:
            logger.error(f"Erro ao chamar Gemini API: {str(e)}")
            return {
                "result": None,
                "tokens_used": 0,
                "error": f"Erro ao processar com Nano Banana: {str(e)}"
            }
    
    # ============ TRANSACTIONS ============
    
    def get_transactions(
        self,
        user_id: UUID,
        skip: int = 0,
        limit: int = 10
    ) -> Tuple[list, int]:
        """Lista transações do usuário"""
        
        query = self.db.query(NanoBananaTransaction).filter_by(user_id=user_id)
        total = query.count()
        
        transactions = query.order_by(
            NanoBananaTransaction.created_at.desc()
        ).offset(skip).limit(limit).all()
        
        return transactions, total
    
    # ============ PLAN MANAGEMENT ============
    
    def upgrade_plan(self, user_id: UUID, new_plan: str) -> dict:
        """Faz upgrade do plano do usuário"""
        
        if new_plan not in PLAN_LIMITS:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Plano inválido: {new_plan}"
            )
        
        tokens = self.get_or_create_token_balance(user_id)
        old_plan = tokens.plan
        
        # TODO: Implementar pagamento
        # Por enquanto, apenas mudar o plano
        
        tokens.plan = new_plan
        tokens.balance = PLAN_LIMITS[new_plan]
        tokens.updated_at = datetime.utcnow()
        
        self.db.add(tokens)
        self.db.commit()
        
        logger.info(f"Plano atualizado: user={user_id}, {old_plan} -> {new_plan}")
        
        return {
            "success": True,
            "old_plan": old_plan,
            "new_plan": new_plan,
            "new_balance": PLAN_LIMITS[new_plan],
            "monthly_limit": PLAN_LIMITS[new_plan]
        }
    
    # ============ BATCH PROCESSING ============
    
    def batch_process_album(
        self,
        user_id: UUID,
        album_id: UUID,
        photo_ids: list[UUID]
    ) -> dict:
        """
        Processa lote de fotos para um álbum automaticamente.
        
        Fluxo:
        1. Valida que usuário é dono do álbum
        2. Para cada foto: verifica qualidade
        3. Remove fotos que falharam (duplicatas, desfocadas, etc)
        4. Processa as que passaram com Nano Banana
        5. Retorna resultado completo
        """
        
        from app.models.album import Album
        
        # Validar que usuário é dono do álbum
        album = self.db.query(Album).filter_by(id=album_id, photographer_id=user_id).first()
        
        if not album:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Álbum não encontrado ou você não é o dono"
            )
        
        processed = []
        removed = []
        failed = []
        tokens_used_total = 0
        
        # Processar cada foto
        for photo_id in photo_ids:
            try:
                # 1. Verifica qualidade
                quality_check = self.check_photo_quality(user_id, photo_id)
                
                if not quality_check["can_process"]:
                    # Foto não passou - remover
                    removed.append({
                        "photo_id": str(photo_id),
                        "reason": quality_check.get("issues", [{}])[0].get("message", "Qualidade insuficiente"),
                        "issues": quality_check.get("issues", [])
                    })
                    logger.info(f"Foto removida do batch: {photo_id}, razão: {quality_check.get('issues')}")
                    continue
                
                # 2. Verifica saldo de tokens
                tokens_needed = TOKEN_COSTS["nano_banana_pro"]
                has_tokens, balance = self.has_sufficient_tokens(user_id, tokens_needed)
                
                if not has_tokens:
                    # Saldo insuficiente para processar mais
                    failed.append({
                        "photo_id": str(photo_id),
                        "reason": f"Saldo insuficiente. Precisa de {tokens_needed}, tem {balance}"
                    })
                    logger.warning(f"Saldo insuficiente para processar {photo_id}")
                    break  # Para de processar mais fotos
                
                # 3. Deduz tokens e cria transação
                transaction = self.deduct_tokens(
                    user_id=user_id,
                    amount=tokens_needed,
                    photo_id=photo_id,
                    prompt="Processamento automático de lote - melhoria de iluminação e cores"
                )
                
                try:
                    # 4. Chama Google Gemini
                    result = self._call_gemini_api(
                        photo_data=b"",  # TODO: Download do S3
                        prompt="Melhorar iluminação, cores e contraste automaticamente",
                        style="professional",
                        advanced_options=None
                    )
                    
                    if result.get("error"):
                        raise Exception(result["error"])
                    
                    # 5. Atualiza transação
                    transaction.status = "completed"
                    transaction.result_photo_id = photo_id  # TODO: Seria a foto processada
                    transaction.completed_at = datetime.utcnow()
                    self.db.add(transaction)
                    self.db.commit()
                    
                    tokens_used_total += tokens_needed
                    
                    processed.append({
                        "photo_id": str(photo_id),
                        "status": "completed",
                        "tokens_used": tokens_needed
                    })
                    
                    logger.info(f"Foto processada com sucesso no batch: {photo_id}")
                    
                except Exception as e:
                    # Reembolsa tokens se falhar
                    self.refund_tokens(user_id, tokens_needed, transaction.id)
                    tokens_used_total -= tokens_needed
                    
                    failed.append({
                        "photo_id": str(photo_id),
                        "reason": f"Erro ao processar: {str(e)}"
                    })
                    
                    logger.error(f"Erro ao processar foto {photo_id}: {str(e)}")
                    
            except Exception as e:
                failed.append({
                    "photo_id": str(photo_id),
                    "reason": f"Erro inesperado: {str(e)}"
                })
                logger.error(f"Erro inesperado ao processar {photo_id}: {str(e)}")
        
        # Retornar resultado
        final_balance = self.get_or_create_token_balance(user_id).balance
        
        return {
            "success": True,
            "album_id": str(album_id),
            "processed_count": len(processed),
            "removed_count": len(removed),
            "failed_count": len(failed),
            "total_photos": len(photo_ids),
            "tokens_used": tokens_used_total,
            "tokens_remaining": final_balance,
            "details": {
                "processed": processed,
                "removed": removed,
                "failed": failed
            },
            "message": f"Importação concluída: {len(processed)} processadas, {len(removed)} removidas, {len(failed)} falhadas"
        }
