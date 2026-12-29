import React, { useState, useEffect, useRef } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Mail, Paperclip, X, Loader2, Send, UserPlus } from 'lucide-react';
import { toast } from 'sonner';
import { useMutation } from '@tanstack/react-query';
import { mailService } from '@/services/mailService';
import { apiClient } from '@/lib/api-client';

export interface EmailSummaryRow {
  label: string;
  value: string;
}

export interface DocumentEmailModalProps {
  isOpen: boolean;
  onClose: () => void;
  docType: 'Customer Order' | 'Supplier PO' | 'Shipment' | 'Invoice';
  moduleLabel: 'Trading' | 'Store';
  docCode: string;
  partyLabel?: 'Customer' | 'Supplier';
  partyName?: string;
  companyId?: number | string | null;
  defaultToEmails?: string[];
  defaultSubject?: string;
  defaultBody?: string;
  summaryRows?: EmailSummaryRow[];
  primaryColor?: string;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const escapeHtml = (str: string): string =>
  String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

interface ContactOption {
  id: number;
  name: string;
  email: string;
}

function EmailChipInput({
  label,
  emails,
  setEmails,
  input,
  setInput,
  placeholder,
}: {
  label: string;
  emails: string[];
  setEmails: React.Dispatch<React.SetStateAction<string[]>>;
  input: string;
  setInput: React.Dispatch<React.SetStateAction<string>>;
  placeholder?: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);

  const commit = (text: string) => {
    const tokens = text
      .split(/[,;\s\n]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (tokens.length === 0) return;

    const valid: string[] = [];
    const invalid: string[] = [];
    tokens.forEach((tok) => {
      if (EMAIL_RE.test(tok)) valid.push(tok);
      else invalid.push(tok);
    });

    if (invalid.length > 0) {
      toast.error(`Invalid email address: ${invalid.join(', ')}`);
    }
    if (valid.length > 0) {
      setEmails((prev) => {
        const next = [...prev];
        valid.forEach((v) => {
          if (!next.some((e) => e.toLowerCase() === v.toLowerCase())) next.push(v);
        });
        return next;
      });
    }
    setInput('');
  };

  return (
    <div className="grid grid-cols-1 sm:grid-cols-[72px_1fr] items-start gap-1.5 sm:gap-3">
      <label className="text-xs font-semibold text-slate-600 dark:text-slate-300 sm:text-right sm:pt-2.5">
        {label}:
      </label>
      <div
        onClick={() => inputRef.current?.focus()}
        className="flex flex-wrap gap-1.5 items-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 rounded-md min-h-[38px] focus-within:ring-2 focus-within:ring-blue-500/20 focus-within:border-blue-500 cursor-text"
      >
        {emails.map((email) => (
          <span
            key={email}
            className="inline-flex items-center gap-1 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 text-xs font-medium px-2 py-0.5 rounded"
          >
            <span className="break-all">{email}</span>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setEmails((prev) => prev.filter((item) => item !== email));
              }}
              className="text-blue-500 hover:text-rose-600 cursor-pointer"
            >
              <X className="h-3 w-3" />
            </button>
          </span>
        ))}
        <input
          ref={inputRef}
          type="text"
          value={input}
          onChange={(e) => {
            const val = e.target.value;
            if (val.includes(',') || val.includes(';') || val.includes('\n')) {
              commit(val);
            } else {
              setInput(val);
            }
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ',' || e.key === ';' || e.key === 'Tab') {
              if (input.trim()) {
                e.preventDefault();
                commit(input);
              }
            } else if (e.key === 'Backspace' && !input && emails.length > 0) {
              setEmails((prev) => prev.slice(0, -1));
            }
          }}
          onBlur={() => {
            if (input.trim()) commit(input);
          }}
          placeholder={emails.length === 0 ? placeholder : ''}
          className="flex-1 min-w-[140px] bg-transparent text-xs outline-none text-slate-800 dark:text-slate-100 placeholder:text-slate-400 py-0.5"
        />
      </div>
    </div>
  );
}

