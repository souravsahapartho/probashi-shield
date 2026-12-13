import base64

import pytest

JPEG = "data:image/jpeg;base64," + base64.b64encode(b"\xff\xd8\xff\xe0" + b"1" * 100).decode()


def add(client, headers, **over):
    body = {
        "paid_on": "2026-12-01",
        "payee": "করিম ট্রাভেলস",
        "amount_bdt": 150000,
        "purpose": "agent",
        "method": "bkash",
        "reference": "TRX9ABC12",
        "has_receipt": True,
    } | over
    return client.post("/api/receipts", json=body, headers=headers)


def test_receipts_need_login(client):
    assert client.get("/api/receipts").status_code == 401
    assert add(client, {}).status_code == 401


def test_add_list_and_summary(client, as_role):
    me = as_role()
    assert add(client, me).status_code == 201
    assert (
        add(client, me, method="cash", reference="ignored", amount_bdt=50000, has_receipt=False).status_code
        == 201
    )
    body = client.get("/api/receipts", headers=me).json()
    assert body["summary"] == {"totalBdt": 200000, "payments": 2, "weakProof": 1}
    cash = body["results"][1]
    assert cash["reference"] is None and cash["weakProof"] is True


def test_bank_name_only_kept_for_bank_payments(client, as_role):
    me = as_role()
    assert add(client, me, method="bank", bank="সোনালী ব্যাংক").json()["bank"] == "সোনালী ব্যাংক"
    assert add(client, me, method="bkash", bank="সোনালী ব্যাংক").json()["bank"] is None


def test_photo_counts_as_receipt_and_is_private(client, as_role):
    me, other = as_role(), as_role()
    r = add(client, me, has_receipt=False, photo=JPEG).json()
    assert r["hasReceipt"] is True and r["hasPhoto"] is True
    assert client.get(f"/api/receipts/{r['id']}/photo", headers=me).status_code == 200
    assert client.get(f"/api/receipts/{r['id']}/photo", headers=other).status_code == 404
    assert client.get("/api/receipts", headers=other).json()["results"] == []


def test_delete_only_own(client, as_role):
    me, other = as_role(), as_role()
    r = add(client, me).json()
    assert client.delete(f"/api/receipts/{r['id']}", headers=other).status_code == 404
    assert client.delete(f"/api/receipts/{r['id']}", headers=me).status_code == 204
    assert client.delete(f"/api/receipts/{r['id']}", headers=me).status_code == 404


@pytest.mark.parametrize(
    "over",
    [
        {"amount_bdt": 0},
        {"amount_bdt": 50_000_001},
        {"payee": " "},
        {"purpose": "bribe"},
        {"method": "cheque"},
        {"paid_on": "2099-01-01"},
        {"paid_on": "1999-12-31"},
        {"paid_on": "not a date"},
        {"note": "n" * 301},
        {"photo": "data:application/pdf;base64,JVBERi0="},
    ],
)
def test_bad_receipts(client, as_role, over):
    assert add(client, as_role(), **over).status_code == 422
