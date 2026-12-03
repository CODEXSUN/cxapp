import { Save } from "lucide-react";
import { Button } from "@cxapp/ui/components/button";
import { WorkspaceFormField, WorkspaceFormPanel, WorkspaceSelect } from "@cxapp/ui/workspace";
import { WorkspaceSwitchCard } from "@cxapp/ui/workspace/status";
import type { BillingDocumentLayoutSettings, BillingSettings } from "./settings.types";

const layoutKeys: Array<Exclude<keyof BillingDocumentLayoutSettings, "classificationHeading">> = [
  "usePo",
  "useDc",
  "useColour",
  "useSize",
  "useEinvoice",
  "useEway",
  "showDiscount",
  "useWorkOrder"
];

export function SalesSettingsForm({
  loading,
  onChange,
  onSave,
  settings
}: {
  loading: boolean;
  onChange: (settings: BillingSettings) => void;
  onSave: () => void;
  settings: BillingSettings;
}) {
  function patchLayout(key: Exclude<keyof BillingDocumentLayoutSettings, "classificationHeading">, checked: boolean) {
    onChange({
      ...settings,
      layout: {
        ...settings.layout,
        [key]: checked
      }
    });
  }

  return (
    <WorkspaceFormPanel title="Billing settings">
      <div className="space-y-4">
        <WorkspaceFormField label="GST mode">
          <WorkspaceSelect
            value={settings.gstApiMode}
            options={[
              { label: "E-Invoice + E-Way", value: "einvoice_eway" },
              { label: "E-Invoice only", value: "einvoice_only" },
              { label: "E-Way only", value: "eway_only" }
            ]}
            onValueChange={(gstApiMode) =>
              onChange({ ...settings, gstApiMode: gstApiMode as BillingSettings["gstApiMode"] })
            }
          />
        </WorkspaceFormField>
        <div className="space-y-3">
          {layoutKeys.map((key) => (
            <WorkspaceSwitchCard
              checked={settings.layout[key]}
              key={key}
              label={key === "showDiscount" ? "Show discount" : key.replace(/^use/, "")}
              onCheckedChange={(checked) => patchLayout(key, checked)}
            />
          ))}
        </div>
      </div>
      <div className="mt-4 flex justify-end border-t pt-4">
        <Button type="button" disabled={loading} onClick={onSave}>
          <Save className="size-4" />
          Save
        </Button>
      </div>
    </WorkspaceFormPanel>
  );
}
