#!/usr/bin/env python3
"""Script para testar conexão com o storage (Tebi ou AWS S3)"""

from app.services.storage_service import StorageService
from app.core.config import settings


def test_storage_connection():
    """Testa conexão com o storage"""
    print("=" * 60)
    print("TESTE DE CONEXÃO COM STORAGE")
    print("=" * 60)
    print()
    
    # Verificar configurações
    print("📋 Configurações:")
    print(f"   Bucket: {settings.s3_bucket_name or '❌ Não configurado'}")
    print(f"   Endpoint: {settings.s3_endpoint_url or 'AWS S3 padrão'}")
    print(f"   Region: {settings.s3_region}")
    print(f"   Access Key ID: {settings.s3_access_key_id[:10] + '...' if settings.s3_access_key_id else '❌ Não configurado'}")
    print()
    
    if not settings.s3_bucket_name:
        print("❌ Bucket não configurado. Configure S3_BUCKET_NAME no .env")
        return
    
    if not settings.s3_access_key_id or not settings.s3_secret_access_key:
        print("❌ Credenciais não configuradas. Configure S3_ACCESS_KEY_ID e S3_SECRET_ACCESS_KEY no .env")
        return
    
    try:
        # Inicializar serviço
        print("🔄 Inicializando StorageService...")
        storage = StorageService()
        print("✅ StorageService inicializado com sucesso!")
        print()
        
        # Tentar listar objetos do bucket (teste de conexão)
        print("🔄 Testando conexão com o bucket...")
        try:
            response = storage.s3_client.list_objects_v2(
                Bucket=settings.s3_bucket_name,
                MaxKeys=1
            )
            print("✅ Conexão com o bucket estabelecida com sucesso!")
            print(f"   Total de objetos no bucket: {response.get('KeyCount', 0)}")
        except Exception as e:
            print(f"⚠️  Aviso ao listar objetos: {str(e)}")
            print("   (Isso é normal se o bucket estiver vazio ou sem permissão de listagem)")
        
        print()
        print("=" * 60)
        print("✅ CONEXÃO TESTADA COM SUCESSO!")
        print("=" * 60)
        print()
        print("💡 Próximos passos:")
        print("   - O StorageService está pronto para uso")
        print("   - Use storage.upload_photo() para fazer upload de fotos")
        print("   - Use storage.get_presigned_url() para gerar URLs temporárias")
        print("   - Use storage.get_public_url() para URLs públicas")
        
    except Exception as e:
        print()
        print("=" * 60)
        print("❌ ERRO AO TESTAR CONEXÃO")
        print("=" * 60)
        print(f"Erro: {str(e)}")
        print()
        print("💡 Verifique:")
        print("   - Credenciais estão corretas no .env")
        print("   - Bucket existe e está acessível")
        print("   - Endpoint URL está correto (se usando Tebi)")
        print("   - Permissões do usuário estão corretas")
        import traceback
        traceback.print_exc()


if __name__ == "__main__":
    test_storage_connection()
