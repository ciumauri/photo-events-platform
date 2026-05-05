"""Rascunho multi-álbum (retenção) + listagem + cancelamento."""

from decimal import Decimal


def test_group_draft_upsert_list_cancel(client, sample_album, sample_photo):
    body = {
        "payer_email": "buyer-draft@example.com",
        "payer_document": "52998224725",
        "customer_name": "Comprador Teste",
        "transaction_amount": "10.00",
        "photo_purchase_group": {
            "items": [
                {
                    "album_id": str(sample_album.id),
                    "photo_id": str(sample_photo.id),
                    "price": "10.00",
                }
            ],
        },
    }
    r = client.post("/api/checkout/group-draft", json=body)
    assert r.status_code == 200, r.text
    data = r.json()
    assert data.get("checkout_group_session_id")
    assert data.get("identity_token")
    assert Decimal(str(data.get("expected_total", "0"))) == Decimal("10.00")

    token = data["identity_token"]
    r2 = client.get("/api/checkout/my-group-sessions", headers={"X-Checkout-Identity": token})
    assert r2.status_code == 200, r2.text
    rows = r2.json()
    assert len(rows) == 1
    assert rows[0]["status"] == "PENDING"
    sid = rows[0]["id"]

    r3 = client.post(
        f"/api/checkout/group-sessions/{sid}/cancel",
        headers={"X-Checkout-Identity": token},
    )
    assert r3.status_code == 204, r3.text

    r4 = client.get("/api/checkout/my-group-sessions", headers={"X-Checkout-Identity": token})
    assert r4.status_code == 200
    rows_after = r4.json()
    assert any(x["id"] == sid and x["status"] == "CANCELED" for x in rows_after)


def test_group_draft_resume(client, sample_album, sample_photo):
    body = {
        "payer_email": "resume@example.com",
        "payer_document": "52998224725",
        "transaction_amount": "10.00",
        "photo_purchase_group": {
            "items": [
                {
                    "album_id": str(sample_album.id),
                    "photo_id": str(sample_photo.id),
                    "price": "10.00",
                }
            ],
        },
    }
    r = client.post("/api/checkout/group-draft", json=body)
    assert r.status_code == 200
    sid = r.json()["checkout_group_session_id"]
    token = r.json()["identity_token"]

    r2 = client.get(
        f"/api/checkout/group-sessions/{sid}/resume",
        headers={"X-Checkout-Identity": token},
    )
    assert r2.status_code == 200, r2.text
    res = r2.json()
    assert res["id"] == sid
    assert len(res["items"]) == 1
    assert res["items"][0]["photo_id"] == str(sample_photo.id)
