import unittest
from uuid import uuid4

from pydantic import ValidationError

from schemas import (
    FolderReorderRequest,
    InventoryItemCreateRequest,
    InventoryItemsImportRequest,
    InventoryItemUpdate,
    ItemReorderRequest,
    ListItemCreateRequest,
    ListItemsImportRequest,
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

    def test_import_limits_and_required_fields(self):
        for model in (ListItemsImportRequest, InventoryItemsImportRequest):
            with self.subTest(model=model.__name__):
                self.assertEqual(len(model(items=[{"name": "Milk"}] * 200).items), 200)
                for items in ([], [{"name": "Milk"}] * 201, [{"name": "Milk"}, {"name": "  "}], [{"name": "Milk", "quantity": -1}]):
                    with self.assertRaises(ValidationError):
                        model(items=items)

    def test_import_rejects_unknown_fields(self):
        for model in (ListItemsImportRequest, InventoryItemsImportRequest):
            with self.subTest(model=model.__name__), self.assertRaises(ValidationError):
                model(items=[{"name": "Milk", "amount": 2}])

    def test_list_import_section(self):
        imported = ListItemsImportRequest(items=[{"name": "Milk", "checked": True}, {"name": "Bread", "saved_for_later": True}])
        self.assertTrue(imported.items[0].checked)
        self.assertTrue(imported.items[1].saved_for_later)
        with self.assertRaises(ValidationError):
            ListItemsImportRequest(items=[{"name": "Milk", "checked": True, "saved_for_later": True}])

    def test_inventory_import_threshold_requires_quantity(self):
        with self.assertRaises(ValidationError):
            InventoryItemsImportRequest(items=[{"name": "Milk", "low_stock_threshold": 1}])
        imported = InventoryItemsImportRequest(items=[{"name": "Milk", "quantity": 0, "low_stock_threshold": 1}])
        self.assertEqual(imported.items[0].quantity, 0)
