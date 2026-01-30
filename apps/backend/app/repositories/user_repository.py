from sqlalchemy.orm import Session
from sqlalchemy import select, func, or_
from uuid import UUID
from app.models.user import User, UserRole


class UserRepository:
    def __init__(self, db: Session):
        self.db = db

    def get_by_id(self, user_id: UUID) -> User | None:
        stmt = select(User).where(User.id == user_id)
        return self.db.scalar(stmt)

    def get_by_email(self, email: str) -> User | None:
        stmt = select(User).where(User.email == email)
        return self.db.scalar(stmt)

    def get_by_slug(self, slug: str) -> User | None:
        stmt = select(User).where(User.slug == slug.lower())
        return self.db.scalar(stmt)

    def create(self, user: User) -> User:
        self.db.add(user)
        self.db.commit()
        self.db.refresh(user)
        return user

    def update(self, user: User) -> User:
        self.db.commit()
        self.db.refresh(user)
        return user

    def list_all(
        self,
        skip: int = 0,
        limit: int = 50,
        role: str | None = None,
        search_email: str | None = None,
    ) -> tuple[list[User], int]:
        """Lista usuários com paginação e filtros. Retorna (lista, total)."""
        q = select(User)
        count_q = select(func.count()).select_from(User)
        if role:
            try:
                role_enum = UserRole(role)
                q = q.where(User.role == role_enum)
                count_q = count_q.where(User.role == role_enum)
            except ValueError:
                pass
        if search_email and search_email.strip():
            term = f"%{search_email.strip().lower()}%"
            q = q.where(func.lower(User.email).like(term))
            count_q = count_q.where(func.lower(User.email).like(term))
        total = self.db.scalar(count_q) or 0
        q = q.order_by(User.created_at.desc()).offset(skip).limit(limit)
        users = list(self.db.scalars(q).all())
        return users, total
