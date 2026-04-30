from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from uuid import UUID

from app.core.database import get_db
from app.services.order_service import OrderService
from app.schemas.order import (
    OrderCreate,
    GuestOrderCreate,
    OrderResponse,
    GuestOrderCheckoutResponse,
    GuestSessionUser,
)
from app.api.dependencies import get_current_user, OptionalUser
from app.models.user import User, UserRole, UserPlan
from app.core.auth import create_access_token, create_refresh_token

router = APIRouter(prefix="/api/orders", tags=["orders"])


def _order_value_error(e: ValueError) -> HTTPException:
    """Álbum/foto inexistente → 404; resto (incl. encaminhamento PIX/cartão) → 400."""
    msg = str(e)
    if "não encontrado" in msg or "não encontrada" in msg:
        return HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=msg)
    return HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=msg)


@router.post("/", response_model=OrderResponse, status_code=201)
def create_order(
    order_data: OrderCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Cria um pedido para o utilizador autenticado.

    Qualquer role (CLIENT, PHOTOGRAPHER, ADMIN) pode comprar fotos de qualquer
    álbum de outro fotógrafo, desde que as fotos pertençam ao álbum do pedido.
    """
    service = OrderService(db)
    try:
        order = service.create_order(order_data, current_user.id)
        return order
    except ValueError as e:
        raise _order_value_error(e) from e
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e)) from e


def _guest_session_tokens(user: User) -> tuple[str, str, GuestSessionUser]:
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


@router.post("/guest", response_model=GuestOrderCheckoutResponse, status_code=201)
def create_guest_order(
    order_data: GuestOrderCreate,
    db: Session = Depends(get_db),
):
    """
    Cria um pedido como convidado (guest checkout)
    Não requer autenticação. Se o email já existir, vincula à conta existente.
    Se não existir, cria uma nova conta automaticamente.

    Devolve access/refresh token do utilizador associado ao pedido para o cliente
    poder descarregar fotos na hora sem passo extra de login (o e-mail continua a
    informar a compra e a criação de senha quando aplicável).
    """
    service = OrderService(db)
    try:
        order, user, is_new_user = service.create_guest_order(order_data)
        access_token, refresh_token, session_user = _guest_session_tokens(user)
        base = OrderResponse.model_validate(order, from_attributes=True)
        return GuestOrderCheckoutResponse(
            **base.model_dump(),
            access_token=access_token,
            refresh_token=refresh_token,
            is_new_user=is_new_user,
            user=session_user,
        )
    except ValueError as e:
        raise _order_value_error(e) from e
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e)) from e


@router.get("/{order_id}", response_model=OrderResponse)
def get_order(
    order_id: UUID,
    db: Session = Depends(get_db),
    current_user: OptionalUser = Depends(get_current_user),
):
    """
    Busca um pedido por ID
    Usuário autenticado pode ver seus próprios pedidos
    """
    service = OrderService(db)
    order = service.get_order_by_id(order_id)
    
    if not order:
        raise HTTPException(status_code=404, detail="Pedido não encontrado")
    
    # Verificar se o usuário tem permissão para ver este pedido
    if current_user:
        if order.user_id != current_user.id:
            raise HTTPException(status_code=403, detail="Você não tem permissão para ver este pedido")
    else:
        # Se não estiver autenticado, só pode ver se tiver o email do pedido
        # (implementar verificação por token ou código se necessário)
        pass
    
    return order
