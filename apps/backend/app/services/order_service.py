"""
Serviço para gerenciamento de pedidos
"""
from sqlalchemy.orm import Session
from uuid import UUID
from decimal import Decimal
from typing import Optional
import secrets
import string

from app.models.order import Order, OrderItem, OrderStatus, PaymentProvider
from app.models.user import User
from app.models.photo import Photo
from app.models.album import Album
from app.repositories.user_repository import UserRepository
from app.services.email_service import email_service
from app.services.payment_routing_service import PaymentRoutingService
from app.services.checkout_order_verification import ensure_gateway_before_order_creates_paid
from app.schemas.order import OrderCreate, GuestOrderCreate, OrderResponse
from app.core.auth import get_password_hash


class OrderService:
    def __init__(self, db: Session):
        self.db = db
        self.user_repo = UserRepository(db)

    def _generate_temp_password(self) -> str:
        """Gera uma senha temporária aleatória"""
        alphabet = string.ascii_letters + string.digits
        return "".join(secrets.choice(alphabet) for i in range(12))

    def _get_or_create_user_by_email(
        self, email: str, name: Optional[str] = None
    ) -> tuple[User, bool, Optional[str]]:
        """
        Busca usuário por email ou cria um novo

        Returns:
            tuple: (User, is_new_user, temp_password ou None)
        """
        user = self.user_repo.get_by_email(email)

        if user:
            return user, False, None

        temp_password = self._generate_temp_password()
        hashed_password = get_password_hash(temp_password)

        new_user = User(
            email=email,
            password_hash=hashed_password,
            role="CLIENT",
        )

        self.db.add(new_user)
        self.db.flush()

        return new_user, True, temp_password

    def _apply_progressive_discount(self, subtotal: Decimal, item_count: int, allow_discount: bool) -> Decimal:
        """Aplica desconto progressivo: >=2 fotos 5%, >=5 10%, >=10 20%."""
        if not allow_discount or item_count < 2:
            return subtotal
        if item_count >= 10:
            pct = Decimal("20")
        elif item_count >= 5:
            pct = Decimal("10")
        else:
            pct = Decimal("5")
        discount = subtotal * pct / Decimal("100")
        return (subtotal - discount).quantize(Decimal("0.01"))

    def create_order(
        self,
        order_data: OrderCreate,
        user_id: UUID
    ) -> Order:
        """
        Cria um pedido para utilizador autenticado (qualquer role com conta).

        Regra de negócio: CLIENT, PHOTOGRAPHER e ADMIN podem comprar fotos em
        qualquer álbum (incluindo álbuns de outros fotógrafos). Não se restringe
        a compra ao papel «cliente» nem ao dono do álbum.
        """
        subtotal = sum(item.price for item in order_data.items)
        album = self.db.query(Album).filter(Album.id == order_data.album_id).first()
        if not album:
            raise ValueError("Álbum não encontrado")

        for item_data in order_data.items:
            photo = self.db.query(Photo).filter(Photo.id == item_data.photo_id).first()
            if not photo:
                raise ValueError(f"Foto {item_data.photo_id} não encontrada")
            if photo.album_id != order_data.album_id:
                raise ValueError("Todas as fotos do pedido devem pertencer ao álbum indicado")

        allow_discount = getattr(album, "allow_progressive_discount", False)
        total = self._apply_progressive_discount(subtotal, len(order_data.items), allow_discount)

        try:
            pay_provider = PaymentRoutingService(self.db).resolve_provider(order_data.payment_method)
        except ValueError as e:
            raise ValueError(str(e)) from e

        if order_data.mercado_pago_payment_id is not None:
            mpk = str(int(order_data.mercado_pago_payment_id))
            exo = self.db.query(Order).filter(Order.mercado_pago_payment_id == mpk).first()
            if exo is not None:
                if exo.user_id != user_id:
                    raise ValueError("Este comprovativo de pagamento já originou outro pedido.")
                if exo.album_id != order_data.album_id or exo.total_amount != total:
                    raise ValueError("Pedido associado a este comprovativo não confere com o carrinho.")
                return exo
        st_raw = (str(order_data.stripe_payment_intent_id).strip() or None) if order_data.stripe_payment_intent_id else None
        if st_raw:
            exo = self.db.query(Order).filter(Order.stripe_payment_intent_id == st_raw).first()
            if exo is not None:
                if exo.user_id != user_id:
                    raise ValueError("Este comprovativo de pagamento já originou outro pedido.")
                if exo.album_id != order_data.album_id or exo.total_amount != total:
                    raise ValueError("Pedido associado a este comprovativo não confere com o carrinho.")
                return exo

        ensure_gateway_before_order_creates_paid(
            self.db, order_data=order_data, total=total, pay_provider=pay_provider
        )
        mp_pid = str(order_data.mercado_pago_payment_id) if order_data.mercado_pago_payment_id is not None else None
        st_pi = st_raw
        order = Order(
            user_id=user_id,
            album_id=order_data.album_id,
            total_amount=total,
            status=OrderStatus.PAID,
            payment_provider=pay_provider,
            mercado_pago_payment_id=mp_pid,
            stripe_payment_intent_id=st_pi,
        )
        
        self.db.add(order)
        self.db.flush()
        
        # Criar itens do pedido
        for item_data in order_data.items:
            order_item = OrderItem(
                order_id=order.id,
                photo_id=item_data.photo_id,
                price=item_data.price
            )
            self.db.add(order_item)
        
        self.db.commit()
        self.db.refresh(order)
        
        return order

    def create_order_from_verified_payment_group(
        self,
        order_data: OrderCreate,
        user_id: UUID,
    ) -> Order:
        """
        Cria pedido PAID sem revalidar comprovativo no gateway.

        Uso: quando um pagamento único (já verificado no gateway) precisa ser
        dividido em múltiplos pedidos (um por álbum) para repasse/comissão.
        """
        subtotal = sum(item.price for item in order_data.items)
        album = self.db.query(Album).filter(Album.id == order_data.album_id).first()
        if not album:
            raise ValueError("Álbum não encontrado")

        for item_data in order_data.items:
            photo = self.db.query(Photo).filter(Photo.id == item_data.photo_id).first()
            if not photo:
                raise ValueError(f"Foto {item_data.photo_id} não encontrada")
            if photo.album_id != order_data.album_id:
                raise ValueError("Todas as fotos do pedido devem pertencer ao álbum indicado")

        allow_discount = getattr(album, "allow_progressive_discount", False)
        total = self._apply_progressive_discount(subtotal, len(order_data.items), allow_discount)

        try:
            pay_provider = PaymentRoutingService(self.db).resolve_provider(order_data.payment_method)
        except ValueError as e:
            raise ValueError(str(e)) from e

        order = Order(
            user_id=user_id,
            album_id=order_data.album_id,
            total_amount=total,
            status=OrderStatus.PAID,
            payment_provider=pay_provider,
            mercado_pago_payment_id=None,
            stripe_payment_intent_id=None,
        )

        self.db.add(order)
        self.db.flush()

        for item_data in order_data.items:
            order_item = OrderItem(
                order_id=order.id,
                photo_id=item_data.photo_id,
                price=item_data.price,
            )
            self.db.add(order_item)

        self.db.commit()
        self.db.refresh(order)
        return order

    def create_guest_order(
        self,
        order_data: GuestOrderCreate
    ) -> tuple[Order, User, bool]:
        """
        Cria um pedido para convidado (guest checkout)
        
        Returns:
            tuple: (Order, User, is_new_user)
        """
        em = (str(order_data.customer_email or "")).strip().lower()

        subtotal = sum(item.price for item in order_data.items)
        album = self.db.query(Album).filter(Album.id == order_data.album_id).first()
        if not album:
            raise ValueError("Álbum não encontrado")

        for item_data in order_data.items:
            photo = self.db.query(Photo).filter(Photo.id == item_data.photo_id).first()
            if not photo:
                raise ValueError(f"Foto {item_data.photo_id} não encontrada")
            if photo.album_id != order_data.album_id:
                raise ValueError("Todas as fotos do pedido devem pertencer ao álbum indicado")

        allow_discount = getattr(album, "allow_progressive_discount", False)
        total = self._apply_progressive_discount(subtotal, len(order_data.items), allow_discount)

        try:
            pay_provider = PaymentRoutingService(self.db).resolve_provider(order_data.payment_method)
        except ValueError as e:
            raise ValueError(str(e)) from e

        if order_data.mercado_pago_payment_id is not None:
            mpk = str(int(order_data.mercado_pago_payment_id))
            exo = self.db.query(Order).filter(Order.mercado_pago_payment_id == mpk).first()
            if exo is not None:
                owner = self.db.get(User, exo.user_id)
                if not owner or (owner.email or "").strip().lower() != em:
                    raise ValueError("Este comprovativo de pagamento já originou outro pedido.")
                if exo.album_id != order_data.album_id or exo.total_amount != total:
                    raise ValueError("Pedido associado a este comprovativo não confere com o carrinho.")
                return exo, owner, False
        st_raw = (str(order_data.stripe_payment_intent_id).strip() or None) if order_data.stripe_payment_intent_id else None
        if st_raw:
            exo = self.db.query(Order).filter(Order.stripe_payment_intent_id == st_raw).first()
            if exo is not None:
                owner = self.db.get(User, exo.user_id)
                if not owner or (owner.email or "").strip().lower() != em:
                    raise ValueError("Este comprovativo de pagamento já originou outro pedido.")
                if exo.album_id != order_data.album_id or exo.total_amount != total:
                    raise ValueError("Pedido associado a este comprovativo não confere com o carrinho.")
                return exo, owner, False

        # Buscar ou criar usuário
        user, is_new_user, temp_password = self._get_or_create_user_by_email(
            order_data.customer_email,
            order_data.customer_name,
        )

        ensure_gateway_before_order_creates_paid(
            self.db, order_data=order_data, total=total, pay_provider=pay_provider
        )
        mp_pid = str(order_data.mercado_pago_payment_id) if order_data.mercado_pago_payment_id is not None else None
        st_pi = st_raw
        order = Order(
            user_id=user.id,
            customer_email=order_data.customer_email,
            album_id=order_data.album_id,
            total_amount=total,
            status=OrderStatus.PAID,
            payment_provider=pay_provider,
            mercado_pago_payment_id=mp_pid,
            stripe_payment_intent_id=st_pi,
        )
        
        self.db.add(order)
        self.db.flush()
        
        for item_data in order_data.items:
            order_item = OrderItem(
                order_id=order.id,
                photo_id=item_data.photo_id,
                price=item_data.price
            )
            self.db.add(order_item)
        
        self.db.commit()
        self.db.refresh(order)
        
        # E-mail único: magic link + senha temporária (conta nova)
        email_service.send_post_purchase_access_email(
            email=order_data.customer_email,
            order_id=str(order.id),
            photos_count=len(order_data.items),
            user_id=user.id,
            is_new_account=is_new_user,
            temp_password=temp_password,
        )
        
        return order, user, is_new_user

    def create_guest_order_from_verified_payment_group(
        self,
        order_data: GuestOrderCreate,
    ) -> tuple[Order, User, bool]:
        """
        Versão guest de create_order_from_verified_payment_group.
        Não revalida comprovativo no gateway (o grupo já foi verificado).
        """
        em = (str(order_data.customer_email or "")).strip().lower()

        subtotal = sum(item.price for item in order_data.items)
        album = self.db.query(Album).filter(Album.id == order_data.album_id).first()
        if not album:
            raise ValueError("Álbum não encontrado")

        for item_data in order_data.items:
            photo = self.db.query(Photo).filter(Photo.id == item_data.photo_id).first()
            if not photo:
                raise ValueError(f"Foto {item_data.photo_id} não encontrada")
            if photo.album_id != order_data.album_id:
                raise ValueError("Todas as fotos do pedido devem pertencer ao álbum indicado")

        allow_discount = getattr(album, "allow_progressive_discount", False)
        total = self._apply_progressive_discount(subtotal, len(order_data.items), allow_discount)

        try:
            pay_provider = PaymentRoutingService(self.db).resolve_provider(order_data.payment_method)
        except ValueError as e:
            raise ValueError(str(e)) from e

        user, is_new_user, temp_password = self._get_or_create_user_by_email(
            order_data.customer_email, order_data.customer_name
        )

        order = Order(
            user_id=user.id,
            customer_email=order_data.customer_email,
            album_id=order_data.album_id,
            total_amount=total,
            status=OrderStatus.PAID,
            payment_provider=pay_provider,
            mercado_pago_payment_id=None,
            stripe_payment_intent_id=None,
        )

        self.db.add(order)
        self.db.flush()

        for item_data in order_data.items:
            order_item = OrderItem(
                order_id=order.id,
                photo_id=item_data.photo_id,
                price=item_data.price,
            )
            self.db.add(order_item)

        self.db.commit()
        self.db.refresh(order)
        return order, user, is_new_user, temp_password

    def get_order_by_id(self, order_id: UUID) -> Optional[Order]:
        """Busca pedido por ID"""
        return self.db.query(Order).filter(Order.id == order_id).first()

    def update_order_status(
        self,
        order_id: UUID,
        status: OrderStatus
    ) -> Optional[Order]:
        """Atualiza status do pedido"""
        order = self.get_order_by_id(order_id)
        if not order:
            return None
        
        order.status = status
        self.db.commit()
        self.db.refresh(order)
        
        return order
