"""CA bundle para HTTPS (urllib3 / boto3).

O alerta SSLV3_ALERT_HANDSHAKE_FAILURE costuma ser genérico: falha no handshake
TLS (SNI, cipher, CA desatualizada, OpenSSL antigo). Definimos SSL_CERT_FILE com
o bundle Mozilla (certifi) quando o ambiente ainda não o fez.
"""

from __future__ import annotations

import os


def ensure_default_ca_bundle() -> None:
    try:
        import certifi

        path = certifi.where()
        if path and os.path.isfile(path):
            os.environ.setdefault("SSL_CERT_FILE", path)
            os.environ.setdefault("REQUESTS_CA_BUNDLE", path)
    except ImportError:
        pass


def certifi_ca_bundle_path() -> str | bool:
    """Caminho do cacert.pem para verify= no boto3, ou True (padrão do sistema)."""
    try:
        import certifi

        path = certifi.where()
        if path and os.path.isfile(path):
            return path
    except ImportError:
        pass
    return True