export function DocumentEmailModal({
  isOpen,
  onClose,
  docType,
  moduleLabel,
  docCode,
  partyLabel = 'Customer',
  partyName = '',
  companyId,
  defaultToEmails = [],
  defaultSubject,
  defaultBody,
  summaryRows = [],
  primaryColor = '#2563eb',
}: DocumentEmailModalProps) {
  const [toEmails, setToEmails] = useState<string[]>([]);
  const [toInput, setToInput] = useState('');
  const [ccEmails, setCcEmails] = useState<string[]>([]);
  const [ccInput, setCcInput] = useState('');
  const [bccEmails, setBccEmails] = useState<string[]>([]);
  const [bccInput, setBccInput] = useState('');
  const [showCcBcc, setShowCcBcc] = useState(false);
  const [subject, setSubject] = useState('');
  const [content, setContent] = useState('');
  const [attachments, setAttachments] = useState<File[]>([]);
  const [configId, setConfigId] = useState<number | null>(null);
  const [configLoaded, setConfigLoaded] = useState(false);
  const [contacts, setContacts] = useState<ContactOption[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) return;

    const cleanDefaults = (defaultToEmails || [])
      .map((e) => String(e || '').trim())
      .filter((e) => EMAIL_RE.test(e));
    setToEmails(Array.from(new Set(cleanDefaults)));
    setToInput('');
    setCcEmails([]);
    setCcInput('');
    setBccEmails([]);
    setBccInput('');
    setShowCcBcc(false);
    setAttachments([]);

    const safeCode = docCode || docType;
    const greeting = partyName ? `Dear ${partyName},` : `Dear ${partyLabel},`;
    setSubject(defaultSubject || `${moduleLabel} ${docType} - ${safeCode}`);
    setContent(
      defaultBody ||
        `${greeting}\n\nPlease find the details for ${moduleLabel} ${docType} ${safeCode} below.\n\nBest regards,\nEurotextiles`
    );

    setConfigLoaded(false);
    mailService
      .getConfigurations()
      .then((configs) => {
        const list = Array.isArray(configs) ? configs : [];
        const active = list.find((c) => c.is_active) || list[0];
        setConfigId(active?.id ?? null);
      })
      .catch(() => setConfigId(null))
      .finally(() => setConfigLoaded(true));

    const cid = companyId ? Number(companyId) : NaN;
    if (!isNaN(cid) && cid > 0) {
      apiClient
        .get<any>('/api/configapp/tblmastercompanycontacts/by-com/', { params: { com: cid } })
        .then((res) => {
          const rows = Array.isArray(res) ? res : res?.data || res?.results || [];
          const opts: ContactOption[] = rows
            .filter((c: any) => !c.deleted && c.email && EMAIL_RE.test(String(c.email).trim()))
            .map((c: any) => ({
              id: c.id,
              name: `${(c.first_name || '').trim()} ${(c.last_name || '').trim()}`.trim() || c.email,
              email: String(c.email).trim(),
            }));
          setContacts(opts);
        })
        .catch(() => setContacts([]));
    } else {
      setContacts([]);
    }
  }, [isOpen, docCode, docType, moduleLabel, partyName, partyLabel, companyId]);

  const sendMutation = useMutation({
    mutationFn: async () => {
      const pendingTo = toInput.trim();
      const finalTo = [...toEmails];
      if (pendingTo) {
        if (!EMAIL_RE.test(pendingTo)) {
          throw new Error(`Invalid recipient email: ${pendingTo}`);
        }
        if (!finalTo.some((e) => e.toLowerCase() === pendingTo.toLowerCase())) {
          finalTo.push(pendingTo);
        }
      }

      if (finalTo.length === 0) {
        throw new Error('Please add at least one recipient email address.');
      }

      const finalCc = [...ccEmails];
      if (ccInput.trim() && EMAIL_RE.test(ccInput.trim()) && !finalCc.includes(ccInput.trim())) {
        finalCc.push(ccInput.trim());
      }
      const finalBcc = [...bccEmails];
      if (bccInput.trim() && EMAIL_RE.test(bccInput.trim()) && !finalBcc.includes(bccInput.trim())) {
        finalBcc.push(bccInput.trim());
      }

      if (!configId) {
        throw new Error('No active email configuration found. Please configure mail settings first.');
      }

      const filteredRows = summaryRows.filter((r) => r.value && String(r.value).trim() !== '' && r.value !== '-');
      const summaryHtml =
        filteredRows.length > 0
          ? `<table border="1" cellpadding="8" cellspacing="0" style="border-collapse:collapse;width:100%;max-width:600px;margin-top:16px;font-family:Arial,sans-serif;font-size:13px;border-color:#e2e8f0;">
              <thead>
                <tr style="background-color:#f8fafc;">
                  <th colspan="2" style="text-align:left;padding:8px 12px;color:#0f172a;border:1px solid #e2e8f0;">
                    ${escapeHtml(moduleLabel)} ${escapeHtml(docType)} Summary
                  </th>
                </tr>
              </thead>
              <tbody>
                ${filteredRows
                  .map(
                    (row) => `
                  <tr>
                    <td style="padding:7px 12px;font-weight:600;color:#475569;border:1px solid #e2e8f0;width:40%;">${escapeHtml(row.label)}</td>
                    <td style="padding:7px 12px;color:#0f172a;border:1px solid #e2e8f0;">${escapeHtml(row.value)}</td>
                  </tr>`
                  )
                  .join('')}
              </tbody>
            </table>`
          : '';

      const htmlBody = `
        <div style="font-family:Arial,sans-serif;font-size:14px;color:#1e293b;line-height:1.5;">
          <div style="white-space:pre-wrap;">${escapeHtml(content)}</div>
          ${summaryHtml}
          <p style="margin-top:20px;font-size:11px;color:#94a3b8;">Sent from Eurotextiles ERP</p>
        </div>
      `;

      const plainSummary =
        filteredRows.length > 0
          ? `\n\n--- ${moduleLabel} ${docType} Summary ---\n` +
            filteredRows.map((r) => `${r.label}: ${r.value}`).join('\n')
          : '';

      return mailService.sendEmail(
        {
          email_configuration_id: configId,
          to_email: finalTo,
          cc_email: finalCc.length > 0 ? finalCc : undefined,
          bcc_email: finalBcc.length > 0 ? finalBcc : undefined,
          subject: subject.trim() || `${moduleLabel} ${docType} - ${docCode}`,
          body: `${content}${plainSummary}`,
          html_body: htmlBody,
        },
        attachments
      );
    },
    onSuccess: () => {
      toast.success(`${docType} email sent successfully!`);
      onClose();
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message || err?.response?.data?.detail || err?.message || 'Failed to send email.');
    },
  });

  const handleAddContactEmail = (email: string) => {
    setToEmails((prev) =>
      prev.some((e) => e.toLowerCase() === email.toLowerCase()) ? prev : [...prev, email]
    );
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-2xl w-[95vw] p-0 overflow-hidden gap-0">
        <DialogHeader className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50">
          <DialogTitle className="flex items-center gap-2 text-base font-bold text-slate-800 dark:text-slate-100">
            <Mail className="h-4 w-4" style={{ color: primaryColor }} />
            <span>
              Send {moduleLabel} {docType} Email
            </span>
            {docCode && (
              <span className="text-xs font-mono font-semibold px-2 py-0.5 rounded bg-slate-200/70 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                {docCode}
              </span>
            )}
          </DialogTitle>
        </DialogHeader>

        <div className="p-5 space-y-3.5 max-h-[75vh] overflow-y-auto">
          {configLoaded && !configId && (
            <div className="rounded-md border border-amber-200 bg-amber-50 dark:bg-amber-950/30 dark:border-amber-800 px-3 py-2 text-xs text-amber-800 dark:text-amber-300">
              No active SMTP email configuration found. Please configure your mail account under Mail Settings before sending.
            </div>
          )}

          {/* Quick Contact Chips */}
          {contacts.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-[72px_1fr] items-start gap-1.5 sm:gap-3">
              <span className="text-[11px] font-semibold text-slate-500 sm:text-right sm:pt-1">
                Contacts:
              </span>
              <div className="flex flex-wrap gap-1.5">
                {contacts.map((c) => {
                  const isAdded = toEmails.some((e) => e.toLowerCase() === c.email.toLowerCase());
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => handleAddContactEmail(c.email)}
                      disabled={isAdded}
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] border transition-colors cursor-pointer ${
                        isAdded
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200 cursor-default'
                          : 'bg-slate-50 hover:bg-blue-50 text-slate-700 hover:text-blue-700 border-slate-200 hover:border-blue-300 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700'
                      }`}
                      title={c.email}
                    >
                      <UserPlus className="h-3 w-3 shrink-0" />
                      <span className="truncate max-w-[180px]">{c.name}</span>
                      <span className="text-[10px] opacity-70">({c.email})</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <EmailChipInput
            label="To"
            emails={toEmails}
            setEmails={setToEmails}
            input={toInput}
            setInput={setToInput}
            placeholder="Enter recipient email and press Enter..."
          />

          {!showCcBcc ? (
            <div className="sm:pl-[84px]">
              <button
                type="button"
                onClick={() => setShowCcBcc(true)}
                className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
              >
                + Add CC / BCC
              </button>
            </div>
          ) : (
            <>
              <EmailChipInput
                label="CC"
                emails={ccEmails}
                setEmails={setCcEmails}
                input={ccInput}
                setInput={setCcInput}
                placeholder="Enter CC email..."
              />
              <EmailChipInput
                label="BCC"
                emails={bccEmails}
                setEmails={setBccEmails}
                input={bccInput}
                setInput={setBccInput}
                placeholder="Enter BCC email..."
              />
            </>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-[72px_1fr] items-center gap-1.5 sm:gap-3">
            <label className="text-xs font-semibold text-slate-600 dark:text-slate-300 sm:text-right">
              Subject:
            </label>
            <Input
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Email subject"
              className="h-9 text-xs"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-[72px_1fr] items-start gap-1.5 sm:gap-3">
            <label className="text-xs font-semibold text-slate-600 dark:text-slate-300 sm:text-right sm:pt-2">
              Message:
            </label>
            <Textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              rows={6}
              className="text-xs resize-y"
              placeholder="Write your message..."
            />
          </div>

          {/* Attachments */}
          <div className="grid grid-cols-1 sm:grid-cols-[72px_1fr] items-start gap-1.5 sm:gap-3">
            <label className="text-xs font-semibold text-slate-600 dark:text-slate-300 sm:text-right sm:pt-1.5">
              Files:
            </label>
            <div className="space-y-2">
              <input
                ref={fileInputRef}
                type="file"
                multiple
                className="hidden"
                onChange={(e) => {
                  const files = e.target.files ? Array.from(e.target.files) : [];
                  if (files.length > 0) setAttachments((prev) => [...prev, ...files]);
                  e.target.value = '';
                }}
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8 text-xs gap-1.5"
                onClick={() => fileInputRef.current?.click()}
              >
                <Paperclip className="h-3.5 w-3.5" />
                Attach Files
              </Button>
              {attachments.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {attachments.map((file, idx) => (
                    <span
                      key={`${file.name}-${idx}`}
                      className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] text-slate-700 dark:text-slate-200"
                    >
                      <span className="truncate max-w-[200px]">{file.name}</span>
                      <button
                        type="button"
                        onClick={() => setAttachments((prev) => prev.filter((_, i) => i !== idx))}
                        className="text-slate-400 hover:text-rose-600 cursor-pointer"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          {summaryRows.filter((r) => r.value && r.value !== '-').length > 0 && (
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/40 p-3 text-xs">
              <p className="font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                Summary Table Included in Email:
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1 text-[11px]">
                {summaryRows
                  .filter((r) => r.value && r.value !== '-')
                  .map((r) => (
                    <div key={r.label} className="flex justify-between gap-2">
                      <span className="text-slate-500">{r.label}:</span>
                      <span className="font-medium text-slate-800 dark:text-slate-200 text-right truncate">
                        {r.value}
                      </span>
                    </div>
                  ))}
              </div>
            </div>
          )}
        </div>

        <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 flex justify-end gap-2">
          <Button type="button" variant="outline" size="sm" onClick={onClose} disabled={sendMutation.isPending}>
            Cancel
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={() => sendMutation.mutate()}
            disabled={sendMutation.isPending}
            className="gap-1.5 text-white"
            style={{ backgroundColor: primaryColor }}
          >
            {sendMutation.isPending ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Send className="h-3.5 w-3.5" />
            )}
            {sendMutation.isPending ? 'Sending...' : 'Send Email'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
