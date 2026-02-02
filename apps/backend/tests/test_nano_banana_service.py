"""
Testes para NanoBananaService (modelo refatorado - assinatura com limite mensal)
"""

import pytest
from uuid import uuid4
from datetime import datetime
from unittest.mock import Mock, patch

from sqlalchemy.orm import Session
from fastapi import HTTPException

from app.services.nano_banana_service import NanoBananaService, PLAN_LIMITS
from app.models.nano_banana import NanoBananaUsage
from app.models.user import User


@pytest.fixture
def mock_db():
    """Mock de sessão do banco"""
    return Mock(spec=Session)


@pytest.fixture
def mock_user():
    """Mock de usuário"""
    user = Mock(spec=User)
    user.id = uuid4()
    user.email = "test@example.com"
    user.role = "PHOTOGRAPHER"
    return user


@pytest.fixture
def service(mock_db):
    """Instância do serviço"""
    service = NanoBananaService(mock_db)
    service.nano_banana = Mock()  # Mock do cliente Nano Banana
    return service


class TestPlanLimits:
    """Testes de limites por plano"""
    
    def test_plan_limits_defined(self):
        """Limites por plano devem estar definidos"""
        assert PLAN_LIMITS["free"] == 0
        assert PLAN_LIMITS["pro"] == 500
        assert PLAN_LIMITS["pro_plus"] == 2000
        assert PLAN_LIMITS["enterprise"] == 100000
    
    def test_pro_plan_is_minimum_500(self):
        """Plano mínimo (pro) tem pelo menos 500 fotos"""
        assert PLAN_LIMITS["pro"] >= 500


class TestUsageManagement:
    """Testes de gerenciamento de uso mensal"""
    
    def test_get_or_create_usage_creates_new(self, service, mock_db, mock_user):
        """Deve criar novo registro de uso"""
        mock_db.query().filter_by().first.return_value = None
        
        result = service.get_or_create_usage(mock_user.id, "pro")
        
        assert result.photos_processed_this_month == 0
        assert result.monthly_limit == 500
        mock_db.add.assert_called()
        mock_db.commit.assert_called()
    
    def test_get_or_create_usage_returns_existing(self, service, mock_db, mock_user):
        """Deve retornar registro existente"""
        existing_usage = NanoBananaUsage(
            user_id=mock_user.id,
            photos_processed_this_month=100,
            monthly_limit=500,
            current_month="2026-02"
        )
        mock_db.query().filter_by().first.return_value = existing_usage
        
        result = service.get_or_create_usage(mock_user.id, "pro")
        
        assert result.photos_processed_this_month == 100
    
    def test_can_process_photo_free_plan_no_access(self, service, mock_db, mock_user):
        """Plano free não pode processar"""
        usage = NanoBananaUsage(
            user_id=mock_user.id,
            photos_processed_this_month=0,
            monthly_limit=0,
            current_month="2026-02"
        )
        mock_db.query().filter_by().first.return_value = usage
        
        can_process, used, limit = service.can_process_photo(mock_user.id, "free")
        
        assert can_process is False
        assert limit == 0
    
    def test_can_process_photo_pro_plan_has_limit(self, service, mock_db, mock_user):
        """Plano pro tem 500 fotos"""
        usage = NanoBananaUsage(
            user_id=mock_user.id,
            photos_processed_this_month=0,
            monthly_limit=500,
            current_month="2026-02"
        )
        mock_db.query().filter_by().first.return_value = usage
        
        can_process, used, limit = service.can_process_photo(mock_user.id, "pro")
        
        assert can_process is True
        assert limit == 500
    
    def test_can_process_photo_limit_reached(self, service, mock_db, mock_user):
        """Não pode processar se atingiu limite"""
        usage = NanoBananaUsage(
            user_id=mock_user.id,
            photos_processed_this_month=500,
            monthly_limit=500,
            current_month="2026-02"
        )
        mock_db.query().filter_by().first.return_value = usage
        
        can_process, used, limit = service.can_process_photo(mock_user.id, "pro")
        
        assert can_process is False
        assert used == 500
    
    def test_increment_usage_increases_count(self, service, mock_db, mock_user):
        """Deve incrementar contador de uso"""
        usage = NanoBananaUsage(
            user_id=mock_user.id,
            photos_processed_this_month=10,
            monthly_limit=500,
            current_month="2026-02"
        )
        mock_db.query().filter_by().first.return_value = usage
        
        result = service.increment_usage(mock_user.id)
        
        assert usage.photos_processed_this_month == 11
        assert result["used"] == 11
        assert result["remaining"] == 489


class TestNanoBananaProcessing:
    """Testes de processamento com Nano Banana"""
    
    def test_process_photo_raises_if_not_found(self, service, mock_db, mock_user):
        """Deve lançar erro se foto não existe"""
        mock_db.query().filter_by().first.return_value = None
        
        with pytest.raises(HTTPException) as exc_info:
            service.process_photo(mock_user.id, uuid4())
        
        assert exc_info.value.status_code == 404
    
    def test_filter_photos_handles_missing_photos(self, service, mock_db):
        """Deve filtrar fotos que não existem"""
        mock_db.query().filter_by().first.return_value = None
        
        photo_ids = [uuid4()]
        to_process, filtered_out = service.filter_photos(photo_ids)
        
        assert len(to_process) == 0
        assert len(filtered_out) == 1


class TestBatchProcessing:
    """Testes de processamento em batch"""
    
    def test_batch_process_album_raises_if_not_owner(self, service, mock_db, mock_user):
        """Deve lançar erro se não é dono do álbum"""
        mock_db.query().filter_by().first.return_value = None
        
        with pytest.raises(HTTPException) as exc_info:
            service.batch_process_album(
                mock_user.id,
                uuid4(),
                [uuid4()],
                "pro"
            )
        
        assert exc_info.value.status_code == 404
