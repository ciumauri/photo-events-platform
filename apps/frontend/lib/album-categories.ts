export type AlbumCategoryOption = { value: string; label: string }

function slugify(input: string) {
    return input
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .trim()
        .replace(/&/g, "e")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/-+/g, "-")
        .replace(/(^-|-$)/g, "")
}

const CATEGORY_LABELS = [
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
    "Outros",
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
]

export const ALBUM_CATEGORIES: AlbumCategoryOption[] = CATEGORY_LABELS.map((label) => ({
    label,
    value: slugify(label),
}))

// Valores devem coincidir com backendCategoryToSlug em lib/api/albums.ts quando houver correspondência (ex.: festas <-> FESTA)
export const MAIN_HOME_CATEGORIES: AlbumCategoryOption[] = [
    { value: "all", label: "Todos" },
    { value: "festas", label: "Festas" },
    { value: "festival", label: "Festivais" },
    { value: "corrida", label: "Corrida" },
    { value: "crossfit", label: "Crossfit" },
    { value: "academia", label: "Academia" },
    { value: "futebol", label: "Futebol" },
]

export function getCategoryLabel(categoryValue: string) {
    if (!categoryValue) return "Outros"
    if (categoryValue === "all") return "Todos"
    return ALBUM_CATEGORIES.find((c) => c.value === categoryValue)?.label ?? categoryValue
}

