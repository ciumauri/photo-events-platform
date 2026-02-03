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
    "free": 0,  # Sem acesso
    "pro": 500,  # 500 fotos/mês - ~17 fotos/dia
    "pro_plus": 2000,  # 2000 fotos/mês - ~67 fotos/dia
    "enterprise": 100000,  # Praticamente ilimitado
}


class NanoBananaService:
    """Serviço de edição automática de fotos"""

    def __init__(self, db: Session, google_access_token: Optional[str] = None, user_id: Optional[UUID] = None):
        """
        Inicializa serviço Nano Banana
        
        Args:
            db: Sessão do banco de dados
            google_access_token: [DEPRECATED] Não usado mais - OAuth requer escopos invasivos
            user_id: ID do usuário para buscar API Key própria (BYOK - Bring Your Own Key)
        """
        self.db = db
        self.quality_filter = QualityFilterService()
        
        # Buscar API Key do usuário (BYOK) se disponível
        user_api_key = None
        if user_id:
            user = self.db.query(User).filter(User.id == user_id).first()
            if user and user.gemini_api_key_encrypted:
                from app.services.encryption_service import decrypt_api_key
                user_api_key = decrypt_api_key(user.gemini_api_key_encrypted)
                logger.info(f"✅ API Key do usuário encontrada (BYOK)!")
        
        # Inicializar cliente Nano Banana
        # Prioridade: 1) API Key do usuário (BYOK), 2) API Key do sistema
        # OAuth foi removido porque requer escopos invasivos do Google Cloud Platform
        self.nano_banana = NanoBananaClient(
            user_api_key=user_api_key
        )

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
                last_reset=datetime.utcnow(),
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
                status_code=status.HTTP_404_NOT_FOUND, detail="Registro de uso não encontrado"
            )

        usage.photos_processed_this_month += 1
        usage.updated_at = datetime.utcnow()
        self.db.add(usage)
        self.db.commit()

        return {
            "used": usage.photos_processed_this_month,
            "limit": usage.monthly_limit,
            "remaining": usage.get_remaining(),
            "limit_reached": usage.photos_processed_this_month >= usage.monthly_limit,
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
                filtered_out.append({"photo_id": str(photo_id), "reason": "Foto não encontrada"})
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
        prompt: str = "Converta a imagem para preto e branco (grayscale)",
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
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Foto não encontrada")

        try:
            # 2. Processar com Nano Banana Fast (gratuito)
            result = self.nano_banana.edit_image(
                image_path=photo.original_path, prompt=prompt
            )

            logger.info(f"🎬 Resultado do edit_image: {result}")
            
            if not result.get("success"):
                logger.error(f"❌ Nano Banana retornou sucesso=False: {result}")
                raise Exception(result.get("error", "Erro ao processar"))

            # 3. Marcar foto como processada com IA
            photo.ai_processed = True
            self.db.add(photo)
            self.db.commit()

            # 4. Incrementar uso
            usage_info = self.increment_usage(user_id)

            logger.info(
                f"✅ Foto processada: {photo_id}, uso agora: {usage_info['used']}/{usage_info['limit']}"
            )

            return {
                "success": True,
                "photo_id": str(photo_id),
                "processed": True,
                "ai_processed": True,
                "edited_url": result.get("edited_image_url"),
                "usage_remaining": usage_info["remaining"],
                "limit_reached": usage_info["limit_reached"],
            }

        except Exception as e:
            logger.error(f"❌ Erro ao processar foto {photo_id}: {str(e)}")
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"Erro ao processar: {str(e)}",
            )

    # ============ BATCH PROCESSING ============

    def batch_process_album(
        self, user_id: UUID, album_id: UUID, photo_ids: list[UUID], plan: str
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
        
        logger.info(f"🔥🔥🔥 INICIANDO BATCH_PROCESS_ALBUM! 🔥🔥🔥 Photos: {len(photo_ids)}")
        
        # Validar que usuário é dono do álbum
        album = self.db.query(Album).filter_by(id=album_id, photographer_id=user_id).first()

        if not album:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Álbum não encontrado ou você não é o dono",
            )

        # Verificar se pode processar (tem limite)
        can_process, used, limit = self.can_process_photo(user_id, plan)

        if limit == 0:
            raise HTTPException(
                status_code=status.HTTP_402_PAYMENT_REQUIRED,
                detail="Seu plano não inclui acesso a Nano Banana",
            )

        # Fase 1: Filtrar fotos
        photos_to_process, filtered_out = self.filter_photos(photo_ids)

        processed = []
        failed = []

        # Fase 2: Processar fotos que passaram
        logger.info(f"🔥 FASE 2: Processando {len(photos_to_process)} fotos")
        for photo_id in photos_to_process:
            logger.info(f"🔄 Processando foto: {photo_id}")
            # Verificar se atingiu limite
            usage = self.db.query(NanoBananaUsage).filter_by(user_id=user_id).first()
            if usage.photos_processed_this_month >= usage.monthly_limit:
                logger.warning(f"⛔ Limite atingido para foto {photo_id}")
                failed.append({"photo_id": str(photo_id), "reason": "Limite mensal atingido"})
                break

            try:
                logger.info(f"📸 Chamando process_photo para {photo_id}")
                result = self.process_photo(user_id, photo_id)
                logger.info(f"✅ Foto processada com sucesso: {photo_id}")
                processed.append(result)

            except HTTPException as http_err:
                logger.error(f"❌ HTTPException ao processar {photo_id}: {http_err.detail}")
                failed.append({"photo_id": str(photo_id), "reason": str(http_err.detail)})
            
            except Exception as e:
                logger.error(f"❌ Erro geral ao processar {photo_id}: {str(e)}")
                failed.append({"photo_id": str(photo_id), "reason": str(e)})

        # Retornar resultado
        usage = self.get_or_create_usage(user_id, plan)
        total_input = len(photo_ids)

        return {
            "success": True,
            "album_id": str(album_id),
            "filtered_count": len(filtered_out),  # Removidas por qualidade
            "processed_count": len(processed),  # Processadas com IA
            "failed_count": len(failed),  # Falharam
            "total_input": total_input,  # Total de fotos enviadas
            "usage_remaining": usage.get_remaining(),  # Fotos que ainda podem ser processadas
            "limit_reached": usage.photos_processed_this_month
            >= usage.monthly_limit,  # Atingiu limite?
            "message": f"Processadas {len(processed)} de {total_input} fotos",
        }
