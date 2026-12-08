from datetime import datetime
from typing import Annotated, Literal
from uuid import UUID

from pydantic import AfterValidator, BaseModel, Field


def normalize_name(value: str) -> str:
    name = value.strip()

    if not name:
        raise ValueError("Name cannot be blank")

    return name


Name = Annotated[
    str,
    Field(min_length=1, max_length=100),
    AfterValidator(normalize_name),
]


class ResourceNameRequest(BaseModel):
    name: Name


class ResourceResponse(BaseModel):
    id: UUID
    space_id: UUID
    name: str


class SpaceResourceResponse(ResourceResponse):
    type: Literal["list", "inventory"]


class RecentResourceResponse(SpaceResourceResponse):
    updated_at: datetime


class SpaceJoinRequest(BaseModel):
    code: str = Field(min_length=1, max_length=64)


# Spaces


class SpaceResponse(BaseModel):
    id: UUID
    name: str
    is_personal: bool
    is_owner: bool


class SpaceInvitationSummary(BaseModel):
    id: UUID
    created_at: datetime
    expires_at: datetime


class SpaceInvitationResponse(SpaceInvitationSummary):
    code: str


class SpaceMemberResponse(BaseModel):
    user_id: UUID
    display_name: str
    is_owner: bool


# Lists


class ListResponse(ResourceResponse):
    pass


class ListItemResponse(BaseModel):
    id: UUID
    name: str
    quantity: str
    checked: bool
    saved_for_later: bool


class ListDetailResponse(ListResponse):
    space_name: str
    items: list[ListItemResponse]
    linked_inventories: list[ResourceResponse]


class ListItemCreateRequest(BaseModel):
    name: Name
    quantity: str = Field(default="", max_length=100)


class ListItemUpdate(BaseModel):
    name: Name | None = None
    quantity: str | None = Field(default=None, max_length=100)
    checked: bool | None = None
    saved_for_later: bool | None = None


# Inventories


class InventoryResponse(ResourceResponse):
    pass


class InventoryLinkUpdate(BaseModel):
    linked_list_id: UUID | None


class InventoryItemResponse(BaseModel):
    id: UUID
    name: str
    quantity: float | None
    unit: str | None
    low_stock_threshold: float | None
    folder_id: UUID | None


class InventoryFolderResponse(BaseModel):
    id: UUID
    name: str


class InventoryDetailResponse(InventoryResponse):
    space_name: str
    linked_list_id: UUID | None
    folders: list[InventoryFolderResponse]
    items: list[InventoryItemResponse]


class InventoryStockFields(BaseModel):
    quantity: float | None = Field(default=None, ge=0, allow_inf_nan=False)
    unit: str | None = Field(default=None, max_length=50)
    low_stock_threshold: float | None = Field(default=None, ge=0, allow_inf_nan=False)
    folder_id: UUID | None = None


class InventoryItemCreateRequest(InventoryStockFields):
    name: Name


class InventoryItemUpdate(InventoryStockFields):
    name: Name | None = None


class ItemReorderRequest(BaseModel):
    item_ids: list[UUID]


class FolderReorderRequest(BaseModel):
    folder_ids: list[UUID]
