"""Tokens JWT para resposta de checkout convidado (reutilizável: orders, polling de session)."""

from app.core.auth import create_access_token, create_refresh_token
from app.models.user import User, UserRole, UserPlan
from app.schemas.order import GuestSessionUser


def build_guest_session_tokens(user: User) -> tuple[str, str, GuestSessionUser]:
    role_val = user.role.value if isinstance(user.role, UserRole) else str(user.role)
    plan_val = user.plan.value if isinstance(user.plan, UserPlan) else None
    token_data = {"sub": str(user.id), "email": user.email, "role": role_val}
    access = create_access_token(token_data)
    refresh = create_refresh_token(token_data)
    session_user = GuestSessionUser(
        id=user.id,
        email=user.email,
        role=role_val,
        plan=plan_val,
        slug=getattr(user, "slug", None),
    )
    return access, refresh, session_user
