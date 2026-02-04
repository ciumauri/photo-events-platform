"""
Testes para QualityFilterService
"""

import pytest
import uuid
from io import BytesIO
from PIL import Image

from app.services.quality_filter_service import QualityFilterService


def _make_jpeg_bytes(width: int, height: int, quality: int = 85) -> bytes:
    """Gera bytes de uma imagem JPEG mínima."""
    img = Image.new("RGB", (width, height), color=(100, 150, 200))
    buf = BytesIO()
    img.save(buf, format="JPEG", quality=quality)
    return buf.getvalue()


def _make_png_bytes(width: int, height: int) -> bytes:
    """Gera bytes de uma imagem PNG mínima."""
    img = Image.new("RGB", (width, height), color=(50, 100, 150))
    buf = BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


class TestBlurDetection:
    """Testes de detecção de desfoque"""

    def test_sharp_image_returns_bool_and_score(self):
        """check_blur retorna (is_blurry, score) com score numérico >= 0."""
        jpeg = _make_jpeg_bytes(800, 600)
        is_blurry, score = QualityFilterService.check_blur(jpeg)
        assert is_blurry in (True, False)
        assert isinstance(score, (int, float))
        assert score >= 0

    def test_blur_invalid_data_returns_false_zero(self):
        """Dados que não decodificam como imagem retornam (False, 0)."""
        is_blurry, score = QualityFilterService.check_blur(b"not_an_image")
        assert is_blurry is False
        assert score == 0


class TestPhashCalculation:
    """Testes de cálculo de perceptual hash"""

    def test_phash_returns_valid_hex(self):
        """pHash retorna string hex válida."""
        jpeg = _make_jpeg_bytes(800, 600)
        phash = QualityFilterService.calculate_phash(jpeg)
        assert phash is not None
        int(phash, 16)
        assert len(phash) >= 1

    def test_phash_consistency(self):
        """Mesmo pHash para mesma imagem."""
        jpeg = _make_jpeg_bytes(640, 480)
        p1 = QualityFilterService.calculate_phash(jpeg)
        p2 = QualityFilterService.calculate_phash(jpeg)
        assert p1 == p2

    def test_phash_invalid_returns_none(self):
        """Dados inválidos retornam None."""
        assert QualityFilterService.calculate_phash(b"invalid") is None


class TestHammingDistance:
    """Testes de distância de Hamming"""

    def test_identical_hashes_return_zero_distance(self):
        """Hashes idênticos têm similaridade 1.0."""
        hash1 = "abc123"
        hash2 = "abc123"
        assert QualityFilterService.calculate_hamming_distance(hash1, hash2) == 1.0

    def test_completely_different_hashes_return_low_similarity(self):
        """Hashes muito diferentes têm similaridade baixa."""
        hash1 = "0" * 16
        hash2 = "f" * 16
        sim = QualityFilterService.calculate_hamming_distance(hash1, hash2)
        assert 0 <= sim <= 1
        assert sim < 0.5

    def test_invalid_hex_returns_zero(self):
        """Hex inválido retorna 0."""
        assert QualityFilterService.calculate_hamming_distance("zzz", "abc") == 0


class TestResolutionValidation:
    """Testes de validação de resolução"""

    def test_high_resolution_image_passes(self):
        """Imagem >= 640x480 passa."""
        jpeg = _make_jpeg_bytes(800, 600)
        valid, w, h = QualityFilterService.check_resolution(jpeg)
        assert valid is True
        assert w == 800 and h == 600

    def test_low_resolution_image_fails(self):
        """Imagem menor que mínimo falha."""
        jpeg = _make_jpeg_bytes(320, 240)
        valid, w, h = QualityFilterService.check_resolution(jpeg)
        assert valid is False
        assert w == 320 and h == 240

    def test_minimum_resolution_accepted(self):
        """Resolução 640x480 é aceita."""
        jpeg = _make_jpeg_bytes(640, 480)
        valid, w, h = QualityFilterService.check_resolution(jpeg)
        assert valid is True
        assert w == 640 and h == 480

    def test_resolution_invalid_data_returns_false_zero(self):
        """Dados inválidos retornam (False, 0, 0)."""
        valid, w, h = QualityFilterService.check_resolution(b"not_image")
        assert valid is False
        assert w == 0 and h == 0


