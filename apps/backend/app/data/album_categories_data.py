"""
Opções de categoria de álbum: rótulos exibidos na UI e enum persistido no banco.
Única fonte de verdade no backend — o front só consome GET /api/albums/categories.
"""

from __future__ import annotations

import re
import unicodedata

from app.models.album import AlbumCategory


def slugify_label(label: str) -> str:
    """Mesma regra que o antigo slugify do front (URLs e value do select)."""
    s = unicodedata.normalize("NFD", label)
    s = "".join(c for c in s if unicodedata.category(c) != "Mn")
    s = s.lower().strip()
    s = s.replace("&", "e")
    s = re.sub(r"[^a-z0-9]+", "-", s)
    s = re.sub(r"-+", "-", s).strip("-")
    return s


# Ordem no select do formulário / filtros
ALBUM_CATEGORY_LABEL_ORDER: tuple[str, ...] = (
    "Airsoft",
    "Altinha",
    "Artes Marciais",
    "Atletismo",
    "Automotiva",
    "Badminton",
    "Basquete",
    "Batismo",
    "Beach Soccer",
    "Beach Tennis",
    "BMX",
    "Bodyboarding",
    "Bolão",
    "Boxe",
    "Caminhada",
    "Canoagem",
    "Capoeira",
    "Carnaval",
    "Casamento Civil",
    "Cavalgada",
    "Ciclismo",
    "Concerto",
    "Congresso",
    "Corrida",
    "Corrida Fitness",
    "Crossfit",
    "Dança",
    "Desfile de moda",
    "Desfiles",
    "E-Sports",
    "Ensaios",
    "Equestre",
    "Escolar",
    "Eucaristia",
    "Álbuns sociais",
    "Feiras",
    "Festas",
    "Festival",
    "Fisiculturismo",
    "Flag Football",
    "Formatura",
    "Funcional",
    "Futebol",
    "Futebol Americano",
    "Futevôlei",
    "Futsal",
    "Ginástica",
    "Grau",
    "Handball",
    "Hipismo",
    "Hockey",
    "Hyrox",
    "Ioga",
    "Jiu-jítsu",
    "Judô",
    "Karatê",
    "Kitesurf",
    "Mergulho",
    "Motociclismo",
    "Mountain Bike",
    "Muay Thai",
    "Música",
    "Natação",
    "Orientação",
    "Padel",
    "Paisagem",
    "Paraquedismo",
    "Patinação",
    "Pedalada",
    "Pets",
    "Pickleball",
    "Pilates",
    "Poker",
    "Produtos",
    "Punhobol",
    "Rafting",
    "Retrato",
    "Rodeio",
    "Rugby",
    "Show",
    "Skate",
    "Society",
    "Spinning",
    "Surf",
    "Teatro",
    "Tênis",
    "Tênis de mesa",
    "Treinamento com peso",
    "Treino",
    "Três tambores",
    "Triathlon",
    "Trilha",
    "Vaquejada",
    "Viagem",
    "Vôlei",
    "Voo livre",
    "Workshop",
    "Wrestling",
    "Xadrez",
)

