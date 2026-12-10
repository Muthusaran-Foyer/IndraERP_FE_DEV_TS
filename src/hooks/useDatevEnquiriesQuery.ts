import { useQuery } from "@tanstack/react-query";
import { datevEnquiryService } from "@/services/datev/datevEnquiryService";
import { EnquiryFilters } from "@/types/agency";

export function useDatevEnquiriesQuery(
  page: number,
  pageSize: number,
  filters: EnquiryFilters
) {
  return useQuery({
    queryKey: ["datev-enquiries", { page, pageSize, filters }],
    queryFn: () => datevEnquiryService.getEnquiries(page, pageSize, filters),
    placeholderData: (previousData) => previousData,
  });
}

export function useDatevEnquiryKPIQuery(params?: { from_date?: string; to_date?: string; com_key?: string | number }) {
  return useQuery({
    queryKey: ["datev-enquiry-kpi", params],
    queryFn: () => datevEnquiryService.getKPI(params),
  });
}
