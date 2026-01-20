#!/usr/bin/env python3
"""Script para criar dados de teste no banco de dados"""

from sqlalchemy.orm import Session
from app.core.database import SessionLocal
from app.models.user import User, UserRole
from app.models.event import Event, EventStatus, EventCategory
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

        # Criar eventos
        events_data = [
            {
                "name": "Casamento Ana & Pedro",
                "date": datetime.now() + timedelta(days=15),
                "status": EventStatus.PUBLISHED,
                "location": "São Paulo, SP",
                "cover_image": "https://images.unsplash.com/photo-1519741497674-611481863552?w=800&q=80",
                "category": EventCategory.CASAMENTO,
                "price_per_photo": Decimal("15.00"),
            },
            {
                "name": "Formatura Turma 2025 - Direito USP",
                "date": datetime.now() + timedelta(days=30),
                "status": EventStatus.PUBLISHED,
                "location": "São Paulo, SP",
                "cover_image": "https://images.unsplash.com/photo-1527529482837-4698179dc6ce?q=80&w=1470&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D",
                "category": EventCategory.FORMATURA,
                "price_per_photo": Decimal("12.00"),
            },
            {
                "name": "Festa de 15 Anos - Julia",
                "date": datetime.now() + timedelta(days=10),
                "status": EventStatus.PUBLISHED,
                "location": "Rio de Janeiro, RJ",
                "cover_image": "https://images.unsplash.com/photo-1530103862676-de8c9debad1d?w=800&q=80",
                "category": EventCategory.FESTA,
                "price_per_photo": Decimal("10.00"),
            },
            {
                "name": "Conferência Tech 2026",
                "date": datetime.now() + timedelta(days=18),
                "status": EventStatus.PUBLISHED,
                "location": "Belo Horizonte, MG",
                "cover_image": "https://images.unsplash.com/photo-1540575467063-178a50c2df87?w=800&q=80",
                "category": EventCategory.CORPORATIVO,
                "price_per_photo": Decimal("8.00"),
            },
        ]

        created_events = []
        for event_data in events_data:
            event = Event(
                id=uuid.uuid4(),
                photographer_id=photographer.id,
                **event_data,
            )
            db.add(event)
            db.commit()
            db.refresh(event)
            created_events.append(event)
            print(f"✅ Evento criado: {event.name} (ID: {event.id})")

        # Criar fotos para o primeiro evento
        if created_events:
            first_event = created_events[0]
            photos_data = [
                {
                    "original_path": "s3://bucket/photos/event1/photo1.jpg",
                    "watermark_path": "s3://bucket/photos/event1/photo1_watermark.jpg",
                },
                {
                    "original_path": "s3://bucket/photos/event1/photo2.jpg",
                    "watermark_path": "s3://bucket/photos/event1/photo2_watermark.jpg",
                },
                {
                    "original_path": "s3://bucket/photos/event1/photo3.jpg",
                    "watermark_path": "s3://bucket/photos/event1/photo3_watermark.jpg",
                },
            ]

            for photo_data in photos_data:
                photo = Photo(
                    id=uuid.uuid4(),
                    event_id=first_event.id,
                    **photo_data,
                )
                db.add(photo)
                db.commit()
                db.refresh(photo)
                print(f"✅ Foto criada: {photo.id} para evento {first_event.name}")

        print("\n" + "=" * 60)
        print("✅ DADOS DE TESTE CRIADOS COM SUCESSO!")
        print("=" * 60)
        print(f"\n📊 Resumo:")
        print(f"   - 1 fotógrafo")
        print(f"   - {len(created_events)} eventos")
        print(f"   - {len(photos_data)} fotos")
        print(f"\n🔗 Teste a API:")
        print(f"   - GET http://localhost:8000/api/events")
        print(f"   - GET http://localhost:8000/api/events/{created_events[0].id}")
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
