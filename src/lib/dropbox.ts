const DROPBOX_API_BASE = 'https://api.dropboxapi.com';
const DROPBOX_CONTENT_API_BASE = 'https://content.dropboxapi.com';
const DROPBOX_AUTHORIZE_URL = 'https://www.dropbox.com/oauth2/authorize';
const DROPBOX_REDIRECT_KEY = 'dropbox-pkce-verifier';
const DROPBOX_STATE_KEY = 'dropbox-oauth-state';
const DROPBOX_SESSION_KEY = 'dropbox-session-v1';
const DROPBOX_SCOPES = ['files.content.read', 'files.content.write'];

export interface DropboxSession {
  accessToken: string;
  expiresAt: number;
}

export interface DropboxAuthResult {
  status: 'idle' | 'connected' | 'error';
  message?: string;
}

interface DropboxTokenResponse {
  access_token: string;
  expires_in: number;
  token_type: string;
  scope?: string;
}

function getDropboxAppKey(): string {
  return import.meta.env.VITE_DROPBOX_APP_KEY?.trim() ?? '';
}

export function isDropboxConfigured(): boolean {
  return getDropboxAppKey().length > 0;
}

export function getDropboxSession(): DropboxSession | null {
  const saved = localStorage.getItem(DROPBOX_SESSION_KEY);

  if (!saved) {
    return null;
  }

  try {
    const parsed = JSON.parse(saved) as DropboxSession;

    if (!parsed.accessToken || !parsed.expiresAt || parsed.expiresAt <= Date.now()) {
      clearDropboxSession();
      return null;
    }

    return parsed;
  } catch {
    clearDropboxSession();
    return null;
  }
}

export function clearDropboxSession() {
  localStorage.removeItem(DROPBOX_SESSION_KEY);
}

export async function startDropboxAuth() {
  const appKey = getDropboxAppKey();

  if (!appKey) {
    throw new Error('Dropbox ist noch nicht konfiguriert.');
  }

  const state = createRandomString(24);
  const verifier = createRandomString(64);
  const challenge = await sha256Base64Url(verifier);
  const redirectUri = window.location.origin + window.location.pathname;

  sessionStorage.setItem(DROPBOX_STATE_KEY, state);
  sessionStorage.setItem(DROPBOX_REDIRECT_KEY, verifier);

  const authUrl = new URL(DROPBOX_AUTHORIZE_URL);
  authUrl.searchParams.set('client_id', appKey);
  authUrl.searchParams.set('redirect_uri', redirectUri);
  authUrl.searchParams.set('response_type', 'code');
  authUrl.searchParams.set('token_access_type', 'online');
  authUrl.searchParams.set('code_challenge_method', 'S256');
  authUrl.searchParams.set('code_challenge', challenge);
  authUrl.searchParams.set('state', state);
  authUrl.searchParams.set('scope', DROPBOX_SCOPES.join(' '));

  window.location.assign(authUrl.toString());
}

export async function finishDropboxAuthFromUrl(): Promise<DropboxAuthResult> {
  const url = new URL(window.location.href);
  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');
  const error = url.searchParams.get('error_description') ?? url.searchParams.get('error');

  if (error) {
    cleanupAuthQuery(url);
    return {
      status: 'error',
      message: decodeURIComponent(error),
    };
  }

  if (!code) {
    return { status: 'idle' };
  }

  const expectedState = sessionStorage.getItem(DROPBOX_STATE_KEY);
  const verifier = sessionStorage.getItem(DROPBOX_REDIRECT_KEY);
  const appKey = getDropboxAppKey();

  cleanupAuthQuery(url);

  if (!expectedState || !verifier || !appKey || state !== expectedState) {
    return {
      status: 'error',
      message: 'Dropbox-Anmeldung konnte nicht bestaetigt werden.',
    };
  }

  try {
    const redirectUri = window.location.origin + window.location.pathname;
    const body = new URLSearchParams({
      code,
      grant_type: 'authorization_code',
      client_id: appKey,
      code_verifier: verifier,
      redirect_uri: redirectUri,
    });

    const response = await fetch(`${DROPBOX_API_BASE}/oauth2/token`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body,
    });

    if (!response.ok) {
      throw new Error('Token-Austausch fehlgeschlagen.');
    }

    const token = (await response.json()) as DropboxTokenResponse;
    const session: DropboxSession = {
      accessToken: token.access_token,
      expiresAt: Date.now() + token.expires_in * 1000,
    };

    localStorage.setItem(DROPBOX_SESSION_KEY, JSON.stringify(session));
    sessionStorage.removeItem(DROPBOX_STATE_KEY);
    sessionStorage.removeItem(DROPBOX_REDIRECT_KEY);

    return {
      status: 'connected',
      message: 'Dropbox verbunden.',
    };
  } catch (authError) {
    clearDropboxSession();
    return {
      status: 'error',
      message: authError instanceof Error ? authError.message : 'Dropbox-Anmeldung fehlgeschlagen.',
    };
  }
}

export async function uploadMarkdownFile(
  session: DropboxSession,
  path: string,
  markdown: string,
) {
  const response = await fetch(`${DROPBOX_CONTENT_API_BASE}/2/files/upload`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${session.accessToken}`,
      'Content-Type': 'application/octet-stream',
      'Dropbox-API-Arg': JSON.stringify({
        path,
        mode: 'overwrite',
        autorename: false,
        mute: true,
      }),
    },
    body: markdown,
  });

  if (!response.ok) {
    throw new Error(await describeDropboxError(response, 'Upload zu Dropbox fehlgeschlagen.'));
  }
}

export async function downloadMarkdownFile(
  session: DropboxSession,
  path: string,
): Promise<string> {
  const response = await fetch(`${DROPBOX_CONTENT_API_BASE}/2/files/download`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${session.accessToken}`,
      'Dropbox-API-Arg': JSON.stringify({
        path,
      }),
    },
  });

  if (!response.ok) {
    throw new Error(await describeDropboxError(response, 'Download aus Dropbox fehlgeschlagen.'));
  }

  return response.text();
}

async function describeDropboxError(response: Response, fallbackMessage: string): Promise<string> {
  if (response.status === 401) {
    clearDropboxSession();
    return 'Dropbox-Sitzung ist abgelaufen. Bitte erneut verbinden.';
  }

  try {
    const text = await response.text();

    if (text.includes('not_found')) {
      return 'In Dropbox wurde noch keine nouns.md gefunden.';
    }

    return `${fallbackMessage} (${response.status})`;
  } catch {
    return fallbackMessage;
  }
}

function cleanupAuthQuery(url: URL) {
  url.searchParams.delete('code');
  url.searchParams.delete('state');
  url.searchParams.delete('error');
  url.searchParams.delete('error_description');
  window.history.replaceState({}, document.title, `${url.pathname}${url.search}${url.hash}`);
}

function createRandomString(length: number): string {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-._~';
  const values = crypto.getRandomValues(new Uint8Array(length));
  return Array.from(values, (value) => alphabet[value % alphabet.length]).join('');
}

async function sha256Base64Url(input: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
  const bytes = new Uint8Array(digest);
  const base64 = btoa(String.fromCharCode(...bytes));

  return base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}
