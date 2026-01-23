"""add_customer_email_to_orders_for_guest_checkout

Revision ID: c4d8e9f1a2b3
Revises: a2f5617318cb
Create Date: 2026-01-23 12:00:00.000000

"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = "c4d8e9f1a2b3"
down_revision: Union[str, None] = "a2f5617318cb"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Tornar user_id nullable para permitir guest checkout
    op.alter_column("orders", "user_id", nullable=True, existing_type=sa.UUID())
    
    # Adicionar campo customer_email
    op.add_column("orders", sa.Column("customer_email", sa.String(), nullable=True))
    
    # Criar índice para busca por email
    op.create_index("ix_orders_customer_email", "orders", ["customer_email"])


def downgrade() -> None:
    # Remover índice
    op.drop_index("ix_orders_customer_email", table_name="orders")
    
    # Remover coluna customer_email
    op.drop_column("orders", "customer_email")
    
    # Tornar user_id obrigatório novamente (pode falhar se houver registros com user_id null)
    # op.alter_column("orders", "user_id", nullable=False, existing_type=sa.UUID())
