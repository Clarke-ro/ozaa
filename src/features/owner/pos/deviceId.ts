import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';

const STORAGE_KEY = 'cravins_pos_device_id';

/**
 * Stable identifier for this counter tablet/browser. Staff PINs are bound to one device
 * (PUT /auth/pin + POST /auth/pin/login) so a stolen PIN cannot be used from another phone.
 */
export async function getPosDeviceId(): Promise<string> {
  const existing = await AsyncStorage.getItem(STORAGE_KEY).catch(() => null);
  if (existing && existing.length >= 8) return existing;
  const created = `pos_${Crypto.randomUUID().replaceAll('-', '')}`;
  await AsyncStorage.setItem(STORAGE_KEY, created).catch(() => undefined);
  return created;
}
