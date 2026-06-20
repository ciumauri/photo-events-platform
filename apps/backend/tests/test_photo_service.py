"""Testes para PhotoService"""

import pytest
from unittest.mock import Mock, patch, MagicMock
from uuid import uuid4
from io import BytesIO

from app.services.photo_service import PhotoService
from app.models.photo import Photo
from app.models.album import Album, AlbumStatus
from datetime import datetime, timedelta


class TestPhotoService:
    """Testes para PhotoService"""

    @patch('app.services.photo_service.ThumbnailService')
    @patch('app.services.photo_service.StorageService')
    @patch('app.services.photo_service.WatermarkService')
    def test_upload_photo_success(self, mock_watermark, mock_storage, mock_thumbnail, db_session, sample_photographer):
        """Testa upload de foto com sucesso"""
        # Criar álbum
        album = Album(
            id=uuid4(),
            photographer_id=sample_photographer.id,
            name="Test Album",
            date=datetime.now() + timedelta(days=30),
            status=AlbumStatus.PUBLISHED,
        )
        db_session.add(album)
        db_session.commit()

        # Mock dos serviços
        mock_storage_instance = Mock()
        mock_storage_instance.upload_photo.side_effect = [
            "s3://bucket/thumbnail.jpg",
            "s3://bucket/original.jpg",
            "s3://bucket/watermark.jpg",
        ]
        mock_storage.return_value = mock_storage_instance

        mock_watermark_instance = Mock()
        mock_watermark_instance.apply_watermark.return_value = b"watermarked_image"
        mock_watermark.return_value = mock_watermark_instance

        mock_thumbnail_instance = Mock()
        mock_thumbnail_instance.generate_thumbnail.return_value = b"thumbnail_content"
        mock_thumbnail.return_value = mock_thumbnail_instance

        service = PhotoService(db_session)
        file_content = b"fake_image_content"
        filename = "test.jpg"

        photo = service.upload_photo(
            album_id=album.id,
            file_content=file_content,
            filename=filename,
            photographer_id=sample_photographer.id,
        )

        assert photo.id is not None
        assert photo.album_id == album.id
        assert photo.original_path == "s3://bucket/original.jpg"
        assert photo.thumbnail_path == "s3://bucket/thumbnail.jpg"
        assert photo.watermark_path == "s3://bucket/watermark.jpg"
        
        # Verificar que foi salvo no banco
        found = service.repository.get_by_id(photo.id)
        assert found is not None

    def test_upload_photo_album_not_found(self, db_session, sample_photographer):
        """Testa upload quando álbum não existe"""
        service = PhotoService(db_session)
        fake_album_id = uuid4()

        with pytest.raises(ValueError, match="Álbum não encontrado"):
            service.upload_photo(
                album_id=fake_album_id,
                file_content=b"content",
                filename="test.jpg",
                photographer_id=sample_photographer.id,
            )

    def test_upload_photo_not_owner(self, db_session, sample_photographer):
        """Testa upload quando evento não pertence ao fotógrafo"""
        # Criar outro fotógrafo
        from app.models.user import User, UserRole
        other_photographer = User(
            id=uuid4(),
            email="other@example.com",
            password_hash="hash",
            role=UserRole.PHOTOGRAPHER,
        )
        db_session.add(other_photographer)
        db_session.flush()

        # Criar evento do outro fotógrafo
        album = Album(
            id=uuid4(),
            photographer_id=other_photographer.id,
            name="Other Album",
            date=datetime.now(),
            status=AlbumStatus.PUBLISHED,
        )
        db_session.add(album)
        db_session.commit()

        service = PhotoService(db_session)

        with pytest.raises(ValueError, match="não pertence ao fotógrafo"):
            service.upload_photo(
                album_id=album.id,
                file_content=b"content",
                filename="test.jpg",
                photographer_id=sample_photographer.id,
            )

    def test_get_photo_success(self, db_session, sample_photo):
        """Testa obtenção de foto por ID"""
        service = PhotoService(db_session)
        photo = service.get_photo(sample_photo.id)

        assert photo is not None
        assert photo.id == sample_photo.id

    def test_get_photo_not_found(self, db_session):
        """Testa obtenção de foto inexistente"""
        service = PhotoService(db_session)
        photo = service.get_photo(uuid4())

        assert photo is None

    def test_list_photos_by_album(self, db_session, sample_album):
        """Testa listagem de fotos de um álbum"""
        service = PhotoService(db_session)
        
        # Criar fotos adicionais
        photo1 = Photo(
            id=uuid4(),
            album_id=sample_album.id,
            original_path="s3://bucket/photo1.jpg",
            watermark_path="s3://bucket/watermark1.jpg",
        )
        photo2 = Photo(
            id=uuid4(),
            album_id=sample_album.id,
            original_path="s3://bucket/photo2.jpg",
            watermark_path="s3://bucket/watermark2.jpg",
        )
        db_session.add_all([photo1, photo2])
        db_session.commit()

        photos = service.list_photos_by_album(sample_album.id)

        assert len(photos) >= 2
        photo_ids = [p.id for p in photos]
        assert photo1.id in photo_ids
        assert photo2.id in photo_ids

    def test_list_photos_for_facial_search_includes_subalbums(
        self, db_session, sample_photographer
    ):
        """Busca facial inclui fotos das subpastas."""
        root = Album(
            id=uuid4(),
            photographer_id=sample_photographer.id,
            name="Root",
            date=datetime.now() + timedelta(days=30),
            status=AlbumStatus.PUBLISHED,
            allows_subalbums=True,
        )
        child = Album(
            id=uuid4(),
            photographer_id=sample_photographer.id,
            name="Child",
            date=datetime.now() + timedelta(days=30),
            status=AlbumStatus.PUBLISHED,
            parent_album_id=root.id,
        )
        db_session.add_all([root, child])
        db_session.commit()

        root_photo = Photo(
            id=uuid4(),
            album_id=root.id,
            original_path="s3://bucket/root.jpg",
            watermark_path="s3://bucket/root_wm.jpg",
        )
        child_photo = Photo(
            id=uuid4(),
            album_id=child.id,
            original_path="s3://bucket/child.jpg",
            watermark_path="s3://bucket/child_wm.jpg",
        )
        db_session.add_all([root_photo, child_photo])
        db_session.commit()

        service = PhotoService(db_session)
        root_id, photos = service.list_photos_for_facial_search(root.id)
        photo_ids = {p.id for p in photos}
        assert root_id == root.id
        assert root_photo.id in photo_ids
        assert child_photo.id in photo_ids

    def test_list_photos_for_facial_search_from_folder_includes_siblings(
        self, db_session, sample_photographer
    ):
        """Busca a partir de uma pasta inclui fotos de pastas irmãs (escopo = raiz)."""
        root = Album(
            id=uuid4(),
            photographer_id=sample_photographer.id,
            name="Root",
            date=datetime.now() + timedelta(days=30),
            status=AlbumStatus.PUBLISHED,
            allows_subalbums=True,
        )
        folder_a = Album(
            id=uuid4(),
            photographer_id=sample_photographer.id,
            name="Dia 1",
            date=datetime.now() + timedelta(days=30),
            status=AlbumStatus.PUBLISHED,
            parent_album_id=root.id,
        )
        folder_b = Album(
            id=uuid4(),
            photographer_id=sample_photographer.id,
            name="Dia 2",
            date=datetime.now() + timedelta(days=30),
            status=AlbumStatus.PUBLISHED,
            parent_album_id=root.id,
        )
        db_session.add_all([root, folder_a, folder_b])
        db_session.commit()

        photo_a = Photo(
            id=uuid4(),
            album_id=folder_a.id,
            original_path="s3://bucket/a.jpg",
            watermark_path="s3://bucket/a_wm.jpg",
        )
        photo_b = Photo(
            id=uuid4(),
            album_id=folder_b.id,
            original_path="s3://bucket/b.jpg",
            watermark_path="s3://bucket/b_wm.jpg",
        )
        db_session.add_all([photo_a, photo_b])
        db_session.commit()

        service = PhotoService(db_session)
        root_id, photos = service.list_photos_for_facial_search(folder_a.id)
        photo_ids = {p.id for p in photos}
        assert root_id == root.id
        assert photo_a.id in photo_ids
        assert photo_b.id in photo_ids

    @patch('app.services.photo_service.StorageService')
    def test_delete_photo_success(self, mock_storage, db_session, sample_photographer):
        """Testa deleção de foto com sucesso"""
        # Criar evento e foto
        album = Album(
            id=uuid4(),
            photographer_id=sample_photographer.id,
            name="Test Album",
            date=datetime.now(),
            status=AlbumStatus.PUBLISHED,
        )
        db_session.add(album)
        db_session.flush()

        photo = Photo(
            id=uuid4(),
            album_id=album.id,
            original_path="s3://bucket/original.jpg",
            watermark_path="s3://bucket/watermark.jpg",
        )
        db_session.add(photo)
        db_session.commit()

        # Mock do storage
        mock_storage_instance = Mock()
        mock_storage_instance.delete_photo.return_value = None
        mock_storage.return_value = mock_storage_instance

        service = PhotoService(db_session)
        result = service.delete_photo(photo.id, sample_photographer.id)

        assert result is True
        # Verificar que foi deletado do banco
        found = service.repository.get_by_id(photo.id)
        assert found is None

    def test_delete_photo_not_found(self, db_session, sample_photographer):
        """Testa deleção de foto inexistente"""
        service = PhotoService(db_session)
        result = service.delete_photo(uuid4(), sample_photographer.id)

        assert result is False

    def test_delete_photo_not_owner(self, db_session, sample_photographer):
        """Testa deleção quando foto não pertence ao fotógrafo"""
        # Criar outro fotógrafo
        from app.models.user import User, UserRole
        other_photographer = User(
            id=uuid4(),
            email="other@example.com",
            password_hash="hash",
            role=UserRole.PHOTOGRAPHER,
        )
        db_session.add(other_photographer)
        db_session.flush()

        # Criar evento do outro fotógrafo
        album = Album(
            id=uuid4(),
            photographer_id=other_photographer.id,
            name="Other Album",
            date=datetime.now(),
            status=AlbumStatus.PUBLISHED,
        )
        db_session.add(album)
        db_session.flush()

        photo = Photo(
            id=uuid4(),
            album_id=album.id,
            original_path="s3://bucket/original.jpg",
            watermark_path="s3://bucket/watermark.jpg",
        )
        db_session.add(photo)
        db_session.commit()

        service = PhotoService(db_session)

        with pytest.raises(ValueError, match="não pertence ao fotógrafo"):
            service.delete_photo(photo.id, sample_photographer.id)

    @patch('app.services.photo_service.FaceRecognitionService')
    @patch('app.services.photo_service.ThumbnailService')
    @patch('app.services.photo_service.StorageService')
    @patch('app.services.photo_service.WatermarkService')
    def test_upload_photo_with_face_embedding(
        self, mock_watermark, mock_storage, mock_thumbnail, mock_face_service,
        db_session, sample_photographer
    ):
        """Upload com serviço de face disponível preenche face_embedding quando há face."""
        import pickle
        import numpy as np
        album = Album(
            id=uuid4(),
            photographer_id=sample_photographer.id,
            name="Test Album",
            date=datetime.now() + timedelta(days=30),
            status=AlbumStatus.PUBLISHED,
        )
        db_session.add(album)
        db_session.commit()

        mock_storage_instance = Mock()
        mock_storage_instance.upload_photo.side_effect = [
            "s3://bucket/thumbnail.jpg",
            "s3://bucket/original.jpg",
            "s3://bucket/watermark.jpg",
        ]
        mock_storage.return_value = mock_storage_instance
        mock_watermark_instance = Mock()
        mock_watermark_instance.apply_watermark.return_value = b"watermarked_image"
        mock_watermark.return_value = mock_watermark_instance
        mock_thumbnail_instance = Mock()
        mock_thumbnail_instance.generate_thumbnail.return_value = b"thumbnail_content"
        mock_thumbnail.return_value = mock_thumbnail_instance

        embedding_bytes = pickle.dumps(np.array([0.1] * 128))
        mock_face_instance = Mock()
        mock_face_instance.serialize_photo_face_embeddings.return_value = embedding_bytes
        mock_face_service.return_value = mock_face_instance

        service = PhotoService(db_session)
        photo = service.upload_photo(
            album_id=album.id,
            file_content=b"fake_image_content",
            filename="test.jpg",
            photographer_id=sample_photographer.id,
        )
        assert photo.face_embedding is not None
        assert photo.face_embedding == embedding_bytes

    @patch('app.services.photo_service.FaceRecognitionService')
    @patch('app.services.photo_service.ThumbnailService')
    @patch('app.services.photo_service.StorageService')
    @patch('app.services.photo_service.WatermarkService')
    def test_upload_photo_face_embedding_exception_continues(
        self, mock_watermark, mock_storage, mock_thumbnail, mock_face_service,
        db_session, sample_photographer
    ):
        """Se extract_face_embedding falhar, foto é criada sem embedding."""
        album = Album(
            id=uuid4(),
            photographer_id=sample_photographer.id,
            name="Test Album",
            date=datetime.now() + timedelta(days=30),
            status=AlbumStatus.PUBLISHED,
        )
        db_session.add(album)
        db_session.commit()

        mock_storage_instance = Mock()
        mock_storage_instance.upload_photo.side_effect = [
            "s3://bucket/thumbnail.jpg",
            "s3://bucket/original.jpg",
            "s3://bucket/watermark.jpg",
        ]
        mock_storage.return_value = mock_storage_instance
        mock_watermark_instance = Mock()
        mock_watermark_instance.apply_watermark.return_value = b"watermarked_image"
        mock_watermark.return_value = mock_watermark_instance
        mock_thumbnail_instance = Mock()
        mock_thumbnail_instance.generate_thumbnail.return_value = b"thumbnail_content"
        mock_thumbnail.return_value = mock_thumbnail_instance

        mock_face_instance = Mock()
        mock_face_instance.serialize_photo_face_embeddings.side_effect = Exception("No face")
        mock_face_service.return_value = mock_face_instance

        service = PhotoService(db_session)
        photo = service.upload_photo(
            album_id=album.id,
            file_content=b"fake_image_content",
            filename="test.jpg",
            photographer_id=sample_photographer.id,
        )
        assert photo.face_embedding is None
        assert photo.id is not None

    @patch('app.core.huggingface_client.HuggingFaceImageClient')
    @patch('app.services.photo_service.FaceRecognitionService')
    @patch('app.services.photo_service.ThumbnailService')
    @patch('app.services.photo_service.StorageService')
    @patch('app.services.photo_service.WatermarkService')
    def test_upload_photo_treat_with_ai_success(
        self, mock_watermark, mock_storage, mock_thumbnail, mock_face_service,
        mock_hf_client, db_session, sample_photographer
    ):
        """Upload com treat_with_ai=True usa HuggingFace/Pillow e marca ai_processed quando sucesso."""
        import tempfile
        import os
        album = Album(
            id=uuid4(),
            photographer_id=sample_photographer.id,
            name="Test Album",
            date=datetime.now() + timedelta(days=30),
            status=AlbumStatus.PUBLISHED,
        )
        db_session.add(album)
        db_session.commit()

        mock_storage_instance = Mock()
        mock_storage_instance.upload_photo.side_effect = [
            "s3://bucket/thumbnail.jpg",
            "s3://bucket/original.jpg",
            "s3://bucket/watermark.jpg",
        ]
        mock_storage.return_value = mock_storage_instance
        mock_watermark_instance = Mock()
        mock_watermark_instance.apply_watermark.return_value = b"watermarked_image"
        mock_watermark.return_value = mock_watermark_instance
        mock_thumbnail_instance = Mock()
        mock_thumbnail_instance.generate_thumbnail.return_value = b"thumbnail_content"
        mock_thumbnail.return_value = mock_thumbnail_instance
        mock_face_service.return_value = None  # sem face recognition

        with tempfile.NamedTemporaryFile(delete=False, suffix=".jpg") as tmp:
            tmp.write(b"processed_image_content")
            processed_path = tmp.name
        try:
            mock_hf_instance = Mock()
            mock_hf_instance.edit_image.return_value = {
                "success": True,
                "edited_image_url": processed_path,
            }
            mock_hf_client.return_value = mock_hf_instance

            with patch("app.core.config.settings") as mock_settings:
                mock_settings.huggingface_token = "test-token"
                service = PhotoService(db_session)
                photo = service.upload_photo(
                    album_id=album.id,
                    file_content=b"original_content",
                    filename="test.jpg",
                    photographer_id=sample_photographer.id,
                    treat_with_ai=True,
                    ai_style="enhance",
                )
            assert photo.ai_processed is True
            assert photo.treat_with_ai is True
        finally:
            if os.path.exists(processed_path):
                os.unlink(processed_path)

    @patch('app.core.huggingface_client.HuggingFaceImageClient')
    @patch('app.services.photo_service.FaceRecognitionService')
    @patch('app.services.photo_service.ThumbnailService')
    @patch('app.services.photo_service.StorageService')
    @patch('app.services.photo_service.WatermarkService')
    def test_upload_photo_treat_with_ai_failure_raises(
        self, mock_watermark, mock_storage, mock_thumbnail, mock_face_service,
        mock_hf_client, db_session, sample_photographer
    ):
        """Se processamento IA falhar (success=False), sobe ValueError."""
        import tempfile
        import os
        album = Album(
            id=uuid4(),
            photographer_id=sample_photographer.id,
            name="Test Album",
            date=datetime.now() + timedelta(days=30),
            status=AlbumStatus.PUBLISHED,
        )
        db_session.add(album)
        db_session.commit()

        mock_face_service.return_value = None
        mock_hf_instance = Mock()
        mock_hf_instance.edit_image.return_value = {
            "success": False,
            "error": "API error",
        }
        mock_hf_client.return_value = mock_hf_instance

        with tempfile.NamedTemporaryFile(delete=False, suffix=".jpg") as tmp:
            tmp.write(b"x")
            tmp_path = tmp.name
        try:
            with patch("app.core.config.settings") as mock_settings:
                mock_settings.huggingface_token = "test-token"
                service = PhotoService(db_session)
                with pytest.raises(ValueError, match="Falha no processamento com IA"):
                    service.upload_photo(
                        album_id=album.id,
                        file_content=b"original",
                        filename="test.jpg",
                        photographer_id=sample_photographer.id,
                        treat_with_ai=True,
                    )
        finally:
            if os.path.exists(tmp_path):
                os.unlink(tmp_path)

    @patch('app.services.photo_service.normalize_image_bytes_exif', side_effect=lambda b: b)
    @patch('app.services.photo_service.ThumbnailService')
    @patch('app.services.photo_service.StorageService')
    @patch('app.services.photo_service.WatermarkService')
    def test_upload_photo_activates_draft_album(
        self, mock_watermark, mock_storage, mock_thumbnail, _mock_exif, db_session, sample_photographer
    ):
        """Upload publica automaticamente álbum em rascunho oculto."""
        album = Album(
            id=uuid4(),
            photographer_id=sample_photographer.id,
            name="Draft Album",
            date=datetime.now() + timedelta(days=30),
            status=AlbumStatus.DRAFT,
            visible_in_public_list=False,
        )
        db_session.add(album)
        db_session.commit()

        mock_storage_instance = Mock()
        mock_storage_instance.upload_photo.side_effect = [
            "s3://bucket/thumbnail.jpg",
            "s3://bucket/original.jpg",
            "s3://bucket/watermark.jpg",
        ]
        mock_storage.return_value = mock_storage_instance

        mock_watermark_instance = Mock()
        mock_watermark_instance.apply_watermark.return_value = b"watermarked_image"
        mock_watermark.return_value = mock_watermark_instance

        mock_thumbnail_instance = Mock()
        mock_thumbnail_instance.generate_thumbnail.return_value = b"thumbnail_content"
        mock_thumbnail.return_value = mock_thumbnail_instance

        service = PhotoService(db_session)
        service.upload_photo(
            album_id=album.id,
            file_content=b"fake_image_content",
            filename="test.jpg",
            photographer_id=sample_photographer.id,
        )

        db_session.refresh(album)
        assert album.status == AlbumStatus.PUBLISHED
        assert album.visible_in_public_list is True

    @patch("app.services.photo_service.settings")
    @patch("app.workers.tasks.process_photo_upload")
    def test_requeue_stuck_photos_with_staging(
        self, mock_task, mock_settings, db_session, sample_photographer
    ):
        """Re-enfileira fotos pending com staging_path."""
        from app.models.photo import PhotoProcessingStatus

        mock_settings.celery_configured = True
        mock_task.delay.return_value = Mock(id="task-123")

        album = Album(
            id=uuid4(),
            photographer_id=sample_photographer.id,
            name="Requeue Album",
            date=datetime.now() + timedelta(days=30),
            status=AlbumStatus.PUBLISHED,
        )
        db_session.add(album)
        db_session.commit()

        photo = Photo(
            id=uuid4(),
            album_id=album.id,
            staging_path="s3://bucket/staging/raw.jpg",
            processing_status=PhotoProcessingStatus.PENDING.value,
        )
        db_session.add(photo)
        db_session.commit()

        service = PhotoService(db_session)
        result = service.requeue_stuck_photos_for_album(album.id)

        assert result["requeued_full"] == 1
        assert result["requeued_watermark"] == 0
        assert result["skipped"] == 0
        mock_task.delay.assert_called_once_with(str(photo.id))

        updated = service.repository.get_by_id(photo.id)
        assert updated.processing_status == PhotoProcessingStatus.PENDING.value
        assert updated.celery_task_id == "task-123"

    @patch("app.services.photo_service.settings")
    @patch("app.workers.tasks.extract_face_embedding_task")
    @patch("app.workers.tasks.apply_photo_watermark_task")
    def test_requeue_stuck_photos_watermark_only(
        self, mock_wm_task, mock_embed_task, mock_settings, db_session, sample_photographer
    ):
        """Re-enfileira fase 2 quando original existe mas watermark não."""
        from app.models.photo import PhotoProcessingStatus

        mock_settings.celery_configured = True
        mock_settings.photo_face_embedding_enabled = True
        mock_wm_task.delay.return_value = Mock(id="task-wm")
        mock_embed_task.delay.return_value = Mock(id="task-embed")

        album = Album(
            id=uuid4(),
            photographer_id=sample_photographer.id,
            name="WM Album",
            date=datetime.now() + timedelta(days=30),
            status=AlbumStatus.PUBLISHED,
        )
        db_session.add(album)
        db_session.commit()

        photo = Photo(
            id=uuid4(),
            album_id=album.id,
            original_path="s3://bucket/original.jpg",
            thumbnail_path="s3://bucket/thumbnail.jpg",
            processing_status=PhotoProcessingStatus.PROCESSING.value,
        )
        db_session.add(photo)
        db_session.commit()

        service = PhotoService(db_session)
        result = service.requeue_stuck_photos_for_album(album.id)

        assert result["requeued_full"] == 0
        assert result["requeued_watermark"] == 1
        assert result["requeued_embedding"] == 1
        mock_wm_task.delay.assert_called_once_with(str(photo.id))
        mock_embed_task.delay.assert_called_once_with(str(photo.id))

    @patch("app.services.photo_service.settings")
    @patch("app.workers.tasks.extract_face_embedding_task")
    def test_requeue_stuck_photos_face_embedding_only(
        self, mock_task, mock_settings, db_session, sample_photographer
    ):
        """Re-enfileira embeddings quando original existe mas face_embedding não."""
        from app.models.photo import PhotoProcessingStatus

        mock_settings.celery_configured = True
        mock_settings.photo_face_embedding_enabled = True
        mock_task.delay.return_value = Mock(id="task-embed")

        album = Album(
            id=uuid4(),
            photographer_id=sample_photographer.id,
            name="Embed Album",
            date=datetime.now() + timedelta(days=30),
            status=AlbumStatus.PUBLISHED,
        )
        db_session.add(album)
        db_session.commit()

        photo = Photo(
            id=uuid4(),
            album_id=album.id,
            original_path="s3://bucket/original.jpg",
            thumbnail_path="s3://bucket/thumbnail.jpg",
            watermark_path="s3://bucket/watermark.jpg",
            processing_status=PhotoProcessingStatus.READY.value,
            face_embedding=None,
        )
        db_session.add(photo)
        db_session.commit()

        service = PhotoService(db_session)
        result = service.requeue_stuck_photos_for_album(album.id)

        assert result["requeued_full"] == 0
        assert result["requeued_watermark"] == 0
        assert result["requeued_embedding"] == 1
        mock_task.delay.assert_called_once_with(str(photo.id))
