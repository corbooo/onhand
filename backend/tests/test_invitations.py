import unittest

from services.invitations import CODE_ALPHABET, CODE_LENGTH, generate_invitation_code, hash_invitation_code


class InvitationTests(unittest.TestCase):
    def test_generated_code_format(self):
        code = generate_invitation_code()
        groups = code.split("-")
        self.assertEqual([len(group) for group in groups], [4, 4, 4, 4])
        self.assertEqual(len("".join(groups)), CODE_LENGTH)
        self.assertTrue(all(char in CODE_ALPHABET for char in "".join(groups)))

    def test_hash_normalizes_code(self):
        code = "ABCD-EFGH-JKLM-NPQR"
        self.assertEqual(hash_invitation_code(code), hash_invitation_code("  abcdefghjklmnpqr  "))
        self.assertEqual(len(hash_invitation_code(code)), 32)

    def test_different_codes_have_different_hashes(self):
        self.assertNotEqual(
            hash_invitation_code("ABCD-EFGH-JKLM-NPQR"),
            hash_invitation_code("ABCD-EFGH-JKLM-NPQS"),
        )

    def test_invalid_codes_are_rejected(self):
        for code in ("", "ABCD", "0000-0000-0000-0000", "ABCD EFGH JKLM NPQR"):
            with self.subTest(code=code), self.assertRaises(ValueError):
                hash_invitation_code(code)
