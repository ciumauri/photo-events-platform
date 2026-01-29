from pydantic import BaseModel
from uuid import UUID


class PhotographerPublicProfile(BaseModel):
    """Perfil público do fotógrafo (página personalizada)."""
    id: UUID
    email: str  # Usado como nome de exibição até haver campo display_name
    slug: str  # nick na URL: registraae.com/fotografo

    class Config:
        from_attributes = True
