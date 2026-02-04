"""Testes para API de edição de imagem com IA (photo-ai)."""

import base64
import pytest
from unittest.mock import patch, Mock

from fastapi import status

from app.models.user import User, UserRole, UserPlan
from app.core.auth import create_access_token


class TestPhotoAiEditImage:
    """Testes para POST /api/photo-ai/edit-image."""

    def test_edit_image_unauthorized(self, client):
        """Sem token retorna 401."""
        response = client.post(
            "/api/photo-ai/edit-image",
            json={"original_image_b64": base64.b64encode(b"fake_image").decode()},
        )
        assert response.status_code == status.HTTP_401_UNAUTHORIZED

    def test_edit_image_free_plan_forbidden(self, client, db_session, sample_photographer):
        """Usuário com plano FREE recebe 403."""
        token = create_access_token({
            "sub": str(sample_photographer.id),
            "email": sample_photographer.email,
            "role": sample_photographer.role.value,
        })
        response = client.post(
            "/api/photo-ai/edit-image",
            headers={"Authorization": f"Bearer {token}"},
            json={"original_image_b64": base64.b64encode(b"fake_jpeg_content").decode()},
        )
        assert response.status_code == status.HTTP_403_FORBIDDEN
        assert "plano" in response.json()["detail"].lower() or "IA" in response.json()["detail"]

    def test_edit_image_invalid_base64_bad_request(self, client, db_session):
        """Imagem em base64 inválida retorna 400."""
        pro_user = User(
            id=__import__("uuid").uuid4(),
            email="pro@example.com",
            password_hash="hash",
            role=UserRole.PHOTOGRAPHER,
            plan=UserPlan.PRO,
        )
        db_session.add(pro_user)
        db_session.commit()
        token = create_access_token({
            "sub": str(pro_user.id),
            "email": pro_user.email,
            "role": pro_user.role.value,
        })
        response = client.post(
            "/api/photo-ai/edit-image",
            headers={"Authorization": f"Bearer {token}"},
            json={"original_image_b64": "not-valid-base64!!!"},
        )
        assert response.status_code == status.HTTP_400_BAD_REQUEST
        assert "base64" in response.json()["detail"].lower()

    def test_edit_image_base64_with_data_url_prefix(self, client, db_session):
        """Aceita base64 com prefixo data:image/...;base64,"""
        pro_user = User(
            id=__import__("uuid").uuid4(),
            email="pro2@example.com",
            password_hash="hash",
            role=UserRole.PHOTOGRAPHER,
            plan=UserPlan.PRO,
        )
        db_session.add(pro_user)
        db_session.commit()
        token = create_access_token({
            "sub": str(pro_user.id),
            "email": pro_user.email,
            "role": pro_user.role.value,
        })
        b64 = base64.b64encode(b"tiny").decode()
        with patch("app.api.photo_ai.HuggingFaceImageClient") as mock_hf:
            mock_hf.return_value.edit_image.return_value = {
                "success": False,
                "error": "mock",
            }
            response = client.post(
                "/api/photo-ai/edit-image",
                headers={"Authorization": f"Bearer {token}"},
                json={"original_image_b64": f"data:image/jpeg;base64,{b64}"},
            )
        assert response.status_code == status.HTTP_200_OK
        data = response.json()
        assert data["success"] is False

    def test_edit_image_too_large_400(self, client, db_session):
        """Imagem maior que 10MB retorna 400."""
        pro_user = User(
            id=__import__("uuid").uuid4(),
            email="pro3@example.com",
            password_hash="hash",
            role=UserRole.PHOTOGRAPHER,
            plan=UserPlan.PRO,
        )
        db_session.add(pro_user)
        db_session.commit()
        token = create_access_token({
            "sub": str(pro_user.id),
            "email": pro_user.email,
            "role": pro_user.role.value,
        })
        large = b"x" * (11 * 1024 * 1024)
        response = client.post(
            "/api/photo-ai/edit-image",
            headers={"Authorization": f"Bearer {token}"},
            json={"original_image_b64": base64.b64encode(large).decode()},
        )
        assert response.status_code == status.HTTP_400_BAD_REQUEST
        assert "grande" in response.json()["detail"].lower() or "10" in response.json()["detail"]

    @patch("app.api.photo_ai.HuggingFaceImageClient")
    def test_edit_image_success_returns_data_url(self, mock_hf, client, db_session):
        """Processamento com sucesso retorna image_b64 como data URL."""
        import tempfile
        import os
        fd, out_path = tempfile.mkstemp(suffix=".jpg")
        try:
            os.write(fd, b"processed_image_bytes")
            os.close(fd)
            fd = None
            pro_user = User(
                id=__import__("uuid").uuid4(),
                email="pro4@example.com",
                password_hash="hash",
                role=UserRole.PHOTOGRAPHER,
                plan=UserPlan.PRO,
            )
            db_session.add(pro_user)
            db_session.commit()
            token = create_access_token({
                "sub": str(pro_user.id),
                "email": pro_user.email,
                "role": pro_user.role.value,
            })
            mock_hf.return_value.edit_image.return_value = {
                "success": True,
                "edited_image_url": out_path,
            }
            response = client.post(
                "/api/photo-ai/edit-image",
                headers={"Authorization": f"Bearer {token}"},
                json={"original_image_b64": base64.b64encode(b"small_image").decode()},
            )
            assert response.status_code == status.HTTP_200_OK
            data = response.json()
            assert data["success"] is True
            assert data["image_b64"] is not None
            assert data["image_b64"].startswith("data:image/")
        finally:
            if fd is not None:
                try:
                    os.close(fd)
                except OSError:
                    pass
            if os.path.exists(out_path):
                os.unlink(out_path)
