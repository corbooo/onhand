import os
import secrets
import unittest
from concurrent.futures import ThreadPoolExecutor
from threading import Barrier
from urllib.parse import urlsplit
from uuid import uuid4

import httpx
from fastapi.testclient import TestClient


@unittest.skipUnless(os.getenv("ONHAND_TEST_INTEGRATION") == "1", "Local integration tests are opt-in")
class LocalIntegrationTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        from core import config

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
            f"{cls.auth_url}/signup", headers={"apikey": cls.auth_key}, json={"email": email, "password": secrets.token_urlsafe(24)}, timeout=10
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
        from core.database import get_connection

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

    def race_posts(self, path, payload):
        ready = Barrier(2, timeout=5)

        def post(user):
            ready.wait()
            response = self.client.post(path, headers={"Authorization": f"Bearer {user['token']}"}, json=payload)
            return response.status_code

        with ThreadPoolExecutor(max_workers=2) as workers:
            return sorted(workers.map(post, (self.owner, self.member)))

    def personal_space_path(self):
        personal = next(space for space in self.request("GET", "/spaces", self.owner) if space["is_personal"])
        return f"/spaces/{personal['id']}"

    def create_shared_space(self):
        space = self.request("POST", "/spaces", self.owner, 201, {"name": self._testMethodName})
        base = f"/spaces/{space['id']}"
        invite = self.request("POST", f"{base}/invitations", self.owner, 201)
        self.request("POST", "/spaces/join", self.member, 200, {"code": invite["code"]})
        return base

    def create_list_and_inventory(self, *, linked=False):
        base = self.create_shared_space()
        shopping_list = self.request("POST", f"{base}/lists", self.member, 201, {"name": "Groceries"})
        inventory = self.request("POST", f"{base}/inventories", self.member, 201, {"name": "Pantry"})
        if linked:
            self.request("POST", f"/inventories/{inventory['id']}/lists/{shopping_list['id']}", self.member, 204)
        return shopping_list["id"], inventory["id"]

    def items_by_id(self, path, user=None):
        return {item["id"]: item for item in self.request("GET", path, user or self.owner)["items"]}

    def assert_fields(self, record, **expected):
        self.assertEqual({key: record[key] for key in expected}, expected)

    def test_authentication(self):
        self.request("GET", "/me", None, 401)
        self.request("GET", "/me", {"token": "invalid"}, 401)
        self.assertEqual(self.request("GET", "/me", self.owner)["user_id"], self.owner["id"])

    def test_space_access(self):
        owner, member, outsider = self.owner, self.member, self.outsider
        self.request("GET", f"{self.personal_space_path()}/resources", member, 404)
        space = self.request("POST", "/spaces", owner, 201, {"name": "Permissions test"})
        base = f"/spaces/{space['id']}"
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

        inventory = self.request("POST", f"{base}/inventories", member, 201, {"name": "Pantry"})
        ip = f"/inventories/{inventory['id']}"
        self.request("DELETE", f"{base}/members/{member['id']}", owner, 204)
        self.request("GET", ip, member, 404)
        self.request("PATCH", ip, member, 404, {"name": "Forbidden"})
        self.request("DELETE", base, owner, 204)
        self.request("GET", ip, owner, 404)

    def test_personal_resource_order(self):
        base = self.create_shared_space()
        path = f"{base}/resources"
        reorder = f"{path}/reorder"
        owner, member = self.owner, self.member
        self.request("POST", f"{base}/lists", owner, 201, {"name": "Groceries"})
        self.request("POST", f"{base}/inventories", owner, 201, {"name": "Pantry"})
        original = self.request("GET", path, owner)
        keys = [{"id": row["id"], "type": row["type"]} for row in reversed(original)]
        payload = {"resources": keys}
        self.request("PATCH", reorder, self.outsider, 404, payload)
        self.request("PATCH", reorder, member, 204, payload)
        self.assertEqual(self.request("GET", path, member), original[::-1])
        self.assertEqual(self.request("GET", path, owner), original)
        self.request("PATCH", reorder, member, 422, {"resources": keys * 2})
        self.request("PATCH", reorder, member, 409, {"resources": keys[:1]})
        extra = self.request("POST", f"{base}/lists", owner, 201, {"name": "Extra"})
        self.request("PATCH", reorder, member, 409, payload)
        current = self.request("GET", path, member)
        self.assertEqual(current[:-1], original[::-1])
        self.assertEqual(current[-1]["id"], extra["id"])
        self.request("DELETE", base, owner, 204)

    def test_list_items(self):
        owner, member, outsider = self.owner, self.member, self.outsider
        base = self.create_shared_space()
        shopping_list = self.request("POST", f"{base}/lists", member, 201, {"name": "Groceries"})
        lp = f"/lists/{shopping_list['id']}"
        self.request("PATCH", lp, owner, 200, {"name": "Shopping"})
        self.request("GET", lp, outsider, 404)
        self.request("PATCH", lp, outsider, 404, {"name": "Forbidden"})
        self.request("DELETE", lp, outsider, 404)

        milk = self.request("POST", f"{lp}/items", member, 200, {"name": "Milk"})
        bread = self.request("POST", f"{lp}/items", owner, 200, {"name": "Bread"})
        milk_path = f"{lp}/items/{milk['id']}"
        self.request("PATCH", milk_path, owner, 200, {"checked": True})
        self.request("PATCH", f"{lp}/items/sections/checked", member, 200)
        self.assertFalse(self.items_by_id(lp, member)[milk["id"]]["checked"])

        reorder = f"{lp}/items/reorder"
        self.request("PATCH", reorder, owner, 204, {"item_ids": [bread["id"], milk["id"]]})
        self.request("PATCH", reorder, owner, 422, {"item_ids": [milk["id"], milk["id"]]})
        self.request("PATCH", reorder, owner, 409, {"item_ids": [milk["id"]]})
        self.assertEqual(list(self.items_by_id(lp, member)), [bread["id"], milk["id"]])
        self.request("PATCH", milk_path, outsider, 404, {"name": "Forbidden"})
        self.request("PATCH", milk_path, owner, 422, {"checked": True, "saved_for_later": True})

    def test_list_item_fields(self):
        owner = self.owner
        resource = self.request("POST", f"{self.personal_space_path()}/lists", owner, 201, {"name": "Item fields test"})
        lp = f"/lists/{resource['id']}"
        fields = {"name": "White rice", "quantity": 2, "unit": "boxes", "notes": "Instant"}
        item = self.request("POST", f"{lp}/items", owner, 200, fields)
        self.assert_fields(item, **fields)
        path = f"{lp}/items/{item['id']}"
        item = self.request("PATCH", path, owner, 200, {"quantity": 3, "checked": True})
        self.assert_fields(item, quantity=3, unit="boxes", notes="Instant", checked=True)
        cleared = {"quantity": None, "unit": None, "notes": None}
        item = self.request("PATCH", path, owner, 200, cleared)
        self.assert_fields(item, **cleared, checked=True)
        self.request("DELETE", lp, owner, 204)

    def test_inventory_items(self):
        owner, member = self.owner, self.member
        base = self.create_shared_space()
        inventory = self.request("POST", f"{base}/inventories", member, 201, {"name": "Pantry"})
        ip = f"/inventories/{inventory['id']}"
        folder = self.request("POST", f"{ip}/folders", owner, 201, {"name": "Shelf"})
        self.request("POST", f"{ip}/items", owner, 422, {"name": "Invalid", "low_stock_threshold": 2})
        stock = self.request(
            "POST", f"{ip}/items", member, 201, {"name": "Rice", "quantity": 3, "unit": "bags", "low_stock_threshold": 1, "folder_id": folder["id"]}
        )
        self.request("PATCH", f"{ip}/items/{stock['id']}", owner, 422, {"quantity": None})
        self.request("DELETE", f"{ip}/folders/{folder['id']}", member, 204)
        self.assertIsNone(self.items_by_id(ip)[stock["id"]]["folder_id"])

    def test_inventory_browser(self):
        owner, member = self.owner, self.member
        list_id, inventory_id = self.create_list_and_inventory()
        path = f"/lists/{list_id}/inventory-items"
        stock = f"/inventories/{inventory_id}"
        self.request("POST", f"{stock}/items", owner, 201, {"name": "X", "quantity": 0, "unit": "bags"})
        self.assertEqual(self.request("GET", path, member), [])
        self.request("POST", f"{stock}/lists/{list_id}", owner, 204)
        self.request("GET", path, self.outsider, 404)
        for index in range(9):
            self.request("POST", f"{stock}/items", owner, 201, {"name": f"Food {index}"})
        rows = self.request("GET", path, member)
        self.assertEqual(len(rows), 10)
        pick = next(row for row in rows if row["name"] == "X")
        self.assert_fields(pick, inventory_name="Pantry", folder_name=None, quantity=0, unit="bags", already_listed=False)
        payload = {"name": "X", "catalog_id": pick["catalog_id"], "unit": pick["unit"]}
        saved = self.request("POST", f"/lists/{list_id}/items", member, 200, payload)
        self.assert_fields(saved, quantity=None, unit="bags")
        self.assertTrue(next(row for row in self.request("GET", path, owner) if row["name"] == "X")["already_listed"])
        self.request("POST", f"/lists/{list_id}/items", member, 409, payload)

    def test_linked_catalog(self):
        owner, member, outsider = self.owner, self.member, self.outsider
        list_id, inventory_id = self.create_list_and_inventory()
        lp, ip = f"/lists/{list_id}", f"/inventories/{inventory_id}"
        milk = self.request("POST", f"{lp}/items", member, 200, {"name": "Milk"})
        private_list = self.request("POST", f"{self.personal_space_path()}/lists", owner, 201, {"name": "Private"})

        suggestion_path = f"/items/suggestions?resource_type=inventory&resource_id={inventory_id}&q=mi"
        match_path = f"{ip}/lists/{list_id}/item-matches"
        self.assertEqual(self.request("GET", suggestion_path, owner), [])
        self.request("GET", suggestion_path, outsider, 404)
        self.request("GET", match_path, owner, 409)
        self.request("GET", match_path, outsider, 404)

        self.request("POST", f"{ip}/lists/{private_list['id']}", owner, 422)
        self.request("POST", f"{ip}/lists/{list_id}", member, 204)
        suggestions = self.request("GET", suggestion_path, member)
        self.assertEqual([item["name"] for item in suggestions], ["Milk"])
        self.assertEqual(self.request("GET", lp, owner)["linked_inventories"][0]["id"], inventory_id)

        inventory_milk = self.request("POST", f"{ip}/items", owner, 201, {"name": "milk"})
        matches = self.request("GET", match_path, owner)
        self.assertEqual(len(matches), 1)
        match = matches[0]
        self.assert_fields(match, list_item_id=milk["id"], inventory_item_id=inventory_milk["id"])
        self.request("POST", match_path, outsider, 404, match)
        self.request("POST", match_path, owner, 409, {**match, "list_name": "Outdated name"})
        self.request("POST", match_path, member, 204, match)
        self.request("POST", match_path, member, 204, match)
        self.assertEqual(self.request("GET", match_path, owner), [])
        self.request("PATCH", f"{lp}/items/{milk['id']}", owner, 200, {"name": "Whole milk"})
        self.assertEqual(self.items_by_id(ip)[inventory_milk["id"]], {**inventory_milk, "name": "Whole milk"})

        stock = self.request("POST", f"{ip}/items", member, 201, {"name": "Rice", "quantity": 3})
        rice_path = f"/items/suggestions?resource_type=list&resource_id={list_id}&q=ri"
        rice = self.request("GET", rice_path, owner)[0]
        self.request("POST", f"{lp}/items", owner, 409, {**rice, "name": "Outdated name"})
        list_rice = self.request("POST", f"{lp}/items", owner, 200, {**rice, "quantity": 1})
        self.request("PATCH", f"{lp}/items/{list_rice['id']}", owner, 200, {"name": "Brown rice"})
        self.assert_fields(self.items_by_id(ip)[stock["id"]], name="Brown rice", quantity=3)

        self.request("DELETE", lp, owner, 204)
        self.assertEqual(self.request("GET", ip, member)["linked_lists"], [])

    def test_single_transfer(self):
        owner, member, outsider = self.owner, self.member, self.outsider
        list_id, inventory_id = self.create_list_and_inventory(linked=True)
        lp, ip = f"/lists/{list_id}", f"/inventories/{inventory_id}"

        stock = self.request("POST", f"{ip}/items", member, 201, {"name": "Rice", "quantity": 3, "unit": "bags"})

        rice = self.request("GET", f"/items/suggestions?resource_type=list&resource_id={list_id}&q=ri", owner)[0]

        list_rice = self.request("POST", f"{lp}/items", owner, 200, {**rice, "quantity": 1})

        path = f"{lp}/items/{list_rice['id']}"
        transfer = f"{path}/transfer"
        destination = {"inventory_id": inventory_id}

        # Unauthorized user.
        self.request("POST", transfer, outsider, 404, destination)

        # Item is not checked.
        self.request("POST", transfer, member, 409, destination)

        # Explicitly incompatible units.
        self.request("PATCH", path, owner, 200, {"checked": True, "unit": "kg"})
        self.request("POST", transfer, member, 409, destination)

        self.assertEqual(self.items_by_id(ip)[stock["id"]], stock)
        self.assertIn(list_rice["id"], self.items_by_id(lp))

        # Correct the unit and transfer.
        self.request("PATCH", path, owner, 200, {"unit": "bags"})
        self.request("POST", transfer, member, 204, destination)

        # Prevent duplicate transfers.
        self.request("POST", transfer, member, 404, destination)

        self.assert_fields(self.items_by_id(ip)[stock["id"]], quantity=4, unit="bags")
        self.assertNotIn(list_rice["id"], self.items_by_id(lp))

        # Transfer a new inventory item.
        fields = {"name": "Bread", "quantity": 2, "unit": "loaves", "notes": "Whole grain"}

        bread = self.request("POST", f"{lp}/items", owner, 200, fields)
        bread_path = f"{lp}/items/{bread['id']}"

        self.request("PATCH", bread_path, owner, 200, {"checked": True})
        self.request("POST", f"{bread_path}/transfer", member, 204, destination)

        new_stock = next(item for item in self.items_by_id(ip).values() if item["name"] == "Bread")

        self.assert_fields(new_stock, **fields)
        self.assertNotIn(bread["id"], self.items_by_id(lp))

    def test_bulk_transfer(self):
        owner, member, outsider = self.owner, self.member, self.outsider
        list_id, inventory_id = self.create_list_and_inventory(linked=True)
        lp, ip = f"/lists/{list_id}", f"/inventories/{inventory_id}"
        stock = self.request("POST", f"{ip}/items", member, 201, {"name": "Rice", "quantity": 4, "unit": "bags"})
        rice = self.request("GET", f"/items/suggestions?resource_type=list&resource_id={list_id}&q=ri", owner)[0]
        bulk_rice = self.request("POST", f"{lp}/items", owner, 200, {**rice, "quantity": 2, "unit": "kg"})
        apples = self.request("POST", f"{lp}/items", owner, 200, {"name": "Apples", "quantity": 3})
        milk = self.request("POST", f"{lp}/items", owner, 200, {"name": "Milk"})
        eggs = self.request("POST", f"{lp}/items", owner, 200, {"name": "Eggs"})
        for item in (apples, bulk_rice, eggs):
            self.request("PATCH", f"{lp}/items/{item['id']}", owner, 200, {"checked": True})

        bulk_path = f"{lp}/items/sections/checked/transfer"
        ids = [apples["id"], bulk_rice["id"]]
        payload = {"inventory_id": inventory_id, "item_ids": ids}
        self.request("POST", bulk_path, outsider, 404, payload)
        self.request("POST", bulk_path, member, 422, {**payload, "item_ids": [ids[0], ids[0]]})
        self.request("POST", bulk_path, member, 409, payload)

        result = self.request("POST", bulk_path, member, 409, {**payload, "item_ids": [*ids, milk["id"]]})

        self.assertIn("Rice: Item units do not match", result["detail"])
        self.assertIn("Milk: Check the item before transferring", result["detail"])
        self.assertIn("No items were transferred.", result["detail"])

        # Earlier successful writes must roll back if a later transfer fails.
        self.assertEqual(self.items_by_id(ip), {stock["id"]: stock})
        self.assertTrue(set(ids).issubset(self.items_by_id(lp)))

        self.request("PATCH", f"{lp}/items/{bulk_rice['id']}", owner, 200, {"unit": "bags"})
        self.request("POST", bulk_path, member, 204, payload)
        self.request("POST", bulk_path, member, 404, payload)
        inventory_items = self.items_by_id(ip)
        self.assert_fields(inventory_items[stock["id"]], quantity=6)
        new_stock = next(item for item in inventory_items.values() if item["name"] == "Apples")
        self.assert_fields(new_stock, quantity=3)
        self.assertEqual(set(self.items_by_id(lp)), {milk["id"], eggs["id"]})

    def test_inventory_restock(self):
        owner, member, outsider = self.owner, self.member, self.outsider
        list_id, inventory_id = self.create_list_and_inventory(linked=True)
        lp, ip = f"/lists/{list_id}", f"/inventories/{inventory_id}"

        stock = self.request("POST", f"{ip}/items", owner, 201, {"name": "Milk", "quantity": 1, "unit": "cartons", "low_stock_threshold": 2})

        path = f"{ip}/items/{stock['id']}/restock"
        payload = {"list_id": list_id, "quantity": 2}

        self.request("POST", path, outsider, 404, payload)
        item = self.request("POST", path, member, 201, payload)
        self.request("POST", path, member, 409, payload)

        self.assert_fields(item, name="Milk", quantity=2, unit="cartons", checked=False, saved_for_later=False)

        self.assertEqual(self.items_by_id(ip)[stock["id"]], stock)
        self.assertEqual(set(self.items_by_id(lp)), {item["id"]})

        item_path = f"{lp}/items/{item['id']}"

        self.request("PATCH", item_path, member, 200, {"checked": True})

        self.request("POST", f"{item_path}/transfer", member, 204, {"inventory_id": inventory_id})

        self.assert_fields(self.items_by_id(ip)[stock["id"]], quantity=3)
        self.assertEqual(self.items_by_id(lp), {})

    def test_unlink_catalog(self):
        owner = self.owner
        list_id, inventory_id = self.create_list_and_inventory(linked=True)
        lp, ip = f"/lists/{list_id}", f"/inventories/{inventory_id}"

        milk = self.request("POST", f"{lp}/items", owner, 200, {"name": "Milk"})

        suggestion = self.request("GET", f"/items/suggestions?resource_type=inventory&resource_id={inventory_id}&q=mi", owner)[0]

        stock = self.request("POST", f"{ip}/items", owner, 201, {**suggestion, "quantity": 3, "unit": "cartons", "notes": "Keep refrigerated"})

        self.request("DELETE", f"{ip}/lists/{list_id}", owner, 204)

        self.assertEqual(self.items_by_id(ip)[stock["id"]], stock)
        self.assertEqual(self.items_by_id(lp)[milk["id"]], milk)

        self.request("PATCH", f"{lp}/items/{milk['id']}", owner, 200, {"name": "Whole milk"})

        self.assertEqual(self.items_by_id(ip)[stock["id"]], stock)

        self.request("PATCH", f"{ip}/items/{stock['id']}", owner, 200, {"name": "Skim milk"})

        self.assert_fields(self.items_by_id(lp)[milk["id"]], name="Whole milk")

        stock_path = f"{ip}/items/{stock['id']}"
        milk_path = f"{lp}/items/{milk['id']}"
        link_path = f"{ip}/lists/{list_id}"
        match_path = f"{ip}/lists/{list_id}/item-matches"

        self.request("PATCH", stock_path, owner, 200, {"name": "Whole milk"})
        self.request("POST", link_path, owner, 204)

        matches = self.request("GET", match_path, owner)
        self.assertEqual(len(matches), 1)

        self.request("POST", match_path, owner, 204, matches[0])

        self.request("POST", link_path, owner, 204)
        self.request("PATCH", milk_path, owner, 200, {"name": "Milk 2%"})

        self.assertEqual(self.items_by_id(ip)[stock["id"]], {**stock, "name": "Milk 2%"})

        space_id = self.request("GET", lp, owner)["space_id"]

        new_list = self.request("POST", f"/spaces/{space_id}/lists", owner, 201, {"name": "New shopping list"})

        self.request("DELETE", link_path, owner, 204)
        self.request("POST", f"{ip}/lists/{new_list['id']}", owner, 204)

        self.request("PATCH", milk_path, owner, 200, {"name": "Skim milk"})

        self.assertEqual(self.items_by_id(ip)[stock["id"]], {**stock, "name": "Milk 2%"})

    def test_delete_linked_list(self):
        owner = self.owner
        list_id, inventory_id = self.create_list_and_inventory(linked=True)
        lp, ip = f"/lists/{list_id}", f"/inventories/{inventory_id}"

        space_id = self.request("GET", lp, owner)["space_id"]

        other = self.request("POST", f"/spaces/{space_id}/inventories", owner, 201, {"name": "Fridge"})

        other_ip = f"/inventories/{other['id']}"

        self.request("POST", f"{other_ip}/lists/{list_id}", owner, 204)

        milk = self.request("POST", f"{lp}/items", owner, 200, {"name": "Milk"})

        stocks = []

        for current_id, quantity in ((inventory_id, 3), (other["id"], 5)):
            suggestion = self.request("GET", f"/items/suggestions?resource_type=inventory&resource_id={current_id}&q=mi", owner)[0]

            stock = self.request("POST", f"/inventories/{current_id}/items", owner, 201, {**suggestion, "quantity": quantity, "unit": "cartons"})

            stocks.append(stock)

        first, second = stocks

        self.request("PATCH", f"{lp}/items/{milk['id']}", owner, 200, {"name": "Whole milk"})

        self.assert_fields(self.items_by_id(ip)[first["id"]], name="Whole milk")
        self.assert_fields(self.items_by_id(other_ip)[second["id"]], name="Whole milk")

        self.request("DELETE", lp, owner, 204)

        for path, stock in ((ip, first), (other_ip, second)):
            detail = self.request("GET", path, owner)

            self.assertEqual(detail["linked_lists"], [])
            self.assertEqual(detail["items"], [{**stock, "name": "Whole milk"}])

        self.request("PATCH", f"{ip}/items/{first['id']}", owner, 200, {"name": "Skim milk"})

        self.assert_fields(self.items_by_id(other_ip)[second["id"]], name="Whole milk", quantity=5)

    def test_ambiguous_matches(self):
        owner = self.owner
        list_id, inventory_id = self.create_list_and_inventory(linked=True)
        lp, ip = f"/lists/{list_id}", f"/inventories/{inventory_id}"
        milk = self.request("POST", f"{lp}/items", owner, 200, {"name": "Milk"})
        stock = self.request("POST", f"{ip}/items", owner, 201, {"name": "milk"})
        match_path = f"{ip}/lists/{list_id}/item-matches"
        match = self.request("GET", match_path, owner)[0]

        # An edit by another user may make a previously displayed match ambiguous.
        duplicate = self.request("POST", f"{lp}/items", self.member, 200, {"name": "MILK"})
        self.assertEqual(self.request("GET", match_path, owner), [])
        self.request("POST", match_path, owner, 409, match)
        self.request("DELETE", f"{lp}/items/{duplicate['id']}", owner, 204)

        self.request("PATCH", f"{lp}/items/{milk['id']}", owner, 200, {"checked": True})
        self.request("POST", f"{lp}/items/{milk['id']}/transfer", owner, 409, {"inventory_id": inventory_id})
        self.assertEqual(self.items_by_id(ip), {stock["id"]: stock})
        self.assertIn(milk["id"], self.items_by_id(lp))

        self.request("POST", match_path, owner, 204, match)
        self.assert_fields(self.items_by_id(ip)[stock["id"]], name="Milk")

    def test_transfer_edge_cases(self):
        owner = self.owner
        list_id, inventory_id = self.create_list_and_inventory(linked=True)
        lp, ip = f"/lists/{list_id}", f"/inventories/{inventory_id}"
        stock = self.request("POST", f"{ip}/items", owner, 201, {"name": "Rice", "unit": "kg", "notes": "Brown rice"})
        rice = self.request("GET", f"/items/suggestions?resource_type=list&resource_id={list_id}&q=ri", owner)[0]
        item = self.request("POST", f"{lp}/items", owner, 200, {**rice, "quantity": 2, "unit": "kg", "notes": "On sale"})
        path = f"{lp}/items/{item['id']}"
        destination = {"inventory_id": inventory_id}
        self.request("PATCH", path, owner, 200, {"checked": True})

        self.request("POST", f"{path}/transfer", owner, 409, destination)
        self.assertEqual(self.items_by_id(ip)[stock["id"]], stock)
        self.assertIn(item["id"], self.items_by_id(lp))
        self.request("PATCH", f"{ip}/items/{stock['id']}", owner, 200, {"quantity": 3})
        self.request("PATCH", path, owner, 200, {"quantity": None})

        self.request("DELETE", f"{ip}/lists/{list_id}", self.member, 204)
        self.request("POST", f"{path}/transfer", owner, 409, destination)
        self.assertIn(item["id"], self.items_by_id(lp))
        self.request("POST", f"{ip}/lists/{list_id}", owner, 204)
        match_path = f"{ip}/lists/{list_id}/item-matches"
        self.request("POST", match_path, owner, 204, self.request("GET", match_path, owner)[0])

        self.request("POST", f"{path}/transfer", owner, 204, destination)
        self.assertEqual(self.items_by_id(ip)[stock["id"]], {**stock, "quantity": 3})
        self.assertEqual(self.items_by_id(lp), {})

    def test_concurrent_transfers(self):
        owner = self.owner
        list_id, inventory_id = self.create_list_and_inventory(linked=True)
        lp, ip = f"/lists/{list_id}", f"/inventories/{inventory_id}"
        stock = self.request("POST", f"{ip}/items", owner, 201, {"name": "Milk", "quantity": 3})
        milk = self.request("GET", f"/items/suggestions?resource_type=list&resource_id={list_id}&q=mi", owner)[0]
        item = self.request("POST", f"{lp}/items", owner, 200, {**milk, "quantity": 2})
        path = f"{lp}/items/{item['id']}"
        self.request("PATCH", path, owner, 200, {"checked": True})

        self.assertEqual(self.race_posts(f"{path}/transfer", {"inventory_id": inventory_id}), [204, 404])
        self.assertEqual(self.items_by_id(ip), {stock["id"]: {**stock, "quantity": 5}})
        self.assertEqual(self.items_by_id(lp), {})

    def test_concurrent_restock(self):
        owner = self.owner
        list_id, inventory_id = self.create_list_and_inventory(linked=True)
        lp, ip = f"/lists/{list_id}", f"/inventories/{inventory_id}"
        stock = self.request("POST", f"{ip}/items", owner, 201, {"name": "Milk", "quantity": 1, "unit": "cartons"})
        path = f"{ip}/items/{stock['id']}/restock"

        self.assertEqual(self.race_posts(path, {"list_id": list_id, "quantity": 2}), [201, 409])
        items = list(self.items_by_id(lp).values())
        self.assertEqual(len(items), 1)
        self.assert_fields(items[0], name="Milk", quantity=2, unit="cartons")
        self.assertEqual(self.items_by_id(ip), {stock["id"]: stock})

    def test_transfer_quantity_overflow(self):
        owner = self.owner
        list_id, inventory_id = self.create_list_and_inventory(linked=True)
        lp, ip = f"/lists/{list_id}", f"/inventories/{inventory_id}"
        stock = self.request("POST", f"{ip}/items", owner, 201, {"name": "Rice", "quantity": 1e308})
        rice = self.request("GET", f"/items/suggestions?resource_type=list&resource_id={list_id}&q=ri", owner)[0]
        item = self.request("POST", f"{lp}/items", owner, 200, {**rice, "quantity": 1e308})
        path = f"{lp}/items/{item['id']}"
        self.request("PATCH", path, owner, 200, {"checked": True})

        # PostgreSQL numeric can store sums that the API's finite float cannot represent.
        self.request("POST", f"{path}/transfer", owner, 409, {"inventory_id": inventory_id})
        self.assertEqual(self.items_by_id(ip), {stock["id"]: stock})
        self.assertEqual(self.items_by_id(lp), {item["id"]: {**item, "checked": True}})

    def test_list_item_import(self):
        owner, member, outsider = self.owner, self.member, self.outsider
        list_id, _ = self.create_list_and_inventory()
        lp = f"/lists/{list_id}"
        path = f"{lp}/items/import"
        existing = self.request("POST", f"{lp}/items", owner, 200, {"name": "Milk", "quantity": 1})
        payload = {
            "items": [
                {"name": "Milk", "quantity": 2, "unit": " gallons ", "notes": " Whole ", "checked": True},
                {"name": "Bread", "saved_for_later": True},
                {"name": "Eggs"},
            ]
        }
        self.request("POST", path, None, 401, payload)
        self.request("POST", path, outsider, 404, payload)
        invalid = {"items": [{"name": "Valid"}, {"name": "Invalid", "checked": True, "saved_for_later": True}]}
        self.request("POST", path, member, 422, invalid)
        self.assertEqual(self.request("GET", lp, owner)["items"], [existing])

        # The first row inserts a catalog entry before the second row fails.
        conflict = {"items": [{"name": "Temporary"}, {"name": "Unknown", "catalog_id": str(uuid4())}]}
        error = self.request("POST", path, member, 409, conflict)
        self.assertIn("Item 2", error["detail"])
        self.assertEqual(self.request("GET", lp, owner)["items"], [existing])
        from core.database import get_connection

        space_id = self.request("GET", lp, owner)["space_id"]
        with get_connection() as conn:
            row = conn.execute("SELECT count(*) AS count FROM public.items WHERE space_id = %s AND name = 'Temporary';", (space_id,)).fetchone()
            self.assertEqual(row["count"], 0)

        imported = self.request("POST", path, member, 201, payload)
        self.assert_fields(imported[0], name="Milk", quantity=2, unit="gallons", notes="Whole", checked=True, saved_for_later=False)
        self.assert_fields(imported[1], name="Bread", checked=False, saved_for_later=True)
        self.assert_fields(imported[2], name="Eggs", quantity=None, checked=False, saved_for_later=False)
        self.assertEqual(self.request("GET", lp, owner)["items"], [existing, *imported])
        self.request("DELETE", f"/spaces/{space_id}", owner, 204)

    def test_inventory_item_import(self):
        owner, member, outsider = self.owner, self.member, self.outsider
        _, inventory_id = self.create_list_and_inventory()
        ip = f"/inventories/{inventory_id}"
        path = f"{ip}/items/import"
        existing = self.request("POST", f"{ip}/items", owner, 201, {"name": "Rice", "quantity": 1})
        folder = self.request("POST", f"{ip}/folders", owner, 201, {"name": "Shelf"})
        space_id = self.request("GET", ip, owner)["space_id"]
        other = self.request("POST", f"/spaces/{space_id}/inventories", owner, 201, {"name": "Other"})
        other_folder = self.request("POST", f"/inventories/{other['id']}/folders", owner, 201, {"name": "Other shelf"})
        payload = {
            "items": [
                {"name": "Rice", "quantity": 2, "unit": " bags ", "low_stock_threshold": 1, "folder_id": folder["id"]},
                {"name": "Salt", "notes": " Fine "},
            ]
        }
        self.request("POST", path, outsider, 404, payload)
        invalid = {"items": [{"name": "Valid"}, {"name": "Invalid", "low_stock_threshold": 1}]}
        self.request("POST", path, member, 422, invalid)

        wrong_folder = {"items": [{"name": "Temporary"}, {"name": "Invalid", "folder_id": other_folder["id"]}]}
        error = self.request("POST", path, member, 422, wrong_folder)
        self.assertIn("Item 2", error["detail"])
        self.assertEqual(self.request("GET", ip, owner)["items"], [existing])
        from core.database import get_connection

        with get_connection() as conn:
            row = conn.execute("SELECT count(*) AS count FROM public.items WHERE space_id = %s AND name = 'Temporary';", (space_id,)).fetchone()
            self.assertEqual(row["count"], 0)
        imported = self.request("POST", path, member, 201, payload)
        self.assert_fields(imported[0], name="Rice", quantity=2, unit="bags", low_stock_threshold=1, folder_id=folder["id"])
        self.assert_fields(imported[1], name="Salt", notes="Fine", quantity=None, folder_id=None)
        self.assertEqual(self.request("GET", ip, owner)["items"], [existing, *imported])
        self.request("DELETE", f"/spaces/{space_id}", owner, 204)

    def test_pin_and_order_are_independent(self):
        owner, member = self.owner, self.member
        list_id, inventory_id = self.create_list_and_inventory()
        pin = f"/pins/list/{list_id}"
        pins = self.request("POST", pin, owner)
        path = f"/spaces/{pins[0]['space_id']}/resources"
        original = self.request("GET", path, owner)
        order = [{"type": "inventory", "id": inventory_id}, {"type": "list", "id": list_id}]

        self.request("PATCH", f"{path}/reorder", owner, 204, {"resources": order})
        self.assertEqual(self.request("GET", "/pins", owner), pins)
        recent = self.request("GET", "/spaces/recent-resources", owner)
        self.assertIn(inventory_id, [row["id"] for row in recent])
        self.assertNotIn(list_id, [row["id"] for row in recent])

        self.assertEqual(self.request("DELETE", pin, owner), [])
        self.assertEqual(self.request("GET", path, owner), original[::-1])
        self.assertEqual(self.request("POST", pin, owner), pins)
        self.assertEqual(self.request("GET", path, owner), original[::-1])
        self.assertEqual(self.request("GET", path, member), original)
        self.assertEqual(self.request("GET", "/pins", member), [])
        self.request("DELETE", f"/spaces/{pins[0]['space_id']}", owner, 204)
        self.assertEqual(self.request("GET", "/pins", owner), [])

    def test_resource_pins(self):
        owner, member, outsider = self.owner, self.member, self.outsider
        list_id, inventory_id = self.create_list_and_inventory()

        list_pin = f"/pins/list/{list_id}"
        inventory_pin = f"/pins/inventory/{inventory_id}"

        self.request("GET", "/pins", None, 401)
        self.request("POST", list_pin, outsider, 404)

        pins = self.request("POST", list_pin, owner, 200)
        self.assertEqual([p["id"] for p in pins], [list_id])
        self.assertEqual(self.request("POST", list_pin, owner, 200), pins)
        pins = self.request("POST", inventory_pin, owner, 200)
        self.assertEqual(self.request("GET", "/pins", owner), pins)
        self.assertEqual({(p["type"], p["id"]) for p in pins}, {("list", list_id), ("inventory", inventory_id)})
        self.assertEqual(len(pins), 2)
        self.assertEqual(self.request("GET", "/pins", member), [])

        recent = self.request("GET", "/spaces/recent-resources", owner)
        self.assertTrue(all(p["id"] not in {list_id, inventory_id} for p in recent))

        self.assertEqual([p["id"] for p in self.request("POST", list_pin, member, 200)], [list_id])
        pins = self.request("DELETE", list_pin, owner, 200)
        self.assertEqual([p["id"] for p in pins], [inventory_id])
        self.assertEqual(self.request("DELETE", list_pin, owner, 200), pins)
        self.assertEqual(self.request("GET", "/pins", owner), pins)

        self.request("PATCH", f"/lists/{list_id}", owner, 200, {"name": "Weekend groceries"})
        self.assertEqual([p["name"] for p in self.request("GET", "/pins", member)], ["Weekend groceries"])
        self.assertEqual(len(self.request("GET", "/pins", member)), 1)

        space_id = pins[0]["space_id"]
        self.request("DELETE", f"/spaces/{space_id}/members/{member['id']}", owner, 204)
        self.assertEqual(self.request("GET", "/pins", member), [])
        self.request("POST", list_pin, member, 404)

        self.request("DELETE", f"/inventories/{inventory_id}", owner, 204)
        self.assertEqual(self.request("GET", "/pins", owner), [])

        self.request("DELETE", f"/lists/{list_id}", owner, 204)
        self.assertEqual(self.request("GET", "/pins", member), [])

    def test_match_and_transfer(self):
        owner = self.owner
        list_id, inventory_id = self.create_list_and_inventory(linked=True)
        lp, ip = f"/lists/{list_id}", f"/inventories/{inventory_id}"

        stock = self.request("POST", f"{ip}/items", owner, 201, {"name": "Rice", "quantity": 3, "unit": "bags"})

        rice = self.request("POST", f"{lp}/items", owner, 200, {"name": "Rice", "quantity": 2, "unit": "kg"})

        bread = self.request("POST", f"{lp}/items", owner, 200, {"name": "Bread", "quantity": 1})

        for item in (rice, bread):
            self.request("PATCH", f"{lp}/items/{item['id']}", owner, 200, {"checked": True})

        match_path = f"{ip}/lists/{list_id}/item-matches"
        matches = self.request("GET", match_path, owner)

        self.assertEqual(len(matches), 1)

        transfer_path = f"{lp}/items/sections/checked/transfer"
        payload = {"inventory_id": inventory_id, "item_ids": [bread["id"], rice["id"]], "matches": matches}

        # Conflicting units must roll back transfers and matching.
        self.request("POST", transfer_path, owner, 409, payload)

        self.assertEqual(self.request("GET", match_path, owner), matches)
        self.assertEqual(self.items_by_id(ip), {stock["id"]: stock})
        self.assertEqual(set(self.items_by_id(lp)), {rice["id"], bread["id"]})

        # Correct the conflict and retry.
        self.request("PATCH", f"{lp}/items/{rice['id']}", owner, 200, {"unit": "bags"})

        self.request("POST", transfer_path, owner, 204, payload)

        inventory_items = self.items_by_id(ip)

        self.assert_fields(inventory_items[stock["id"]], quantity=5, unit="bags")

        self.assertEqual(len(inventory_items), 2)
        self.assertEqual(self.items_by_id(lp), {})
        self.assertEqual(self.request("GET", match_path, owner), [])

    def test_pair_specific_matching(self):
        owner, outsider = self.owner, self.outsider
        list_id, inventory_id = self.create_list_and_inventory(linked=True)
        lp, ip = f"/lists/{list_id}", f"/inventories/{inventory_id}"
        detail = self.request("GET", ip, owner)
        self.assertEqual([item["id"] for item in detail["linked_lists"]], [list_id])
        self.assertEqual([item["id"] for item in self.request("GET", lp, owner)["linked_inventories"]], [inventory_id])

        other = self.request("POST", f"/spaces/{detail['space_id']}/lists", owner, 201, {"name": "Costco"})
        other_lp = f"/lists/{other['id']}"
        other_link = f"{ip}/lists/{other['id']}"
        self.request("GET", f"{other_link}/item-matches", owner, 409)
        self.request("POST", other_link, outsider, 404)
        self.request("POST", other_link, owner, 204)
        self.assertEqual({item["id"] for item in self.request("GET", ip, owner)["linked_lists"]}, {list_id, other["id"]})

        milk = self.request("POST", f"{lp}/items", owner, 200, {"name": "Milk"})
        other_milk = self.request("POST", f"{other_lp}/items", owner, 200, {"name": "Milk"})
        stock = self.request("POST", f"{ip}/items", owner, 201, {"name": "Milk", "quantity": 3})
        for target, entry in ((f"{ip}/lists/{list_id}", milk), (other_link, other_milk)):
            path = f"{target}/item-matches"
            self.request("GET", path, outsider, 404)
            matches = self.request("GET", path, owner)
            self.assertEqual(len(matches), 1)
            self.assert_fields(matches[0], list_item_id=entry["id"], inventory_item_id=stock["id"])
            self.request("POST", path, outsider, 404, matches[0])
            self.request("POST", path, owner, 204, matches[0])
            self.assertEqual(self.request("GET", path, owner), [])

        self.request("PATCH", f"{lp}/items/{milk['id']}", owner, 200, {"name": "Whole milk"})
        self.assert_fields(self.items_by_id(other_lp)[other_milk["id"]], name="Whole milk")
        self.request("DELETE", other_link, owner, 204)
        self.request("PATCH", f"{lp}/items/{milk['id']}", owner, 200, {"name": "Skim milk"})
        self.assert_fields(self.items_by_id(ip)[stock["id"]], name="Skim milk", quantity=3)
        self.assert_fields(self.items_by_id(other_lp)[other_milk["id"]], name="Whole milk")
