"use client";

import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Alert,
  Box,
  Chip,
  FormControl,
  MenuItem,
  Select,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { addDatabaseForeignKey } from "../../table.client-api";
import { getErrorMessage } from "@/lib/get-error-message";
import { DatabaseActionDialog } from "../DatabaseActionDialog";
import type { ErTable } from "../../types";

const IDENT = /^[a-z_][a-z0-9_]{0,62}$/;

const schema = z.object({
  sourceColumn: z
    .string()
    .trim()
    .regex(IDENT, "Use lowercase letters, numbers, and underscores."),
  targetTable: z
    .string()
    .trim()
    .regex(IDENT, "Use lowercase letters, numbers, and underscores."),
  targetColumn: z
    .string()
    .trim()
    .regex(IDENT, "Use lowercase letters, numbers, and underscores."),
  constraintName: z
    .string()
    .trim()
    .optional()
    .refine((v) => !v || IDENT.test(v), {
      message: "Use lowercase letters, numbers, and underscores.",
    }),
  onDelete: z.enum(["NO ACTION", "RESTRICT", "CASCADE", "SET NULL"]),
});

type FormValues = z.infer<typeof schema>;

interface Props {
  open: boolean;
  projectId: string;
  tableName: string;
  availableColumns: string[];
  availableTables?: ErTable[];
  onClose: () => void;
  onCreated: () => void;
}

