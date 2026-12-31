from datetime import datetime
from typing import Annotated, Literal
from uuid import UUID

from pydantic import AfterValidator, BaseModel, ConfigDict, Field, field_validator, model_validator

ResourceType = Literal["list", "inventory"]


def clean_text(value: str) -> str:
    if "\x00" in value:
        raise ValueError("Text cannot contain null characters")
    return value.strip()


def normalize_name(value: str) -> str:
    name = clean_text(value)

    if not name:
        raise ValueError("Name cannot be blank")

    return name


Name = Annotated[str, Field(min_length=1, max_length=100), AfterValidator(normalize_name)]

Quantity = Annotated[float, Field(ge=0, allow_inf_nan=False)]

Unit = Annotated[str, Field(max_length=50)]

Notes = Annotated[str, Field(max_length=500)]


class ItemFields(BaseModel):
    quantity: Quantity | None = None
    unit: Unit | None = None
    notes: Notes | None = None

    @field_validator("unit", "notes")
    @classmethod
    def clean_optional_text(cls, value: str | None) -> str | None:
        return clean_text(value or "") or None


class ItemSuggestion(BaseModel):
    catalog_id: UUID
    name: str


class LinkedInventoryItem(ItemSuggestion):
    id: UUID
    inventory_name: str
    folder_name: str | None
    quantity: float | None
    unit: str | None
    already_listed: bool


class ResourceNameRequest(BaseModel):
    name: Name


class ResourceResponse(BaseModel):
    id: UUID
    space_id: UUID
    name: str


class SpaceResourceResponse(ResourceResponse):
    type: ResourceType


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


class ListItemResponse(BaseModel):
    id: UUID
    name: str
    quantity: float | None
    unit: str | None
    notes: str | None
    checked: bool
    saved_for_later: bool


class ListDetailResponse(ResourceResponse):
    space_name: str
    items: list[ListItemResponse]
    linked_inventories: list[ResourceResponse]


class ListItemCreateRequest(ItemFields):
    name: Name
    catalog_id: UUID | None = None


class ListImportItem(ListItemCreateRequest):
    model_config = ConfigDict(extra="forbid")

    checked: bool = False
    saved_for_later: bool = False

    @model_validator(mode="after")
    def validate_section(self):
        if self.checked and self.saved_for_later:
            raise ValueError("An item cannot be both checked and saved")

        return self


class ListItemsImportRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    items: list[ListImportItem] = Field(min_length=1, max_length=200)


class ListItemUpdate(ItemFields):
    name: Name | None = None
    checked: bool | None = None
    saved_for_later: bool | None = None


class ListItemTransferRequest(BaseModel):
    inventory_id: UUID


class ItemMatch(BaseModel):
    list_item_id: UUID
    inventory_item_id: UUID
    list_name: str
    inventory_name: str


class ListItemsTransferRequest(ListItemTransferRequest):
    item_ids: list[UUID] = Field(min_length=1, max_length=2000)
    matches: list[ItemMatch] = Field(default_factory=list, max_length=2000)


# Inventories


class InventoryItemRestockRequest(BaseModel):
    list_id: UUID
    quantity: Quantity | None = None


class InventoryItemResponse(BaseModel):
    id: UUID
    name: str
    quantity: float | None
    unit: str | None
    notes: str | None = None
    low_stock_threshold: float | None
    folder_id: UUID | None


class InventoryFolderResponse(BaseModel):
    id: UUID
    name: str


class InventoryDetailResponse(ResourceResponse):
    space_name: str
    linked_lists: list[ResourceResponse]
    folders: list[InventoryFolderResponse]
    items: list[InventoryItemResponse]


class InventoryStockFields(ItemFields):
    low_stock_threshold: Quantity | None = None
    folder_id: UUID | None = None


class InventoryItemCreateRequest(InventoryStockFields):
    name: Name
    catalog_id: UUID | None = None


class InventoryImportItem(InventoryItemCreateRequest):
    model_config = ConfigDict(extra="forbid")

    @model_validator(mode="after")
    def validate_threshold(self):
        if self.low_stock_threshold is not None and self.quantity is None:
            raise ValueError("A low-stock threshold requires a quantity")

        return self


class InventoryItemsImportRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    items: list[InventoryImportItem] = Field(min_length=1, max_length=200)


class InventoryItemUpdate(InventoryStockFields):
    name: Name | None = None


class ItemReorderRequest(BaseModel):
    item_ids: list[UUID] = Field(max_length=2000)


class FolderReorderRequest(BaseModel):
    folder_ids: list[UUID] = Field(max_length=2000)


class InventoryItemsRequest(BaseModel):
    item_ids: list[UUID] = Field(min_length=1, max_length=2000)

    @field_validator("item_ids")
    @classmethod
    def unique_ids(cls, value: list[UUID]) -> list[UUID]:
        if len(value) != len(set(value)):
            raise ValueError("Duplicate item IDs")

        return value


class InventoryItemsMoveRequest(InventoryItemsRequest):
    folder_id: UUID | None


class ResourceKey(BaseModel):
    type: ResourceType
    id: UUID


class ResourceReorderRequest(BaseModel):
    resources: list[ResourceKey] = Field(max_length=2000)
