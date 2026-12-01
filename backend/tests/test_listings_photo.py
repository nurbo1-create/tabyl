"""BE-07: POST /listings/{id}/photo and GET /media/{name} (master plan 2.3, 5.3, 6.3, US-05).

Test images are generated in memory: plain coloured squares, no real photos.
"""

import io

import pytest
from fastapi.testclient import TestClient
from PIL import Image

from tests.conftest import make_client
from tests.helpers import LISTINGS, create_listing, sign_up_and_in

GPS_IFD = 0x8825
ORIENTATION = 0x0112


def make_image(fmt: str = "JPEG", size=(64, 48), color=(200, 40, 40), exif: bool = False) -> bytes:
    image = Image.new("RGB", size, color)
    out = io.BytesIO()
    kwargs = {}
    if exif:
        data = Image.Exif()
        data[0x010F] = "SyntheticCam"  # Make
        data[0x013B] = "Synthetic Owner"  # Artist
        data[ORIENTATION] = 6  # rotated 90° clockwise
        data[GPS_IFD] = {1: "N", 2: (51.0, 7.0, 30.0)}  # fake GPS
        kwargs["exif"] = data.tobytes()
    image.save(out, format=fmt, **kwargs)
    return out.getvalue()


def upload(
    client: TestClient, listing: dict, data: bytes, filename="photo.jpg", ctype="image/jpeg"
):
    return client.post(
        f"{LISTINGS}/{listing['id']}/photo", files={"image": (filename, data, ctype)}
    )


@pytest.fixture
def alice(client: TestClient) -> TestClient:
    sign_up_and_in(client, "alice")
    return client


@pytest.fixture
def listing(alice: TestClient) -> dict:
    return create_listing(alice)


def stored_files(settings) -> list[str]:
    root = settings.media_dir
    return sorted(p.name for p in root.iterdir()) if root.exists() else []


# --- happy path (US-05) -----------------------------------------------------


@pytest.mark.parametrize(
    ("fmt", "ext", "ctype"),
    [("JPEG", "jpg", "image/jpeg"), ("PNG", "png", "image/png"), ("WEBP", "webp", "image/webp")],
)
def test_upload_and_serve(alice, listing, settings, fmt, ext, ctype) -> None:
    response = upload(alice, listing, make_image(fmt), filename=f"x.{ext}", ctype=ctype)

    assert response.status_code == 200, response.text
    body = response.json()
    url = body["photo_url"]
    assert url.startswith("/media/") and url.endswith(f".{ext}")
    assert body["updated_at"] >= listing["updated_at"]

    served = alice.get(url)
    assert served.status_code == 200
    assert served.headers["content-type"] == ctype
    assert served.headers["x-content-type-options"] == "nosniff"
    assert Image.open(io.BytesIO(served.content)).format == fmt


def test_photo_url_in_details_and_catalog(app, alice, listing) -> None:
    url = upload(alice, listing, make_image()).json()["photo_url"]

    with make_client(app) as guest:
        assert guest.get(f"{LISTINGS}/{listing['id']}").json()["photo_url"] == url
        assert guest.get(LISTINGS).json()["items"][0]["photo_url"] == url
        assert guest.get(url).status_code == 200


def test_random_name_not_users_filename(alice, listing, settings) -> None:
    upload(alice, listing, make_image(), filename="my_passport_scan.jpg")

    files = stored_files(settings)
    assert len(files) == 1
    assert "passport" not in files[0]
    assert len(files[0].split(".")[0]) == 32  # uuid4 hex


def test_exif_and_gps_are_removed_orientation_applied(alice, listing) -> None:
    raw = make_image(size=(64, 48), exif=True)
    assert Image.open(io.BytesIO(raw)).getexif().get(0x013B) == "Synthetic Owner"  # sanity

    url = upload(alice, listing, raw).json()["photo_url"]
    served = alice.get(url).content

    cleaned = Image.open(io.BytesIO(served))
    assert len(cleaned.getexif()) == 0
    assert b"Synthetic Owner" not in served and b"SyntheticCam" not in served
    assert cleaned.size == (48, 64)  # rotated upright using the orientation tag


