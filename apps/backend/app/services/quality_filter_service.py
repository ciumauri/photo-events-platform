"""
Serviço de pré-filtro de qualidade para processamento com IA
Detecta: desfoque, duplicatas, resolução, etc
"""

import cv2
import numpy as np
from PIL import Image, ImageFilter
from io import BytesIO
import hashlib
import logging
from typing import Tuple, List, Optional, Dict
from uuid import UUID

logger = logging.getLogger(__name__)


class QualityFilterService:
    """Serviço para verificar qualidade de imagens antes de processar com IA (Hugging Face/Pillow)"""
    
    # Thresholds
    MIN_BLUR_VARIANCE = 100  # Laplacian variance threshold
    MAX_SIMILARITY_FOR_DUPLICATE = 0.95  # 95% similitude = duplicata
    MIN_RESOLUTION_WIDTH = 640
    MIN_RESOLUTION_HEIGHT = 480
    MAX_FILE_SIZE_MB = 20
    
    @staticmethod
    def check_blur(image_data: bytes) -> Tuple[bool, float]:
        """
        Detecta se a imagem está desfocada usando Laplacian variance
        
        Args:
            image_data: Dados binários da imagem
            
        Returns:
            (is_blurry, blur_score) - Score mais alto = menos desfocado
        """
        try:
            # Carregar imagem
            nparr = np.frombuffer(image_data, np.uint8)
            img = cv2.imdecode(nparr, cv2.IMREAD_GRAYSCALE)
            
            if img is None:
                logger.warning("Não foi possível decodificar imagem para análise de desfoque")
                return False, 0
            
            # Calcular variância do Laplacian
            laplacian_var = cv2.Laplacian(img, cv2.CV_64F).var()
            
            # Classificar como desfocado ou não
            is_blurry = laplacian_var < QualityFilterService.MIN_BLUR_VARIANCE
            
            logger.info(f"Blur check: variance={laplacian_var:.2f}, blurry={is_blurry}")
            
            return is_blurry, float(laplacian_var)
            
        except Exception as e:
            logger.error(f"Erro ao verificar desfoque: {str(e)}")
            return False, 0
    
    @staticmethod
    def check_resolution(image_data: bytes) -> Tuple[bool, int, int]:
        """
        Verifica se a resolução da imagem atende aos mínimos
        
        Args:
            image_data: Dados binários da imagem
            
        Returns:
            (valid, width, height)
        """
        try:
            img = Image.open(BytesIO(image_data))
            width, height = img.size
            
            valid = (
                width >= QualityFilterService.MIN_RESOLUTION_WIDTH and
                height >= QualityFilterService.MIN_RESOLUTION_HEIGHT
            )
            
            logger.info(f"Resolution check: {width}x{height}, valid={valid}")
            
            return valid, width, height
            
        except Exception as e:
            logger.error(f"Erro ao verificar resolução: {str(e)}")
            return False, 0, 0
    
    @staticmethod
    def check_file_size(image_data: bytes) -> Tuple[bool, float]:
        """
        Verifica se o tamanho do arquivo é aceitável
        
        Args:
            image_data: Dados binários da imagem
            
        Returns:
            (valid, size_mb)
        """
        size_mb = len(image_data) / (1024 * 1024)
        valid = size_mb <= QualityFilterService.MAX_FILE_SIZE_MB
        
        logger.info(f"File size check: {size_mb:.2f}MB, valid={valid}")
        
        return valid, size_mb
    
    @staticmethod
    def calculate_phash(image_data: bytes) -> Optional[str]:
        """
        Calcula o perceptual hash de uma imagem
        Usado para detectar duplicatas
        
        Args:
            image_data: Dados binários da imagem
            
        Returns:
            Hash perceptual (64 bits como string hex)
        """
        try:
            img = Image.open(BytesIO(image_data))
            
            # Redimensionar para 8x8
            img_small = img.resize((8, 8), Image.LANCZOS)
            
            # Converter para escala de cinza
            img_gray = img_small.convert('L')
            
            # Calcular pixel médio
            pixels = np.array(img_gray)
            avg = pixels.mean()
            
            # Gerar hash
            hash_bits = (pixels > avg).astype(int).flatten()
            hash_hex = hex(int(''.join(map(str, hash_bits)), 2))[2:]
            
            logger.debug(f"pHash calculado: {hash_hex}")
            
            return hash_hex
            
        except Exception as e:
            logger.error(f"Erro ao calcular pHash: {str(e)}")
            return None
    
    @staticmethod
    def calculate_hamming_distance(hash1: str, hash2: str) -> float:
        """
        Calcula a distância de Hamming entre dois hashes
        Retorna similarity (0-1)
        
        Args:
            hash1: Primeiro hash hex
            hash2: Segundo hash hex
            
        Returns:
            Similaridade (0-1), onde 1 = idêntico
        """
        # Converter para binário
        try:
            int1 = int(hash1, 16)
            int2 = int(hash2, 16)
            
            # XOR e contar bits diferentes
            xor = int1 ^ int2
            diff_bits = bin(xor).count('1')
            
            # Distância de Hamming (máximo é 64 para 8x8 imagem)
            hamming_distance = diff_bits / 64.0
            
            # Similaridade (inverso da distância)
            similarity = 1 - hamming_distance
            
            logger.debug(f"Hamming distance: {diff_bits} bits, similarity: {similarity:.2%}")
            
            return similarity
            
        except Exception as e:
            logger.error(f"Erro ao calcular Hamming distance: {str(e)}")
            return 0
    
    @staticmethod
    def check_format(image_data: bytes) -> Tuple[bool, Optional[str]]:
        """
        Verifica se o formato da imagem é aceito
        
        Args:
            image_data: Dados binários da imagem
            
        Returns:
            (valid, format)
        """
        try:
            img = Image.open(BytesIO(image_data))
            format_name = img.format
            
            # Formatos aceitos
            accepted_formats = ['JPEG', 'PNG', 'WEBP', 'JPG']
            valid = format_name in accepted_formats
            
            logger.info(f"Format check: {format_name}, valid={valid}")
            
            return valid, format_name
            
        except Exception as e:
            logger.error(f"Erro ao verificar formato: {str(e)}")
            return False, None
    
    @staticmethod
    def build_quality_report(
        image_data: bytes,
        similar_photos: Optional[List[Tuple[UUID, str]]] = None
    ) -> Dict:
        """
        Constrói um relatório completo de qualidade da imagem
        
        Args:
            image_data: Dados binários da imagem
            similar_photos: Lista de (photo_id, phash) para comparar duplicatas
            
        Returns:
            Dicionário com resultado da análise
        """
        issues = []
        
        # Verificar desfoque
        is_blurry, blur_score = QualityFilterService.check_blur(image_data)
        if is_blurry:
            issues.append({
                "type": "blur",
                "severity": "high",
                "score": round(blur_score, 2),
                "message": f"Foto muito desfocada (score: {blur_score:.1f})"
            })
        
        # Verificar resolução
        valid_res, width, height = QualityFilterService.check_resolution(image_data)
        if not valid_res:
            issues.append({
                "type": "resolution",
                "severity": "high",
                "score": None,
                "message": f"Resolução muito baixa: {width}x{height}. Mínimo: {QualityFilterService.MIN_RESOLUTION_WIDTH}x{QualityFilterService.MIN_RESOLUTION_HEIGHT}"
            })
        
        # Verificar tamanho
        valid_size, size_mb = QualityFilterService.check_file_size(image_data)
        if not valid_size:
            issues.append({
                "type": "file_size",
                "severity": "high",
                "score": round(size_mb, 2),
                "message": f"Arquivo muito grande: {size_mb:.1f}MB. Máximo: {QualityFilterService.MAX_FILE_SIZE_MB}MB"
            })
        
        # Verificar formato
        valid_format, format_name = QualityFilterService.check_format(image_data)
        if not valid_format:
            issues.append({
                "type": "format",
                "severity": "high",
                "score": None,
                "message": f"Formato não suportado: {format_name}. Use JPEG, PNG ou WebP"
            })
        
        # Verificar duplicatas
        if similar_photos:
            current_phash = QualityFilterService.calculate_phash(image_data)
            if current_phash:
                for similar_id, similar_phash in similar_photos:
                    similarity = QualityFilterService.calculate_hamming_distance(
                        current_phash, similar_phash
                    )
                    if similarity > QualityFilterService.MAX_SIMILARITY_FOR_DUPLICATE:
                        issues.append({
                            "type": "duplicate",
                            "severity": "warning",
                            "score": round(similarity * 100, 1),
                            "similar_to": str(similar_id),
                            "message": f"Foto muito similar a outra ({similarity*100:.1f}% igual)"
                        })
        
        # Determinar se pode processar
        can_process = not any(issue["severity"] == "high" for issue in issues)
        
        # Gerar recomendação
        recommendation = None
        if not can_process:
            high_severity = [i for i in issues if i["severity"] == "high"]
            if high_severity:
                recommendation = f"Não é possível processar. Problemas encontrados: {', '.join([i['type'] for i in high_severity])}"
        elif issues:
            warning_severity = [i for i in issues if i["severity"] == "warning"]
            if warning_severity:
                recommendation = f"Foto pode ser processada, mas há avisos: {', '.join([i['type'] for i in warning_severity])}"
        
        return {
            "passed": not bool(issues),
            "can_process": can_process,
            "issues": issues,
            "recommendation": recommendation,
            "resolution": {"width": width, "height": height},
            "file_size_mb": round(size_mb, 2)
        }
