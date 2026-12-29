import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  Landmark,
  Phone,
  Mail,
  ChevronDown,
  ChevronUp,
  Plus,
  Star,
} from 'lucide-react';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { cn } from '@/lib/utils';

export interface AccountContactItem {
  id: number;
  title?: string;
  first_name?: string;
  last_name?: string;
  full_name?: string;
  job_title?: string;
  phone?: string;
  mobile?: string;
  fax?: string;
  email?: string;
  remarks?: string;
  is_primary?: boolean;
}

export interface AccountBankItem {
  id: number;
  b_name?: string;
  address?: string;
  b_account_no?: string;
  swift?: string;
  blz?: string;
  bic?: string;
  iban?: string;
}

const formatTitle = (raw?: string): string => {
  const val = String(raw || '').trim();
  if (!val) return '';
  if (val === '0') return 'Mr.';
  if (val === '1') return 'Ms.';
  if (val === '2') return 'Mrs.';
  if (val === '3') return 'Dr.';
  return val;
};

const cleanDisplayValue = (raw?: string): string => {
  const val = String(raw || '').trim();
  if (!val || val === '0' || /^0+$/.test(val) || val === '-') return '';
  return val;
};

const formatContactFullName = (contact: AccountContactItem): string => {
  const name =
    (contact.full_name || '').trim() ||
    `${(contact.first_name || '').trim()} ${(contact.last_name || '').trim()}`.trim();
  if (!name) return '-';
  const title = formatTitle(contact.title);
  // Avoid prepending numeric-mapped titles if name already starts with placeholder dash
  if (name.startsWith('-')) return name;
  return title ? `${title} ${name}` : name;
};

/**
 * Inline Bank Details cards rendered inside the Header Card (matching Agency UI).
 */
