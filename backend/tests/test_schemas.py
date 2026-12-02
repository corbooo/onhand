import unittest

from pydantic import ValidationError

from schemas import (
    InventoryItemCreateRequest,
    InventoryItemUpdate,
    ResourceNameRequest,
)


class SchemaTests(unittest.TestCase):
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

        self.assertEqual(
            update.model_dump(exclude_unset=True),
            {"name": "Milk"},
        )

    def test_explicit_null_is_preserved(self):
        update = InventoryItemUpdate(quantity=None)

        self.assertEqual(
            update.model_dump(exclude_unset=True),
            {"quantity": None},
        )


if __name__ == "__main__":
    unittest.main()