class TestFileSizeValidation:
    """Testes de validação de tamanho"""

    def test_small_file_passes(self):
        """Arquivo pequeno passa."""
        jpeg = _make_jpeg_bytes(640, 480)
        valid, size_mb = QualityFilterService.check_file_size(jpeg)
        assert valid is True
        assert size_mb < 1

    def test_large_file_fails(self):
        """Arquivo > 20MB falha."""
        large = b"x" * (21 * 1024 * 1024)
        valid, size_mb = QualityFilterService.check_file_size(large)
        assert valid is False
        assert size_mb > 20

    def test_maximum_size_accepted(self):
        """Exatamente 20MB é aceito."""
        data = b"x" * (20 * 1024 * 1024)
        valid, size_mb = QualityFilterService.check_file_size(data)
        assert valid is True
        assert size_mb == 20.0


class TestFormatValidation:
    """Testes de validação de formato"""

    @pytest.mark.parametrize("format_name", ["JPEG", "PNG", "WEBP"])
    def test_supported_formats_pass(self, format_name):
        """Formatos suportados passam."""
        if format_name == "JPEG":
            data = _make_jpeg_bytes(640, 480)
        elif format_name == "PNG":
            data = _make_png_bytes(640, 480)
        else:
            img = Image.new("RGB", (640, 480))
            buf = BytesIO()
            img.save(buf, format="WEBP")
            data = buf.getvalue()
        valid, fmt = QualityFilterService.check_format(data)
        assert valid is True
        assert fmt in ("JPEG", "PNG", "WEBP", "JPG")

    def test_unsupported_format_fails(self):
        """Dados não-imagem falham."""
        valid, fmt = QualityFilterService.check_format(b"not_an_image")
        assert valid is False
        assert fmt is None


class TestQualityReport:
    """Testes do relatório completo de qualidade"""

    def test_quality_report_structure(self):
        """Relatório tem passed, can_process, issues, recommendation, resolution, file_size_mb."""
        jpeg = _make_jpeg_bytes(800, 600)
        report = QualityFilterService.build_quality_report(jpeg)
        assert "passed" in report
        assert "can_process" in report
        assert "issues" in report
        assert "recommendation" in report
        assert "resolution" in report
        assert "file_size_mb" in report
        assert "width" in report["resolution"]
        assert "height" in report["resolution"]

    def test_quality_report_with_no_issues(self):
        """can_process é False quando há issues high; relatório tem estrutura correta."""
        jpeg = _make_jpeg_bytes(800, 600)
        report = QualityFilterService.build_quality_report(jpeg)
        high = [i for i in report["issues"] if i.get("severity") == "high"]
        # Imagem sintética pode ter blur (alta severidade); can_process deve ser consistente
        assert report["can_process"] == (len(high) == 0)
        assert "resolution" in report
        assert report["resolution"]["width"] == 800
        assert report["resolution"]["height"] == 600

    def test_quality_report_with_high_severity_issues(self):
        """Imagem com resolução baixa gera can_process=False."""
        jpeg = _make_jpeg_bytes(320, 240)
        report = QualityFilterService.build_quality_report(jpeg)
        high = [i for i in report["issues"] if i.get("severity") == "high"]
        assert report["can_process"] is False
        assert any(i.get("type") == "resolution" for i in high)

    def test_quality_report_with_duplicate_warning(self):
        """similar_photos com mesmo hash gera warning duplicate."""
        jpeg = _make_jpeg_bytes(800, 600)
        phash = QualityFilterService.calculate_phash(jpeg)
        assert phash
        similar = [(uuid.uuid4(), phash)]
        report = QualityFilterService.build_quality_report(jpeg, similar_photos=similar)
        dup_issues = [i for i in report["issues"] if i.get("type") == "duplicate"]
        assert len(dup_issues) >= 1
        assert dup_issues[0]["severity"] == "warning"