export const AccountBankDetailsCards: React.FC<{
  banks?: AccountBankItem[];
  className?: string;
  showEmpty?: boolean;
}> = ({ banks = [], className, showEmpty = true }) => {
  const list = Array.isArray(banks) ? banks : [];
  if (list.length === 0 && !showEmpty) return null;

  return (
    <div className={cn('space-y-2.5', className)}>
      <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
        <Landmark className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
        <span>BANK DETAILS ({list.length})</span>
      </div>

      {list.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/30 px-4 py-3 text-xs text-slate-500 dark:text-slate-400">
          No bank details linked to this account.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {list.map((b, idx) => {
            const bankName = cleanDisplayValue(b.b_name) || '-';
            const accountNo = cleanDisplayValue(b.b_account_no) || '-';
            const iban = cleanDisplayValue(b.iban) || '-';
            const swift = cleanDisplayValue(b.swift) || '-';
            const bic = cleanDisplayValue(b.bic) || '-';
            const blz = cleanDisplayValue(b.blz) || '-';
            const address = cleanDisplayValue(b.address);

            return (
              <div
                key={b.id || idx}
                className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 px-4 py-3 text-xs space-y-1 text-left"
              >
                <div className="font-bold text-slate-900 dark:text-slate-100 text-[13px] truncate" title={bankName}>
                  {bankName}
                </div>
                <div className="text-slate-600 dark:text-slate-300 font-mono text-[11px]">
                  <span className="text-slate-400 font-sans">A/C:</span> {accountNo}
                </div>
                <div className="text-slate-600 dark:text-slate-300 font-mono text-[11px] break-all">
                  <span className="text-slate-400 font-sans">IBAN:</span> {iban}
                </div>
                <div className="text-slate-500 dark:text-slate-400 font-mono text-[11px] flex flex-wrap items-center gap-x-1.5">
                  <span><span className="font-sans text-slate-400">SWIFT:</span> {swift}</span>
                  <span className="text-slate-300 dark:text-slate-600">•</span>
                  <span><span className="font-sans text-slate-400">BIC:</span> {bic}</span>
                  <span className="text-slate-300 dark:text-slate-600">•</span>
                  <span><span className="font-sans text-slate-400">BLZ:</span> {blz}</span>
                </div>
                {address && (
                  <div className="text-slate-500 dark:text-slate-400 text-[11px] pt-0.5 break-words">
                    {address}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

/**
 * Unified Contact Persons table (Primary & Additional) matching Agency UI.
 */
export const AccountContactsPanel: React.FC<{
  contacts?: AccountContactItem[];
  className?: string;
}> = ({ contacts = [], className }) => {
  const list = Array.isArray(contacts) ? contacts : [];

  return (
    <div
      className={cn(
        'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xs overflow-hidden text-left',
        className
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-slate-100 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-900/60">
        <div className="flex items-center gap-2">
          <Users className="h-4 w-4 text-blue-600 dark:text-blue-400" />
          <h3 className="font-bold text-xs uppercase tracking-wider text-slate-700 dark:text-slate-200">
            Contact Persons (Primary &amp; Additional)
          </h3>
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800">
            {list.length}
          </span>
        </div>
        <Link
          to="/marketing/contacts/create"
          className="inline-flex items-center gap-1 h-7 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 shadow-xs transition-colors"
        >
          <Plus className="h-3.5 w-3.5" />
          Add Contact
        </Link>
      </div>

      {list.length === 0 ? (
        <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
          No contact persons linked to this account.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <Table className="min-w-[780px]">
            <TableHeader>
              <TableRow className="bg-slate-50/70 dark:bg-slate-800/40 dark:border-slate-800">
                <TableHead className="text-[10px] font-bold uppercase tracking-wider text-slate-500 h-9">
                  Name
                </TableHead>
                <TableHead className="text-[10px] font-bold uppercase tracking-wider text-slate-500 h-9">
                  Designation
                </TableHead>
                <TableHead className="text-[10px] font-bold uppercase tracking-wider text-slate-500 h-9">
                  Phone / Mobile
                </TableHead>
                <TableHead className="text-[10px] font-bold uppercase tracking-wider text-slate-500 h-9">
                  Email
                </TableHead>
                <TableHead className="text-[10px] font-bold uppercase tracking-wider text-slate-500 h-9">
                  Remarks
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {list.map((c, idx) => {
                const isPrimary = c.is_primary === true || (idx === 0 && !list.some((x) => x.is_primary));
                const fullName = formatContactFullName(c);
                const designation = cleanDisplayValue(c.job_title) || '-';
                const phone = cleanDisplayValue(c.phone);
                const mobile = cleanDisplayValue(c.mobile);
                const phoneParts = Array.from(new Set([phone, mobile].filter(Boolean)));
                const email = cleanDisplayValue(c.email);
                const remarks = cleanDisplayValue(c.remarks) || '-';

                return (
                  <TableRow
                    key={c.id || idx}
                    className="text-xs dark:border-slate-800 hover:bg-slate-50/60 dark:hover:bg-slate-800/40"
                  >
                    <TableCell className="whitespace-nowrap py-3">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-800 dark:text-slate-100">
                          {fullName}
                        </span>
                        {isPrimary ? (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800">
                            <Star className="h-2.5 w-2.5 fill-emerald-600/20" />
                            Primary
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold bg-slate-100 text-slate-600 border border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700">
                            Additional
                          </span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="text-slate-600 dark:text-slate-300 py-3">
                      {designation}
                    </TableCell>
                    <TableCell className="whitespace-nowrap py-3">
                      {phoneParts.length > 0 ? (
                        <div className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                          <Phone className="h-3 w-3 text-slate-400 shrink-0" />
                          <span>
                            {phoneParts.map((num, pIdx) => (
                              <React.Fragment key={num}>
                                {pIdx > 0 && <span className="text-slate-400"> / </span>}
                                <a href={`tel:${num}`} className="hover:underline">
                                  {num}
                                </a>
                              </React.Fragment>
                            ))}
                          </span>
                        </div>
                      ) : (
                        <span className="text-slate-400">-</span>
                      )}
                    </TableCell>
                    <TableCell className="py-3">
                      {email ? (
                        <a
                          href={`mailto:${email}`}
                          className="inline-flex items-center gap-1.5 text-blue-600 dark:text-blue-400 hover:underline break-all"
                        >
                          <Mail className="h-3 w-3 text-slate-400 shrink-0" />
                          <span>{email}</span>
                        </a>
                      ) : (
                        <span className="text-slate-400">-</span>
                      )}
                    </TableCell>
                    <TableCell className="text-slate-500 dark:text-slate-400 max-w-[260px] break-words py-3">
                      {remarks}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
};

/**
 * Legacy Banks table wrapper (kept for AccountOverview "Bank Details" tab).
 */
export const AccountBanksPanel: React.FC<{
  banks?: AccountBankItem[];
  className?: string;
}> = ({ banks = [], className }) => {
  return (
    <div
      className={cn(
        'bg-white dark:bg-slate-900 dark:border-slate-800 border rounded-xl shadow-xs p-4',
        className
      )}
    >
      <AccountBankDetailsCards banks={banks} showEmpty={true} />
    </div>
  );
};

/**
 * Collapsible Contact Persons bar matching the Agency Customer 360° Overview UI.
 */
export const AccountContactsCollapsibleSection: React.FC<{
  contacts?: AccountContactItem[];
  defaultOpen?: boolean;
  className?: string;
}> = ({ contacts = [], defaultOpen = true, className }) => {
  const [isOpen, setIsOpen] = useState(defaultOpen);
  const count = Array.isArray(contacts) ? contacts.length : 0;

  return (
    <div
      className={cn(
        'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-sm overflow-hidden',
        className
      )}
    >
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className="w-full flex items-center justify-between gap-2 px-4 py-2.5 text-left hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors cursor-pointer"
      >
        <div className="flex items-center gap-2">
          {isOpen ? (
            <ChevronUp className="h-4 w-4 text-slate-500" />
          ) : (
            <ChevronDown className="h-4 w-4 text-slate-500" />
          )}
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
            Contact Persons
          </span>
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800">
            Contacts: {count}
          </span>
        </div>
        <span className="text-xs font-medium text-slate-400 hover:text-slate-600 dark:hover:text-slate-200">
          {isOpen ? 'Hide' : 'Show'}
        </span>
      </button>

      {isOpen && (
        <div className="p-3 pt-1 border-t border-slate-100 dark:border-slate-800">
          <AccountContactsPanel contacts={contacts} />
        </div>
      )}
    </div>
  );
};

/**
 * Backward-compatible export for any remaining references.
 */
export const AccountLinkedDetailsAccordion: React.FC<{
  contacts?: AccountContactItem[];
  banks?: AccountBankItem[];
  className?: string;
}> = ({ contacts = [], banks = [], className }) => {
  return (
    <div className={cn('space-y-4', className)}>
      <AccountBankDetailsCards banks={banks} />
      <AccountContactsCollapsibleSection contacts={contacts} defaultOpen={true} />
    </div>
  );
};
