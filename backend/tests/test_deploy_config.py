"""Hosted-deploy seams: Supabase Storage adapter, storage selection from env, and the upload limit."""

from __future__ import annotations

import json

import httpx
import pytest

from app.astrolog.storage import LocalStorage, StorageError, SupabaseStorage, storage_from_env
from app.astrolog.previews import MAX_PIXELS
from app.main import MAX_UPLOAD_BYTES, max_pixels_from_env, max_upload_bytes_from_env

URL = "https://proj.supabase.co"


class FakeStorageAPI:
    """An in-memory stand-in for the Supabase Storage REST API, built only for these tests."""

    def __init__(self, legacy_not_found: bool = False):
        self.objects: dict[str, tuple[bytes, str]] = {}
        self.requests: list[httpx.Request] = []
        self.legacy_not_found = legacy_not_found

    def not_found(self) -> httpx.Response:
        if self.legacy_not_found:
            return httpx.Response(400, json={"statusCode": "404", "error": "not_found", "message": "Object not found"})
        return httpx.Response(404, json={"error": "not_found"})

    def __call__(self, req: httpx.Request) -> httpx.Response:
        self.requests.append(req)
        prefix = "/storage/v1/object/"
        assert req.url.path.startswith(prefix)
        rest = req.url.path[len(prefix):]
        if req.method == "DELETE":
            bucket = rest
            for k in json.loads(req.content)["prefixes"]:
                self.objects.pop(f"{bucket}/{k}", None)
            return httpx.Response(200, json=[])
        if req.method == "POST":
            assert req.headers["x-upsert"] == "true"
            self.objects[rest] = (req.content, req.headers["content-type"])
            return httpx.Response(200, json={"Key": rest})
        if req.method == "GET":
            if rest not in self.objects:
                return self.not_found()
            return httpx.Response(200, content=self.objects[rest][0])
        return httpx.Response(405)


def make(api, key="sb_secret_abc", bucket="previews") -> SupabaseStorage:
    return SupabaseStorage(URL, key, bucket, client=httpx.Client(transport=httpx.MockTransport(api)))


@pytest.mark.parametrize("legacy", [False, True])
def test_supabase_round_trip_and_missing_keys(legacy):
    api = FakeStorageAPI(legacy_not_found=legacy)
    s = make(api)
    s.put("processing/run1/a-preview.jpg", b"jpeg-bytes", "image/jpeg")
    assert api.objects["previews/processing/run1/a-preview.jpg"] == (b"jpeg-bytes", "image/jpeg")
    assert s.get("processing/run1/a-preview.jpg") == b"jpeg-bytes"
    s.put("processing/run1/a-preview.jpg", b"newer", "image/jpeg")  # upsert overwrites
    assert s.get("processing/run1/a-preview.jpg") == b"newer"
    s.delete("processing/run1/a-preview.jpg")
    with pytest.raises(KeyError):
        s.get("processing/run1/a-preview.jpg")
    s.delete("processing/run1/a-preview.jpg")  # a missing key is not an error


def test_secret_key_goes_on_apikey_header_only():
    api = FakeStorageAPI()
    make(api, key="sb_secret_abc").put("x/thumb.jpg", b"1", "image/jpeg")
    req = api.requests[-1]
    assert req.headers["apikey"] == "sb_secret_abc"
    assert "authorization" not in req.headers  # new keys are not JWTs


def test_legacy_service_role_jwt_also_goes_on_authorization():
    api = FakeStorageAPI()
    make(api, key="eyJhbGciOi.legacy.jwt").put("x/thumb.jpg", b"1", "image/jpeg")
    assert api.requests[-1].headers["authorization"] == "Bearer eyJhbGciOi.legacy.jwt"


@pytest.mark.parametrize("bad", ["", "/abs", "a/../b", ".."])
def test_supabase_rejects_unsafe_keys(bad):
    s = make(FakeStorageAPI())
    with pytest.raises(ValueError):
        s.put(bad, b"1", "image/jpeg")


def test_service_errors_are_storage_errors_not_missing_keys():
    s = make(lambda req: httpx.Response(500, json={"error": "boom"}))
    with pytest.raises(StorageError):
        s.get("x/preview.jpg")
    with pytest.raises(StorageError):
        s.put("x/preview.jpg", b"1", "image/jpeg")
    with pytest.raises(StorageError):
        s.delete("x/preview.jpg")


def test_network_errors_are_storage_errors():
    def offline(req):
        raise httpx.ConnectError("offline")
    with pytest.raises(StorageError):
        make(offline).get("x/preview.jpg")


def test_storage_from_env_picks_supabase_only_with_both_settings(monkeypatch, tmp_path):
    for k in ("SUPABASE_URL", "SUPABASE_SECRET_KEY", "ASTROPLANNER_STORAGE_BUCKET", "ASTROPLANNER_PREVIEWS_DIR"):
        monkeypatch.delenv(k, raising=False)
    assert isinstance(storage_from_env(tmp_path), LocalStorage)
    monkeypatch.setenv("SUPABASE_URL", URL)
    with pytest.raises(RuntimeError):  # half-configured must not fall back to a disk that gets wiped
        storage_from_env(tmp_path)
    monkeypatch.setenv("SUPABASE_SECRET_KEY", "sb_secret_abc")
    s = storage_from_env(tmp_path)
    assert isinstance(s, SupabaseStorage) and s.bucket == "previews"
    monkeypatch.setenv("ASTROPLANNER_STORAGE_BUCKET", "astro")
    assert storage_from_env(tmp_path).bucket == "astro"


