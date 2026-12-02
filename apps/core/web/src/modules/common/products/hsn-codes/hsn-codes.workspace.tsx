import { useEffect, useMemo, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle
} from "@cxapp/ui/components/alert-dialog";
import { Button } from "@cxapp/ui/components/button";
import { WorkspaceFilters } from "@cxapp/ui/workspace/filters";
import { WorkspacePage } from "@cxapp/ui/workspace/page";
import { WorkspacePagination } from "@cxapp/ui/workspace/pagination";
import { buildShowingLabel } from "@cxapp/ui/workspace/utils";
import { cn } from "@cxapp/ui/lib/utils";
import { HsnCodesForm } from "./hsn-codes.form";
import { hsnCodesQueryKey, useHsnCodes } from "./hsn-codes.hooks";
import { HsnCodesList } from "./hsn-codes.list";
import {
  activateHsnCodes,
  createHsnCodes,
  deactivateHsnCodes,
  forceDeleteHsnCodes,
  updateHsnCodes
} from "./hsn-codes.services";
import type { HsnCodesRecord, HsnCodesSavePayload } from "./hsn-codes.types";
type PendingAction = { record: HsnCodesRecord; type: "force-delete" | "restore" | "suspend" };

export function HsnCodesWorkspace() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [page, setPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(100);
  const [editing, setEditing] = useState<HsnCodesRecord | null | undefined>(undefined);
  const [pendingAction, setPendingAction] = useState<PendingAction | null>(null);
  const query = useHsnCodes();
  const saveMutation = useMutation({
    mutationFn: (payload: HsnCodesSavePayload) =>
      editing ? updateHsnCodes(editing.id, payload) : createHsnCodes(payload),
    onError: showError("Unable to save HSN code / SAC code"),
    onSuccess: async (record) => {
      await queryClient.invalidateQueries({ queryKey: hsnCodesQueryKey });
      toast.success(`HSN code / SAC code ${editing ? "updated" : "created"}`, {
        description: String(record.code)
      });
      setEditing(undefined);
    }
  });
  const lifecycleMutation = useMutation({
    mutationFn: ({ record, type }: PendingAction) =>
      type === "force-delete"
        ? forceDeleteHsnCodes(record.id)
        : type === "restore"
          ? activateHsnCodes(record.id)
          : deactivateHsnCodes(record.id),
    onError: showError("Unable to update HSN code / SAC code"),
    onSuccess: async (record, action) => {
      await queryClient.invalidateQueries({ queryKey: hsnCodesQueryKey });
      toast.success(
        action.type === "force-delete"
          ? "HSN code / SAC code force deleted"
          : action.type === "restore"
            ? "HSN code / SAC code restored"
            : "HSN code / SAC code suspended",
        { description: String(record.code) }
      );
      setPendingAction(null);
    }
  });
  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return (query.data ?? []).filter(
      (record) =>
        (status === "all" || (status === "active" ? record.isActive : !record.isActive)) &&
        (!term ||
          String(record.code).toLowerCase().includes(term) ||
          String(record.description).toLowerCase().includes(term))
    );
  }, [query.data, search, status]);
  const totalPages = Math.max(1, Math.ceil(filtered.length / rowsPerPage));
  const currentPage = Math.min(page, totalPages);
  const records = filtered.slice((currentPage - 1) * rowsPerPage, currentPage * rowsPerPage);
  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);
  return (
    <WorkspacePage
      actions={
        <div className="flex items-center gap-2">
          <Button
            className="h-9 rounded-md"
            disabled={query.isFetching}
            onClick={() => void query.refetch()}
            type="button"
            variant="outline"
          >
            <RefreshCw className={cn("size-4", query.isFetching && "animate-spin")} />
            Refresh
          </Button>
          <Button className="h-9 rounded-md" onClick={() => setEditing(null)} type="button">
            <Plus className="size-4" />
            New HSN code / SAC code
          </Button>
        </div>
      }
      description="Manage HSN and SAC codes for the current tenant database."
      technicalName="page.common.products.hsn-codes.list"
      title="HSN code / SAC code"
    >
      <WorkspaceFilters
        filterOptions={[
          { id: "all", label: "All records" },
          { id: "active", label: "Active" },
          { id: "inactive", label: "Inactive" }
        ]}
        filterValue={status}
        onFilterValueChange={(value) => {
          setStatus(value);
          setPage(1);
        }}
        onSearchValueChange={(value) => {
          setSearch(value);
          setPage(1);
        }}
        searchPlaceholder="Search HSN code / SAC code"
        searchValue={search}
      />
      <HsnCodesList
        loading={query.isFetching && !query.data}
        onEdit={setEditing}
        onForceDelete={(record) => setPendingAction({ record, type: "force-delete" })}
        onRestore={(record) => setPendingAction({ record, type: "restore" })}
        onSuspend={(record) => setPendingAction({ record, type: "suspend" })}
        records={records}
      />
      <WorkspacePagination
        page={currentPage}
        rowsPerPage={rowsPerPage}
        showingLabel={buildShowingLabel(currentPage, rowsPerPage, filtered.length)}
        singularLabel="HSN code / SAC code"
        totalCount={filtered.length}
        totalPages={totalPages}
        onNextPage={() => setPage((value) => Math.min(totalPages, value + 1))}
        onPageChange={setPage}
        onPreviousPage={() => setPage((value) => Math.max(1, value - 1))}
        onRowsPerPageChange={(value) => {
          setRowsPerPage(value);
          setPage(1);
        }}
      />
      <HsnCodesForm
        {...(saveMutation.error instanceof Error ? { error: saveMutation.error.message } : {})}
        loading={saveMutation.isPending}
        onCancel={() => setEditing(undefined)}
        onSubmit={(payload) => saveMutation.mutate(payload)}
        open={editing !== undefined}
        record={editing ?? null}
      />
      <HsnCodesActionDialog
        action={pendingAction}
        loading={lifecycleMutation.isPending}
        onCancel={() => setPendingAction(null)}
        onConfirm={() => pendingAction && lifecycleMutation.mutate(pendingAction)}
      />
    </WorkspacePage>
  );
}
function HsnCodesActionDialog({
  action,
  loading,
  onCancel,
  onConfirm
}: {
  action: PendingAction | null;
  loading: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const destructive = action?.type === "force-delete";
  const verb = action?.type === "restore" ? "Restore" : destructive ? "Force delete" : "Suspend";
  return (
    <AlertDialog open={action !== null} onOpenChange={(open) => !open && onCancel()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{verb} HSN code / SAC code?</AlertDialogTitle>
          <AlertDialogDescription>
            {destructive
              ? `${String(action?.record.code ?? "This record")} will be permanently removed.`
              : `${String(action?.record.code ?? "This record")} will be marked ${action?.type === "restore" ? "active" : "inactive"}.`}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={loading}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            className={
              destructive
                ? "bg-destructive text-destructive-foreground hover:bg-destructive/90"
                : undefined
            }
            disabled={loading}
            onClick={onConfirm}
          >
            {verb}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
function showError(title: string) {
  return (error: unknown) =>
    toast.error(title, {
      description: error instanceof Error ? error.message : "Please try again."
    });
}
