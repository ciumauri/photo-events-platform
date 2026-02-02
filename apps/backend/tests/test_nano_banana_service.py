"""
Testes para NanoBananaService
"""

import pytest
from uuid import uuid4
from datetime import datetime
from unittest.mock import Mock, patch, MagicMock

from sqlalchemy.orm import Session
from fastapi import HTTPException

from app.services.nano_banana_service import NanoBananaService, PLAN_LIMITS, TOKEN_COSTS
from app.models.nano_banana import NanoBananaTokens, NanoBananaTransaction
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
    return NanoBananaService(mock_db)


class TestTokenManagement:
    """Testes de gerenciamento de tokens"""
    
    def test_get_or_create_token_balance_creates_for_new_user(self, service, mock_db, mock_user):
        """Deve criar saldo para novo usuário"""
        # Mock query
        mock_db.query().filter_by().first.return_value = None
        
        result = service.get_or_create_token_balance(mock_user.id)
        
        assert result.balance == 50
        assert result.plan == "free"
        mock_db.add.assert_called_once()
        mock_db.commit.assert_called_once()
    
    def test_get_or_create_token_balance_returns_existing(self, service, mock_db, mock_user):
        """Deve retornar saldo existente"""
        existing_tokens = NanoBananaTokens(
            user_id=mock_user.id,
            balance=100,
            plan="pro"
        )
        mock_db.query().filter_by().first.return_value = existing_tokens
        
        result = service.get_or_create_token_balance(mock_user.id)
        
        assert result.balance == 100
        assert result.plan == "pro"
    
    def test_get_balance_returns_dict(self, service, mock_db, mock_user):
        """get_balance deve retornar dicionário"""
        tokens = NanoBananaTokens(
            user_id=mock_user.id,
            balance=50,
            plan="free",
            total_used=0
        )
        mock_db.query().filter_by().first.return_value = tokens
        
        result = service.get_balance(mock_user.id)
        
        assert isinstance(result, dict)
        assert "balance" in result
        assert "plan" in result
        assert "total_used" in result
        assert "monthly_limit" in result
    
    def test_has_sufficient_tokens_returns_true_when_enough(self, service, mock_db, mock_user):
        """Deve retornar True se tokens suficientes"""
        tokens = NanoBananaTokens(
            user_id=mock_user.id,
            balance=150
        )
        mock_db.query().filter_by().first.return_value = tokens
        
        has_tokens, balance = service.has_sufficient_tokens(mock_user.id, 100)
        
        assert has_tokens is True
        assert balance == 150
    
    def test_has_sufficient_tokens_returns_false_when_insufficient(self, service, mock_db, mock_user):
        """Deve retornar False se tokens insuficientes"""
        tokens = NanoBananaTokens(
            user_id=mock_user.id,
            balance=50
        )
        mock_db.query().filter_by().first.return_value = tokens
        
        has_tokens, balance = service.has_sufficient_tokens(mock_user.id, 100)
        
        assert has_tokens is False
        assert balance == 50
    
    def test_deduct_tokens_raises_error_if_insufficient(self, service, mock_db, mock_user):
        """Deve lançar erro se tokens insuficientes"""
        tokens = NanoBananaTokens(
            user_id=mock_user.id,
            balance=30
        )
        mock_db.query().filter_by().first.return_value = tokens
        
        with pytest.raises(HTTPException) as exc_info:
            service.deduct_tokens(mock_user.id, 100, uuid4(), "test")
        
        assert exc_info.value.status_code == 402  # Payment Required
    
    def test_deduct_tokens_updates_balance(self, service, mock_db, mock_user):
        """Deve atualizar saldo ao deduzir"""
        tokens = NanoBananaTokens(
            user_id=mock_user.id,
            balance=150,
            total_used=0,
            updated_at=datetime.utcnow()
        )
        mock_db.query().filter_by().first.return_value = tokens
        
        photo_id = uuid4()
        transaction = service.deduct_tokens(mock_user.id, 50, photo_id, "test prompt")
        
        assert tokens.balance == 100
        assert tokens.total_used == 50
        assert transaction.tokens_used == 50
    
    def test_refund_tokens_restores_balance(self, service, mock_db, mock_user):
        """Deve restaurar tokens ao reembolsar"""
        tokens = NanoBananaTokens(
            user_id=mock_user.id,
            balance=100,
            total_used=50
        )
        transaction = Mock(spec=NanoBananaTransaction)
        transaction.id = uuid4()
        
        mock_db.query().filter_by.side_effect = [
            Mock(first=Mock(return_value=tokens)),
            Mock(first=Mock(return_value=transaction))
        ]
        
        service.refund_tokens(mock_user.id, 50, transaction.id)
        
        assert tokens.balance == 150
        assert tokens.total_used == 0


class TestQualityCheck:
    """Testes de verificação de qualidade"""
    
    def test_check_photo_quality_raises_if_not_found(self, service, mock_db, mock_user):
        """Deve lançar erro se foto não existe"""
        mock_db.query().filter_by().first.return_value = None
        
        with pytest.raises(HTTPException) as exc_info:
            service.check_photo_quality(mock_user.id, uuid4())
        
        assert exc_info.value.status_code == 404


