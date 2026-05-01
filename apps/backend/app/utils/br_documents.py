"""Normalização e validação de CPF / CNPJ (pagamentos Brasil).

Alinhado à lógica do TubeQuant / dígitos verificadores oficiais.
"""

from __future__ import annotations


def digits_only(value: str) -> str:
    return "".join(c for c in (value or "") if c.isdigit())


def _cpf_checksum(d10: str, weights: list[int]) -> int:
    total = sum(int(d10[i]) * weights[i] for i in range(len(weights)))
    r = total % 11
    return 0 if r < 2 else 11 - r


def is_valid_cpf(d: str) -> bool:
    if len(d) != 11:
        return False
    if d == d[0] * 11:
        return False
    w1 = list(range(10, 1, -1))
    w2 = list(range(11, 1, -1))
    if _cpf_checksum(d[:9], w1) != int(d[9]):
        return False
    return _cpf_checksum(d[:10], w2) == int(d[10])


def _cnpj_checksum(digits: str, length: int) -> int:
    weights = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]
    sub = digits[:length]
    offset = 13 - length
    w = weights[offset:]
    total = sum(int(sub[i]) * w[i] for i in range(len(sub)))
    r = total % 11
    return 0 if r < 2 else 11 - r


def is_valid_cnpj(d: str) -> bool:
    if len(d) != 14:
        return False
    if set(d) == {d[0]}:
        return False
    if _cnpj_checksum(d, 12) != int(d[12]):
        return False
    return _cnpj_checksum(d, 13) == int(d[13])


def parse_cpf_or_cnpj(raw: str) -> tuple[str, str]:
    """
    Devolve (tipo MP, número só dígitos): ``("CPF", "123...")`` ou ``("CNPJ", "...")``.
    Levanta ValueError se inválido (incl. dígitos verificadores).
    """
    d = digits_only(raw)
    if len(d) == 11 and is_valid_cpf(d):
        return "CPF", d
    if len(d) == 14 and is_valid_cnpj(d):
        return "CNPJ", d
    if len(d) not in (11, 14):
        raise ValueError("CPF deve ter 11 dígitos ou CNPJ 14 dígitos.")
    raise ValueError("CPF ou CNPJ inválido. Confira os dígitos verificadores.")


def split_payer_name(full_name: str) -> tuple[str, str]:
    """
    first_name / last_name para a API Mercado Pago.
    Um só nome usa ``.`` como sobrenome (aceite pelo MP).
    """
    parts = (full_name or "").strip().split()
    if not parts:
        return "Cliente", "."
    if len(parts) == 1:
        return (parts[0][:40], ".")
    return (parts[0][:40], " ".join(parts[1:])[:40])


def mercado_pago_identification_from_digits(digits: str) -> tuple[str, str]:
    """11 dígitos → CPF; 14 → CNPJ (após ``parse_cpf_or_cnpj`` no schema)."""
    if len(digits) == 14:
        return ("CNPJ", digits)
    return ("CPF", digits)
