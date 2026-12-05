import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Box } from "@mui/material";
import {
  DatabaseTabs,
  SqlEditorHeader,
  SqlEditorView,
  getDatabaseOverview,
  getDatabaseRelationships,
} from "@/features/database";
import type { SqlEditorData } from "@/features/database/components/sql-editor/types";

interface PageProps {
  params: Promise<{ id: string }>;
}

export const metadata: Metadata = { title: "SQL Editor" };

export default async function SqlEditorPage({ params }: PageProps) {
  const { id } = await params;
  const [database, relationships] = await Promise.all([
    getDatabaseOverview(id),
    getDatabaseRelationships(id).catch(() => null),
  ]);
  if (!database) notFound();

  const columnsByTable = new Map(
    (relationships?.tables ?? []).map((table) => [
      table.name,
      table.columns.map((column) => ({
        name: column.name,
        type: column.type,
      })),
    ]),
  );

  const editorTables = database.tables.map((table) => ({
    name: table.name,
    columns: columnsByTable.get(table.name) ?? [],
  }));

  const editorData: SqlEditorData = {
    schema: "project",
    initialQuery: "SELECT * FROM users LIMIT 50;",
    history: [],
    result: null,
  };

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 4, minWidth: 0 }}>
      <SqlEditorHeader projectId={id} />
      <DatabaseTabs projectId={id} value="sql-editor" />
      <SqlEditorView projectId={id} data={editorData} tables={editorTables} />
    </Box>
  );
}
