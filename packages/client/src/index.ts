import { ProjectTableQuery } from "./data-query.js";

export interface ProjectAuthUser {
  id: string;
  email: string;
  role: "authenticated";
  metadata: Record<string, unknown>;
  emailVerified: boolean;
  disabled: boolean;
  createdAt: string;
}

export interface ProjectAuthSession {
  accessToken: string;
  tokenType: "Bearer";
  expiresIn: number;
  refreshToken: string;
  user: ProjectAuthUser;
}

interface ApiEnvelope<T> {
  success: boolean;
  data: T;
  message?: string;
}

export interface ProjectAuthOptions {
  apiBaseUrl: string;
  projectId: string;
  anonKey: string;
  fetch?: typeof globalThis.fetch;
  refreshBeforeExpirySeconds?: number;
}

export type ProjectAuthSignupResult =
  | { confirmationRequired: true; user: ProjectAuthUser }
  | ({ confirmationRequired: false } & ProjectAuthSession);

export class ProjectAuthClientError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "ProjectAuthClientError";
  }
}

export class ProjectAuthClient {
  private readonly projectBaseUrl: string;
  private readonly authUrl: string;
  private readonly fetcher: typeof globalThis.fetch;
  private readonly refreshBeforeExpiryMs: number;
  private accessToken: string | null = null;
  private refreshToken: string | null = null;
  private accessTokenExpiresAt = 0;
  private sessionGeneration = 0;
  private sessionLineage = 0;
  private refreshInFlight: Promise<ProjectAuthSession> | null = null;

  constructor(options: ProjectAuthOptions) {
    this.projectBaseUrl = `${options.apiBaseUrl.replace(/\/+$/, "")}/client/${encodeURIComponent(options.projectId)}`;
    this.authUrl = `${this.projectBaseUrl}/auth`;
    this.anonKey = options.anonKey;
    this.fetcher = options.fetch ?? globalThis.fetch.bind(globalThis);
    this.refreshBeforeExpiryMs =
      (options.refreshBeforeExpirySeconds ?? 60) * 1000;
  }

  private readonly anonKey: string;

  get isAuthenticated() {
    return this.accessToken !== null && this.refreshToken !== null;
  }

  async signIn(email: string, password: string): Promise<ProjectAuthSession> {
    this.clearSession();
    const session = await this.post<ProjectAuthSession>("signin", {
      email,
      password,
    });
    this.saveSession(session);
    return session;
  }

  async signUp(
    email: string,
    password: string,
  ): Promise<ProjectAuthSignupResult> {
    this.clearSession();
    const result = await this.post<ProjectAuthSignupResult>("signup", {
      email,
      password,
    });
    if ("accessToken" in result) this.saveSession(result);
    return result;
  }

  async request<T>(path: string, init: RequestInit = {}): Promise<T> {
    return this.readData<T>(await this.requestResponse(path, init));
  }

  async requestBlob(path: string, init: RequestInit = {}): Promise<Blob> {
    const response = await this.requestResponse(path, init);
    if (!response.ok) {
      await this.readData<never>(response);
      throw new ProjectAuthClientError(
        `BaaS API request failed (${response.status})`,
        response.status,
      );
    }
    return response.blob();
  }

  from<T = Record<string, unknown>>(tableName: string) {
    return new ProjectTableQuery<T>(this, tableName);
  }

  private async requestResponse(path: string, init: RequestInit) {
    await this.refreshIfExpiring();
    const attemptedToken = this.accessToken;
    const attemptedLineage = this.sessionLineage;
    const response = await this.sendRequest(path, init, attemptedToken);
    if (response.status !== 401 || !attemptedToken) {
      return response;
    }
    if (attemptedLineage !== this.sessionLineage) {
      return response;
    }

    await this.refreshAfterUnauthorized(attemptedToken);
    return this.sendRequest(path, init, this.accessToken);
  }

  async logout(): Promise<void> {
    const refreshToken = this.refreshToken;
    try {
      if (refreshToken) {
        await this.post<unknown>("logout", { refreshToken });
      }
    } finally {
      this.clearSession();
    }
  }