class TestProcessPhoto:
    """Testes de processamento de foto"""
    
    def test_process_photo_raises_if_photo_not_found(self, service, mock_db, mock_user):
        """Deve lançar erro se foto não existe"""
        mock_db.query().filter_by().first.return_value = None
        
        with pytest.raises(HTTPException) as exc_info:
            service.process_photo(
                mock_user.id,
                uuid4(),
                "test prompt"
            )
        
        assert exc_info.value.status_code == 404


class TestTransactions:
    """Testes de transações"""
    
    def test_get_transactions_returns_list(self, service, mock_db, mock_user):
        """get_transactions deve retornar lista"""
        transactions = []
        mock_query = Mock()
        mock_query.filter_by.return_value.count.return_value = 0
        mock_query.filter_by.return_value.order_by.return_value.offset.return_value.limit.return_value.all.return_value = transactions
        mock_db.query.return_value = mock_query
        
        result, total = service.get_transactions(mock_user.id)
        
        assert isinstance(result, list)
        assert total == 0


class TestPlanManagement:
    """Testes de gerenciamento de planos"""
    
    def test_upgrade_plan_invalid_plan_raises_error(self, service, mock_db, mock_user):
        """Deve lançar erro para plano inválido"""
        with pytest.raises(HTTPException) as exc_info:
            service.upgrade_plan(mock_user.id, "invalid_plan")
        
        assert exc_info.value.status_code == 400
    
    def test_upgrade_plan_valid_plans(self, service, mock_db, mock_user):
        """Deve aceitar planos válidos"""
        for plan in ["basic", "pro", "enterprise"]:
            tokens = NanoBananaTokens(
                user_id=mock_user.id,
                plan="free",
                balance=50
            )
            mock_db.query().filter_by().first.return_value = tokens
            
            result = service.upgrade_plan(mock_user.id, plan)
            
            assert result["new_plan"] == plan
            assert result["new_balance"] == PLAN_LIMITS[plan]


class TestBatchProcessing:
    """Testes de processamento em batch"""
    
    def test_batch_process_album_raises_if_not_owner(self, service, mock_db, mock_user):
        """Deve lançar erro se não é dono do álbum"""
        mock_db.query().filter_by().first.return_value = None
        
        with pytest.raises(HTTPException) as exc_info:
            service.batch_process_album(
                mock_user.id,
                uuid4(),
                [uuid4()]
            )
        
        assert exc_info.value.status_code == 404
    
    def test_batch_process_album_returns_dict(self, service, mock_db, mock_user):
        """batch_process_album deve retornar dicionário com resultado"""
        from app.models.album import Album
        
        album = Mock(spec=Album)
        album_id = uuid4()
        album.id = album_id
        album.photographer_id = mock_user.id
        
        tokens = NanoBananaTokens(
            user_id=mock_user.id,
            balance=2000,
            plan="pro",
            total_used=0
        )
        
        # Mock queries complexas
        album_query = Mock()
        album_query.filter_by.return_value.first.return_value = album
        
        token_query = Mock()
        token_query.filter_by.return_value.first.return_value = tokens
        
        # Alternando entre album_query e token_query
        mock_db.query.side_effect = [album_query, token_query]
        
        result = service.batch_process_album(
            mock_user.id,
            album_id,
            []
        )
        
        assert isinstance(result, dict)
        assert result["success"] is True
        assert "processed_count" in result
        assert "removed_count" in result
        assert "failed_count" in result
        assert "tokens_used" in result
        assert "tokens_remaining" in result
    
    def test_batch_process_album_stops_on_insufficient_tokens(self, service, mock_db, mock_user):
        """Deve parar de processar quando tokens acabarem"""
        from app.models.album import Album
        
        album = Mock(spec=Album)
        album_id = uuid4()
        album.id = album_id
        album.photographer_id = mock_user.id
        
        tokens = NanoBananaTokens(
            user_id=mock_user.id,
            balance=50,  # Só tem 50, precisa de 100
            plan="free",
            total_used=0
        )
        
        # Mock queries
        album_query = Mock()
        album_query.filter_by.return_value.first.return_value = album
        
        token_query = Mock()
        token_query.filter_by.return_value.first.return_value = tokens
        
        quality_result = {
            "passed": True,
            "can_process": True,
            "issues": []
        }
        
        # Mock para o service
        service.check_photo_quality = Mock(return_value=quality_result)
        service.has_sufficient_tokens = Mock(return_value=(False, 50))
        
        result = service.batch_process_album(
            mock_user.id,
            album_id,
            [uuid4(), uuid4()]  # 2 fotos
        )
        
        assert result["failed_count"] == 2  # Ambas falharam por falta de tokens


class TestConstants:
    """Testes de constantes"""
    
    def test_token_costs_defined(self):
        """Custos de tokens devem estar definidos"""
        assert TOKEN_COSTS["nano_banana_pro"] == 100
        assert TOKEN_COSTS["nano_banana_basic"] == 50
    
    def test_plan_limits_defined(self):
        """Limites por plano devem estar definidos"""
        assert PLAN_LIMITS["free"] == 50
        assert PLAN_LIMITS["basic"] == 500
        assert PLAN_LIMITS["pro"] == 2000
        assert PLAN_LIMITS["enterprise"] == 10000
