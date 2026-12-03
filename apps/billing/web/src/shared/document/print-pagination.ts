export type BillingPrintPageItem<T> = {
  item: T;
  index: number;
};

export type BillingPrintParticularLines = {
  primary: string;
  variant: string;
};

const BILLING_PRINT_ITEMS_PER_PAGE = 12;
// Reserve space for totals, terms and signature blocks below the final item table.
const BILLING_PRINT_FINAL_PAGE_ITEMS = 8;
const BILLING_PRINT_EXTENDED_FIRST_PAGE_ITEMS = 15;
const BILLING_PRINT_MINIMUM_CONTINUATION_ITEMS = 4;
const BILLING_PRINT_LINES_PER_ITEM = 3;
const BILLING_PRINT_PARTICULARS_CHARACTERS_PER_LINE = 42;

export function paginateBillingPrintItems<T>(items: readonly T[]) {
  const indexedItems = items.map((item, index) => ({ item, index }));
  const pages: Array<Array<BillingPrintPageItem<T>>> = [];
  let cursor = 0;
  while (indexedItems.length - cursor > BILLING_PRINT_FINAL_PAGE_ITEMS) {
    const capacity = cursor === 0 ? BILLING_PRINT_EXTENDED_FIRST_PAGE_ITEMS : BILLING_PRINT_ITEMS_PER_PAGE;
    const count = Math.min(capacity, indexedItems.length - cursor - BILLING_PRINT_MINIMUM_CONTINUATION_ITEMS);
    pages.push(indexedItems.slice(cursor, cursor + count));
    cursor += count;
  }
  pages.push(indexedItems.slice(cursor));
  return pages;
}

export function getBillingPrintDummyLineCount(
  particulars: readonly BillingPrintParticularLines[],
  itemsPerPage = BILLING_PRINT_FINAL_PAGE_ITEMS
) {
  const missingItemLines =
    Math.max(0, itemsPerPage - particulars.length) * BILLING_PRINT_LINES_PER_ITEM;
  const overflowLines = particulars.reduce((total, item) => {
    const usedLines =
      estimateBillingPrintTextLines(item.primary) + (item.variant.trim().length > 0 ? 1 : 0);
    return total + Math.max(0, usedLines - BILLING_PRINT_LINES_PER_ITEM);
  }, 0);

  return Math.max(0, missingItemLines - overflowLines);
}

function estimateBillingPrintTextLines(value: string) {
  const words = value.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return 1;

  let lines = 1;
  let lineLength = 0;
  for (const word of words) {
    const wordLength = word.length;
    if (wordLength > BILLING_PRINT_PARTICULARS_CHARACTERS_PER_LINE) {
      const longWordLines = Math.ceil(wordLength / BILLING_PRINT_PARTICULARS_CHARACTERS_PER_LINE);
      lines += lineLength > 0 ? longWordLines : longWordLines - 1;
      lineLength = wordLength % BILLING_PRINT_PARTICULARS_CHARACTERS_PER_LINE;
      continue;
    }

    const nextLength = lineLength === 0 ? wordLength : lineLength + 1 + wordLength;
    if (nextLength > BILLING_PRINT_PARTICULARS_CHARACTERS_PER_LINE) {
      lines += 1;
      lineLength = wordLength;
    } else {
      lineLength = nextLength;
    }
  }
  return lines;
}
