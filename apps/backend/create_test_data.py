#!/usr/bin/env python3
"""Script para criar dados de teste no banco de dados"""

from sqlalchemy.orm import Session
from app.core.database import SessionLocal
from app.models.user import User, UserRole
from app.models.album import Album, AlbumStatus, AlbumCategory
from app.models.photo import Photo
from datetime import datetime, timedelta
from decimal import Decimal
import bcrypt
import uuid


def create_test_data():
    """Cria dados de teste"""
    db: Session = SessionLocal()

    try:
        # Buscar fotógrafo existente (prioridade: fotografo@registraae.com ou variações)
        photographer = (
            db.query(User)
            .filter(
                User.email.in_(["fotografo@registraae.com", "fotografo@regstraae.com"]),
                User.role == UserRole.PHOTOGRAPHER,
            )
            .first()
        )

        # Se não encontrar, buscar qualquer fotógrafo
        if not photographer:
            photographer = db.query(User).filter(User.role == UserRole.PHOTOGRAPHER).first()

        # Se ainda não encontrar, criar um novo
        if not photographer:
            photographer = User(
                id=uuid.uuid4(),
                email="fotografo@registraae.com",
                password_hash=bcrypt.hashpw("senha123".encode(), bcrypt.gensalt()).decode(),
                role=UserRole.PHOTOGRAPHER,
            )
            db.add(photographer)
            db.commit()
            db.refresh(photographer)
            print(f"✅ Fotógrafo criado: {photographer.email} (ID: {photographer.id})")
        else:
            print(f"✅ Fotógrafo encontrado: {photographer.email} (ID: {photographer.id})")

        # Criar álbuns
        albums_data = [
            {
                "name": "Casamento Ana & Pedro",
                "date": datetime.now() + timedelta(days=15),
                "status": AlbumStatus.PUBLISHED,
                "location": "São Paulo, SP",
                "cover_image": "https://images.unsplash.com/photo-1519741497674-611481863552?w=800&q=80",
                "category": AlbumCategory.CASAMENTO,
                "price_per_photo": Decimal("15.00"),
                "visible_in_public_list": True,
            },
            {
                "name": "Formatura Turma 2025 - Direito USP",
                "date": datetime.now() + timedelta(days=30),
                "status": AlbumStatus.PUBLISHED,
                "location": "São Paulo, SP",
                "cover_image": "https://images.unsplash.com/photo-1527529482837-4698179dc6ce?q=80&w=1470&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D",
                "category": AlbumCategory.FORMATURA,
                "price_per_photo": Decimal("12.00"),
                "visible_in_public_list": True,
            },
            {
                "name": "Festa de 15 Anos - Julia",
                "date": datetime.now() + timedelta(days=10),
                "status": AlbumStatus.PUBLISHED,
                "location": "Rio de Janeiro, RJ",
                "cover_image": "https://images.unsplash.com/photo-1530103862676-de8c9debad1d?w=800&q=80",
                "category": AlbumCategory.FESTA,
                "price_per_photo": Decimal("10.00"),
                "visible_in_public_list": True,
            },
            {
                "name": "Conferência Tech 2026",
                "date": datetime.now() + timedelta(days=18),
                "status": AlbumStatus.PUBLISHED,
                "location": "Belo Horizonte, MG",
                "cover_image": "https://images.unsplash.com/photo-1540575467063-178a50c2df87?w=800&q=80",
                "category": AlbumCategory.CORPORATIVO,
                "price_per_photo": Decimal("8.00"),
                "visible_in_public_list": True,
            },
        ]

        created_albums = []
        for album_data in albums_data:
            album = Album(
                id=uuid.uuid4(),
                photographer_id=photographer.id,
                **album_data,
            )
            db.add(album)
            db.commit()
            db.refresh(album)
            created_albums.append(album)
            print(f"✅ Álbum criado: {album.name} (ID: {album.id})")

        # Criar fotos para o primeiro álbum
        if created_albums:
            first_album = created_albums[0]
            photos_data = [
                {
                    "original_path": "s3://bucket/photos/album1/photo1.jpg",
                    "watermark_path": "s3://bucket/photos/album1/photo1_watermark.jpg",
                },
                {
                    "original_path": "s3://bucket/photos/album1/photo2.jpg",
                    "watermark_path": "s3://bucket/photos/album1/photo2_watermark.jpg",
                },
                {
                    "original_path": "s3://bucket/photos/album1/photo3.jpg",
                    "watermark_path": "s3://bucket/photos/album1/photo3_watermark.jpg",
                },
            ]

            for photo_data in photos_data:
                photo = Photo(
                    id=uuid.uuid4(),
                    album_id=first_album.id,
                    **photo_data,
                )
                db.add(photo)
                db.commit()
                db.refresh(photo)
                print(f"✅ Foto criada: {photo.id} para álbum {first_album.name}")

        print("\n" + "=" * 60)
        print("✅ DADOS DE TESTE CRIADOS COM SUCESSO!")
        print("=" * 60)
        print(f"\n📊 Resumo:")
        print(f"   - 1 fotógrafo")
        print(f"   - {len(created_albums)} álbuns")
        print(f"   - {len(photos_data)} fotos")
        print(f"\n🔗 Teste a API:")
        print(f"   - GET http://localhost:8000/api/albums")
        print(f"   - GET http://localhost:8000/api/albums/{created_albums[0].id}")
        print(f"   - Docs: http://localhost:8000/docs")

    except Exception as e:
        db.rollback()
        print(f"❌ Erro ao criar dados de teste: {e}")
        import traceback

        traceback.print_exc()
        raise
    finally:
        db.close()


if __name__ == "__main__":
    create_test_data()
