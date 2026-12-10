import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import {
    Copy,
    Check,
    Code,
    Eye,
    FileText,
    Mail,
    Maximize2,
    Minimize2,
    ExternalLink,
    Smartphone,
    Monitor,
    Layers,
    X,
    Expand,
    Shrink,
    RotateCw,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { BASE_URL } from '@/lib/api-client';

interface HtmlTemplatePreviewProps {
    templateId?: number | string;
    subject?: string;
    htmlContent?: string;
    title?: string;
    className?: string;
    defaultMode?: 'code' | 'preview';
    fullHeight?: boolean;
}

export const HtmlTemplatePreview: React.FC<HtmlTemplatePreviewProps> = ({
    templateId,
    subject,
    htmlContent = '',
    title,
    className,
    defaultMode = 'preview',
    fullHeight = true,
}) => {
    const [viewMode, setViewMode] = useState<'code' | 'preview'>(defaultMode);
    const [isFullSize, setIsFullSize] = useState<boolean>(fullHeight);
    const [deviceView, setDeviceView] = useState<'full' | 'desktop' | 'mobile'>('full');
    const [copied, setCopied] = useState(false);
    const [isExpanded, setIsExpanded] = useState(false);
    const [iframeHeight, setIframeHeight] = useState<number>(550);
    const [refreshKey, setRefreshKey] = useState<number>(0);

    const iframeRef = useRef<HTMLIFrameElement | null>(null);
    const modalIframeRef = useRef<HTMLIFrameElement | null>(null);

    const safeHtml = htmlContent || '';

    // Format HTML content and resolve relative media assets
    const formattedHtml = useMemo(() => {
        if (!safeHtml.trim()) return '';
        let formatted = safeHtml.replace(/src=["']\/media\//g, `src="${BASE_URL}/media/`);
        if (!formatted.includes('<html') && !formatted.includes('<!DOCTYPE')) {
            formatted = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
  <style>
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
      margin: 0;
      padding: 16px;
      color: #1e293b;
      background-color: #ffffff;
      line-height: 1.6;
    }
    img { max-width: 100% !important; height: auto !important; }
    table { max-width: 100% !important; }
  </style>
</head>
<body>
  ${formatted}
</body>
</html>`;
        }
        return formatted;
    }, [safeHtml]);

    // Split code into lines for line number display
    const lines = useMemo(() => {
        if (!safeHtml.trim()) return [];
        return safeHtml.split('\n');
    }, [safeHtml]);

    // Measure and adjust iframe content height to remove scrollbars
    const adjustHeight = useCallback((targetIframe?: HTMLIFrameElement | null) => {
        try {
            const iframe = targetIframe || iframeRef.current || modalIframeRef.current;
            if (iframe && iframe.contentWindow && iframe.contentWindow.document.body) {
                const doc = iframe.contentWindow.document;
                const scrollH = Math.max(
                    doc.body.scrollHeight,
                    doc.documentElement.scrollHeight,
                    doc.body.offsetHeight,
                    doc.documentElement.offsetHeight
                );
                if (scrollH > 50) {
                    setIframeHeight(scrollH + 32);
                }
            }
        } catch {
            // Handled cross-origin boundary safely
        }
    }, []);

    const handleIframeLoad = (e: React.SyntheticEvent<HTMLIFrameElement>) => {
        const iframe = e.currentTarget;
        adjustHeight(iframe);
        try {
            const doc = iframe.contentWindow?.document;
            if (doc) {
                Array.from(doc.images || []).forEach((img) => {
                    if (!img.complete) {
                        img.addEventListener('load', () => adjustHeight(iframe));
                    }
                });
                if (iframe.contentWindow?.ResizeObserver && doc.body) {
                    const ro = new iframe.contentWindow.ResizeObserver(() => adjustHeight(iframe));
                    ro.observe(doc.body);
                }
            }
        } catch {
            // Ignore
        }
    };

    // Close full-screen modal on Escape key and lock body scroll
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape' && isExpanded) {
                setIsExpanded(false);
            }
        };
        if (isExpanded) {
            document.body.style.overflow = 'hidden';
            window.addEventListener('keydown', handleKeyDown);
        } else {
            document.body.style.overflow = '';
        }
        return () => {
            document.body.style.overflow = '';
            window.removeEventListener('keydown', handleKeyDown);
        };
    }, [isExpanded]);

    // Re-adjust height on view mode, device view, or full size change
    useEffect(() => {
        const timer = setTimeout(() => {
            adjustHeight();
        }, 120);
        return () => clearTimeout(timer);
    }, [viewMode, deviceView, isFullSize, refreshKey, formattedHtml, adjustHeight]);

    const handleCopy = async (e?: React.MouseEvent) => {
        if (e) e.stopPropagation();
        if (!safeHtml.trim()) {
            toast.error('No HTML code to copy');
            return;
        }

        try {
            if (navigator?.clipboard?.writeText) {
                await navigator.clipboard.writeText(safeHtml);
            } else {
                const textarea = document.createElement('textarea');
                textarea.value = safeHtml;
                textarea.style.position = 'fixed';
                textarea.style.opacity = '0';
                document.body.appendChild(textarea);
                textarea.select();
                document.execCommand('copy');
                document.body.removeChild(textarea);
            }

            setCopied(true);
            toast.success('Template HTML code copied to clipboard!');
            setTimeout(() => setCopied(false), 2200);
        } catch (err) {
            console.error('Failed to copy HTML code:', err);
            toast.error('Failed to copy to clipboard');
        }
    };

    // Open rendered HTML in full native browser tab with strict CSP script neutralization
    const handleOpenNewTab = (e?: React.MouseEvent) => {
        if (e) e.stopPropagation();
        if (!formattedHtml.trim()) {
            toast.error('No template content to open');
            return;
        }
        try {
            // Embed a restrictive Content-Security-Policy to disallow script execution in the preview tab
            const safeTabHtml = `<!DOCTYPE html>
<html>
  <head>
    <meta charset="utf-8" />
    <meta http-equiv="Content-Security-Policy" content="default-src 'self' data: https: 'unsafe-inline'; script-src 'none';" />
    <title>Template Preview</title>
  </head>
  <body>
    ${formattedHtml}
  </body>
</html>`;
            const blob = new Blob([safeTabHtml], { type: 'text/html' });
            const url = URL.createObjectURL(blob);
            const newWindow = window.open(url, '_blank', 'noopener,noreferrer');
            if (newWindow) {
                newWindow.opener = null;
            }
        } catch (err) {
            console.error('Failed opening preview in new tab:', err);
            toast.error('Could not open preview in new tab');
        }
    };

    if (!safeHtml && !subject) {
        return null;
    }

    // Width classes for device preview switcher
    const getDeviceWidthClass = () => {
        switch (deviceView) {
            case 'full':
                return 'w-full max-w-none';
            case 'desktop':
                return 'w-full max-w-3xl mx-auto';
            case 'mobile':
                return 'w-full max-w-[390px] mx-auto shadow-md';
            default:
                return 'w-full';
        }
    };

    return (
        <>
            {/* INLINE PREVIEW CONTAINER */}
            <div
                className={cn(
                    'rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm overflow-hidden transition-all text-left',
                    className
                )}
            >
                {/* Header Toolbar */}
                <div className="px-4 py-3 bg-slate-50/90 dark:bg-slate-900/90 border-b border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                        <div className="h-7 w-7 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 border border-blue-200/60 dark:border-blue-900/50 flex items-center justify-center shrink-0">
                            <FileText className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                            <div className="flex items-center gap-2">
                                <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-800 dark:text-slate-200 truncate">
                                    {title || 'Selected Template HTML Preview'}
                                </span>
                                {templateId && (
                                    <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-slate-200/70 dark:bg-slate-800 text-slate-600 dark:text-slate-400 font-semibold shrink-0">
                                        #{templateId}
                                    </span>
                                )}
                            </div>
                            {subject && (
                                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-md flex items-center gap-1 mt-0.5">
                                    <Mail className="h-3 w-3 shrink-0 text-slate-400" />
                                    <span className="font-semibold text-slate-700 dark:text-slate-300">Subject:</span>
                                    <span className="truncate">{subject}</span>
                                </p>
                            )}
                        </div>
                    </div>

                    {/* Action Controls Toolbar */}
                    <div className="flex flex-wrap items-center gap-2 shrink-0 ml-auto">
                        {/* View Switcher: Code / Visual Rendered Preview */}
                        <div className="flex items-center p-0.5 rounded-lg bg-slate-200/80 dark:bg-slate-800/80 border border-slate-300/40 dark:border-slate-700/50">
                            <button
                                type="button"
                                onClick={() => setViewMode('code')}
                                className={cn(
                                    'flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-bold transition-all cursor-pointer border-0',
                                    viewMode === 'code'
                                        ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-sm'
                                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 bg-transparent'
                                )}
                            >
                                <Code className="h-3 w-3" />
                                HTML Code
                            </button>
                            <button
                                type="button"
                                onClick={() => setViewMode('preview')}
                                className={cn(
                                    'flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-bold transition-all cursor-pointer border-0',
                                    viewMode === 'preview'
                                        ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-sm'
                                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 bg-transparent'
                                )}
                            >
                                <Eye className="h-3 w-3" />
                                Rendered View
                            </button>
                        </div>

                        {/* Rendered View specific tools (Device widths & Full Height toggle) */}
                        {viewMode === 'preview' && (
                            <>
                                {/* Device View Switcher */}
                                <div className="hidden sm:flex items-center p-0.5 rounded-lg bg-slate-200/80 dark:bg-slate-800/80 border border-slate-300/40 dark:border-slate-700/50">
                                    <button
                                        type="button"
                                        onClick={() => setDeviceView('full')}
                                        title="Full Width Preview (100%)"
                                        className={cn(
                                            'p-1 px-1.5 rounded-md text-[10px] font-bold flex items-center gap-1 transition-all cursor-pointer border-0',
                                            deviceView === 'full'
                                                ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-sm'
                                                : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 bg-transparent'
                                        )}
                                    >
                                        <Monitor className="h-3 w-3" />
                                        <span>Full</span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setDeviceView('desktop')}
                                        title="Standard Desktop Email (768px)"
                                        className={cn(
                                            'p-1 px-1.5 rounded-md text-[10px] font-bold flex items-center gap-1 transition-all cursor-pointer border-0',
                                            deviceView === 'desktop'
                                                ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-sm'
                                                : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 bg-transparent'
                                        )}
                                    >
                                        <Layers className="h-3 w-3" />
                                        <span>Standard</span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setDeviceView('mobile')}
                                        title="Mobile Screen (390px)"
                                        className={cn(
                                            'p-1 px-1.5 rounded-md text-[10px] font-bold flex items-center gap-1 transition-all cursor-pointer border-0',
                                            deviceView === 'mobile'
                                                ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-sm'
                                                : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 bg-transparent'
                                        )}
                                    >
                                        <Smartphone className="h-3 w-3" />
                                        <span>Mobile</span>
                                    </button>
                                </div>

                                {/* Full Height / Fit Content Toggle */}
                                <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    onClick={() => setIsFullSize(!isFullSize)}
                                    title={isFullSize ? 'Switch to compact scroll box' : 'Display full template height (No scrollbar)'}
                                    className={cn(
                                        'h-7 px-2.5 text-[11px] font-bold rounded-lg flex items-center gap-1.5 transition-all cursor-pointer border',
                                        isFullSize
                                            ? 'bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border-blue-300 dark:border-blue-800'
                                            : 'bg-white dark:bg-slate-950 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800'
                                    )}
                                >
                                    {isFullSize ? <Shrink className="h-3 w-3" /> : <Expand className="h-3 w-3" />}
                                    <span>{isFullSize ? 'Full Height' : 'Fit Height'}</span>
                                </Button>
                            </>
                        )}

                        {/* Open in New Browser Tab */}
                        <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={handleOpenNewTab}
                            title="Open full size preview in new tab"
                            className="h-7 px-2 text-[11px] font-bold rounded-lg flex items-center gap-1 bg-white dark:bg-slate-950 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                        >
                            <ExternalLink className="h-3.5 w-3.5" />
                            <span className="hidden sm:inline">New Tab</span>
                        </Button>

                        {/* Copy Code Button */}
                        <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={handleCopy}
                            disabled={!safeHtml.trim()}
                            className={cn(
                                'h-7 px-3 text-[11px] font-bold rounded-lg flex items-center gap-1.5 transition-all cursor-pointer',
                                copied
                                    ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800'
                                    : 'bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800'
                            )}
                            title="Copy HTML Code to Clipboard"
                        >
                            {copied ? (
                                <>
                                    <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                                    <span className="text-emerald-600 dark:text-emerald-400">Copied!</span>
                                </>
                            ) : (
                                <>
                                    <Copy className="h-3.5 w-3.5 text-slate-500" />
                                    <span>Copy Code</span>
                                </>
                            )}
                        </Button>

                        {/* Full Screen Modal Toggle */}
                        <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={() => setIsExpanded(true)}
                            className="h-7 w-7 p-0 rounded-lg text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
                            title="Open Full Size Modal Preview"
                        >
                            <Maximize2 className="h-3.5 w-3.5" />
                        </Button>
                    </div>
                </div>

                {/* Content Body */}
                <div className="relative">
                    {viewMode === 'code' ? (
                        <div className="relative bg-slate-950 text-slate-200 font-mono text-[11px] leading-relaxed">
                            {/* Sub-header info bar */}
                            <div className="px-4 py-1.5 bg-slate-900/90 border-b border-slate-800/80 flex items-center justify-between text-[10px] text-slate-400 select-none">
                                <div className="flex items-center gap-3">
                                    <span className="font-bold text-amber-400">HTML</span>
                                    <span>{lines.length} lines</span>
                                    <span>{safeHtml.length} characters</span>
                                </div>
                                <span className="text-[10px] text-slate-500">Read-only template code</span>
                            </div>

                            {/* Code Container with Line Numbers */}
                            <div
                                className={cn(
                                    'overflow-auto p-3 flex font-mono',
                                    isFullSize ? 'max-h-[600px]' : 'max-h-[340px]'
                                )}
                            >
                                {safeHtml.trim() ? (
                                    <div className="flex w-full select-text">
                                        <div className="pr-3 text-right select-none text-slate-600 border-r border-slate-800/80 font-mono shrink-0">
                                            {lines.map((_, i) => (
                                                <div key={i} className="leading-5">
                                                    {i + 1}
                                                </div>
                                            ))}
                                        </div>
                                        <pre className="pl-3 w-full overflow-x-auto whitespace-pre font-mono leading-5 text-slate-200">
                                            <code>{safeHtml}</code>
                                        </pre>
                                    </div>
                                ) : (
                                    <div className="py-8 text-center w-full text-slate-500">
                                        No HTML template code available for this template.
                                    </div>
                                )}
                            </div>
                        </div>
                    ) : (
                        /* Visual Rendered View */
                        <div
                            className={cn(
                                'p-4 sm:p-6 bg-slate-100/80 dark:bg-slate-950/60 transition-all',
                                isFullSize ? 'overflow-visible' : 'max-h-[500px] overflow-auto'
                            )}
                        >
                            {safeHtml.trim() ? (
                                <div
                                    className={cn(
                                        'rounded-xl border border-slate-200 dark:border-slate-800 bg-white shadow-sm overflow-hidden transition-all duration-300',
                                        getDeviceWidthClass()
                                    )}
                                >
                                    {/* Mock Email Sandbox Top Bar */}
                                    <div className="px-4 py-2 bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 text-[11px] text-slate-500 flex items-center justify-between">
                                        <div className="flex items-center gap-2">
                                            <span className="font-bold text-slate-700 dark:text-slate-300">
                                                Email Client Preview
                                            </span>
                                            <span className="text-[10px] px-1.5 py-0.2 rounded bg-slate-200/70 dark:bg-slate-800 font-semibold text-slate-600 dark:text-slate-400">
                                                {deviceView === 'full' ? '100% Full Width' : deviceView === 'desktop' ? 'Standard 768px' : 'Mobile 390px'}
                                            </span>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <button
                                                type="button"
                                                onClick={() => setRefreshKey(prev => prev + 1)}
                                                className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 p-0.5 rounded cursor-pointer border-0 bg-transparent"
                                                title="Re-render preview"
                                            >
                                                <RotateCw className="h-3 w-3" />
                                            </button>
                                            <span className="text-[10px] text-slate-400">Rendered sandbox</span>
                                        </div>
                                    </div>

                                    {/* IFrame Render */}
                                    <iframe
                                        key={`inline-iframe-${refreshKey}`}
                                        ref={iframeRef}
                                        title="HTML Template Render Preview"
                                        srcDoc={formattedHtml}
                                        sandbox="allow-same-origin allow-popups"
                                        onLoad={handleIframeLoad}
                                        className="w-full border-0 bg-white transition-all duration-200 block"
                                        style={{
                                            display: 'block',
                                            height: isFullSize
                                                ? `${Math.max(iframeHeight, 420)}px`
                                                : '380px',
                                        }}
                                    />
                                </div>
                            ) : (
                                <div className="py-12 text-center text-xs text-slate-400">
                                    No HTML body available to render.
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </div>

            {/* FULL SCREEN MODAL PREVIEW */}
            {isExpanded && (
                <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex flex-col p-2 sm:p-5 animate-in fade-in duration-200 text-left">
                    <div className="w-full h-full max-w-7xl mx-auto bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden">
                        {/* Modal Header */}
                        <div className="px-5 py-3.5 bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 shrink-0">
                            <div className="flex items-center gap-3 min-w-0">
                                <div className="h-8 w-8 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0 shadow-sm">
                                    <Mail className="h-4 w-4" />
                                </div>
                                <div className="min-w-0">
                                    <div className="flex items-center gap-2">
                                        <h3 className="text-sm font-extrabold text-slate-900 dark:text-white truncate">
                                            {title || 'Full Size Template Preview'}
                                        </h3>
                                        {templateId && (
                                            <span className="text-xs font-mono px-2 py-0.5 rounded bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 font-bold">
                                                #{templateId}
                                            </span>
                                        )}
                                    </div>
                                    {subject && (
                                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate max-w-xl">
                                            <span className="font-semibold text-slate-700 dark:text-slate-300">Subject: </span>
                                            {subject}
                                        </p>
                                    )}
                                </div>
                            </div>

                            {/* Modal Header Controls */}
                            <div className="flex items-center gap-2 ml-auto">
                                {/* Code / Preview Switcher */}
                                <div className="flex items-center p-0.5 rounded-lg bg-slate-200/80 dark:bg-slate-800/80 border border-slate-300/40 dark:border-slate-700/50">
                                    <button
                                        type="button"
                                        onClick={() => setViewMode('code')}
                                        className={cn(
                                            'flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-bold transition-all cursor-pointer border-0',
                                            viewMode === 'code'
                                                ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-sm'
                                                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 bg-transparent'
                                        )}
                                    >
                                        <Code className="h-3.5 w-3.5" />
                                        Code
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setViewMode('preview')}
                                        className={cn(
                                            'flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-bold transition-all cursor-pointer border-0',
                                            viewMode === 'preview'
                                                ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-sm'
                                                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 bg-transparent'
                                        )}
                                    >
                                        <Eye className="h-3.5 w-3.5" />
                                        Rendered
                                    </button>
                                </div>

                                {/* Modal Device View Switcher */}
                                {viewMode === 'preview' && (
                                    <div className="flex items-center p-0.5 rounded-lg bg-slate-200/80 dark:bg-slate-800/80 border border-slate-300/40 dark:border-slate-700/50">
                                        <button
                                            type="button"
                                            onClick={() => setDeviceView('full')}
                                            className={cn(
                                                'p-1 px-2 rounded-md text-xs font-bold flex items-center gap-1 cursor-pointer border-0',
                                                deviceView === 'full'
                                                    ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-sm'
                                                    : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 bg-transparent'
                                            )}
                                        >
                                            <Monitor className="h-3.5 w-3.5" />
                                            <span>Full Width</span>
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setDeviceView('desktop')}
                                            className={cn(
                                                'p-1 px-2 rounded-md text-xs font-bold flex items-center gap-1 cursor-pointer border-0',
                                                deviceView === 'desktop'
                                                    ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-sm'
                                                    : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 bg-transparent'
                                            )}
                                        >
                                            <Layers className="h-3.5 w-3.5" />
                                            <span>Standard (768px)</span>
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setDeviceView('mobile')}
                                            className={cn(
                                                'p-1 px-2 rounded-md text-xs font-bold flex items-center gap-1 cursor-pointer border-0',
                                                deviceView === 'mobile'
                                                    ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-sm'
                                                    : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 bg-transparent'
                                            )}
                                        >
                                            <Smartphone className="h-3.5 w-3.5" />
                                            <span>Mobile (390px)</span>
                                        </button>
                                    </div>
                                )}

                                {/* Open New Tab Button */}
                                <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    onClick={handleOpenNewTab}
                                    className="h-8 px-2.5 text-xs font-bold rounded-lg flex items-center gap-1.5 cursor-pointer"
                                >
                                    <ExternalLink className="h-3.5 w-3.5" />
                                    <span>New Tab</span>
                                </Button>

                                {/* Copy Code Button */}
                                <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    onClick={handleCopy}
                                    className="h-8 px-3 text-xs font-bold rounded-lg flex items-center gap-1.5 cursor-pointer"
                                >
                                    {copied ? (
                                        <>
                                            <Check className="h-3.5 w-3.5 text-emerald-600" />
                                            <span className="text-emerald-600">Copied!</span>
                                        </>
                                    ) : (
                                        <>
                                            <Copy className="h-3.5 w-3.5 text-slate-500" />
                                            <span>Copy Code</span>
                                        </>
                                    )}
                                </Button>

                                {/* Close Button */}
                                <Button
                                    type="button"
                                    size="sm"
                                    variant="ghost"
                                    onClick={() => setIsExpanded(false)}
                                    className="h-8 w-8 p-0 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer ml-1"
                                >
                                    <X className="h-4 w-4" />
                                </Button>
                            </div>
                        </div>

                        {/* Modal Body */}
                        <div className="flex-1 overflow-auto bg-slate-100/90 dark:bg-slate-950/70 p-4 sm:p-8">
                            {viewMode === 'code' ? (
                                <div className="max-w-5xl mx-auto rounded-xl bg-slate-950 text-slate-200 font-mono text-xs overflow-hidden shadow-lg border border-slate-800">
                                    <div className="px-4 py-2 bg-slate-900 border-b border-slate-800 flex items-center justify-between text-slate-400 text-xs">
                                        <span>HTML Template Code ({lines.length} lines)</span>
                                        <span>Read-only</span>
                                    </div>
                                    <div className="p-4 flex overflow-auto max-h-[calc(100vh-260px)]">
                                        <div className="pr-4 text-right select-none text-slate-600 border-r border-slate-800 font-mono shrink-0">
                                            {lines.map((_, i) => (
                                                <div key={i} className="leading-6">
                                                    {i + 1}
                                                </div>
                                            ))}
                                        </div>
                                        <pre className="pl-4 w-full overflow-x-auto whitespace-pre font-mono leading-6 text-slate-200">
                                            <code>{safeHtml}</code>
                                        </pre>
                                    </div>
                                </div>
                            ) : (
                                <div
                                    className={cn(
                                        'rounded-2xl border border-slate-200 dark:border-slate-800 bg-white shadow-xl overflow-hidden transition-all duration-300',
                                        getDeviceWidthClass()
                                    )}
                                >
                                    <div className="px-4 py-2 bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 flex items-center justify-between">
                                        <div className="flex items-center gap-2">
                                            <span className="font-bold text-slate-800 dark:text-white">
                                                Full Size Preview
                                            </span>
                                            <span className="text-[11px] px-2 py-0.5 rounded bg-blue-50 dark:bg-blue-950 text-blue-600 dark:text-blue-300 font-semibold">
                                                {deviceView === 'full' ? '100% Full Width' : deviceView === 'desktop' ? 'Standard 768px' : 'Mobile 390px'}
                                            </span>
                                        </div>
                                        <span className="text-xs text-slate-400">Sandbox email preview</span>
                                    </div>
                                    <iframe
                                        key={`modal-iframe-${refreshKey}`}
                                        ref={modalIframeRef}
                                        title="Modal Full Size Preview"
                                        srcDoc={formattedHtml}
                                        sandbox="allow-same-origin allow-popups"
                                        onLoad={handleIframeLoad}
                                        className="w-full border-0 bg-white block"
                                        style={{
                                            display: 'block',
                                            height: `${Math.max(iframeHeight, 600)}px`,
                                        }}
                                    />
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </>
    );
};

export default HtmlTemplatePreview;
