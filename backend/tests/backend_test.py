"""Backend tests for LYNK IXTAPA"""
import os
import io
import struct
import zlib
import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL", "https://locales-interactivo.preview.emergentagent.com").rstrip("/")
API = f"{BASE_URL}/api"


def _png_bytes():
    """Generate a minimal 1x1 PNG."""
    sig = b"\x89PNG\r\n\x1a\n"

    def chunk(t, d):
        return struct.pack(">I", len(d)) + t + d + struct.pack(">I", zlib.crc32(t + d) & 0xffffffff)

    ihdr = struct.pack(">IIBBBBB", 1, 1, 8, 2, 0, 0, 0)
    raw = b"\x00\xff\x00\x00"  # filter byte + RGB pixel
    idat = zlib.compress(raw)
    return sig + chunk(b"IHDR", ihdr) + chunk(b"IDAT", idat) + chunk(b"IEND", b"")


@pytest.fixture(scope="module")
def seeded():
    r = requests.post(f"{API}/seed", timeout=60)
    assert r.status_code == 200
    return r.json()


# ---------- Categories ----------
def test_get_categories(seeded):
    r = requests.get(f"{API}/categories", timeout=30)
    assert r.status_code == 200
    cats = r.json()
    assert isinstance(cats, list) and len(cats) >= 7
    assert any(c["name"] == "Restaurantes" for c in cats)


# ---------- Businesses list ----------
def test_list_businesses(seeded):
    r = requests.get(f"{API}/businesses", timeout=30)
    assert r.status_code == 200
    bs = r.json()
    assert isinstance(bs, list) and len(bs) >= 5
    assert all("id" in b and "name" in b for b in bs)


def test_list_filter_category(seeded):
    r = requests.get(f"{API}/businesses", params={"category": "Hoteles"}, timeout=30)
    assert r.status_code == 200
    bs = r.json()
    assert len(bs) >= 1
    assert all(b["category"] == "Hoteles" for b in bs)


def test_list_search(seeded):
    r = requests.get(f"{API}/businesses", params={"search": "tacos"}, timeout=30)
    assert r.status_code == 200
    bs = r.json()
    assert any("Tacos" in b["name"] for b in bs)


def test_get_business_by_id(seeded):
    bs = requests.get(f"{API}/businesses", timeout=30).json()
    bid = bs[0]["id"]
    r = requests.get(f"{API}/businesses/{bid}", timeout=30)
    assert r.status_code == 200
    assert r.json()["id"] == bid


def test_get_business_404():
    r = requests.get(f"{API}/businesses/nonexistent-id", timeout=30)
    assert r.status_code == 404


# ---------- Businesses CRUD ----------
def test_business_crud_lifecycle(seeded):
    payload = {
        "name": "TEST_Negocio Pytest",
        "category": "Restaurantes",
        "description": "Negocio de prueba",
        "address": "Calle Falsa 123, Ixtapa",
        "latitude": 17.665,
        "longitude": -101.61,
        "phone": "+52 755 000 0000",
        "email": "test@test.com",
        "images": [],
        "rating": 4.0,
        "review_count": 1,
    }
    # CREATE
    r = requests.post(f"{API}/businesses", json=payload, timeout=30)
    assert r.status_code == 200, r.text
    created = r.json()
    assert created["name"] == payload["name"]
    bid = created["id"]

    # GET (persistence verification)
    r = requests.get(f"{API}/businesses/{bid}", timeout=30)
    assert r.status_code == 200
    assert r.json()["name"] == payload["name"]

    # UPDATE
    r = requests.put(f"{API}/businesses/{bid}", json={"name": "TEST_Updated"}, timeout=30)
    assert r.status_code == 200
    assert r.json()["name"] == "TEST_Updated"

    # Verify update persisted
    r = requests.get(f"{API}/businesses/{bid}", timeout=30)
    assert r.json()["name"] == "TEST_Updated"
    assert r.json()["address"] == payload["address"]  # untouched

    # DELETE
    r = requests.delete(f"{API}/businesses/{bid}", timeout=30)
    assert r.status_code == 200

    # Verify gone
    r = requests.get(f"{API}/businesses/{bid}", timeout=30)
    assert r.status_code == 404


# ---------- Upload + serve ----------
def test_upload_and_serve_image():
    files = {"file": ("test.png", io.BytesIO(_png_bytes()), "image/png")}
    r = requests.post(f"{API}/upload", files=files, timeout=60)
    assert r.status_code == 200, r.text
    data = r.json()
    assert "url" in data and data["url"].startswith("/api/files/")

    # Serve image
    full_url = f"{BASE_URL}{data['url']}"
    r2 = requests.get(full_url, timeout=60)
    assert r2.status_code == 200
    assert r2.headers.get("content-type", "").startswith("image/")
    assert len(r2.content) > 0


def test_upload_rejects_bad_extension():
    files = {"file": ("evil.txt", io.BytesIO(b"hello"), "text/plain")}
    r = requests.post(f"{API}/upload", files=files, timeout=30)
    assert r.status_code == 400


def test_serve_file_404():
    r = requests.get(f"{API}/files/nope/missing.png", timeout=30)
    assert r.status_code == 404