def test_replace_photo_deletes_old_file(alice, listing, settings) -> None:
    first = upload(alice, listing, make_image(color=(1, 2, 3))).json()["photo_url"]
    second = upload(alice, listing, make_image("PNG"), "b.png", "image/png").json()["photo_url"]

    assert first != second
    assert stored_files(settings) == [second.rsplit("/", 1)[1]]
    assert alice.get(first).status_code == 404


# --- rejected files ---------------------------------------------------------


def test_too_large_is_413_and_nothing_saved(alice, listing, settings) -> None:
    big = make_image() + b"\0" * (5 * 1024 * 1024)

    response = upload(alice, listing, big)

    assert response.status_code == 413
    assert response.json() == {"detail": "Image is larger than 5 MiB"}
    assert stored_files(settings) == []


@pytest.mark.parametrize(
    ("data", "filename", "ctype"),
    [
        (b"<script>alert(1)</script>", "evil.jpg", "image/jpeg"),  # text pretending to be JPEG
        (b"%PDF-1.4 fake", "doc.png", "image/png"),
        (b"", "empty.jpg", "image/jpeg"),
        (b"GIF89a" + b"\0" * 20, "anim.gif", "image/gif"),
    ],
)
def test_fake_or_unsupported_files_are_415(alice, listing, settings, data, filename, ctype) -> None:
    response = upload(alice, listing, data, filename, ctype)

    assert response.status_code == 415, response.text
    assert response.json() == {"detail": "Unsupported image: use JPEG, PNG or WebP"}
    assert stored_files(settings) == []
    assert alice.get(f"{LISTINGS}/{listing['id']}").json()["photo_url"] is None


def test_real_gif_is_rejected(alice, listing) -> None:
    assert upload(alice, listing, make_image("GIF"), "a.gif", "image/gif").status_code == 415


def test_type_comes_from_bytes_not_header(alice, listing) -> None:
    # A real PNG labelled as JPEG is stored as PNG.
    url = upload(alice, listing, make_image("PNG"), "x.jpg", "image/jpeg").json()["photo_url"]

    assert url.endswith(".png")


def test_missing_image_field_is_422(alice, listing) -> None:
    response = alice.post(f"{LISTINGS}/{listing['id']}/photo", files={"file": ("a.jpg", b"x")})

    assert response.status_code == 422


# --- permissions ------------------------------------------------------------


def test_guest_cannot_upload(app, listing) -> None:
    with make_client(app) as guest:
        assert upload(guest, listing, make_image()).status_code == 401


def test_other_user_cannot_upload(app, listing, settings) -> None:
    with make_client(app) as bob:
        sign_up_and_in(bob, "bob")
        response = upload(bob, listing, make_image())

    assert response.status_code == 403
    assert stored_files(settings) == []


def test_unknown_listing_is_404(alice) -> None:
    fake = {"id": "00000000-0000-4000-8000-000000000001"}

    assert upload(alice, fake, make_image()).status_code == 404


# --- serving ----------------------------------------------------------------


@pytest.mark.parametrize(
    "name",
    [
        "nope.jpg",
        "..%2F..%2Fetc%2Fpasswd",
        "%2E%2E%2Fpyproject.toml",
        "0123456789abcdef0123456789abcdef.gif",
        "0123456789abcdef0123456789abcdef.jpg",  # well-formed but not stored
    ],
)
def test_media_serves_only_stored_photos(client: TestClient, name: str) -> None:
    response = client.get(f"/media/{name}")

    assert response.status_code == 404
    assert "root" not in response.text and "/home" not in response.text


def test_photo_endpoint_documented(client: TestClient) -> None:
    paths = client.get("/openapi.json").json()["paths"]

    assert "post" in paths["/api/v1/listings/{listing_id}/photo"]
