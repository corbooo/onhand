import unittest

from fastapi import HTTPException
from pydantic import ValidationError

from schemas import InventoryItemCreateRequest, InventoryItemUpdate, ListItemUpdate, ResourceNameRequest
from services.items import import_entries, item_changes


class SchemaTests(unittest.TestCase):
    def test_both_item_types_normalize_only_supplied_fields(self):
        for model in (ListItemUpdate, InventoryItemUpdate):
            self.assertEqual(item_changes(model(unit=" lb ", notes="  ")), {"unit": "lb", "notes": None})
            for data in ({}, {"name": None}):
                with self.assertRaises(HTTPException) as error:
                    item_changes(model(**data))
                self.assertEqual(error.exception.status_code, 422)
            for field in ("name", "unit", "notes"):
                with self.assertRaises(ValidationError):
                    model(**{field: "a\x00b"})

    def test_import_stops_at_first_error_and_reports_row(self):
        seen = []

        def create(name):
            seen.append(name)
            if name == "Bread":
                raise HTTPException(409, "Duplicate")
            return {"name": name}

        with self.assertRaises(HTTPException) as error:
            import_entries(["Milk", "Bread", "Tea"], create)
        self.assertEqual(seen, ["Milk", "Bread"])
        self.assertEqual(error.exception.status_code, 409)
        self.assertEqual(error.exception.detail, "Item 2: Duplicate")

    def test_name_is_trimmed(self):
        resource = ResourceNameRequest(name="  Groceries  ")

        self.assertEqual(resource.name, "Groceries")

    def test_blank_name_is_rejected(self):
        with self.assertRaises(ValidationError):
            ResourceNameRequest(name="   ")

    def test_negative_quantity_is_rejected(self):
        with self.assertRaises(ValidationError):
            InventoryItemCreateRequest(name="Milk", quantity=-1)

    def test_partial_update_preserves_omitted_fields(self):
        update = InventoryItemUpdate(name="Milk")

        self.assertEqual(update.model_dump(exclude_unset=True), {"name": "Milk"})

    def test_explicit_null_is_preserved(self):
        update = InventoryItemUpdate(quantity=None)

        self.assertEqual(update.model_dump(exclude_unset=True), {"quantity": None})


if __name__ == "__main__":
    unittest.main()
