import { clearVariant } from "./variants/clear/tokens.ts";
import { compactVariant } from "./variants/compact/tokens.ts";
import { defaultVariant } from "./variants/default/tokens.ts";
import {
  blueVariant,
  graphiteVariant,
  greenVariant,
  neutralVariant,
  orangeVariant,
  purpleVariant,
  shadcnVariant,
  silverVariant
} from "./variants/palette/tokens.ts";
import type { DesignSystemVariant, DesignSystemVariantId } from "./types.ts";

export type { DesignSystemVariant, DesignSystemVariantId };
export * from "./component-defaults.ts";

export const DESIGN_SYSTEM_NAME = "cxapp";
export const DESIGN_SYSTEM_MARKER = "data-design-system";
export const DESIGN_SYSTEM_VARIANT_MARKER = "data-design-variant";
export const DESIGN_SYSTEM_DEFAULT_STORAGE_KEY = "cxapp.design-system.default-variant";

export const designSystemVariants = [
  silverVariant,
  defaultVariant,
  compactVariant,
  clearVariant,
  shadcnVariant,
  neutralVariant,
  orangeVariant,
  greenVariant,
  blueVariant,
  purpleVariant,
  graphiteVariant
] satisfies DesignSystemVariant[];

export const defaultDesignSystemVariantId: DesignSystemVariantId = silverVariant.id;

export function getDesignSystemVariant(id: string | null | undefined): DesignSystemVariant {
  return designSystemVariants.find((variant) => variant.id === id) ?? silverVariant;
}

export function isDesignSystemVariantId(id: string): id is DesignSystemVariantId {
  return designSystemVariants.some((variant) => variant.id === id);
}

export function createDesignSystemInitScript(): string {
  const validIds = JSON.stringify(designSystemVariants.map(({ id }) => id));
  return `(() => {
    const root = document.documentElement;
    let variant = ${JSON.stringify(defaultDesignSystemVariantId)};
    try {
      const saved = localStorage.getItem(${JSON.stringify(DESIGN_SYSTEM_DEFAULT_STORAGE_KEY)});
      if (${validIds}.includes(saved)) variant = saved;
    } catch {}
    root.setAttribute(${JSON.stringify(DESIGN_SYSTEM_MARKER)}, ${JSON.stringify(DESIGN_SYSTEM_NAME)});
    root.setAttribute(${JSON.stringify(DESIGN_SYSTEM_VARIANT_MARKER)}, variant);
  })();`;
}
