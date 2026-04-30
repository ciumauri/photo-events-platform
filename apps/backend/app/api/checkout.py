"""
Configuração pública de checkout (encaminhamento, chaves publicáveis). Sem autenticação.
"""

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.schemas.checkout_config import PublicCheckoutConfigResponse
from app.services.payment_routing_service import PaymentRoutingService

router = APIRouter(prefix="/api/checkout", tags=["checkout"])


@router.get(
    "/payment-config",
    response_model=PublicCheckoutConfigResponse,
    summary="Config de pagamento para o checkout (chaves + encaminhamento)",
)
def get_payment_config(db: Session = Depends(get_db)):
    return PaymentRoutingService(db).get_public_config()
