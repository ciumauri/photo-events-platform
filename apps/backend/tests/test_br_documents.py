"""Validação CPF/CNPJ para PIX Mercado Pago."""

from app.utils.br_documents import (
    is_valid_cnpj,
    is_valid_cpf,
    mercado_pago_identification_from_digits,
    parse_cpf_or_cnpj,
    split_payer_name,
)


def test_valid_cpf_known():
    assert is_valid_cpf("52998224725") is True


def test_invalid_cpf_checksum():
    assert is_valid_cpf("52998224726") is False


def test_invalid_cpf_all_same_digits():
    assert is_valid_cpf("11111111111") is False


def test_parse_cpf_masked():
    kind, d = parse_cpf_or_cnpj("529.982.247-25")
    assert kind == "CPF"
    assert d == "52998224725"


def test_parse_wrong_length():
    try:
        parse_cpf_or_cnpj("1234567890")
    except ValueError as e:
        assert "11" in str(e) or "14" in str(e)
    else:
        raise AssertionError("expected ValueError")


def test_split_name_two_words():
    assert split_payer_name("Maria Silva") == ("Maria", "Silva")


def test_split_name_single_word():
    assert split_payer_name("Madonna") == ("Madonna", ".")


def test_valid_cnpj_known():
    assert is_valid_cnpj("11222333000181") is True


def test_invalid_cnpj_checksum():
    assert is_valid_cnpj("11222333000182") is False


def test_parse_cnpj():
    kind, d = parse_cpf_or_cnpj("11.222.333/0001-81")
    assert kind == "CNPJ"
    assert d == "11222333000181"


def test_mercado_pago_identification_from_digits():
    assert mercado_pago_identification_from_digits("52998224725") == ("CPF", "52998224725")
    assert mercado_pago_identification_from_digits("11222333000181") == ("CNPJ", "11222333000181")
