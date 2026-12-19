export type ProjectDataFilterOperator =
  "eq" | "neq" | "gt" | "gte" | "lt" | "lte" | "like" | "ilike" | "is" | "in";

export type ProjectDataScalar = string | number | boolean | null;

export type ProjectDataFilterValue = ProjectDataScalar | ProjectDataScalar[];

export interface ProjectDataFilter {
  column: string;
  op: ProjectDataFilterOperator;
  value: ProjectDataFilterValue;
}

export interface ProjectDataPagination {
  limit: number;
  offset: number;
  hasMore: boolean;
}

export interface ProjectDataResult<T> {
  data: T[];
  pagination: ProjectDataPagination;
}

export interface ProjectDataRequestClient {
  request<T>(path: string, init?: RequestInit): Promise<T>;
}

export class ProjectTableQuery<T = Record<string, unknown>> {
  private selectedColumns = "*";
  private readonly filters: ProjectDataFilter[] = [];
  private readonly orderBy: string[] = [];
  private pageLimit: number | undefined;
  private pageOffset: number | undefined;

  constructor(
    private readonly client: ProjectDataRequestClient,
    private readonly tableName: string,
  ) {}

  select(columns: string | readonly string[] = "*"): this {
    this.selectedColumns =
      typeof columns === "string" ? columns : columns.join(",");
    return this;
  }

  eq(column: string, value: ProjectDataScalar): this {
    return this.addFilter(column, "eq", value);
  }

  neq(column: string, value: ProjectDataScalar): this {
    return this.addFilter(column, "neq", value);
  }

  gt(column: string, value: string | number): this {
    return this.addFilter(column, "gt", value);
  }

  gte(column: string, value: string | number): this {
    return this.addFilter(column, "gte", value);
  }

  lt(column: string, value: string | number): this {
    return this.addFilter(column, "lt", value);
  }

  lte(column: string, value: string | number): this {
    return this.addFilter(column, "lte", value);
  }

  like(column: string, pattern: string): this {
    return this.addFilter(column, "like", pattern);
  }

  ilike(column: string, pattern: string): this {
    return this.addFilter(column, "ilike", pattern);
  }

  is(column: string, value: null | boolean): this {
    return this.addFilter(column, "is", value);
  }

  in(
    column: string,
    values: readonly (string | number | boolean | null)[],
  ): this {
    return this.addFilter(column, "in", [...values]);
  }

  order(column: string, options: { ascending?: boolean } = {}): this {
    this.orderBy.push(
      `${column}.${options.ascending === false ? "desc" : "asc"}`,
    );
    return this;
  }

  limit(value: number): this {
    this.pageLimit = value;
    return this;
  }

  offset(value: number): this {
    this.pageOffset = value;
    return this;
  }

  execute(): Promise<ProjectDataResult<T>> {
    const params = new URLSearchParams({ select: this.selectedColumns });
    if (this.filters.length > 0) {
      params.set("filters", JSON.stringify(this.filters));
    }
    if (this.orderBy.length > 0) {
      params.set("order", this.orderBy.join(","));
    }
    if (this.pageLimit !== undefined) {
      params.set("limit", String(this.pageLimit));
    }
    if (this.pageOffset !== undefined) {
      params.set("offset", String(this.pageOffset));
    }
    return this.client.request(
      `/data/${encodeURIComponent(this.tableName)}?${params}`,
    );
  }

  private addFilter(
    column: string,
    op: ProjectDataFilterOperator,
    value: ProjectDataFilterValue,
  ): this {
    this.filters.push({ column, op, value });
    return this;
  }
}
