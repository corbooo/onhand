
from uuid import UUID

from pydantic import BaseModel, Field


# Spaces

class SpaceResponse(BaseModel):
    id: UUID
    name: str
    is_personal: bool


# Shopping lists

class ListCreate(BaseModel):
    space_id: UUID
    name: str = Field(min_length=1, max_length=100)

class ListUpdate(BaseModel):
    name: str = Field(min_length=1, max_length=100)

class ListResponse(BaseModel):
    id: UUID
    space_id: UUID
    name: str

class ListItemResponse(BaseModel):
    id: UUID
    name: str
    quantity: str
    checked: bool

class ListDetailResponse(ListResponse):
    space_name: str
    items: list[ListItemResponse]

class ListCreateRequest(BaseModel):
    name: str = Field(min_length=1, max_length=100)

class ListItemCreateRequest(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    quantity: str = Field(default="", max_length=100)

class ListItemUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=100)
    quantity: str | None = Field(default=None, max_length=100)
    checked: bool | None = None


# Inventories

class InventoryResponse(BaseModel):
    id: UUID
    space_id: UUID
    name: str

class InventoryCreateRequest(BaseModel):
    name: str = Field(min_length=1, max_length=100)

class InventoryUpdate(BaseModel):
    name: str = Field(min_length=1, max_length=100)

class InventoryLinkUpdate(BaseModel):
    linked_list_id: UUID | None

class InventoryItemResponse(BaseModel):
    id: UUID
    name: str
    quantity: float | None
    unit: str | None
    low_stock_threshold: float | None

class InventoryDetailResponse(InventoryResponse):
    space_name: str
    linked_list_id: UUID | None
    items: list[InventoryItemResponse]

class InventoryItemCreateRequest(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    quantity: float | None = Field(default=None, ge=0, allow_inf_nan=False)
    unit: str | None = Field(default=None, max_length=50)
    low_stock_threshold: float | None = Field(default=None, ge=0, allow_inf_nan=False)

class InventoryItemUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=100)
    quantity: float | None = Field(default=None, ge=0, allow_inf_nan=False)
    unit: str | None = Field(default=None, max_length=50)
    low_stock_threshold: float | None = Field(default=None, ge=0, allow_inf_nan=False)

class InventoryItemReorder(BaseModel):
    item_ids: list[UUID]
