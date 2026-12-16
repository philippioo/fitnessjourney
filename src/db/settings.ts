import { useLiveQuery } from 'dexie-react-hooks';
import { db } from './schema';
import { DEFAULT_AI, DEFAULT_PROFILE, type AiSettings, type Profile } from '../domain/types';

export async function getProfile(): Promise<Profile> { return { ...DEFAULT_PROFILE, ...((await db.settings.get('profile'))?.value as Partial<Profile> | undefined) }; }
export async function saveProfile(p: Profile) { await db.settings.put({ key: 'profile', value: p }); }
export async function getAi(): Promise<AiSettings> { return { ...DEFAULT_AI, ...((await db.settings.get('ai'))?.value as Partial<AiSettings> | undefined) }; }
export async function saveAi(a: AiSettings) { await db.settings.put({ key: 'ai', value: a }); }
export async function getSetting<T>(k: string) { return (await db.settings.get(k))?.value as T | undefined; }
export async function setSetting(k: string, v: unknown) { await db.settings.put({ key: k, value: v }); }

export function useProfile(): Profile | undefined { return useLiveQuery(getProfile, []); }
export function useAi(): AiSettings | undefined { return useLiveQuery(getAi, []); }
