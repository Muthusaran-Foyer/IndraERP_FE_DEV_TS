import React, { useEffect, useState } from 'react';
import { Loader2, AlertCircle, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface EInvoicePdfPreviewProps {
  queryKey: string;
  fetchPdf: () => Promise<Blob>;
  title?: string;
  iframeRef?: React.RefObject<HTMLIFrameElement | null>;
  onBlobReady?: (blob: Blob | null) => void;
}

export const EInvoicePdfPreview: React.FC<EInvoicePdfPreviewProps> = ({
  queryKey,
  fetchPdf,
  title = 'E-Invoice Preview',
  iframeRef,
  onBlobReady,
}) => {
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState<number>(0);

  useEffect(() => {
    let active = true;
    let currentUrl: string | null = null;

    setLoading(true);
    setError(null);
    onBlobReady?.(null);

    fetchPdf()
      .then((rawBlob) => {
        if (!active) return;
        const pdfBlob =
          rawBlob instanceof Blob && rawBlob.type === 'application/pdf'
            ? rawBlob
            : new Blob([rawBlob], { type: 'application/pdf' });
        currentUrl = URL.createObjectURL(pdfBlob);
        setBlobUrl(currentUrl);
        onBlobReady?.(pdfBlob);
        setLoading(false);
      })
      .catch((err: any) => {
        if (!active) return;
        console.error('Failed to load E-Invoice PDF preview:', err);
        setError(err?.message || 'Unable to generate E-Invoice PDF preview.');
        setBlobUrl(null);
        onBlobReady?.(null);
        setLoading(false);
      });

    return () => {
      active = false;
      if (currentUrl) {
        URL.revokeObjectURL(currentUrl);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queryKey, reloadTick]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[760px] rounded border border-slate-200 bg-slate-50 text-slate-600 gap-3">
        <Loader2 className="h-7 w-7 animate-spin text-[#0088cc]" />
        <p className="text-sm font-medium">Generating E-Invoice preview...</p>
      </div>
    );
  }

  if (error || !blobUrl) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[420px] rounded border border-rose-200 bg-rose-50/60 text-rose-700 gap-3 p-6">
        <AlertCircle className="h-7 w-7" />
        <p className="text-sm font-semibold text-center">{error || 'Preview could not be loaded.'}</p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setReloadTick((n) => n + 1)}
          className="gap-1.5 border-rose-300 text-rose-700 hover:bg-rose-100"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Retry
        </Button>
      </div>
    );
  }

  return (
    <div className="w-full rounded border border-slate-200 bg-slate-100 overflow-hidden shadow-sm">
      <iframe
        ref={iframeRef}
        src={`${blobUrl}#toolbar=0&navpanes=0&scrollbar=1&view=FitH`}
        title={title}
        className="w-full h-[85vh] min-h-[820px] border-0 bg-white block"
      />
    </div>
  );
};
