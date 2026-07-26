export type CurrentUser = {
  name: string;
  email: string;
  role: string;
};

type CognitoConfig = {
  region: string;
  userPoolId: string;
  clientId: string;
  domain: string;
  redirectUri: string;
  logoutUri: string;
};

type TokenResponse = {
  access_token: string;
  id_token: string;
  expires_in: number;
  token_type: string;
};

type IdTokenPayload = {
  name?: string;
  given_name?: string;
  email?: string;
  exp?: number;
  "cognito:groups"?: string[];
  "custom:role"?: string;
};

const ACCESS_TOKEN_KEY = "agripilot_access_token";
const ID_TOKEN_KEY = "agripilot_id_token";
const PKCE_VERIFIER_KEY = "agripilot_pkce_verifier";
const LOGIN_STATE_KEY = "agripilot_login_state";

function getConfig(): CognitoConfig {
  return {
    region: import.meta.env.VITE_AWS_REGION,
    userPoolId: import.meta.env.VITE_COGNITO_USER_POOL_ID,
    clientId: import.meta.env.VITE_COGNITO_CLIENT_ID,
    domain: import.meta.env.VITE_COGNITO_DOMAIN,
    redirectUri: import.meta.env.VITE_COGNITO_REDIRECT_URI,
    logoutUri: import.meta.env.VITE_COGNITO_LOGOUT_URI,
  };
}

function requireConfig(): CognitoConfig {
  const config = getConfig();
  const missingValues = Object.entries(config)
    .filter(([, value]) => !value)
    .map(([key]) => key);

  if (missingValues.length > 0) {
    throw new Error(`Missing Cognito config: ${missingValues.join(", ")}`);
  }

  return config;
}

function getCognitoBaseUrl(domain: string): string {
  if (domain.startsWith("https://")) {
    return domain.replace(/\/$/, "");
  }

  return `https://${domain}`.replace(/\/$/, "");
}

function base64UrlEncode(input: ArrayBuffer | Uint8Array): string {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  const binary = String.fromCharCode(...bytes);

  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function createPkceChallenge(): Promise<string> {
  const randomBytes = crypto.getRandomValues(new Uint8Array(32));
  const verifier = base64UrlEncode(randomBytes);
  const challengeBytes = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(verifier),
  );

  sessionStorage.setItem(PKCE_VERIFIER_KEY, verifier);

  return base64UrlEncode(challengeBytes);
}

function decodeIdToken(idToken: string): IdTokenPayload {
  const payload = idToken.split(".")[1];
  const json = atob(payload.replace(/-/g, "+").replace(/_/g, "/"));

  return JSON.parse(json) as IdTokenPayload;
}

function isExpired(payload: IdTokenPayload): boolean {
  if (!payload.exp) {
    return true;
  }

  return Date.now() >= payload.exp * 1000;
}

export function getCurrentUser(): CurrentUser | null {
  const idToken = localStorage.getItem(ID_TOKEN_KEY);

  if (!idToken) {
    return null;
  }

  const payload = decodeIdToken(idToken);

  if (isExpired(payload)) {
    clearLocalSession();
    return null;
  }

  return {
    name: payload.name || payload.given_name || payload.email || "User",
    email: payload.email || "Email not available",
    role:
      payload["custom:role"] ||
      payload["cognito:groups"]?.join(", ") ||
      "User",
  };
}

export async function loginWithGoogle(): Promise<void> {
  const config = requireConfig();
  const state = crypto.randomUUID();
  const codeChallenge = await createPkceChallenge();
  const params = new URLSearchParams({
    client_id: config.clientId,
    response_type: "code",
    scope: "openid email profile",
    redirect_uri: config.redirectUri,
    identity_provider: "Google",
    state,
    code_challenge: codeChallenge,
    code_challenge_method: "S256",
  });

  sessionStorage.setItem(LOGIN_STATE_KEY, state);
  window.location.assign(
    `${getCognitoBaseUrl(config.domain)}/oauth2/authorize?${params.toString()}`,
  );
}

export async function handleAuthRedirect(): Promise<CurrentUser | null> {
  const params = new URLSearchParams(window.location.search);
  const code = params.get("code");
  const state = params.get("state");

  if (!code) {
    return getCurrentUser();
  }

  const savedState = sessionStorage.getItem(LOGIN_STATE_KEY);

  if (!state || state !== savedState) {
    clearLocalSession();
    throw new Error("Login state did not match. Please try again.");
  }

  const tokens = await exchangeCodeForTokens(code);

  localStorage.setItem(ACCESS_TOKEN_KEY, tokens.access_token);
  localStorage.setItem(ID_TOKEN_KEY, tokens.id_token);
  sessionStorage.removeItem(PKCE_VERIFIER_KEY);
  sessionStorage.removeItem(LOGIN_STATE_KEY);
  window.history.replaceState(null, "", window.location.pathname);

  return getCurrentUser();
}

export function logout(): void {
  const config = requireConfig();
  const params = new URLSearchParams({
    client_id: config.clientId,
    logout_uri: config.logoutUri,
  });

  clearLocalSession();
  window.location.assign(
    `${getCognitoBaseUrl(config.domain)}/logout?${params.toString()}`,
  );
}

function clearLocalSession(): void {
  localStorage.removeItem(ACCESS_TOKEN_KEY);
  localStorage.removeItem(ID_TOKEN_KEY);
}

async function exchangeCodeForTokens(code: string): Promise<TokenResponse> {
  const config = requireConfig();
  const verifier = sessionStorage.getItem(PKCE_VERIFIER_KEY);

  if (!verifier) {
    throw new Error("Missing login verifier. Please start login again.");
  }

  const body = new URLSearchParams({
    grant_type: "authorization_code",
    client_id: config.clientId,
    code,
    redirect_uri: config.redirectUri,
    code_verifier: verifier,
  });

  const response = await fetch(`${getCognitoBaseUrl(config.domain)}/oauth2/token`, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body,
  });

  if (!response.ok) {
    throw new Error("Could not complete login with Cognito.");
  }

  return response.json() as Promise<TokenResponse>;
}
