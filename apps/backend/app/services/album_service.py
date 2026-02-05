from sqlalchemy.orm import Session
from sqlalchemy import select, func
from uuid import UUID

from app.repositories.album_repository import AlbumRepository
from app.schemas.album import AlbumCreate, AlbumUpdate, AlbumResponse
from app.models.album import Album
from app.models.photo import Photo


class AlbumService:
    def __init__(self, db: Session):
        self.repository = AlbumRepository(db)
        self.db = db  # Guardar referência ao db para uso em _get_photo_count

    def get_album(self, album_id: UUID) -> Album | None:
        """Obtém um álbum por ID"""
        return self.repository.get_by_id(album_id)

    def _get_photo_count(self, album_id: UUID) -> int:
        """Conta o número de fotos de um álbum"""
        stmt = select(func.count(Photo.id)).where(Photo.album_id == album_id)
        return self.db.scalar(stmt) or 0

    def get_resolved_cover_image(self, album: Album, storage) -> str | None:
        """
        Retorna a URL da capa do álbum.
        Se album.cover_image estiver preenchido e for URL (http), usa esse valor.
        Caso contrário, usa a thumbnail da primeira foto (presigned URL).
        Em produção, se get_presigned_url falhar, retorna None para o frontend usar imagem padrão
        (não retorna path relativo: a API não serve arquivos estáticos do S3).
        """
        if album.cover_image and album.cover_image.strip().startswith("http"):
            return album.cover_image.strip()
        path = self.repository.get_first_photo_thumbnail_path(album.id)
        if path:
            url = storage.get_presigned_url(path, expiration=3600)
            if url:
                return url
        return None

    def list_albums(self, skip: int = 0, limit: int = 100) -> list[Album]:
        """Lista todos os álbuns"""
        return self.repository.get_all(skip=skip, limit=limit)

    def list_albums_by_photographer(self, photographer_id: UUID) -> list[Album]:
        """Lista apenas álbuns publicados de um fotógrafo (para página pública)."""
        return self.repository.get_published_by_photographer(photographer_id)

    def list_all_by_photographer(self, photographer_id: UUID) -> list[Album]:
        """Lista todos os álbuns do fotógrafo (qualquer status). Para dashboard."""
        return self.repository.get_by_photographer(photographer_id)

    def create_album(self, album_data: AlbumCreate, photographer_id: UUID) -> Album:
        """Cria um novo álbum"""
        album = Album(
            photographer_id=photographer_id,
            name=album_data.name,
            date=album_data.date,
            status=album_data.status,
            location=album_data.location,
            cover_image=album_data.cover_image,
            category=album_data.category,
            price_per_photo=album_data.price_per_photo,
            allow_free_download=album_data.allow_free_download or False,
            allow_progressive_discount=album_data.allow_progressive_discount or False,
        )
        return self.repository.create(album)

    def update_album(self, album_id: UUID, album_data: AlbumUpdate, photographer_id: UUID) -> Album:
        """Atualiza um álbum"""
        album = self.repository.get_by_id(album_id)
        if not album:
            raise ValueError("Álbum não encontrado")

        if album.photographer_id != photographer_id:
            raise ValueError("Álbum não pertence ao fotógrafo")

        # Atualizar apenas campos fornecidos
        update_data = album_data.model_dump(exclude_unset=True)
        for field, value in update_data.items():
            setattr(album, field, value)

        return self.repository.update(album)

    def delete_album(self, album_id: UUID, photographer_id: UUID) -> None:
        """Exclusão lógica do álbum (apenas o dono)."""
        album = self.repository.get_by_id_include_deleted(album_id)
        if not album:
            raise ValueError("Álbum não encontrado")
        if album.photographer_id != photographer_id:
            raise ValueError("Álbum não pertence ao fotógrafo")
        if album.deleted_at is not None:
            raise ValueError("Álbum já foi excluído")
        self.repository.soft_delete(album)
