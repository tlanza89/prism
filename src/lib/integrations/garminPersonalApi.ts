import { eq } from 'drizzle-orm';
import { db } from '@/lib/db/client';
import { apiCredentials } from '@/lib/db/schema';
import { decrypt, encrypt, EncryptionKeyError } from '@/lib/utils/crypto';

const BASE_URL = 'https://personal.connectapi.garmin.com';
const TOKEN_PATH = '/personalapitoken-service/personal-api/personal-api-key/token';
const CREDENTIAL_SERVICE = 'garmin-personal';
const REQUEST_TIMEOUT_MS = 15_000;
const TOKEN_REFRESH_THRESHOLD_MS = 60 * 60 * 1000;

export type GarminPersonalApiErrorCode =
  | 'invalid_key'
  | 'token_rejected'
  | 'access_denied'
  | 'rate_limited'
  | 'unavailable'
  | 'invalid_response'
  | 'credentials_unreadable';

export class GarminPersonalApiError extends Error {
  constructor(readonly code: GarminPersonalApiErrorCode) {
    super(code);
    this.name = 'GarminPersonalApiError';
  }
}

export interface GarminDailySteps {
  connected: boolean;
  date: string;
  steps: number | null;
}

interface AccessToken {
  value: string;
  expiresAt: Date;
}