@pytest.mark.parametrize("raw,expected", [
    ("", MAX_UPLOAD_BYTES), ("junk", MAX_UPLOAD_BYTES), ("0", MAX_UPLOAD_BYTES), ("-5", MAX_UPLOAD_BYTES),
    ("500", MAX_UPLOAD_BYTES),  # can only lower the limit
    ("25", 25 * 1024 * 1024), ("4", 4 * 1024 * 1024),
])
def test_upload_limit_from_env(monkeypatch, raw, expected):
    monkeypatch.setenv("ASTROPLANNER_MAX_UPLOAD_MB", raw)
    assert max_upload_bytes_from_env() == expected


@pytest.mark.parametrize("raw,expected", [
    ("", MAX_PIXELS), ("junk", MAX_PIXELS), ("0", MAX_PIXELS), ("1000", MAX_PIXELS),  # can only lower it
    ("2.1", 2_100_000),
])
def test_pixel_limit_from_env(monkeypatch, raw, expected):
    monkeypatch.setenv("ASTROPLANNER_MAX_MEGAPIXELS", raw)
    assert max_pixels_from_env() == expected


def test_a_lowered_pixel_limit_refuses_big_pictures_with_the_limit_in_the_message(
        monkeypatch, make_client, clear_provider):
    import io

    from PIL import Image

    monkeypatch.setenv("ASTROPLANNER_MAX_PREVIEW_MEGAPIXELS", "0.5")
    monkeypatch.setenv("ASTROPLANNER_MAX_MEGAPIXELS", "100")  # the stack limit no longer applies to pictures
    buf = io.BytesIO()
    Image.new("RGB", (1000, 800), (20, 20, 30)).save(buf, "PNG")  # 0.8 MP PNG: decoded in full, over the limit
    from app.astrolog.models import LibraryTarget

    with make_client(clear_provider) as c:
        with c.app.state.db.session() as s:
            lt = LibraryTarget(owner_id=c.user_id, custom_name="M 27", normalized_key="m27", kind="custom")
            s.add(lt)
            s.commit()
            tid = lt.id
        ok = io.BytesIO()
        Image.new("RGB", (600, 400), (20, 20, 30)).save(ok, "JPEG")  # 0.24 MP: under the limit
        assert c.post(f"/api/astrolog/targets/{tid}/final-image",
                      files={"file": ("ok.jpg", ok.getvalue(), "image/jpeg")}).status_code == 200
        r = c.post(f"/api/astrolog/targets/{tid}/final-image", files={"file": ("big.png", buf.getvalue(), "image/png")})
    assert r.status_code == 413
    assert "up to 0.5 megapixels" in r.json()["detail"]


def test_a_big_jpeg_decodes_at_preview_size_so_a_low_limit_still_takes_it(monkeypatch, make_client, clear_provider):
    """A 48 MP JPEG is decoded at about a quarter of its size, so the pixels held stay far under the limit."""
    import io

    from PIL import Image

    from app.astrolog.models import LibraryTarget

    monkeypatch.setenv("ASTROPLANNER_MAX_PREVIEW_MEGAPIXELS", "4")
    big = io.BytesIO()
    Image.new("RGB", (8000, 6000), (20, 20, 30)).save(big, "JPEG")  # 48 MP source
    with make_client(clear_provider) as c:
        with c.app.state.db.session() as s:
            lt = LibraryTarget(owner_id=c.user_id, custom_name="M 31", normalized_key="m31", kind="custom")
            s.add(lt)
            s.commit()
            tid = lt.id
        r = c.post(f"/api/astrolog/targets/{tid}/final-image", files={"file": ("big.jpg", big.getvalue(), "image/jpeg")})
        assert r.status_code == 200, r.text
        assert (r.json()["width"], r.json()["height"]) == (8000, 6000)  # the source size, not the decode size
        preview = Image.open(io.BytesIO(c.get(f"/api/astrolog/images/{r.json()['id']}/preview").content))
        assert max(preview.size) == 1600


def test_a_rotated_big_jpeg_keeps_its_orientation_and_shown_size():
    """EXIF orientation 6 (rotate 90°) on a big JPEG decoded at reduced size: portrait preview, portrait size."""
    import io

    from PIL import Image

    from app.astrolog.previews import make_previews

    exif = Image.Exif()
    exif[0x0112] = 6
    buf = io.BytesIO()
    Image.new("RGB", (8000, 4000), (40, 10, 10)).save(buf, "JPEG", exif=exif.tobytes())
    preview, thumb, w, h, fmt = make_previews(buf.getvalue(), "rotated.jpg", max_pixels=4_000_000)
    assert (w, h, fmt) == (4000, 8000, "JPEG")
    p = Image.open(io.BytesIO(preview))
    assert p.size[1] > p.size[0] and max(p.size) == 1600
    assert not p.getexif()  # still no metadata in the preview


