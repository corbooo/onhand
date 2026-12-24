from uuid import UUID

from fastapi import APIRouter, Depends, Query

from core.auth import get_current_user_id
from core.database import get_connection
from core.permissions import ResourceType, get_accessible_resource_space_id
from schemas import ItemSuggestion
from services.items import find_item_suggestions

router = APIRouter(tags=["Items"])


@router.get("/items/suggestions", response_model=list[ItemSuggestion])
def get_item_suggestion(
    resource_type: ResourceType,
    resource_id: UUID,
    q: str = Query(min_length=2, max_length=100),
    user_id: UUID = Depends(get_current_user_id),
):
    with get_connection() as conn:
        with conn.cursor() as cursor:
            get_accessible_resource_space_id(cursor, resource_type, resource_id, user_id)

            return find_item_suggestions(cursor, resource_type, resource_id, q)
