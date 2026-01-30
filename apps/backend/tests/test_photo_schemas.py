"""Testes para schemas de Photo"""

import pytest
from datetime import datetime
from uuid import uuid4

from app.schemas.photo import PhotoResponse, PhotoUploadResponse


class TestPhotoSchemas:
    """Testes para schemas de Photo"""

    def test_photo_response(self):
        """Testa PhotoResponse"""
        photo_id = uuid4()
        album_id = uuid4()
        data = {
            "id": photo_id,
            "album_id": album_id,
            "original_path": "s3://bucket/original.jpg",
            "watermark_path": "s3://bucket/watermark.jpg",
            "watermark_url": "https://presigned-url.com/watermark.jpg",
            "created_at": datetime.now(),
        }
        photo = PhotoResponse(**data)
        
        assert photo.id == photo_id
        assert photo.album_id == album_id
        assert photo.original_path == "s3://bucket/original.jpg"
        assert photo.watermark_path == "s3://bucket/watermark.jpg"
        assert photo.watermark_url == "https://presigned-url.com/watermark.jpg"

    def test_photo_response_optional_watermark_url(self):
        """Testa PhotoResponse sem watermark_url"""
        photo_id = uuid4()
        album_id = uuid4()
        data = {
            "id": photo_id,
            "album_id": album_id,
            "original_path": "s3://bucket/original.jpg",
            "watermark_path": "s3://bucket/watermark.jpg",
            "created_at": datetime.now(),
        }
        photo = PhotoResponse(**data)
        
        assert photo.watermark_url is None

    def test_photo_upload_response(self):
        """Testa PhotoUploadResponse"""
        photo_id = uuid4()
        album_id = uuid4()
        data = {
            "id": photo_id,
            "album_id": album_id,
            "watermark_url": "https://presigned-url.com/watermark.jpg",
            "created_at": datetime.now(),
        }
        photo = PhotoUploadResponse(**data)
        
        assert photo.id == photo_id
        assert photo.album_id == album_id
        assert photo.watermark_url == "https://presigned-url.com/watermark.jpg"

    def test_photo_upload_response_from_model(self, sample_photo):
        """Testa criação de PhotoUploadResponse a partir de modelo"""
        response = PhotoUploadResponse.model_validate({
            "id": sample_photo.id,
            "album_id": sample_photo.album_id,
            "watermark_url": "https://presigned-url.com/watermark.jpg",
            "created_at": sample_photo.created_at,
        })
        
        assert response.id == sample_photo.id
        assert response.album_id == sample_photo.album_id