MB = 1024 * 1024


def test_a_small_compressed_tiff_that_decodes_huge_is_refused_before_decoding(monkeypatch):
    import io

    import numpy as np
    import tifffile

    from app.astrolog import previews

    buf = io.BytesIO()
    tifffile.imwrite(buf, np.zeros((4000, 6000, 3), dtype=np.uint16), compression="zlib")  # ~144 MB decoded
    assert len(buf.getvalue()) < 2 * MB  # tiny on the wire
    calls = []
    monkeypatch.setattr(tifffile.TiffPageSeries, "asarray", lambda self, *a, **k: calls.append(1))
    with pytest.raises(previews.ImageTooLarge, match="too big for this server"):
        previews.make_previews(buf.getvalue(), "bomb.tif", max_pixels=50_000_000, max_bytes=64 * MB)
    assert calls == []  # refused from the header, never decoded


def test_a_tile_compressed_fits_is_judged_by_its_decoded_size():
    import io

    import numpy as np
    from astropy.io import fits

    from app.astrolog import previews

    buf = io.BytesIO()
    fits.HDUList([fits.PrimaryHDU(), fits.CompImageHDU(np.zeros((4000, 4000), dtype=np.int16))]).writeto(buf)
    with pytest.raises(previews.ImageTooLarge, match="too big for this server"):
        previews.make_previews(buf.getvalue(), "bomb.fits", max_pixels=50_000_000, max_bytes=16 * MB)  # 32 MB decoded


def test_png_modes_that_convert_count_the_conversion():
    import io

    from PIL import Image

    from app.astrolog import previews

    buf = io.BytesIO()
    Image.new("RGBA", (3000, 3000), (1, 2, 3, 255)).save(buf, "PNG")  # 9 MP x (4 decoded + 4 converted) = 72 MB
    with pytest.raises(previews.ImageTooLarge, match="too big for this server"):
        previews.make_previews(buf.getvalue(), "alpha.png", max_pixels=50_000_000, max_bytes=50 * MB)
    assert previews.make_previews(buf.getvalue(), "alpha.png", max_pixels=50_000_000, max_bytes=100 * MB)[2] == 3000


def test_a_big_jpeg_still_fits_a_small_decode_budget():
    import io

    from PIL import Image

    from app.astrolog import previews

    buf = io.BytesIO()
    Image.new("RGB", (8000, 6000), (9, 9, 9)).save(buf, "JPEG")  # 48 MP, decoded at about 1/4 scale
    assert previews.make_previews(buf.getvalue(), "big.jpg", max_pixels=50_000_000, max_bytes=40 * MB)[2:4] == (8000, 6000)


def test_decode_budget_from_env(monkeypatch):
    from app.main import max_decode_bytes_from_env

    monkeypatch.setenv("ASTROPLANNER_MAX_DECODE_MB", "160")
    assert max_decode_bytes_from_env() == 160 * MB
    monkeypatch.setenv("ASTROPLANNER_MAX_DECODE_MB", "junk")
    assert max_decode_bytes_from_env() == 4 * 1024 * MB


def test_pictures_and_stacks_have_separate_limits(monkeypatch):
    monkeypatch.setenv("ASTROPLANNER_MAX_MEGAPIXELS", "2.1")
    monkeypatch.setenv("ASTROPLANNER_MAX_PREVIEW_MEGAPIXELS", "50")
    assert max_pixels_from_env() == 2_100_000
    assert max_pixels_from_env(var="ASTROPLANNER_MAX_PREVIEW_MEGAPIXELS") == 50_000_000


def test_limits_endpoint_reports_the_upload_limit(make_client, clear_provider):
    with make_client(clear_provider, max_upload_bytes=4 * 1024 * 1024) as c:
        assert c.get("/api/limits").json() == {"max_upload_mb": 4.0}


def test_api_responses_default_to_no_store_but_keep_their_own_cache_policy(client):
    assert client.get("/api/auth/me").headers["cache-control"] == "no-store"
    assert client.get("/api/limits").headers["cache-control"] == "no-store"
    r = client.get("/api/health")
    assert r.status_code == 200 and r.headers["cache-control"] == "no-store"


def test_storage_outage_is_a_503_with_a_plain_message(make_client, clear_provider, tmp_path):
    from app.astrolog.storage import LocalStorage

    class Broken(LocalStorage):
        def get(self, key):
            raise StorageError("down")

    app_client = make_client(clear_provider, storage=Broken(tmp_path / "p"))
    app = app_client.app

    @app.get("/api/_test_storage")
    def _probe():
        return app.state.storage.get("k")

    app.router.routes.insert(0, app.router.routes.pop())  # ahead of the SPA catch-all when dist/ is built

    with app_client as c:
        r = c.get("/api/_test_storage")
    assert r.status_code == 503
    assert "Image storage is unavailable" in r.json()["detail"]
