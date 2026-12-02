import { useQuery } from "@tanstack/react-query";
import { getCompanyId, getFinancialYearId } from "../../../shared/api/tenant-context";
import { getCustomerSummary } from "./customer-summary.services";

export function useCustomerSummary() {
  const companyId = getCompanyId();
  const financialYearId = getFinancialYearId();
  return useQuery({
    enabled: Boolean(companyId),
    queryFn: getCustomerSummary,
    queryKey: ["billing", "reports", "customer-summary", companyId, financialYearId]
  });
}
