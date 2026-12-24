import os
import secrets
import unittest
from urllib.parse import urlsplit
from uuid import uuid4

import httpx
from fastapi.testclient import TestClient


@unittest.skipUnless(os.getenv("ONHAND_TEST_INTEGRATION") == "1", "Local integration tests are opt-in")
class LocalIntegrationTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        import config

        url = urlsplit(config.SUPABASE_URL)
        if (
            url.scheme != "http"
            or url.hostname not in {"localhost", "127.0.0.1", "::1"}
            or url.port != 54321
            or config.DB_HOST not in {"localhost", "127.0.0.1", "::1"}
            or str(config.DB_PORT) != "54322"
        ):
            raise RuntimeError("Integration tests require the local Supabase URL and database ports")

        from main import app

        cls.client = cls.enterClassContext(TestClient(app))
        cls.auth_url = config.SUPABASE_URL.rstrip("/") + "/auth/v1"
        cls.auth_key = config.SUPABASE_PUBLISHABLE_KEY
        cls.owner = cls.create_user()
        cls.member = cls.create_user()
        cls.outsider = cls.create_user()

    @classmethod
    def create_user(cls):
        email = f"onhand-test-{uuid4().hex}@example.com"
        response = httpx.post(
            f"{cls.auth_url}/signup",
            headers={"apikey": cls.auth_key},
            json={"email": email, "password": secrets.token_urlsafe(24)},
            timeout=10,
        )
        if response.status_code not in (200, 201):
            raise RuntimeError(f"Local test signup failed: HTTP {response.status_code}")
        data = response.json()
        user = data.get("user") or data
        user_id = user["id"]
        cls.addClassCleanup(cls.delete_user, user_id, email)
        if not data.get("access_token"):
            raise RuntimeError("Local signup must return a session; check local email confirmation settings")
        return {"id": user_id, "token": data["access_token"]}

    @staticmethod
    def delete_user(user_id, email):
        from database import get_connection

        # Only remove the disposable account identified by both its ID and email.
        with get_connection() as conn:
            conn.execute(
                """
                DELETE FROM public.spaces
                WHERE owner_id = %s AND EXISTS (
                    SELECT 1 FROM auth.users WHERE id = %s AND email = %s
                );
                """,
                (user_id, user_id, email),
            )
            conn.execute("DELETE FROM auth.users WHERE id = %s AND email = %s;", (user_id, email))

    def request(self, method, path, user, expected=200, payload=None):
        headers = {"Authorization": f"Bearer {user['token']}"} if user else {}
        response = self.client.request(method, path, headers=headers, json=payload)
        self.assertEqual(response.status_code, expected, f"{method} {path}: {response.text[:500]}")
        return response.json() if response.content else None

    def test_authentication(self):
        self.request("GET", "/me", None, 401)
        self.request("GET", "/me", {"token": "invalid"}, 401)
        self.assertEqual(self.request("GET", "/me", self.owner)["user_id"], self.owner["id"])

    def test_shared_space_workflow(self):
        owner, member, outsider = self.owner, self.member, self.outsider
        personal = next(space for space in self.request("GET", "/spaces", owner) if space["is_personal"])
        personal_id = personal["id"]
        self.request("GET", f"/spaces/{personal_id}/resources", member, 404)
        private_list = self.request("POST", f"/spaces/{personal_id}/lists", owner, 201, {"name": "Private"})

        space = self.request("POST", "/spaces", owner, 201, {"name": "Integration test"})
        sid = space["id"]
        base = f"/spaces/{sid}"
        self.request("GET", f"{base}/resources", outsider, 404)
        self.request("POST", f"{base}/lists", outsider, 404, {"name": "Forbidden"})

        invite = self.request("POST", f"{base}/invitations", owner, 201)
        self.request("POST", "/spaces/join", member, 200, {"code": invite["code"]})
        self.request("POST", "/spaces/join", outsider, 404, {"code": invite["code"]})
        self.request("POST", f"{base}/invitations", member, 404)
        revoked = self.request("POST", f"{base}/invitations", owner, 201)
        self.request("DELETE", f"{base}/invitations/{revoked['id']}", owner, 204)
        self.request("POST", "/spaces/join", outsider, 404, {"code": revoked["code"]})
        members = self.request("GET", f"{base}/members", member)
        self.assertEqual({person["user_id"] for person in members}, {owner["id"], member["id"]})
        self.request("PATCH", base, member, 404, {"name": "Forbidden"})
        self.request("DELETE", base, member, 404)

        shopping_list = self.request("POST", f"{base}/lists", member, 201, {"name": "Groceries"})
        list_id = shopping_list["id"]
        lp = f"/lists/{list_id}"
        self.request("PATCH", lp, owner, 200, {"name": "Shopping"})
        self.request("GET", lp, outsider, 404)
        self.request("PATCH", lp, outsider, 404, {"name": "Forbidden"})
        self.request("DELETE", lp, outsider, 404)
        milk = self.request("POST", f"{lp}/items", member, 200, {"name": "Milk"})
        bread = self.request("POST", f"{lp}/items", owner, 200, {"name": "Bread"})
        self.request("PATCH", f"{lp}/items/{milk['id']}", owner, 200, {"checked": True})
        self.request("PATCH", f"{lp}/items/sections/checked", member, 200)
        self.request("PATCH", f"{lp}/items/reorder", owner, 204, {"item_ids": [bread["id"], milk["id"]]})
        self.request("PATCH", f"{lp}/items/reorder", owner, 422, {"item_ids": [milk["id"], milk["id"]]})
        self.request("PATCH", f"{lp}/items/reorder", owner, 409, {"item_ids": [milk["id"]]})
        self.assertEqual([item["id"] for item in self.request("GET", lp, member)["items"]], [bread["id"], milk["id"]])
        self.request("PATCH", f"{lp}/items/{milk['id']}", outsider, 404, {"name": "Forbidden"})
        self.request("PATCH", f"{lp}/items/{milk['id']}", owner, 422, {"checked": True, "saved_for_later": True})

        inventory = self.request("POST", f"{base}/inventories", member, 201, {"name": "Pantry"})
        ip = f"/inventories/{inventory['id']}"

        suggestion_path = f"/items/suggestions?resource_type=inventory&resource_id={inventory['id']}&q=mi"

        self.assertEqual(
            self.request("GET", suggestion_path, owner),
            [],
        )

        self.request("GET", suggestion_path, outsider, 404)

        self.request("PATCH", f"{ip}/linked-list", owner, 422, {"linked_list_id": private_list["id"]})

        self.assertEqual(
            self.request("GET", f"{ip}/item-matches", owner),
            [],
        )
        self.request("GET", f"{ip}/item-matches", outsider, 404)

        self.request("PATCH", f"{ip}/linked-list", member, 200, {"linked_list_id": list_id})

        suggestions = self.request("GET", suggestion_path, member)

        self.assertEqual(
            [item["name"] for item in suggestions],
            ["Milk"],
        )

        self.assertEqual(self.request("GET", lp, owner)["linked_inventories"][0]["id"], inventory["id"])
        folder = self.request("POST", f"{ip}/folders", owner, 201, {"name": "Shelf"})
        self.request("POST", f"{ip}/items", owner, 422, {"name": "Invalid", "low_stock_threshold": 2})
        stock = self.request(
            "POST",
            f"{ip}/items",
            member,
            201,
            {"name": "Rice", "quantity": 3, "low_stock_threshold": 1, "folder_id": folder["id"]},
        )
        self.request("PATCH", f"{ip}/items/{stock['id']}", owner, 422, {"quantity": None})
        self.request("DELETE", f"{ip}/folders/{folder['id']}", member, 204)

        self.assertIsNone(self.request("GET", ip, owner)["items"][0]["folder_id"])

        inventory_milk = self.request(
            "POST",
            f"{ip}/items",
            owner,
            201,
            {"name": "milk"},
        )

        matches = self.request("GET", f"{ip}/item-matches", owner)

        self.assertEqual(len(matches), 1)
        self.assertEqual(matches[0]["list_item_id"], milk["id"])
        self.assertEqual(matches[0]["inventory_item_id"], inventory_milk["id"])

        match_path = f"{ip}/item-matches"
        match = matches[0]

        self.request("POST", match_path, outsider, 404, match)

        self.request(
            "POST",
            match_path,
            owner,
            409,
            {**match, "list_name": "Outdated name"},
        )

        self.request("POST", match_path, member, 204, match)
        self.request("POST", match_path, member, 204, match)

        self.assertEqual(self.request("GET", match_path, owner), [])

        self.request(
            "PATCH",
            f"{lp}/items/{milk['id']}",
            owner,
            200,
            {"name": "Whole milk"},
        )

        items = self.request("GET", ip, owner)["items"]

        updated_milk = next(item for item in items if item["id"] == inventory_milk["id"])

        self.assertEqual(
            updated_milk,
            {**inventory_milk, "name": "Whole milk"},
        )

        rice_path = f"/items/suggestions?resource_type=list&resource_id={list_id}&q=ri"
        rice = self.request("GET", rice_path, owner)[0]

        self.request(
            "POST",
            f"{lp}/items",
            owner,
            409,
            {**rice, "name": "Outdated name"},
        )

        list_rice = self.request(
            "POST",
            f"{lp}/items",
            owner,
            200,
            {**rice, "quantity": 1},
        )

        self.request(
            "PATCH",
            f"{lp}/items/{list_rice['id']}",
            owner,
            200,
            {"name": "Brown rice"},
        )

        updated_stock = next(item for item in self.request("GET", ip, owner)["items"] if item["id"] == stock["id"])

        self.assertEqual(updated_stock["name"], "Brown rice")
        self.assertEqual(updated_stock["quantity"], 3)

        rice_item_path = f"{lp}/items/{list_rice['id']}"
        transfer_path = f"{rice_item_path}/transfer"
        destination = {"inventory_id": inventory["id"]}

        # Unauthorized and unchecked transfers
        self.request("POST", transfer_path, outsider, 404, destination)
        self.request("POST", transfer_path, member, 409, destination)

        # Incompatible units
        self.request(
            "PATCH",
            rice_item_path,
            owner,
            200,
            {"checked": True, "unit": "kg"},
        )
        self.request("POST", transfer_path, member, 409, destination)

        self.assertEqual(
            next(item for item in self.request("GET", ip, owner)["items"] if item["id"] == stock["id"]),
            updated_stock,
        )
        self.assertIn(
            list_rice["id"],
            [item["id"] for item in self.request("GET", lp, owner)["items"]],
        )

        # Successful transfer
        self.request("PATCH", rice_item_path, owner, 200, {"unit": None})
        self.request("POST", transfer_path, member, 204, destination)

        # Prevent transferring twice
        self.request("POST", transfer_path, member, 404, destination)

        restocked = next(item for item in self.request("GET", ip, owner)["items"] if item["id"] == stock["id"])

        self.assertEqual(restocked["quantity"], 4)
        self.assertNotIn(
            list_rice["id"],
            [item["id"] for item in self.request("GET", lp, owner)["items"]],
        )

        bread_path = f"{lp}/items/{bread['id']}"

        self.request(
            "PATCH",
            bread_path,
            owner,
            200,
            {
                "checked": True,
                "quantity": 2,
                "unit": "loaves",
                "notes": "Whole grain",
            },
        )

        self.request("POST", f"{bread_path}/transfer", member, 204, destination)

        new_stock = next(item for item in self.request("GET", ip, owner)["items"] if item["name"] == "Bread")

        self.assertEqual(new_stock["quantity"], 2)
        self.assertEqual(new_stock["unit"], "loaves")
        self.assertEqual(new_stock["notes"], "Whole grain")
        self.assertNotIn(
            bread["id"],
            [item["id"] for item in self.request("GET", lp, owner)["items"]],
        )

        bulk_rice = self.request(
            "POST",
            f"{lp}/items",
            owner,
            200,
            {
                "name": "Brown rice",
                "catalog_id": rice["catalog_id"],
                "quantity": 2,
                "unit": "kg",
            },
        )

        apples = self.request(
            "POST",
            f"{lp}/items",
            owner,
            200,
            {"name": "Apples", "quantity": 3},
        )

        for item in (apples, bulk_rice):
            self.request(
                "PATCH",
                f"{lp}/items/{item['id']}",
                owner,
                200,
                {"checked": True},
            )

        bulk_path = f"{lp}/items/sections/checked/transfer"
        bulk_request = {
            "inventory_id": inventory["id"],
            "item_ids": [apples["id"], bulk_rice["id"]],
        }

        self.request("POST", bulk_path, outsider, 404, bulk_request)
        self.request("POST", bulk_path, member, 409, bulk_request)

        self.assertNotIn(
            "Apples",
            [item["name"] for item in self.request("GET", ip, owner)["items"]],
        )

        self.assertTrue(
            set(bulk_request["item_ids"]).issubset({item["id"] for item in self.request("GET", lp, owner)["items"]})
        )

        self.request(
            "PATCH",
            f"{lp}/items/{bulk_rice['id']}",
            owner,
            200,
            {"unit": None},
        )

        self.request("POST", bulk_path, member, 204, bulk_request)

        inventory_items = self.request("GET", ip, owner)["items"]

        self.assertEqual(
            next(item for item in inventory_items if item["id"] == stock["id"])["quantity"],
            6,
        )

        self.assertEqual(
            next(item for item in inventory_items if item["name"] == "Apples")["quantity"],
            3,
        )

        remaining_ids = {item["id"] for item in self.request("GET", lp, owner)["items"]}

        self.assertTrue(remaining_ids.isdisjoint(bulk_request["item_ids"]))
        self.assertIn(milk["id"], remaining_ids)

        self.request("POST", bulk_path, member, 404, bulk_request)

        self.request("DELETE", lp, owner, 204)

        self.assertIsNone(self.request("GET", ip, member)["linked_list_id"])

        self.request("DELETE", f"{base}/members/{member['id']}", owner, 204)
        self.request("GET", ip, member, 404)
        self.request("PATCH", ip, member, 404, {"name": "Forbidden"})
        self.request("DELETE", base, owner, 204)
        self.request("GET", ip, owner, 404)

    def test_list_item_fields(self):
        owner = self.owner

        personal = next(space for space in self.request("GET", "/spaces", owner) if space["is_personal"])

        resource = self.request(
            "POST",
            f"/spaces/{personal['id']}/lists",
            owner,
            201,
            {"name": "Item fields test"},
        )

        path = f"/lists/{resource['id']}"

        item = self.request(
            "POST",
            f"{path}/items",
            owner,
            200,
            {
                "name": "White rice",
                "quantity": 2,
                "unit": "boxes",
                "notes": "Instant",
            },
        )

        self.assertEqual(item["quantity"], 2)
        self.assertEqual(item["unit"], "boxes")
        self.assertEqual(item["notes"], "Instant")

        item_path = f"{path}/items/{item['id']}"

        item = self.request(
            "PATCH",
            item_path,
            owner,
            200,
            {"quantity": 3, "checked": True},
        )

        self.assertEqual(item["quantity"], 3)
        self.assertEqual(item["unit"], "boxes")
        self.assertEqual(item["notes"], "Instant")
        self.assertTrue(item["checked"])

        item = self.request(
            "PATCH",
            item_path,
            owner,
            200,
            {"quantity": None, "unit": None, "notes": None},
        )

        self.assertIsNone(item["quantity"])
        self.assertIsNone(item["unit"])
        self.assertIsNone(item["notes"])
        self.assertTrue(item["checked"])

        self.request("DELETE", path, owner, 204)
