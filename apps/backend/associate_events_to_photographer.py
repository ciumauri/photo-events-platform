#!/usr/bin/env python3
"""Script para associar todos os eventos ao fotógrafo correto"""

from sqlalchemy.orm import Session
from app.core.database import SessionLocal
from app.models.user import User, UserRole
from app.models.event import Event


def associate_events_to_photographer():
    """Associa todos os eventos ao fotógrafo correto"""
    db: Session = SessionLocal()
    
    try:
        # Buscar fotógrafo (prioridade: fotografo@registraae.com ou variações)
        photographer = db.query(User).filter(
            User.email.in_(["fotografo@registraae.com", "fotografo@regstraae.com"]),
            User.role == UserRole.PHOTOGRAPHER
        ).first()
        
        # Se não encontrar, buscar qualquer fotógrafo
        if not photographer:
            photographer = db.query(User).filter(User.role == UserRole.PHOTOGRAPHER).first()
        
        if not photographer:
            print("❌ Nenhum fotógrafo encontrado. Por favor, cadastre um fotógrafo primeiro.")
            return
        
        print(f"✅ Fotógrafo encontrado: {photographer.email} (ID: {photographer.id})")
        
        # Buscar todos os eventos
        events = db.query(Event).all()
        print(f"📊 Total de eventos: {len(events)}")
        
        # Atualizar eventos que não estão associados ao fotógrafo correto
        updated_count = 0
        for event in events:
            if event.photographer_id != photographer.id:
                event.photographer_id = photographer.id
                updated_count += 1
                print(f"  ✅ Evento '{event.name}' associado ao fotógrafo")
        
        if updated_count > 0:
            db.commit()
            print(f"\n✅ {updated_count} evento(s) atualizado(s) com sucesso!")
        else:
            print("\n✅ Todos os eventos já estão associados ao fotógrafo correto.")
        
    except Exception as e:
        db.rollback()
        print(f"❌ Erro ao associar eventos: {e}")
        import traceback
        traceback.print_exc()
        raise
    finally:
        db.close()


if __name__ == "__main__":
    associate_events_to_photographer()
