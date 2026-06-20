from __future__ import annotations

from uuid import UUID

from pydantic import BaseModel, Field

from app.schemas.photo import PhotoResponse


class FacialSearchPhotoResponse(PhotoResponse):
    """Foto encontrada na busca facial com score de confiança."""

    match_confidence: float = Field(
        ge=0,
        le=100,
        description="Confiança do match (100 = rosto idêntico, menor = menos certeza)",
    )
    match_distance: float = Field(
        ge=0,
        description="Distância euclidiana face_recognition (menor = mais parecido)",
    )
    folder_name: str | None = None


class FacialSearchResponse(BaseModel):
    photos: list[FacialSearchPhotoResponse]
    total_photos: int = Field(ge=0)
    indexed_photos: int = Field(ge=0)
    albums_searched: int = Field(ge=0)
    search_root_album_id: UUID
