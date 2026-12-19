import type { ProjectAuthClient } from "./index.js";

export interface ProjectStorageFile {
  id: string;
  name: string;
  kind: "file";
  type: string;
  sizeBytes: string;
  uploadedAt: string;
  owner: string;
}

export interface ProjectStorageFilePage {
  items: ProjectStorageFile[];
  nextCursor: string | null;
}

export interface ProjectStorageListOptions {
  cursor?: string;
  limit?: number;
  query?: string;
}

export interface ProjectStorageOptions {
  apiBaseUrl: string;
  auth: Pick<ProjectAuthClient, "request" | "requestBlob">;
}

export class ProjectStorageClient {
  private readonly projectBaseUrl: string;
  private readonly apiBaseUrl: string;

  constructor(private readonly options: ProjectStorageOptions) {
    this.apiBaseUrl = options.apiBaseUrl.replace(/\/+$/, "");
    this.projectBaseUrl = `/storage`;
  }

  from(bucketId: string): ProjectStorageBucket {
    return new ProjectStorageBucket(
      this.options.auth,
      this.projectBaseUrl,
      this.apiBaseUrl,
      bucketId,
    );
  }
}

export class ProjectStorageBucket {
  private readonly bucketPath: string;

  constructor(
    private readonly auth: ProjectStorageOptions["auth"],
    private readonly projectBaseUrl: string,
    private readonly apiBaseUrl: string,
    private readonly bucketId: string,
  ) {
    this.bucketPath = `${projectBaseUrl}/buckets/${encodeURIComponent(bucketId)}`;
  }

  async upload(file: Blob, fileName?: string): Promise<ProjectStorageFile> {
    const form = new FormData();
    const name =
      fileName ??
      ("name" in file && typeof file.name === "string" ? file.name : "upload");
    form.append("file", file, name);
    return this.auth.request<ProjectStorageFile>(`${this.bucketPath}/files`, {
      method: "POST",
      body: form,
    });
  }

  list(
    options: ProjectStorageListOptions = {},
  ): Promise<ProjectStorageFilePage> {
    const params = new URLSearchParams();
    if (options.cursor) params.set("cursor", options.cursor);
    if (options.limit !== undefined) params.set("limit", String(options.limit));
    if (options.query) params.set("q", options.query);
    const suffix = params.size > 0 ? `?${params}` : "";
    return this.auth.request<ProjectStorageFilePage>(
      `${this.bucketPath}/files${suffix}`,
    );
  }

  download(fileId: string): Promise<Blob> {
    return this.auth.requestBlob(
      `${this.bucketPath}/files/${encodeURIComponent(fileId)}/download`,
    );
  }

  remove(fileId: string): Promise<{ message: string }> {
    return this.auth.request<{ message: string }>(
      `${this.bucketPath}/files/${encodeURIComponent(fileId)}`,
      { method: "DELETE" },
    );
  }

  getPublicUrl(fileId: string): string {
    return `${this.apiBaseUrl}/storage/public/${encodeURIComponent(this.bucketId)}/${encodeURIComponent(fileId)}`;
  }
}

export function createStorageClient(options: ProjectStorageOptions) {
  return new ProjectStorageClient(options);
}