export function AddRelationshipDialog({
  open,
  projectId,
  tableName,
  availableColumns,
  availableTables = [],
  onClose,
  onCreated,
}: Props) {
  const {
    control,
    register,
    handleSubmit,
    reset,
    setValue,
    setError,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      sourceColumn: "",
      targetTable: "",
      targetColumn: "id",
      constraintName: "",
      onDelete: "NO ACTION",
    },
    mode: "onTouched",
  });

  const sourceColumn = watch("sourceColumn");
  const targetTable = watch("targetTable");
  const targetColumn = watch("targetColumn");

  const currentTableObj = availableTables.find((t) => t.name === tableName);
  const targetTableObj = availableTables.find((t) => t.name === targetTable);
  const targetColumns = targetTableObj?.columns ?? [];

  const sourceColType = currentTableObj?.columns.find(
    (c) => c.name === sourceColumn,
  )?.type;
  const targetColType = targetColumns.find((c) => c.name === targetColumn)?.type;
  const hasTypeMismatch =
    Boolean(sourceColType && targetColType && sourceColType !== targetColType);

  const close = () => {
    if (isSubmitting) return;
    reset();
    onClose();
  };

  const submit = handleSubmit(async (values) => {
    try {
      await addDatabaseForeignKey(projectId, tableName, {
        sourceColumn: values.sourceColumn,
        targetTable: values.targetTable,
        targetColumn: values.targetColumn,
        constraintName: values.constraintName?.trim() || undefined,
        onDelete: values.onDelete,
      });
      reset();
      onCreated();
      onClose();
    } catch (cause) {
      setError("root.server", {
        type: "server",
        message: getErrorMessage(cause, "Could not add this relationship."),
      });
    }
  });

  return (
    <DatabaseActionDialog
      open={open}
      title="Add Relationship"
      description={`Add a foreign key on child table "${tableName}" pointing to a parent table's primary or unique column.`}
      submitLabel="Add Relationship"
      submittingLabel="Adding…"
      saving={isSubmitting}
      maxWidth="sm"
      onClose={close}
      onSubmit={submit}
    >
      <Stack spacing={2.5}>
        {errors.root?.server?.message && (
          <Alert severity="error" role="alert">
            {errors.root.server.message}
          </Alert>
        )}

        {/* Quick modeling guide */}
        <Box
          sx={{
            p: 2,
            borderRadius: "8px",
            bgcolor: "background.elevated",
            border: "1px solid",
            borderColor: "border.default",
          }}
        >
          <Typography sx={{ fontSize: 12, fontWeight: 600, mb: 0.75 }}>
            How cardinality is determined
          </Typography>
          <Stack spacing={0.5} sx={{ fontSize: 11, color: "text.secondary" }}>
            <Typography sx={{ fontSize: "inherit" }}>
              • <strong>1:N (One-to-Many)</strong>: Link a non-unique FK column on
              this child table (e.g. <code>posts.user_id</code> →{" "}
              <code>users.id</code>).
            </Typography>
            <Typography sx={{ fontSize: "inherit" }}>
              • <strong>1:1 (One-to-One)</strong>: Mark the source column as{" "}
              <strong>Unique</strong> first (e.g. <code>profiles.user_id</code>{" "}
              → <code>users.id</code>).
            </Typography>
            <Typography sx={{ fontSize: "inherit" }}>
              • <strong>N:M (Many-to-Many)</strong>: Create a join table (e.g.{" "}
              <code>post_tags</code>) and add two <code>1:N</code> links from it.
            </Typography>
          </Stack>
        </Box>

        {/* Source column */}
        <Controller
          control={control}
          name="sourceColumn"
          render={({ field }) => (
            <FormControl
              fullWidth
              size="small"
              error={Boolean(errors.sourceColumn)}
            >
              <Typography
                variant="caption"
                sx={{ mb: 0.5, fontWeight: 600, color: "text.secondary" }}
              >
                Source column on <code>{tableName}</code> (child FK) *
              </Typography>
              {availableColumns.length > 0 ? (
                <Select {...field} displayEmpty disabled={isSubmitting}>
                  <MenuItem value="" disabled>
                    <em>Select foreign key column (e.g. user_id)</em>
                  </MenuItem>
                  {availableColumns.map((col) => {
                    const colInfo = currentTableObj?.columns.find(
                      (c) => c.name === col,
                    );
                    return (
                      <MenuItem key={col} value={col}>
                        <Stack
                          direction="row"
                          spacing={1}
                          sx={{ alignItems: "center", width: "100%", justifyContent: "space-between" }}
                        >
                          <span>{col}</span>
                          {colInfo && (
                            <Typography
                              component="span"
                              sx={{ fontSize: 11, color: "text.disabled", typography: "code" }}
                            >
                              {colInfo.type}
                              {colInfo.key ? ` · ${colInfo.key.toUpperCase()}` : ""}
                            </Typography>
                          )}
                        </Stack>
                      </MenuItem>
                    );
                  })}
                </Select>
              ) : (
                <TextField
                  {...field}
                  size="small"
                  placeholder="e.g. user_id"
                  error={Boolean(errors.sourceColumn)}
                  disabled={isSubmitting}
                  slotProps={{
                    htmlInput: { autoCapitalize: "none", spellCheck: false },
                  }}
                />
              )}
              {errors.sourceColumn && (
                <Typography variant="caption" color="error" sx={{ mt: 0.5 }}>
                  {errors.sourceColumn.message}
                </Typography>
              )}
            </FormControl>
          )}
        />

        {sourceColumn === "id" && (
          <Alert severity="warning" sx={{ py: 0.5, fontSize: 12 }}>
            Linking <code>{tableName}.id</code> requires every row in{" "}
            <code>{tableName}</code> to match an existing ID in the target table.
            For a standard <strong>1:N</strong> or <strong>1:1</strong> relation,
            create a dedicated column like <code>user_id</code> on the child
            table first.
          </Alert>
        )}

        {/* Target table + column side by side */}
        <Box sx={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 2 }}>
          <Box>
            <Typography
              variant="caption"
              sx={{
                mb: 0.5,
                fontWeight: 600,
                color: "text.secondary",
                display: "block",
              }}
            >
              Target table (parent) *
            </Typography>
            {availableTables.length > 0 ? (
              <Controller
                control={control}
                name="targetTable"
                render={({ field }) => (
                  <FormControl
                    fullWidth
                    size="small"
                    error={Boolean(errors.targetTable)}
                  >
                    <Select
                      {...field}
                      displayEmpty
                      disabled={isSubmitting}
                      onChange={(event) => {
                        const nextTable = event.target.value;
                        field.onChange(nextTable);
                        const nextObj = availableTables.find(
                          (t) => t.name === nextTable,
                        );
                        const pkCol =
                          nextObj?.columns.find((c) => c.key === "pk")?.name ??
                          nextObj?.columns[0]?.name ??
                          "id";
                        setValue("targetColumn", pkCol, {
                          shouldValidate: true,
                        });
                      }}
                    >
                      <MenuItem value="" disabled>
                        <em>Select parent table</em>
                      </MenuItem>
                      {availableTables.map((t) => (
                        <MenuItem key={t.name} value={t.name}>
                          {t.name}
                          {t.name === tableName ? " (self)" : ""}
                        </MenuItem>
                      ))}
                    </Select>
                    {errors.targetTable && (
                      <Typography
                        variant="caption"
                        color="error"
                        sx={{ mt: 0.5 }}
                      >
                        {errors.targetTable.message}
                      </Typography>
                    )}
                  </FormControl>
                )}
              />
            ) : (
              <TextField
                fullWidth
                size="small"
                placeholder="e.g. users"
                error={Boolean(errors.targetTable)}
                helperText={errors.targetTable?.message}
                disabled={isSubmitting}
                slotProps={{
                  htmlInput: { autoCapitalize: "none", spellCheck: false },
                }}
                {...register("targetTable")}
              />
            )}
          </Box>
          <Box>
            <Typography
              variant="caption"
              sx={{
                mb: 0.5,
                fontWeight: 600,
                color: "text.secondary",
                display: "block",
              }}
            >
              Target column (PK / Unique) *
            </Typography>
            {targetColumns.length > 0 ? (
              <Controller
                control={control}
                name="targetColumn"
                render={({ field }) => (
                  <FormControl
                    fullWidth
                    size="small"
                    error={Boolean(errors.targetColumn)}
                  >
                    <Select {...field} displayEmpty disabled={isSubmitting}>
                      {targetColumns.map((col) => (
                        <MenuItem key={col.name} value={col.name}>
                          <Stack
                            direction="row"
                            spacing={1}
                            sx={{ alignItems: "center", width: "100%", justifyContent: "space-between" }}
                          >
                            <span>{col.name}</span>
                            <Typography
                              component="span"
                              sx={{ fontSize: 11, color: "text.disabled", typography: "code" }}
                            >
                              {col.type}
                              {col.key ? ` · ${col.key.toUpperCase()}` : ""}
                            </Typography>
                          </Stack>
                        </MenuItem>
                      ))}
                    </Select>
                    {errors.targetColumn && (
                      <Typography
                        variant="caption"
                        color="error"
                        sx={{ mt: 0.5 }}
                      >
                        {errors.targetColumn.message}
                      </Typography>
                    )}
                  </FormControl>
                )}
              />
            ) : (
              <TextField
                fullWidth
                size="small"
                placeholder="id"
                error={Boolean(errors.targetColumn)}
                helperText={errors.targetColumn?.message}
                disabled={isSubmitting}
                slotProps={{
                  htmlInput: { autoCapitalize: "none", spellCheck: false },
                }}
                {...register("targetColumn")}
              />
            )}
          </Box>
        </Box>

        {hasTypeMismatch && (
          <Alert severity="error" sx={{ py: 0.5, fontSize: 12 }}>
            Type mismatch: <code>{tableName}.{sourceColumn}</code> is{" "}
            <strong>{sourceColType}</strong>, while{" "}
            <code>
              {targetTable}.{targetColumn}
            </code>{" "}
            is <strong>{targetColType}</strong>. Both columns must have the same
            type.
          </Alert>
        )}

        {sourceColumn && targetTable && targetColumn && (
          <Box
            sx={{
              px: 2,
              py: 1.25,
              borderRadius: "8px",
              bgcolor: "background.elevated",
              border: "1px dashed",
              borderColor: "border.default",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              flexWrap: "wrap",
              gap: 1,
            }}
          >
            <Typography sx={{ fontSize: 12, typography: "code" }}>
              {tableName}.{sourceColumn} ──► {targetTable}.{targetColumn}
            </Typography>
            <Chip
              label="Child (many) → Parent (one)"
              size="small"
              variant="outlined"
              sx={{ height: 22, fontSize: 11 }}
            />
          </Box>
        )}

        {/* On Delete action */}
        <Controller
          control={control}
          name="onDelete"
          render={({ field }) => (
            <FormControl fullWidth size="small">
              <Typography
                variant="caption"
                sx={{ mb: 0.5, fontWeight: 600, color: "text.secondary" }}
              >
                On delete
              </Typography>
              <Select {...field} disabled={isSubmitting}>
                <MenuItem value="NO ACTION">
                  NO ACTION (default — raise error)
                </MenuItem>
                <MenuItem value="RESTRICT">
                  RESTRICT (like NO ACTION, checked immediately)
                </MenuItem>
                <MenuItem value="CASCADE">
                  CASCADE (delete child rows automatically)
                </MenuItem>
                <MenuItem value="SET NULL">
                  SET NULL (set FK column to NULL)
                </MenuItem>
              </Select>
            </FormControl>
          )}
        />

        {/* Optional constraint name */}
        <TextField
          fullWidth
          size="small"
          label="Constraint name (optional)"
          placeholder={
            sourceColumn
              ? `fk_${tableName}_${sourceColumn}_…`
              : "Auto-generated if left blank"
          }
          error={Boolean(errors.constraintName)}
          helperText={
            errors.constraintName?.message ?? "Leave blank to auto-generate."
          }
          disabled={isSubmitting}
          slotProps={{
            htmlInput: {
              maxLength: 63,
              autoCapitalize: "none",
              spellCheck: false,
            },
          }}
          {...register("constraintName")}
        />
      </Stack>
    </DatabaseActionDialog>
  );
}