  private async refreshIfExpiring() {
    if (
      this.accessToken &&
      this.refreshToken &&
      this.accessTokenExpiresAt - Date.now() <= this.refreshBeforeExpiryMs
    ) {
      await this.refreshAfterUnauthorized(this.accessToken);
    }
  }

  private async refreshAfterUnauthorized(failedAccessToken: string) {
    if (this.accessToken && this.accessToken !== failedAccessToken) return;
    if (!this.refreshToken) {
      this.clearSession();
      throw new ProjectAuthClientError("Project session has expired", 401);
    }
    await this.refresh();
  }

  private refresh(): Promise<ProjectAuthSession> {
    if (this.refreshInFlight) return this.refreshInFlight;
    const token = this.refreshToken;
    if (!token) {
      this.clearSession();
      return Promise.reject(
        new ProjectAuthClientError("Project session has expired", 401),
      );
    }
    const generation = this.sessionGeneration;

    const pending = this.post<ProjectAuthSession>("refresh", {
      refreshToken: token,
    })
      .then((session) => {
        if (this.sessionGeneration === generation) this.saveSession(session);
        return session;
      })
      .catch((error: unknown) => {
        if (this.sessionGeneration === generation) this.clearSession();
        throw error;
      })
      .finally(() => {
        if (this.refreshInFlight === pending) this.refreshInFlight = null;
      });
    this.refreshInFlight = pending;
    return pending;
  }

  private async post<T>(action: string, body: unknown): Promise<T> {
    const response = await this.fetcher(`${this.authUrl}/${action}`, {
      method: "POST",
      headers: this.headers({ "Content-Type": "application/json" }),
      body: JSON.stringify(body),
    });
    return this.readData<T>(response);
  }

  private sendRequest(
    path: string,
    init: RequestInit,
    accessToken: string | null,
  ) {
    const headers = new Headers(init.headers);
    headers.set("x-api-key", this.anonKey);
    if (accessToken) headers.set("Authorization", `Bearer ${accessToken}`);
    return this.fetcher(
      `${this.projectBaseUrl}${path.startsWith("/") ? path : `/${path}`}`,
      { ...init, headers },
    );
  }

  private headers(extra: HeadersInit = {}) {
    return new Headers({
      "x-api-key": this.anonKey,
      ...Object.fromEntries(new Headers(extra).entries()),
    });
  }

  private async readData<T>(response: Response): Promise<T> {
    let envelope: ApiEnvelope<T> | { message?: string };
    try {
      envelope = (await response.json()) as
        ApiEnvelope<T> | { message?: string };
    } catch {
      throw new ProjectAuthClientError(
        `BaaS API returned an invalid response (${response.status})`,
        response.status,
      );
    }

    if (!response.ok) {
      throw new ProjectAuthClientError(
        envelope.message ?? `BaaS API request failed (${response.status})`,
        response.status,
      );
    }
    if (!("data" in envelope)) {
      throw new ProjectAuthClientError(
        "BaaS API returned an invalid success response",
        response.status,
      );
    }
    return envelope.data;
  }

  private saveSession(session: ProjectAuthSession) {
    this.sessionGeneration += 1;
    this.accessToken = session.accessToken;
    this.refreshToken = session.refreshToken;
    this.accessTokenExpiresAt = Date.now() + session.expiresIn * 1000;
  }

  private clearSession() {
    this.sessionGeneration += 1;
    this.sessionLineage += 1;
    this.accessToken = null;
    this.refreshToken = null;
    this.accessTokenExpiresAt = 0;
  }
}

export function createProjectAuthClient(options: ProjectAuthOptions) {
  return new ProjectAuthClient(options);
}

export {
  ProjectTableQuery,
  type ProjectDataFilter,
  type ProjectDataFilterOperator,
  type ProjectDataFilterValue,
  type ProjectDataPagination,
  type ProjectDataResult,
} from "./data-query.js";
export {
  createStorageClient,
  ProjectStorageBucket,
  ProjectStorageClient,
  type ProjectStorageFile,
  type ProjectStorageFilePage,
  type ProjectStorageListOptions,
  type ProjectStorageOptions,
} from "./storage-client.js";
