"""Helpers para respostas de auth com URL assinada do badge."""

from app.models.user import User
from app.schemas.user import UserResponse
from app.services.storage_service import StorageService

_BADGE_URL_TTL_SEC = 604800  # 7 dias


def user_response_with_badge(user: User, storage: StorageService) -> UserResponse:
    url = None
    if user.badge_image_path:
        url = storage.get_presigned_url(user.badge_image_path, _BADGE_URL_TTL_SEC)
    base = UserResponse.model_validate(user)
    return base.model_copy(update={"badge_image_url": url})
