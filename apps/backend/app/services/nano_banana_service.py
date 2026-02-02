"""
Serviço de Nano Banana - Edição automática de fotos com IA
Modelo: Gratuito, baseado em assinatura com limite mensal
"""

import logging
from datetime import datetime, timedelta
from typing import Optional, Tuple
from uuid import UUID

from sqlalchemy.orm import Session
from fastapi import HTTPException, status

from app.models.nano_banana import NanoBananaUsage
from app.models.photo import Photo
from app.models.user import User
from app.services.quality_filter_service import QualityFilterService
from app.core.nano_banana_client import NanoBananaClient
from app.core.config import settings

logger = logging.getLogger(__name__)

# Limites por plano (fotos/mês)
PLAN_LIMITS = {
    "free": 0,              # Sem acesso
    "pro": 500,             # 500 fotos/mês - ~17 fotos/dia
    "pro_plus": 2000,       # 2000 fotos/mês - ~67 fotos/dia
    "enterprise": 100000,   # Praticamente ilimitado
}


class NanoBananaService:
    """Serviço de edição automática de fotos"""
    
    def __init__(self, db: Session):
        self.db = db
        self.quality_filter = QualityFilterService()
        # Inicializar cliente Nano Banana apenas se a API key está configurada
        try:
            self.nano_banana = NanoBananaClient()
        except ValueError:
            logger.warning("GOOGLE_GEMINI_API_KEY não configurada. Nano Banana funcionará em modo mock.")
            self.nano_banana = None
    
    # ============ USAGE MANAGEMENT ============
    
    def get_or_create_usage(self, user_id: UUID, plan: str) -> NanoBananaUsage:
        """Obtém ou cria registro de uso mensal"""
        current_month = datetime.utcnow().strftime("%Y-%m")
        
        usage = self.db.query(NanoBananaUsage).filter_by(user_id=user_id).first()
        
        if not usage:
            # Novo registro
            usage = NanoBananaUsage(
                user_id=user_id,
                photos_processed_this_month=0,
                monthly_limit=PLAN_LIMITS.get(plan, 0),
                current_month=current_month,
                last_reset=datetime.utcnow()
            )
            self.db.add(usage)
            self.db.commit()
            logger.info(f"Uso criado: user={user_id}, limit={PLAN_LIMITS.get(plan, 0)}")
        else:
            # Verificar se precisa resetar (novo mês)
            if usage.current_month != current_month:
                usage.photos_processed_this_month = 0
                usage.current_month = current_month
                usage.monthly_limit = PLAN_LIMITS.get(plan, 0)
                usage.last_reset = datetime.utcnow()
                self.db.add(usage)
                self.db.commit()
                logger.info(f"Uso resetado: user={user_id}")
        
        return usage
    
    def can_process_photo(self, user_id: UUID, plan: str) -> Tuple[bool, int, int]:
        """
        Verifica se usuário pode processar foto
        
        Returns:
            (pode_processar, usado_este_mes, limite)
        """
        usage = self.get_or_create_usage(user_id, plan)
        
        can_process = usage.can_process()
        used = usage.photos_processed_this_month
        limit = usage.monthly_limit
        
        return can_process, used, limit
    
    def increment_usage(self, user_id: UUID) -> dict:
        """Incrementa contador de fotos processadas"""
        usage = self.db.query(NanoBananaUsage).filter_by(user_id=user_id).first()
        
        if not usage:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Registro de uso não encontrado"
            )
        
        usage.photos_processed_this_month += 1
        usage.updated_at = datetime.utcnow()
        self.db.add(usage)
        self.db.commit()
        
        return {
            "used": usage.photos_processed_this_month,
            "limit": usage.monthly_limit,
            "remaining": usage.get_remaining(),
            "limit_reached": usage.photos_processed_this_month >= usage.monthly_limit
        }
    
    # ============ QUALITY FILTERING ============
    
    def filter_photos(self, photo_ids: list[UUID]) -> Tuple[list[UUID], list[dict]]:
        """
        Filtra fotos por qualidade (remove duplicatas, desfocadas, etc)
        
        Returns:
            (photos_to_process, filtered_out)
        """
        to_process = []
        filtered_out = []
        
        for photo_id in photo_ids:
            photo = self.db.query(Photo).filter_by(id=photo_id).first()
            
            if not photo:
                filtered_out.append({
                    "photo_id": str(photo_id),
                    "reason": "Foto não encontrada"
                })
                continue
            
            # Executar filtros
            # TODO: Implementar com OpenCV quando download do S3 for feito
            
            # Por enquanto, passa todas
            to_process.append(photo_id)
        
        return to_process, filtered_out
    
    # ============ NANO BANANA PROCESSING ============
    
    def process_photo(
        self,
        user_id: UUID,
        photo_id: UUID,
        prompt: str = "Melhore a iluminação, cores e contraste"
    ) -> dict:
        """
        Processa uma foto com Nano Banana Fast
        
        Fluxo:
        1. Valida que foto existe
        2. Chama Nano Banana Fast para editar
        3. Incrementa contador de uso
        4. Retorna resultado
        """
        
        # 1. Validar foto
        photo = self.db.query(Photo).filter_by(id=photo_id).first()
        
        if not photo:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Foto não encontrada"
            )
        
        try:
            # 2. Processar com Nano Banana Fast (gratuito)
            if self.nano_banana:
                result = self.nano_banana.edit_image(
                    image_path=photo.original_path,  # TODO: Download do S3
                    prompt=prompt
                )
                
                if not result.get("success"):
                    raise Exception(result.get("error", "Erro ao processar"))
            else:
                # Mock: se não tem API key, simular sucesso
                logger.info(f"Nano Banana em modo mock para foto {photo_id}")
                result = {
                    "success": True,
                    "edited_image_url": photo.original_path
                }
            
            # 3. Marcar foto como processada com IA
            photo.ai_processed = True
            self.db.add(photo)
            self.db.commit()
            
            # 4. Incrementar uso
            usage_info = self.increment_usage(user_id)
            
            logger.info(f"Foto processada: {photo_id}, uso agora: {usage_info['used']}/{usage_info['limit']}")
            
            return {
                "success": True,
                "photo_id": str(photo_id),
                "processed": True,
                "ai_processed": True,
                "edited_url": result.get("edited_image_url"),
                "usage_remaining": usage_info["remaining"],
                "limit_reached": usage_info["limit_reached"]
            }
            
        except Exception as e:
            logger.error(f"Erro ao processar foto {photo_id}: {str(e)}")
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"Erro ao processar: {str(e)}"
            )
    
    # ============ BATCH PROCESSING ============
    
    def batch_process_album(
        self,
        user_id: UUID,
        album_id: UUID,
        photo_ids: list[UUID],
        plan: str
    ) -> dict:
        """
        Processa lote de fotos automaticamente
        
        Fluxo:
        1. Filtra fotos por qualidade
        2. Processa as que passaram com Nano Banana
        3. Respeita limite mensal
        4. Retorna resultado detalhado
        """
        
        from app.models.album import Album
        
        # Validar que usuário é dono do álbum
        album = self.db.query(Album).filter_by(id=album_id, photographer_id=user_id).first()
        
        if not album:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Álbum não encontrado ou você não é o dono"
            )
        
        # Verificar se pode processar (tem limite)
        can_process, used, limit = self.can_process_photo(user_id, plan)
        
        if limit == 0:
            raise HTTPException(
                status_code=status.HTTP_402_PAYMENT_REQUIRED,
                detail="Seu plano não inclui acesso a Nano Banana"
            )
        
        # Fase 1: Filtrar fotos
        photos_to_process, filtered_out = self.filter_photos(photo_ids)
        
        processed = []
        failed = []
        
        # Fase 2: Processar fotos que passaram
        for photo_id in photos_to_process:
            # Verificar se atingiu limite
            usage = self.db.query(NanoBananaUsage).filter_by(user_id=user_id).first()
            if usage.photos_processed_this_month >= usage.monthly_limit:
                failed.append({
                    "photo_id": str(photo_id),
                    "reason": "Limite mensal atingido"
                })
                break
            
            try:
                result = self.process_photo(user_id, photo_id)
                processed.append(result)
                
            except Exception as e:
                failed.append({
                    "photo_id": str(photo_id),
                    "reason": str(e)
                })
        
        # Retornar resultado
        usage = self.get_or_create_usage(user_id, plan)
        
        return {
            "success": True,
            "album_id": str(album_id),
            "processed": len(processed),              # Processadas
            "filtered_out": len(filtered_out),        # Removidas por qualidade
            "skipped_count": len(failed),             # Falharam
            "usage_after": {
                "photos_processed_this_month": usage.photos_processed_this_month,
                "monthly_limit": usage.monthly_limit,
                "remaining": usage.get_remaining(),
                "percentage_used": (usage.photos_processed_this_month / usage.monthly_limit * 100) if usage.monthly_limit > 0 else 0,
                "plan": "pro",
                "last_reset": usage.last_reset.isoformat() if usage.last_reset else None
            }
        }
