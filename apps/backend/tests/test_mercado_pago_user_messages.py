from app.services.mercado_pago_user_messages import (
    format_mercado_pago_api_error_body,
    friendly_mercado_pago_error,
)


def test_friendly_mercado_pago_error_pix_collector_no_key():
    raw = (
        "Collector user without key enabled for QR rendernull: "
        "Error in Financial Identity Use Case"
    )
    out = friendly_mercado_pago_error(raw)
    assert "chave PIX" in out
    assert "mercadopago.com.br" in out


def test_friendly_mercado_pago_error_unknown_passthrough():
    assert friendly_mercado_pago_error("outro erro") == "outro erro"


def test_format_mercado_pago_api_error_body_joins_causes():
    data = {
        "message": "bad_request",
        "cause": [{"description": "Collector user without key enabled for QR"}],
    }
    assert format_mercado_pago_api_error_body(data, status_code=400, fallback_body="") == (
        "bad_request: Collector user without key enabled for QR"
    )
