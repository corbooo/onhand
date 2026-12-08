import "expo-sqlite/localStorage/install";

import { AESEncryptionKey, AESSealedData, aesEncryptAsync, aesDecryptAsync } from "expo-crypto";
import * as SecureStore from "expo-secure-store";

const PREFIX = "onhand.auth.v1.";

let pending = Promise.resolve();

function serialize<T>(action: () => Promise<T>): Promise<T> {
  const result = pending.then(action);

  pending = result.then(
    () => {},
    () => {},
  );

  return result;
}

async function save(key: string, value: string) {
  const storageKey = PREFIX + key;
  const existingKey = await SecureStore.getItemAsync(storageKey);

  const encryptionKey = existingKey
    ? await AESEncryptionKey.import(existingKey, "hex")
    : await AESEncryptionKey.generate();

  if (!existingKey) {
    await SecureStore.setItemAsync(storageKey, await encryptionKey.encoded("hex"), {
      keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
    });
  }

  const encrypted = await aesEncryptAsync(new TextEncoder().encode(value), encryptionKey);

  const encoded = await encrypted.combined("base64");

  if (typeof encoded !== "string") {
    throw new Error("Could not encode authentication data");
  }

  localStorage.setItem(storageKey, encoded);
  localStorage.removeItem(key);
}

export const authStorage = {
  getItem(key: string) {
    return serialize(async () => {
      const storageKey = PREFIX + key;
      const encrypted = localStorage.getItem(storageKey);

      if (encrypted === null) {
        const legacy = localStorage.getItem(key);

        if (legacy !== null) await save(key, legacy);

        return legacy;
      }

      const encodedKey = await SecureStore.getItemAsync(storageKey);

      if (!encodedKey) {
        localStorage.removeItem(key);
        localStorage.removeItem(storageKey);

        return null;
      }

      const encryptionKey = await AESEncryptionKey.import(encodedKey, "hex");

      const decrypted = await aesDecryptAsync(AESSealedData.fromCombined(encrypted), encryptionKey);

      if (typeof decrypted === "string") {
        throw new Error("Invalid authentication data");
      }

      localStorage.removeItem(key);

      return new TextDecoder().decode(decrypted);
    });
  },

  setItem(key: string, value: string) {
    return serialize(() => save(key, value));
  },

  removeItem(key: string) {
    return serialize(async () => {
      const storageKey = PREFIX + key;

      localStorage.removeItem(key);
      localStorage.removeItem(storageKey);

      await SecureStore.deleteItemAsync(storageKey);
    });
  },
};