interface StoredCredentials {
  id: string;
  apiKey: string;
  accessToken: string | null;
  expiresAt: Date | null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/** Parse Garmin's daily-steps response without treating an absent row as zero. */
export function parseDailySteps(payload: unknown, date: string): number | null {
  const rows = Array.isArray(payload)
    ? payload
    : isRecord(payload) && Array.isArray(payload.data)
      ? payload.data
      : isRecord(payload)
        ? [payload]
        : [];
  const datedRow = rows.find(
    (row) => isRecord(row) && (row.calendarDate === date || row.date === date),
  );
  const row = datedRow ?? (rows.length === 1 ? rows[0] : undefined);
  if (row === undefined) return null;
  if (!isRecord(row)) throw new GarminPersonalApiError('invalid_response');

  const rawSteps = row.totalSteps ?? row.steps;
  const steps =
    typeof rawSteps === 'number'
      ? rawSteps
      : typeof rawSteps === 'string' && rawSteps.trim() !== ''
        ? Number(rawSteps)
        : NaN;
  if (!Number.isFinite(steps) || steps < 0) {
    throw new GarminPersonalApiError('invalid_response');
  }
  return Math.floor(steps);
}

function tokenExpiry(token: string): Date {
  try {
    const encodedPayload = token.split('.')[1];
    if (!encodedPayload) throw new Error('Missing JWT payload');
    const payload = JSON.parse(Buffer.from(encodedPayload, 'base64url').toString('utf8')) as {
      exp?: unknown;
    };
    if (typeof payload.exp !== 'number' || !Number.isFinite(payload.exp)) {
      throw new Error('Missing JWT expiry');
    }
    return new Date(payload.exp * 1000);
  } catch {
    throw new GarminPersonalApiError('invalid_response');
  }
}

function responseError(status: number, request: 'token' | 'steps'): GarminPersonalApiError {
  if (status === 429) return new GarminPersonalApiError('rate_limited');
  if (request === 'token' && (status === 401 || status === 403)) {
    return new GarminPersonalApiError('invalid_key');
  }
  if (request === 'steps' && status === 401) {
    return new GarminPersonalApiError('token_rejected');
  }
  if (request === 'steps' && status === 403) {
    return new GarminPersonalApiError('access_denied');
  }
  return new GarminPersonalApiError('unavailable');
}

export async function requestGarminAccessToken(apiKey: string): Promise<AccessToken> {
  let response: Response;
  try {
    response = await fetch(`${BASE_URL}${TOKEN_PATH}`, {
      method: 'POST',
      headers: {
        Accept: '*/*',
        Authorization: `ApiKey ${apiKey}`,
      },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      cache: 'no-store',
    });
  } catch {
    throw new GarminPersonalApiError('unavailable');
  }
  if (!response.ok) throw responseError(response.status, 'token');

  let token: string;
  try {
    token = (await response.text()).trim();
  } catch {
    throw new GarminPersonalApiError('invalid_response');
  }
  if (!token) throw new GarminPersonalApiError('invalid_response');
  return { value: token, expiresAt: tokenExpiry(token) };
}

export async function requestGarminDailySteps(
  token: string,
  date: string,
): Promise<number | null> {
  let response: Response;
  try {
    response = await fetch(
      `${BASE_URL}/usersummary-service/stats/steps/daily/${date}/${date}`,
      {
        method: 'GET',
        headers: {
          Accept: 'application/json',
          Authorization: `Bearer ${token}`,
        },
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        cache: 'no-store',
      },
    );
  } catch {
    throw new GarminPersonalApiError('unavailable');
  }
  if (!response.ok) throw responseError(response.status, 'steps');

  let payload: unknown;
  try {
    const text = await response.text();
    payload = text ? JSON.parse(text) : null;
  } catch {
    throw new GarminPersonalApiError('invalid_response');
  }
  return parseDailySteps(payload, date);
}

function readStoredCredentials(value: string, id: string, expiresAt: Date | null): StoredCredentials {
  try {
    const parsed: unknown = JSON.parse(value);
    if (!isRecord(parsed) || typeof parsed.apiKey !== 'string') {
      throw new Error('Invalid stored credentials');
    }
    return {
      id,
      apiKey: decrypt(parsed.apiKey),
      accessToken: typeof parsed.accessToken === 'string' ? decrypt(parsed.accessToken) : null,
      expiresAt,
    };
  } catch (error) {
    if (error instanceof EncryptionKeyError) throw error;
    throw new GarminPersonalApiError('credentials_unreadable');
  }
}

async function getStoredCredentials(): Promise<StoredCredentials | null> {
  const row = await db.query.apiCredentials.findFirst({
    where: (credentials, { eq: equals }) => equals(credentials.service, CREDENTIAL_SERVICE),
  });
  if (!row) return null;
  return readStoredCredentials(row.encryptedCredentials, row.id, row.expiresAt);
}

async function saveCredentials(apiKey: string, token: AccessToken): Promise<void> {
  const encryptedCredentials = JSON.stringify({
    apiKey: encrypt(apiKey),
    accessToken: encrypt(token.value),
  });
  const existing = await db.query.apiCredentials.findFirst({
    where: (credentials, { eq: equals }) => equals(credentials.service, CREDENTIAL_SERVICE),
  });
  const values = {
    encryptedCredentials,
    expiresAt: token.expiresAt,
    updatedAt: new Date(),
  };
  if (existing) {
    await db.update(apiCredentials).set(values).where(eq(apiCredentials.id, existing.id));
  } else {
    await db.insert(apiCredentials).values({
      service: CREDENTIAL_SERVICE,
      ...values,
    });
  }
}

export async function connectGarminPersonalApi(apiKey: string, date: string): Promise<void> {
  const token = await requestGarminAccessToken(apiKey);
  await requestGarminDailySteps(token.value, date);
  await saveCredentials(apiKey, token);
}

export async function getGarminDailySteps(date: string): Promise<GarminDailySteps> {
  const credentials = await getStoredCredentials();
  if (!credentials) return { connected: false, date, steps: null };

  let token: AccessToken;
  if (
    credentials.accessToken &&
    credentials.expiresAt &&
    credentials.expiresAt.getTime() - Date.now() > TOKEN_REFRESH_THRESHOLD_MS
  ) {
    token = { value: credentials.accessToken, expiresAt: credentials.expiresAt };
  } else {
    token = await requestGarminAccessToken(credentials.apiKey);
    await saveCredentials(credentials.apiKey, token);
  }

  let steps: number | null;
  try {
    steps = await requestGarminDailySteps(token.value, date);
  } catch (error) {
    if (!(error instanceof GarminPersonalApiError) || error.code !== 'token_rejected') throw error;
    token = await requestGarminAccessToken(credentials.apiKey);
    await saveCredentials(credentials.apiKey, token);
    steps = await requestGarminDailySteps(token.value, date);
  }
  return { connected: true, date, steps };
}

export async function disconnectGarminPersonalApi(): Promise<void> {
  await db.delete(apiCredentials).where(eq(apiCredentials.service, CREDENTIAL_SERVICE));
}
