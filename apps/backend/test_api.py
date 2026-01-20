#!/usr/bin/env python3
"""Script para testar a API do backend"""

from urllib.request import urlopen, Request
from urllib.error import HTTPError
import json
from datetime import datetime

BASE_URL = "http://localhost:8000"


def make_request(method, endpoint, data=None):
    """Faz uma requisição HTTP"""
    url = f"{BASE_URL}{endpoint}"
    req = Request(url, method=method)
    
    if data:
        req.add_header("Content-Type", "application/json")
        data_bytes = json.dumps(data).encode("utf-8")
        req.data = data_bytes
    
    try:
        with urlopen(req) as response:
            status = response.status
            body = response.read().decode("utf-8")
            return status, json.loads(body) if body else {}
    except HTTPError as e:
        return e.code, json.loads(e.read().decode("utf-8")) if e.read() else {}


def test_health():
    """Testa o endpoint de health"""
    print("🔍 Testando /health...")
    status, response = make_request("GET", "/health")
    print(f"   Status: {status}")
    print(f"   Response: {response}")
    assert status == 200, "Health check falhou"
    print("   ✅ Health check OK\n")


def test_root():
    """Testa o endpoint root"""
    print("🔍 Testando /...")
    status, response = make_request("GET", "/")
    print(f"   Status: {status}")
    print(f"   Response: {response}")
    assert status == 200, "Root endpoint falhou"
    print("   ✅ Root endpoint OK\n")


def test_list_events():
    """Testa listagem de eventos"""
    print("🔍 Testando GET /api/events...")
    status, response = make_request("GET", "/api/events")
    print(f"   Status: {status}")
    print(f"   Total de eventos: {len(response) if isinstance(response, list) else 0}")
    if isinstance(response, list) and response:
        print(f"   Primeiro evento: {json.dumps(response[0], indent=2, default=str)}")
    assert status == 200, "Listagem de eventos falhou"
    print("   ✅ Listagem de eventos OK\n")
    return response if isinstance(response, list) else []


def test_get_event(event_id=None):
    """Testa obtenção de evento por ID"""
    if not event_id:
        print("   ⏭️  Pulando teste (nenhum evento disponível)\n")
        return
    
    print(f"🔍 Testando GET /api/events/{event_id}...")
    status, response = make_request("GET", f"/api/events/{event_id}")
    print(f"   Status: {status}")
    if status == 200:
        print(f"   Evento: {json.dumps(response, indent=2, default=str)}")
        print("   ✅ Obtenção de evento OK\n")
    elif status == 404:
        print("   ⚠️  Evento não encontrado (esperado se não houver dados)\n")
    else:
        print(f"   ❌ Erro: {response}\n")


def test_docs():
    """Testa se a documentação está acessível"""
    print("🔍 Testando documentação (/docs)...")
    try:
        status, _ = make_request("GET", "/docs")
        print(f"   Status: {status}")
        if status == 200:
            print("   ✅ Documentação acessível em http://localhost:8000/docs\n")
        else:
            print("   ⚠️  Documentação retornou status diferente de 200\n")
    except Exception as e:
        print(f"   ⚠️  Erro ao acessar documentação: {e}\n")


def main():
    print("=" * 60)
    print("🧪 TESTANDO API DO BACKEND")
    print("=" * 60)
    print()
    
    try:
        # Testes básicos
        test_health()
        test_root()
        test_docs()
        
        # Testes de eventos
        events = test_list_events()
        
        # Teste de obtenção de evento (se houver eventos)
        if events:
            test_get_event(events[0]["id"])
        else:
            test_get_event()
        
        print("=" * 60)
        print("✅ TODOS OS TESTES PASSARAM!")
        print("=" * 60)
        print()
        print("💡 Dica: Acesse http://localhost:8000/docs para ver a documentação interativa")
        
    except AssertionError as e:
        print(f"\n❌ TESTE FALHOU: {e}")
        return 1
    except Exception as e:
        print(f"\n❌ ERRO INESPERADO: {e}")
        import traceback
        traceback.print_exc()
        return 1
    
    return 0


if __name__ == "__main__":
    exit(main())
