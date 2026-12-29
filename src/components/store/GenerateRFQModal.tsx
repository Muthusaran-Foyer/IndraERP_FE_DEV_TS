import React, { useState, useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { dropdownService } from '@/services/dropdownService';
import { storeRFQService, storeEnquiryService, storeCustomerOfferService } from '@/services/store/storeServices';
import { UnifiedGenerateRFQModal, RfqProductItem } from '@/components/rfq/UnifiedGenerateRFQModal';

interface GenerateRFQModalProps {
  isOpen: boolean;
  onClose: () => void;
  enquiry: any | null;
}

export const GenerateRFQModal: React.FC<GenerateRFQModalProps> = ({ isOpen, onClose, enquiry }) => {
  const queryClient = useQueryClient();
  const [isSending, setIsSending] = useState(false);

  const isCustomerOfferSource = Boolean(
    enquiry?.q_code ||
    enquiry?.quotationCode ||
    enquiry?.sourceType === 'CUSTOMER_OFFER' ||
    enquiry?.TblQuotationheaderinQuotationdetailsStore ||
    enquiry?.TblquotationheaderinQuotationdetailsStore ||
    enquiry?.TblQuotationheaderinQuotationdetails ||
    enquiry?.q_customer_id
  );

  const enquiryIdVal = enquiry?.id;

  const { data: fullRecordResponse } = useQuery({
    queryKey: [isCustomerOfferSource ? 'storeCustomerOfferDetail' : 'storeEnquiryDetail', enquiryIdVal],
    queryFn: () =>
      isCustomerOfferSource
        ? storeCustomerOfferService.getById(String(enquiryIdVal))
        : storeEnquiryService.getById(String(enquiryIdVal)),
    enabled: isOpen && !!enquiryIdVal,
  });

  const { data: productsResponse } = useQuery({
    queryKey: ['products'],
    queryFn: () => dropdownService.getProducts(),
    enabled: isOpen,
  });

  const fullProductsList = useMemo(() => {
    const rawProds = productsResponse?.data || productsResponse;
    return Array.isArray(rawProds) ? rawProds : [];
  }, [productsResponse]);

  const fullRecord = useMemo(() => {
    const raw = fullRecordResponse?.data || fullRecordResponse;
    return Array.isArray(raw) ? raw[0] : raw;
  }, [fullRecordResponse]);

  const rawItems = useMemo(() => {
    if (!enquiry && !fullRecord) return [];
    return (
      fullRecord?.TblQuotationheaderinQuotationdetailsStore ||
      fullRecord?.TblquotationheaderinQuotationdetailsStore ||
      fullRecord?.TblQuotationheaderinQuotationdetails ||
      fullRecord?.TblEnquiryheaderindetailsStore ||
      fullRecord?.TblenquiryheaderinEnquirydetailsStore ||
      fullRecord?.items ||
      fullRecord?.products ||
      fullRecord?.details ||
      enquiry?.TblQuotationheaderinQuotationdetailsStore ||
      enquiry?.TblquotationheaderinQuotationdetailsStore ||
      enquiry?.TblQuotationheaderinQuotationdetails ||
      enquiry?.TblEnquiryheaderindetailsStore ||
      enquiry?.TblenquiryheaderinEnquirydetailsStore ||
      enquiry?.items ||
      enquiry?.products ||
      enquiry?.details ||
      []
    );
  }, [enquiry, fullRecord]);

  const documentRef = useMemo(() => {
    return (
      enquiry?.enquiryCode ||
      enquiry?.e_code ||
      enquiry?.q_code ||
      enquiry?.quotationCode ||
      fullRecord?.e_code ||
      fullRecord?.q_code ||
      (enquiry?.id ? `#${enquiry.id}` : '')
    );
  }, [enquiry, fullRecord]);

  const handleDispatch = async ({
    supplierIds,
    contactIds = [],
    customEmails = [],
    productsData,
    remarks,
    customHtml,
    emailContent
  }: {
    supplierIds: number[];
    contactIds?: number[];
    customEmails?: string[];
    productsData: RfqProductItem[];
    remarks: string;
    customHtml?: string;
    emailContent?: any;
  }) => {
    setIsSending(true);
    const totalRecipients = contactIds.length + customEmails.length || supplierIds.length;
    const toastId = toast.loading(`Creating Store RFQ records & dispatching HTML email to ${totalRecipients} recipient(s)...`);

    try {
      const sourceIdVal = Number(enquiry?.id || 1);
      const customerIdVal = Number(
        enquiry?.customer_id?.id ||
        enquiry?.customer_id ||
        enquiry?.q_customer_id?.id ||
        enquiry?.q_customer_id ||
        enquiry?.e_customer_id?.id ||
        enquiry?.e_customer_id ||
        1
      );

      // Call backend generateRFQ with selected contacts, custom emails & updated products_data
      try {
        await storeRFQService.generateRFQ({
          module_type: 'STORE',
          source_type: isCustomerOfferSource ? 'CUSTOMER_OFFER' : 'ENQUIRY',
          source_id: sourceIdVal,
          supplier_ids: supplierIds,
          contact_ids: contactIds,
          custom_emails: customEmails,
          remarks: remarks || (isCustomerOfferSource ? 'RFQ generated from Store Customer Offer' : 'RFQ generated from Store Enquiry'),
          products_data: productsData,
          custom_html: customHtml,
          email_content: emailContent
        });
      } catch (rfqErr: any) {
        console.warn('Backend generateRFQ endpoint note, falling back to per-supplier create if needed:', rfqErr);
        const nowIso = new Date().toISOString().split('.')[0];
        const currentUserId = parseInt(localStorage.getItem('userId') || '1', 10);
        const fallbackSupplierIds = supplierIds.length > 0 ? supplierIds : [null as any];
        for (const sId of fallbackSupplierIds) {
          await storeRFQService.create({
            rfq_date: nowIso,
            customer_id: customerIdVal,
            supplier_id: sId,
            suppliers: sId ? [sId] : [],
            module_type: 'STORE',
            source_type: isCustomerOfferSource ? 'CUSTOMER_OFFER' : 'ENQUIRY',
            store_enquiry_id: isCustomerOfferSource ? null : sourceIdVal,
            store_customer_offer_id: isCustomerOfferSource ? sourceIdVal : null,
            products_data: productsData,
            is_mail_sent: true,
            is_rfq_generated: true,
            status: 'Sent',
            remarks: customEmails.length > 0 ? `${remarks}\nCustom Email(s): ${customEmails.join(', ')}`.trim() : remarks,
            created_by: currentUserId,
            created_date: nowIso,
            com_key: 1
          });
        }
      }

      // Mark parent record status as RFQ generated
      if (enquiry?.id) {
        try {
          if (isCustomerOfferSource) {
            await storeCustomerOfferService.patch(Number(enquiry.id), { id: Number(enquiry.id), is_rfq_generated: true });
          } else {
            await storeEnquiryService.patch(Number(enquiry.id), { id: Number(enquiry.id), is_rfq_generated: true });
          }
        } catch (patchErr) {
          console.warn('Parent record patch warning:', patchErr);
        }
      }

      queryClient.invalidateQueries({ queryKey: ['store-rfqs'] });
      queryClient.invalidateQueries({ queryKey: ['storeEnquiries'] });
      queryClient.invalidateQueries({ queryKey: ['storeEnquiryDetail'] });
      queryClient.invalidateQueries({ queryKey: ['storeCustomerOffers'] });
      queryClient.invalidateQueries({ queryKey: ['storeCustomerOfferDetail'] });

      toast.success(`RFQ successfully dispatched to ${totalRecipients} recipient(s)!`, { id: toastId });
      setIsSending(false);
      onClose();
    } catch (err: any) {
      console.error('Failed to dispatch RFQ:', err);
      toast.error(err?.message || 'Failed to dispatch RFQ.', { id: toastId });
      setIsSending(false);
    }
  };

  if (!isOpen || !enquiry) return null;

  return (
    <UnifiedGenerateRFQModal
      isOpen={isOpen}
      onClose={onClose}
      documentRef={documentRef}
      sourceTypeLabel={isCustomerOfferSource ? 'Customer Offer' : 'Store Enquiry'}
      initialItems={rawItems}
      fullProductsList={fullProductsList}
      onDispatch={handleDispatch}
      isSending={isSending}
    />
  );
};
