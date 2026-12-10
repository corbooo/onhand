import unittest
from uuid import uuid4

from pydantic import ValidationError

from schemas import (
    FolderReorderRequest,
    InventoryItemCreateRequest,
    InventoryItemUpdate,
    ItemReorderRequest,
    ListItemCreateRequest,
    ResourceNameRequest,
    SpaceJoinRequest,
)


class RequestValidationTests(unittest.TestCase):
    def test_name_length_limit(self):
        self.assertEqual(len(ResourceNameRequest(name="a" * 100).name), 100)
        with self.assertRaises(ValidationError):
            ResourceNameRequest(name="a" * 101)

    def test_negative_list_quantity_rejected(self):
        with self.assertRaises(ValidationError):
            ListItemCreateRequest(name="Milk", quantity=-1)

    def test_list_notes_length_limit(self):
        with self.assertRaises(ValidationError):
            ListItemCreateRequest(name="Milk", notes="a" * 501)

    def test_inventory_quantity_must_be_finite(self):
        for value in (float("inf"), float("-inf"), float("nan")):
            with self.subTest(value=value), self.assertRaises(ValidationError):
                InventoryItemCreateRequest(name="Milk", quantity=value)

    def test_negative_threshold_rejected(self):
        with self.assertRaises(ValidationError):
            InventoryItemCreateRequest(name="Milk", low_stock_threshold=-1)

    def test_unit_length_limit(self):
        with self.assertRaises(ValidationError):
            InventoryItemUpdate(unit="a" * 51)

    def test_reorder_limits(self):
        ids = [uuid4() for _ in range(2001)]
        for model, field in ((ItemReorderRequest, "item_ids"), (FolderReorderRequest, "folder_ids")):
            with self.subTest(model=model.__name__):
                self.assertEqual(len(getattr(model(**{field: ids[:2000]}), field)), 2000)
                with self.assertRaises(ValidationError):
                    model(**{field: ids})

    def test_reorder_rejects_invalid_uuid(self):
        with self.assertRaises(ValidationError):
            ItemReorderRequest(item_ids=["not-a-uuid"])

    def test_invitation_input_length_limit(self):
        with self.assertRaises(ValidationError):
            SpaceJoinRequest(code="a" * 65)