# Rótulo → enum (todos os itens de ALBUM_CATEGORY_LABEL_ORDER devem existir aqui; sem OUTRO no catálogo).
_LABEL_TO_CATEGORY: dict[str, AlbumCategory] = {
    "Batismo": AlbumCategory.CASAMENTO,
    "Casamento Civil": AlbumCategory.CASAMENTO,
    "Eucaristia": AlbumCategory.CASAMENTO,
    "Ensaios": AlbumCategory.FORMATURA,
    "Escolar": AlbumCategory.FORMATURA,
    "Formatura": AlbumCategory.FORMATURA,
    "Grau": AlbumCategory.FORMATURA,
    "Álbuns sociais": AlbumCategory.FORMATURA,
    "Carnaval": AlbumCategory.FESTA,
    "Concerto": AlbumCategory.FESTA,
    "Dança": AlbumCategory.FESTA,
    "Desfiles": AlbumCategory.FESTA,
    "Festas": AlbumCategory.FESTA,
    "Música": AlbumCategory.FESTA,
    "Rodeio": AlbumCategory.FESTA,
    "Show": AlbumCategory.FESTA,
    "Teatro": AlbumCategory.FESTA,
    "Vaquejada": AlbumCategory.FESTA,
    "Festival": AlbumCategory.FESTIVAL,
    "Congresso": AlbumCategory.CORPORATIVO,
    "Desfile de moda": AlbumCategory.CORPORATIVO,
    "E-Sports": AlbumCategory.CORPORATIVO,
    "Feiras": AlbumCategory.CORPORATIVO,
    "Produtos": AlbumCategory.CORPORATIVO,
    "Workshop": AlbumCategory.CORPORATIVO,
    "Beach Soccer": AlbumCategory.FUTEBOL,
    "Flag Football": AlbumCategory.FUTEBOL,
    "Futebol": AlbumCategory.FUTEBOL,
    "Futebol Americano": AlbumCategory.FUTEBOL,
    "Futevôlei": AlbumCategory.FUTEBOL,
    "Futsal": AlbumCategory.FUTEBOL,
    "Society": AlbumCategory.FUTEBOL,
    "Atletismo": AlbumCategory.CORRIDA,
    "Caminhada": AlbumCategory.CORRIDA,
    "Corrida": AlbumCategory.CORRIDA,
    "Corrida Fitness": AlbumCategory.CORRIDA,
    "Orientação": AlbumCategory.CORRIDA,
    "Pedalada": AlbumCategory.CORRIDA,
    "Triathlon": AlbumCategory.CORRIDA,
    "Mountain Bike": AlbumCategory.CORRIDA,
    "Crossfit": AlbumCategory.CROSSFIT,
    "Hyrox": AlbumCategory.CROSSFIT,
    "Boxe": AlbumCategory.ACADEMIA,
    "Capoeira": AlbumCategory.ACADEMIA,
    "Fisiculturismo": AlbumCategory.ACADEMIA,
    "Funcional": AlbumCategory.ACADEMIA,
    "Ginástica": AlbumCategory.ACADEMIA,
    "Ioga": AlbumCategory.ACADEMIA,
    "Jiu-jítsu": AlbumCategory.ACADEMIA,
    "Judô": AlbumCategory.ACADEMIA,
    "Karatê": AlbumCategory.ACADEMIA,
    "Muay Thai": AlbumCategory.ACADEMIA,
    "Pilates": AlbumCategory.ACADEMIA,
    "Spinning": AlbumCategory.ACADEMIA,
    "Treinamento com peso": AlbumCategory.ACADEMIA,
    "Treino": AlbumCategory.ACADEMIA,
    "Airsoft": AlbumCategory.CORRIDA,
    "Altinha": AlbumCategory.FUTEBOL,
    "Artes Marciais": AlbumCategory.ACADEMIA,
    "Automotiva": AlbumCategory.CORPORATIVO,
    "Badminton": AlbumCategory.CORRIDA,
    "Basquete": AlbumCategory.CORRIDA,
    "Beach Tennis": AlbumCategory.CORRIDA,
    "BMX": AlbumCategory.CORRIDA,
    "Bodyboarding": AlbumCategory.CORRIDA,
    "Bolão": AlbumCategory.CORRIDA,
    "Canoagem": AlbumCategory.CORRIDA,
    "Cavalgada": AlbumCategory.CORRIDA,
    "Ciclismo": AlbumCategory.CORRIDA,
    "Equestre": AlbumCategory.CORRIDA,
    "Handball": AlbumCategory.CORRIDA,
    "Hipismo": AlbumCategory.CORRIDA,
    "Hockey": AlbumCategory.CORRIDA,
    "Kitesurf": AlbumCategory.CORRIDA,
    "Mergulho": AlbumCategory.CORRIDA,
    "Motociclismo": AlbumCategory.CORRIDA,
    "Natação": AlbumCategory.CORRIDA,
    "Padel": AlbumCategory.CORRIDA,
    "Paisagem": AlbumCategory.CORPORATIVO,
    "Paraquedismo": AlbumCategory.CORRIDA,
    "Patinação": AlbumCategory.CORRIDA,
    "Pets": AlbumCategory.FESTA,
    "Pickleball": AlbumCategory.CORRIDA,
    "Poker": AlbumCategory.CORPORATIVO,
    "Punhobol": AlbumCategory.CORRIDA,
    "Rafting": AlbumCategory.CORRIDA,
    "Retrato": AlbumCategory.CORPORATIVO,
    "Rugby": AlbumCategory.CORRIDA,
    "Skate": AlbumCategory.CORRIDA,
    "Surf": AlbumCategory.CORRIDA,
    "Tênis": AlbumCategory.CORRIDA,
    "Tênis de mesa": AlbumCategory.CORRIDA,
    "Três tambores": AlbumCategory.FESTA,
    "Trilha": AlbumCategory.CORRIDA,
    "Viagem": AlbumCategory.CORPORATIVO,
    "Vôlei": AlbumCategory.CORRIDA,
    "Voo livre": AlbumCategory.CORRIDA,
    "Wrestling": AlbumCategory.ACADEMIA,
    "Xadrez": AlbumCategory.CORPORATIVO,
}


def resolve_slug_to_category_enum(slug: str) -> tuple[AlbumCategory, str]:
    """
    Valida slug contra o catálogo e devolve (enum persistido, slug canónico).
    Raises ValueError se o slug não existir.
    """
    key = (slug or "").strip()
    if not key:
        raise ValueError("category_slug vazio")
    for opt in build_album_category_options():
        if opt["value"] == key:
            return AlbumCategory(opt["category"]), opt["value"]
    raise ValueError(f"Categoria inválida: '{key}'")


def build_album_category_options() -> list[dict[str, str]]:
    """Lista para serialização JSON (value=slug, label, category=enum)."""
    out: list[dict[str, str]] = []
    for label in ALBUM_CATEGORY_LABEL_ORDER:
        try:
            enum_val = _LABEL_TO_CATEGORY[label]
        except KeyError as e:
            raise KeyError(f"Rótulo sem mapeamento em _LABEL_TO_CATEGORY: {label!r}") from e
        out.append(
            {
                "value": slugify_label(label),
                "label": label,
                "category": enum_val.value,
            }
        )
    return out
