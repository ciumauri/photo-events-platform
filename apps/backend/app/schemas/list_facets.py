from pydantic import BaseModel


class ListFacetsResponse(BaseModel):
    locations: list[str] = []
    date_months: list[str] = []
    category_slugs: list[str] = []
