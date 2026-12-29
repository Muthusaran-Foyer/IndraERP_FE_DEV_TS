'use client';

import React, { useState, useMemo, useEffect } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  ArrowUp,
  ArrowDown,
  ArrowUpDown,
  GripVertical,
  Settings,
} from 'lucide-react';
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableCell,
  TableHead,
} from './table';
import { Checkbox } from './checkbox';
import { Button } from './button';
import { Skeleton } from './skeleton';
import { cn } from '@/lib/utils';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
  DropdownMenuItem,
} from './dropdown-menu';

export interface ColumnConfig<T> {
  key: string;
  header?: React.ReactNode;
  label?: React.ReactNode; // alias for header
  sort?: string; // alias for key
  sortable?: boolean;
  draggable?: boolean;
  className?: string;
  sticky?: boolean;
  width?: number; // width in pixels to calculate sticky left offset
  align?: 'left' | 'center' | 'right';
  bool?: boolean; // visibility
  render?: (row: T, index: number) => React.ReactNode;
  type?: 'text' | 'date' | 'number' | 'status' | 'select';
  options?: any[];
}

interface ReusableTableProps<T> {
  columns: ColumnConfig<T>[];
  setColumns?: React.Dispatch<React.SetStateAction<ColumnConfig<T>[]>>;
  data?: T[];
  setData?: React.Dispatch<React.SetStateAction<T[]>>;
  renderCell?: (row: T, column: ColumnConfig<T>) => React.ReactNode;
  actions?: (row: T) => React.ReactNode;
  stickyHeader?: boolean;
  showGear?: boolean;
  bgColor?: string;
  color?: string;
  fontWeight?: string;
  title?: string;
  selectable?: boolean;
  selectedRows?: T[];
  onRowSelectChange?: (selectedRows: T[]) => void;
  rowKey?: string;

  // Pagination props
  initialPageSize?: number;
  className?: string;
  headerActions?: React.ReactNode;
  enableSelection?: boolean;
  selectedRowIds?: any[];
  onSelectionChange?: (selectedRows: T[]) => void;
  rowIdKey?: string;
  onRowClick?: (row: T, index: number, e: React.MouseEvent) => void;
  rowClassName?: string | ((row: T, index: number) => string);

  // Server-side pagination support
  page?: number;
  totalRecords?: number;
  onChangePage?: (page: number) => void;
  pageSize?: number;
  pageSizeOptions?: number[];
  onChangePageSize?: (pageSize: number) => void;
  showRowsPerPage?: boolean;

  // Custom footer row (for summary rows)
  footerRow?: React.ReactNode;

  // Loading state
  loading?: boolean;

  // Custom message when data is empty
  emptyMessage?: React.ReactNode;

  // Borderless style
  borderless?: boolean;

  // Compact row density
  compact?: boolean;

  // Scrollable table body / max height for vertical scrolling
  maxHeight?: string | number;
  bodyMaxHeight?: string | number;

  // Responsive card support on mobile (< md)
  responsiveCards?: boolean;
  renderCard?: (row: T, index: number) => React.ReactNode;
}

export function ReusableTable<T extends Record<string, any>>({
  columns,
  setColumns,
  data = [],
  setData,
  renderCell,
  actions,
  stickyHeader = true,
  showGear = true,
  bgColor,
  color,
  fontWeight,
  title = 'Records',
  selectable = false,
  selectedRows = [],
  onRowSelectChange,
  rowKey = 'id',

  initialPageSize = 10,
  className,
  headerActions,
  enableSelection = false,
  selectedRowIds,
  onSelectionChange,
  rowIdKey = 'id',
  onRowClick,
  rowClassName,

  page,
  totalRecords,
  onChangePage,
  pageSize: propPageSize,
  pageSizeOptions = [10, 20, 50, 100],
  onChangePageSize,
  showRowsPerPage = false,
  footerRow,
  loading = false,
  emptyMessage,
  borderless = false,
  compact = false,
  maxHeight,
  bodyMaxHeight,
  responsiveCards = true,
  renderCard,
}: ReusableTableProps<T>) {
  const effectiveMaxHeight = bodyMaxHeight ?? maxHeight ?? (compact ? '360px' : undefined);
  // Support both internal states or external controllers
  const [localColumns, setLocalColumns] = useState<ColumnConfig<T>[]>(columns);
  const activeColumns = setColumns ? columns : localColumns;
  const updateColumns = (cols: ColumnConfig<T>[]) => {
    if (setColumns) {
      setColumns(cols);
    } else {
      setLocalColumns(cols);
    }
  };

  const [localData, setLocalData] = useState<T[]>(data);
  const activeData = setData ? data : localData;
  const updateData = (d: T[]) => {
    if (setData) {
      setData(d);
    } else {
      setLocalData(d);
    }
  };

  // Sync state with props
  useEffect(() => {
    if (!setData) {
      setLocalData(data);
    }
  }, [data, setData]);

  useEffect(() => {
    if (!setColumns) {
      setLocalColumns(columns);
    }
  }, [columns, setColumns]);

  // Selection logic wrapper
  const isSelectableActive = enableSelection || selectable;
  const activeRowIdKey = rowIdKey || rowKey || 'id';

  // Selection state
  const [selectedIds, setSelectedIds] = useState<Set<any>>(new Set());

  // Keep selection in sync
  useEffect(() => {
    const nextSet = selectedRowIds
      ? new Set(selectedRowIds)
      : new Set((selectedRows || []).map((r) => r[activeRowIdKey]));

    const areDifferent = selectedIds.size !== nextSet.size ||
      ![...selectedIds].every(val => nextSet.has(val));

    if (areDifferent) {
      setSelectedIds(nextSet);
    }
  }, [selectedRowIds, selectedRows, activeRowIdKey, selectedIds]);

  const [sortConfig, setSortConfig] = useState<{ key: string; direction: 'asc' | 'desc' } | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(propPageSize !== undefined ? propPageSize : initialPageSize);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  useEffect(() => {
    if (propPageSize !== undefined) {
      setPageSize(propPageSize);
    }
  }, [propPageSize]);

  // Drag and Drop Row states
  const [draggedRowIndex, setDraggedRowIndex] = useState<number | null>(null);

  // Drag and Drop Column states
  const [draggedColIndex, setDraggedColIndex] = useState<number | null>(null);

  // Row Drag handlers
  const handleRowDragStart = (e: React.DragEvent, index: number) => {
    setDraggedRowIndex(index);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleRowDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleRowDrop = (e: React.DragEvent, targetIndex: number) => {
    e.preventDefault();
    if (draggedRowIndex === null || draggedRowIndex === targetIndex) return;

    let localDragIdx = draggedRowIndex;
    let localTargetIdx = targetIndex;

    if (isServerSide) {
      const pageOffset = (activeCurrentPage - 1) * pageSize;
      localDragIdx = draggedRowIndex - pageOffset;
      localTargetIdx = targetIndex - pageOffset;
    }

    const reorderedData = [...activeData];
    if (localDragIdx < 0 || localDragIdx >= reorderedData.length || localTargetIdx < 0 || localTargetIdx >= reorderedData.length) {
      return;
    }

    const [draggedItem] = reorderedData.splice(localDragIdx, 1);
    reorderedData.splice(localTargetIdx, 0, draggedItem);

    updateData(reorderedData);
    setDraggedRowIndex(null);
  };

  // Column Drag handlers
  const handleColDragStart = (e: React.DragEvent, index: number) => {
    setDraggedColIndex(index);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleColDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleColDrop = (e: React.DragEvent, targetIndex: number) => {
    e.preventDefault();
    if (draggedColIndex === null || draggedColIndex === targetIndex) return;

    // Map visibleColumns indices to activeColumns indices
    const draggedCol = visibleColumns[draggedColIndex];
    const targetCol = visibleColumns[targetIndex];
    if (!draggedCol || !targetCol) return;

    const draggedActiveIdx = activeColumns.findIndex(
      (c) => (c.sort || c.key) === (draggedCol.sort || draggedCol.key)
    );
    const targetActiveIdx = activeColumns.findIndex(
      (c) => (c.sort || c.key) === (targetCol.sort || targetCol.key)
    );

    if (draggedActiveIdx === -1 || targetActiveIdx === -1) return;

    const reorderedCols = [...activeColumns];
    const [draggedItem] = reorderedCols.splice(draggedActiveIdx, 1);
    reorderedCols.splice(targetActiveIdx, 0, draggedItem);

    updateColumns(reorderedCols);
    setDraggedColIndex(null);
  };

  // Visibility Filter
  const visibleColumns = useMemo(() => {
    return activeColumns.filter((col) => col.bool !== false).map((col, idx) => {
      // Default the first two visible columns to be sticky, unless explicitly set to false
      if (idx < 2 && col.sticky !== false) {
        return { ...col, sticky: true };
      }
      return col;
    });
  }, [activeColumns]);

  // Calculate offsets for sticky columns (shifting right if selection checkbox is present)
  const columnOffsets = useMemo(() => {
    const offsets: Record<string, number> = {};
    let currentLeft = isSelectableActive ? 40 : 0; // Checkbox column takes 40px width
    visibleColumns.forEach((col) => {
      if (col.sticky) {
        const keyName = col.sort || col.key;
        offsets[keyName] = currentLeft;
        currentLeft += col.width || 120; // fallback width
      }
    });
    return offsets;
  }, [visibleColumns, isSelectableActive]);

  // Find the last sticky column key to add right border/shadow
  const lastStickyKey = useMemo(() => {
    let lastKey = '';
    visibleColumns.forEach((col) => {
      if (col.sticky) {
        lastKey = col.sort || col.key;
      }
    });
    return lastKey;
  }, [visibleColumns]);

  // Handle Sorting logic
  const handleSort = (key: string) => {
    let direction: 'asc' | 'desc' = 'asc';
    if (sortConfig && sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc';
    }
    setSortConfig({ key, direction });

    if (setData) {
      const sorted = [...activeData];
      sorted.sort((a, b) => {
        const aVal = a[key];
        const bVal = b[key];

        if (aVal === undefined || aVal === null) return 1;
        if (bVal === undefined || bVal === null) return -1;

        if (typeof aVal === 'number' && typeof bVal === 'number') {
          return direction === 'asc' ? aVal - bVal : bVal - aVal;
        }

        const aStr = String(aVal).toLowerCase();
        const bStr = String(bVal).toLowerCase();

        if (aStr < bStr) return direction === 'asc' ? -1 : 1;
        if (aStr > bStr) return direction === 'asc' ? 1 : -1;
        return 0;
      });
      setData(sorted);
    }
  };

  // Sort data locally if not server-side sorted
  const sortedData = useMemo(() => {
    if (setData) return activeData; // parent sorting
    if (!sortConfig) return activeData;

    const sorted = [...activeData];
    sorted.sort((a, b) => {
      const aVal = a[sortConfig.key];
      const bVal = b[sortConfig.key];

      if (aVal === undefined || aVal === null) return 1;
      if (bVal === undefined || bVal === null) return -1;

      if (typeof aVal === 'number' && typeof bVal === 'number') {
        return sortConfig.direction === 'asc' ? aVal - bVal : bVal - aVal;
      }

      const aStr = String(aVal).toLowerCase();
      const bStr = String(bVal).toLowerCase();

      if (aStr < bStr) return sortConfig.direction === 'asc' ? -1 : 1;
      if (aStr > bStr) return sortConfig.direction === 'asc' ? 1 : -1;
      return 0;
    });

    return sorted;
  }, [activeData, sortConfig, setData]);

  // Check if pagination is server-side vs. local client-side
  const isServerSide = totalRecords !== undefined || onChangePage !== undefined;
  const activeCurrentPage = isServerSide ? (page || 1) : currentPage;
  const activeTotalRecords = isServerSide ? (totalRecords || 0) : sortedData.length;
  const activeTotalPages = Math.ceil(activeTotalRecords / pageSize) || 1;

  // Pagination logic
  const paginatedData = useMemo(() => {
    if (isServerSide) {
      return sortedData; // Server already sliced it
    }
    const startIndex = (activeCurrentPage - 1) * pageSize;
    return sortedData.slice(startIndex, startIndex + pageSize);
  }, [sortedData, activeCurrentPage, pageSize, isServerSide]);

  // Row Selection logic
  const isAllSelected = useMemo(() => {
    if (paginatedData.length === 0) return false;
    return paginatedData.every((row) => selectedIds.has(row[activeRowIdKey]));
  }, [paginatedData, selectedIds, activeRowIdKey]);

  const handleSelectAll = (checked: boolean) => {
    const newSelected = new Set(selectedIds);
    paginatedData.forEach((row) => {
      const id = row[activeRowIdKey];
      if (checked) {
        newSelected.add(id);
      } else {
        newSelected.delete(id);
      }
    });
    setSelectedIds(newSelected);

    const selectedRowsList = activeData.filter((row) => newSelected.has(row[activeRowIdKey]));
    onSelectionChange?.(selectedRowsList);
    onRowSelectChange?.(selectedRowsList);
  };

  const handleSelectRow = (row: T, checked: boolean) => {
    const newSelected = new Set(selectedIds);
    const id = row[activeRowIdKey];
    if (checked) {
      newSelected.add(id);
    } else {
      newSelected.delete(id);
    }
    setSelectedIds(newSelected);

    const selectedRowsList = activeData.filter((row) => newSelected.has(row[activeRowIdKey]));
    onSelectionChange?.(selectedRowsList);
    onRowSelectChange?.(selectedRowsList);
  };

  const handlePageChange = (newPage: number) => {
    if (isServerSide && onChangePage) {
      onChangePage(newPage);
    } else {
      setCurrentPage(newPage);
    }
  };

  return (
    <div className={cn("space-y-4 w-full relative", className)}>
      {/* Top Header Actions (Only rendered if passed) */}
      {headerActions && (
        <div className="flex items-center justify-end gap-2">
          {headerActions}
        </div>
      )}

      {/* Main Table Card wrapper */}
      <div className={cn(
        !borderless && "bg-white dark:bg-slate-900 border dark:border-slate-800 rounded-2xl shadow-xs",
        "overflow-hidden"
      )}>
        {/* Desktop Table View (Visible on md and up) */}
        <div className={cn(responsiveCards !== false && "hidden md:block")}>
          <Table
          className={cn(stickyHeader && "relative")}
          containerClassName={cn(
            effectiveMaxHeight && "overflow-y-auto scrollbar-thin",
            "[&::-webkit-scrollbar]:w-2 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-slate-300 dark:[&::-webkit-scrollbar-thumb]:bg-slate-700 hover:[&::-webkit-scrollbar-thumb]:bg-slate-400 dark:hover:[&::-webkit-scrollbar-thumb]:bg-slate-600 [&::-webkit-scrollbar-track]:bg-slate-100 dark:[&::-webkit-scrollbar-track]:bg-slate-850"
          )}
          containerStyle={effectiveMaxHeight ? {
            maxHeight: typeof effectiveMaxHeight === 'number' ? `${effectiveMaxHeight}px` : effectiveMaxHeight
          } : undefined}
        >
          <TableHeader className={cn("bg-slate-50 dark:bg-slate-900 border-b dark:border-slate-850", stickyHeader && "sticky top-0 z-30 shadow-xs")}>
            <TableRow className="hover:bg-transparent border-0 bg-slate-50 dark:bg-slate-900">
              {/* Optional Selection Checkbox Header */}
              {isSelectableActive && (
                <TableHead
                  className={cn(
                    "p-0 sticky left-0 top-0 z-40 bg-slate-50 dark:bg-slate-900 border-r dark:border-slate-850",
                    compact ? "w-8" : "w-10"
                  )}
                  style={{ left: 0 }}
                >
                  <div className={cn("flex items-center justify-center", compact ? "w-8 h-8" : "w-10 h-10")}>
                    <Checkbox
                      checked={isAllSelected}
                      onCheckedChange={handleSelectAll}
                      className="border-slate-300 dark:border-slate-750 bg-white dark:bg-slate-900 data-checked:bg-blue-600 data-checked:border-blue-600 data-checked:text-white"
                    />
                  </div>
                </TableHead>
              )}

              {visibleColumns?.map((column, idx) => {
                const keyName = column.sort || column.key;
                const isActionCol = keyName === 'actions' || keyName === 'action' || column.header === 'Actions' || column.label === 'Actions';
                const isSortable = column.sortable !== false && !isActionCol;
                const isDraggable = column.draggable !== false && !isActionCol;

                return (
                  <TableHead
                    key={keyName}
                    draggable={isDraggable}
                    onDragStart={isDraggable ? (e) => handleColDragStart(e, idx) : undefined}
                    onDragOver={isDraggable ? handleColDragOver : undefined}
                    onDrop={isDraggable ? (e) => handleColDrop(e, idx) : undefined}
                    className={cn(
                      "text-xs font-extrabold text-slate-500 dark:text-slate-400 uppercase tracking-wider select-none",
                      compact ? "py-2" : "py-3",
                      isSortable && "cursor-pointer hover:text-slate-800 dark:hover:text-slate-100 transition-colors",
                      stickyHeader && "sticky top-0 z-30 bg-slate-50 dark:bg-slate-900",
                      column.sticky && "sticky z-40 bg-slate-50 dark:bg-slate-900",
                      column.sticky && keyName === lastStickyKey && "border-r dark:border-slate-800 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.1)]",
                      draggedColIndex === idx && "opacity-40 bg-slate-100 dark:bg-slate-800",
                      column.className
                    )}
                    style={{
                      backgroundColor: bgColor || undefined,
                      color: color || undefined,
                      fontWeight: fontWeight || undefined,
                      ...(column.sticky ? {
                        left: `${columnOffsets[keyName]}px`,
                        width: `${column.width || 120}px`,
                        minWidth: `${column.width || 120}px`,
                      } : {
                        width: column.width ? `${column.width}px` : undefined,
                        minWidth: column.width ? `${column.width}px` : undefined
                      })
                    }}
                  >
                    <div
                      className="flex items-center gap-1.5 flex-nowrap"
                      onClick={(e) => {
                        if (isSortable) {
                          handleSort(keyName);
                        }
                      }}
                    >
                      {isDraggable && <GripVertical className="h-3 w-3 text-slate-350 cursor-grab active:cursor-grabbing shrink-0" />}
                      <span>{column.header || column.label || ''}</span>
                      {isSortable && (
                        <ArrowUpDown className={cn(
                          "h-3.5 w-3.5 transition-colors opacity-70 shrink-0",
                          sortConfig?.key === keyName ? "text-primary opacity-100" : "text-slate-400"
                        )} />
                      )}
                    </div>
                  </TableHead>
                );
              })}

              {/* Action/Gear configuration Column Header */}
              {showGear ? (
                <TableHead className={cn("text-center p-0 sticky right-0 top-0 z-40 bg-slate-50 dark:bg-slate-900 border-l dark:border-slate-850 shadow-[-2px_0_5px_-2px_rgba(0,0,0,0.1)]", compact ? "w-10" : "w-12")}>
                  <div className={cn("relative flex items-center justify-center", compact ? "h-8" : "h-10")}>
                    <DropdownMenu>
                      <DropdownMenuTrigger render={
                        <Button
                          variant="ghost"
                          size="icon"
                          className={cn("text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full cursor-pointer", compact ? "h-7 w-7" : "h-8 w-8")}
                        >
                          <Settings className={cn(compact ? "h-4 w-4" : "h-4.5 w-4.5")} />
                        </Button>
                      } />
                      <DropdownMenuContent align="end" className="w-60 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl p-3 z-50 text-left">
                        <div className="pb-2 mb-2 border-b dark:border-slate-800">
                          <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200">Choose Columns</h4>
                        </div>
                        <div className="space-y-1.5 max-h-60 overflow-y-auto">
                          {activeColumns.map((column, index) => (
                            <label
                              key={column.sort || column.key}
                              className="flex items-center gap-2 px-1 py-1 hover:bg-slate-50 dark:hover:bg-slate-800 rounded cursor-pointer select-none"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <Checkbox
                                checked={column.bool !== false}
                                onCheckedChange={() => {
                                  const updated = [...activeColumns];
                                  updated[index] = {
                                    ...updated[index],
                                    bool: column.bool === false ? true : false,
                                  };
                                  updateColumns(updated);
                                }}
                                className="border-slate-300 dark:border-slate-750"
                              />
                              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 capitalize">
                                {typeof column.header === 'string' ? column.header : (typeof column.label === 'string' ? column.label : column.key.replace(/[-_]/g, ' '))}
                              </span>
                            </label>
                          ))}
                        </div>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </TableHead>
              ) : actions ? (
                <TableHead className={cn("text-center p-0 sticky right-0 top-0 z-40 bg-slate-50 dark:bg-slate-900 border-l dark:border-slate-850 shadow-[-2px_0_5px_-2px_rgba(0,0,0,0.1)]", compact ? "w-24" : "w-28")}>
                  <div className={cn("flex items-center justify-center text-xs font-extrabold text-slate-500 dark:text-slate-400 uppercase tracking-wider select-none", compact ? "h-8 py-1.5" : "h-10 py-3")}>
                    Actions
                  </div>
                </TableHead>
              ) : null}
            </TableRow>
          </TableHeader>
          <TableBody className="divide-y divide-slate-100 dark:divide-slate-850">
            {loading ? (
              Array.from({ length: Math.min(pageSize || 6, 8) }).map((_, rIdx) => (
                <TableRow key={`skeleton-row-${rIdx}`} className="hover:bg-transparent border-slate-100 dark:border-slate-850">
                  {isSelectableActive && (
                    <TableCell className={cn("p-0 sticky left-0 z-20 bg-white dark:bg-slate-900 border-r dark:border-slate-850", compact ? "w-8" : "w-10")}>
                      <div className={cn("flex items-center justify-center", compact ? "w-8 h-8" : "w-10 h-10")}>
                        <Skeleton className="h-3.5 w-3.5 rounded" />
                      </div>
                    </TableCell>
                  )}

                  {visibleColumns?.map((col, cIdx) => {
                    const keyName = col.sort || col.key;
                    const widths = ['w-3/4', 'w-1/2', 'w-5/6', 'w-2/3', 'w-4/5'];
                    const widthCls = widths[(rIdx + cIdx) % widths.length];

                    return (
                      <TableCell
                        key={`skeleton-cell-${rIdx}-${cIdx}`}
                        className={cn(
                          compact ? "py-2 text-xs" : "py-3.5 text-xs",
                          cIdx !== 0 && "pl-4",
                          col.sticky && "sticky z-10 bg-white dark:bg-slate-900",
                          col.sticky && keyName === lastStickyKey && "border-r dark:border-slate-800 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.1)]",
                          col.className
                        )}
                        style={col.sticky ? { left: `${columnOffsets[keyName]}px`, width: `${col.width || 120}px`, minWidth: `${col.width || 120}px` } : (col.width ? { width: `${col.width}px`, minWidth: `${col.width}px` } : undefined)}
                      >
                        <div className="flex flex-row items-center">
                          <Skeleton className={cn(compact ? "h-3" : "h-4", "rounded-md", widthCls)} />
                        </div>
                      </TableCell>
                    );
                  })}

                  {(actions || showGear) && (
                    <TableCell className={cn(
                      "text-center sticky right-0 z-20 bg-white dark:bg-slate-900 border-l dark:border-slate-850 shadow-[-2px_0_5px_-2px_rgba(0,0,0,0.1)]",
                      compact ? "p-1.5" : "p-2.5",
                      showGear && !actions ? (compact ? "w-10" : "w-12") : (compact ? "w-24" : "w-28")
                    )}>
                      <div className="flex items-center justify-center gap-1.5">
                        <Skeleton className={cn(compact ? "h-6 w-6" : "h-7 w-7", "rounded-md")} />
                        <Skeleton className={cn(compact ? "h-6 w-6" : "h-7 w-7", "rounded-md")} />
                      </div>
                    </TableCell>
                  )}
                </TableRow>
              ))
            ) : paginatedData?.length > 0 ? (
              paginatedData?.map((row, rowIndex) => {
                const absoluteIndex = (activeCurrentPage - 1) * pageSize + rowIndex;
                const isSelected = selectedIds.has(row[activeRowIdKey]);
                const rowCls = typeof rowClassName === 'function' ? rowClassName(row, rowIndex) : rowClassName;
                return (
                  <TableRow
                    key={row[activeRowIdKey] || absoluteIndex}
                    draggable
                    onDragStart={(e) => handleRowDragStart(e, absoluteIndex)}
                    onDragOver={handleRowDragOver}
                    onDrop={(e) => handleRowDrop(e, absoluteIndex)}
                    onClick={(e) => onRowClick?.(row, absoluteIndex, e)}
                    className={cn(
                      "group hover:bg-slate-50/50 dark:hover:bg-slate-955/10 transition-colors border-slate-100 dark:border-slate-850",
                      isSelected && "bg-blue-50/30 dark:bg-blue-950/10",
                      onRowClick && "cursor-pointer",
                      draggedRowIndex === absoluteIndex && "opacity-40 bg-slate-100 dark:bg-slate-800",
                      rowCls
                    )}
                  >
                    {/* Optional Selection Checkbox Cell */}
                    {isSelectableActive && (
                      <TableCell
                        className={cn(
                          "p-0 sticky left-0 z-20 bg-white dark:bg-slate-900 group-hover:bg-slate-50 dark:group-hover:bg-slate-800 border-r dark:border-slate-850",
                          compact ? "w-8" : "w-10"
                        )}
                        style={{ left: 0 }}
                      >
                        <div className={cn("flex items-center justify-center", compact ? "w-8 h-8" : "w-10 h-10")}>
                          <Checkbox
                            checked={isSelected}
                            onCheckedChange={(checked) => handleSelectRow(row, checked)}
                            onClick={(e) => e.stopPropagation()} // Prevent triggering onRowClick
                            className="border-slate-300 dark:border-slate-750 bg-white dark:bg-slate-900 data-checked:bg-blue-600 data-checked:border-blue-600 data-checked:text-white"
                          />
                        </div>
                      </TableCell>
                    )}

                    {visibleColumns?.map((column, colIdx) => {
                      const isSticky = column.sticky;
                      const keyName = column.sort || column.key;
                      return (
                        <TableCell
                          key={colIdx}
                          className={cn(
                            compact ? "py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200" : "py-3 text-xs font-bold text-slate-700 dark:text-slate-200",
                            colIdx !== 0 && "pl-4",
                            isSticky && "sticky z-10 bg-white dark:bg-slate-900 group-hover:bg-slate-50 dark:group-hover:bg-slate-800 transition-colors",
                            isSticky && keyName === lastStickyKey && "dark:border-slate-800 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.1)]",
                            column.className
                          )}
                          style={isSticky ? { left: `${columnOffsets[keyName]}px`, width: `${column.width || 120}px`, minWidth: `${column.width || 120}px` } : (column.width ? { width: `${column.width}px`, minWidth: `${column.width}px` } : undefined)}
                        >
                          <div className="flex flex-row items-center">
                            {colIdx === 0 && (
                              <span className="inline-flex items-center mr-1 cursor-grab active:cursor-grabbing text-slate-300 hover:text-slate-455">
                                <GripVertical className={cn(compact ? "h-2.5 w-2.5" : "h-3 w-3", "inline")} />
                              </span>
                            )}
                            {column.render
                              ? column.render(row, absoluteIndex)
                              : renderCell
                                ? renderCell(row, column)
                                : row[column.sort || column.key] !== undefined && row[column.sort || column.key] !== null
                                  ? String(row[column.sort || column.key])
                                  : '-'}
                          </div>
                        </TableCell>
                      );
                    })}

                    {/* Actions Column Cell */}
                    {(actions || showGear) && (
                      <TableCell className={cn(
                        "text-center sticky right-0 z-20 bg-white dark:bg-slate-900 group-hover:bg-slate-50 dark:group-hover:bg-slate-800 border-l dark:border-slate-850 shadow-[-2px_0_5px_-2px_rgba(0,0,0,0.1)] transition-colors",
                        compact ? "p-1.5" : "p-2.5",
                        showGear && !actions ? (compact ? "w-10" : "w-12") : (compact ? "w-24" : "w-28")
                      )}>
                        {actions ? actions(row) : null}
                      </TableCell>
                    )}
                  </TableRow>
                );
              })
            ) : (
              <TableRow className="hover:bg-transparent">
                <TableCell
                  colSpan={visibleColumns.length + (isSelectableActive ? 1 : 0) + (actions ? 1 : 0)}
                  className="h-28 text-center text-xs font-semibold text-slate-400 dark:text-slate-500"
                >
                  {emptyMessage || (title && title !== 'Records' ? `No ${title.toLowerCase()} found.` : 'No records found.')}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
          {footerRow && (
            <tfoot className="sticky bottom-0 z-30 border-t bg-slate-50 dark:bg-slate-900 font-bold border-slate-100 dark:border-slate-800 shadow-[0_-1px_3px_rgba(0,0,0,0.05)]">
              {footerRow}
            </tfoot>
          )}
        </Table>
        </div>

        {/* MOBILE RESPONSIVE CARDS VIEW (Visible only on mobile screens < md) */}
        {responsiveCards !== false && (
          <div className="block md:hidden p-2.5 sm:p-3 space-y-3">
            {loading ? (
              <div className="space-y-3">
                {Array.from({ length: Math.min(pageSize || 5, 5) }).map((_, i) => (
                  <div
                    key={`mobile-skel-${i}`}
                    className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3"
                  >
                    <div className="flex justify-between items-center">
                      <Skeleton className="h-4 w-28" />
                      <Skeleton className="h-6 w-6 rounded" />
                    </div>
                    <div className="space-y-2">
                      <Skeleton className="h-3.5 w-full" />
                      <Skeleton className="h-3.5 w-4/5" />
                      <Skeleton className="h-3.5 w-3/4" />
                    </div>
                  </div>
                ))}
              </div>
            ) : paginatedData.length === 0 ? (
              <div className="text-center py-10 border-2 border-dashed border-slate-200 dark:border-slate-800 rounded-xl bg-slate-50/50 dark:bg-slate-900/50">
                <p className="text-xs font-semibold text-slate-400 dark:text-slate-500">
                  {emptyMessage || (title && title !== 'Records' ? `No ${title.toLowerCase()} found.` : 'No records found.')}
                </p>
              </div>
            ) : (
              paginatedData.map((row, index) => {
                const absoluteIndex = isServerSide ? (activeCurrentPage - 1) * pageSize + index : index;

                if (renderCard) {
                  return (
                    <React.Fragment key={row[activeRowIdKey] ?? index}>
                      {renderCard(row, absoluteIndex)}
                    </React.Fragment>
                  );
                }

                // 1. Primary Code / Badge column: look for code, id, no, number, ref
                const codeCol = visibleColumns.find((c) =>
                  /code|id|no|number|ref/i.test(String(c.sort || c.key))
                );

                // 2. Title column: look for name, title, customer, supplier, company, vendor, client, subject, desc
                const titleCol =
                  visibleColumns.find(
                    (c) =>
                      c !== codeCol &&
                      /name|title|subject|customer|supplier|company|vendor|client|desc/i.test(
                        String(c.sort || c.key)
                      )
                  ) ||
                  visibleColumns.find((c) => c !== codeCol) ||
                  visibleColumns[0];

                // 3. Status column if present
                const statusCol = visibleColumns.find(
                  (c) =>
                    c !== codeCol &&
                    c !== titleCol &&
                    /status|stage|state/i.test(String(c.sort || c.key))
                );

                // 4. Remaining Detail columns to show in card body
                const detailCols = visibleColumns.filter(
                  (c) => c !== codeCol && c !== titleCol && c !== statusCol
                );

                const primaryCode = codeCol
                  ? codeCol.render
                    ? codeCol.render(row, absoluteIndex)
                    : row[codeCol.sort || codeCol.key]
                  : null;

                const primaryTitle = titleCol
                  ? titleCol.render
                    ? titleCol.render(row, absoluteIndex)
                    : row[titleCol.sort || titleCol.key]
                  : null;

                const statusBadge = statusCol
                  ? statusCol.render
                    ? statusCol.render(row, absoluteIndex)
                    : row[statusCol.sort || statusCol.key]
                  : null;

                const isSelected = selectedIds.has(row[activeRowIdKey]);

                return (
                  <div
                    key={row[activeRowIdKey] ?? index}
                    className={cn(
                      "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 shadow-xs space-y-2.5 transition-all hover:border-slate-300 dark:hover:border-slate-700 text-left",
                      isSelected && "ring-2 ring-blue-500/20 border-blue-500/50 bg-blue-50/10 dark:bg-blue-950/10",
                      onRowClick && "cursor-pointer active:scale-[0.99]"
                    )}
                    onClick={(e) => onRowClick && onRowClick(row, absoluteIndex, e)}
                  >
                    {/* Card Header: Checkbox + Code + Status Badge + Actions */}
                    <div className="flex items-start justify-between gap-2 border-b border-slate-100 dark:border-slate-800/80 pb-2">
                      <div className="min-w-0 space-y-1 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          {isSelectableActive && (
                            <div onClick={(e) => e.stopPropagation()}>
                              <Checkbox
                                checked={isSelected}
                                onCheckedChange={(chk) => handleSelectRow(row, !!chk)}
                                className="border-slate-300 dark:border-slate-750"
                              />
                            </div>
                          )}
                          {primaryCode && (
                            <span className="text-[11px] font-mono font-bold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded">
                              {typeof primaryCode === 'object' ? primaryCode : `#${primaryCode}`}
                            </span>
                          )}
                          {statusBadge && (
                            <span className="inline-flex items-center text-[10px] font-bold">
                              {statusBadge}
                            </span>
                          )}
                        </div>

                        {primaryTitle && (
                          <div className="text-sm font-bold text-slate-900 dark:text-white truncate">
                            {primaryTitle}
                          </div>
                        )}
                      </div>

                      {actions && (
                        <div className="shrink-0" onClick={(e) => e.stopPropagation()}>
                          {actions(row)}
                        </div>
                      )}
                    </div>

                    {/* Card Body: Details Rows */}
                    <div className="space-y-1 text-xs py-0.5">
                      {detailCols.map((col, cIdx) => {
                        const colKey = col.sort || col.key;
                        const headerLabel =
                          col.header || col.label || col.key.replace(/[-_]/g, ' ');
                        const cellVal = col.render
                          ? col.render(row, absoluteIndex)
                          : renderCell
                          ? renderCell(row, col)
                          : row[colKey] !== undefined && row[colKey] !== null
                          ? String(row[colKey])
                          : '-';

                        return (
                          <div
                            key={`detail-${cIdx}-${colKey}`}
                            className="flex items-center justify-between gap-2 py-0.5 border-b border-slate-50 dark:border-slate-800/40 last:border-b-0"
                          >
                            <span className="text-slate-400 dark:text-slate-500 font-medium text-[11px] shrink-0 capitalize">
                              {typeof headerLabel === 'string'
                                ? headerLabel
                                : col.key.replace(/[-_]/g, ' ')}:
                            </span>
                            <span className="font-semibold text-slate-800 dark:text-slate-200 text-xs text-right truncate max-w-[65%]">
                              {cellVal}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>

      {/* Pagination Controls */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 px-2 py-1">
        <div className="flex flex-col sm:flex-row sm:items-center gap-4 text-xs font-semibold text-slate-555 dark:text-slate-400">
          {showRowsPerPage && (
            <label className="flex items-center gap-2">
              <span className="text-slate-500 dark:text-slate-400 font-medium">
                Rows per page:
              </span>
              <select
                aria-label="Rows per page"
                value={pageSize || 10}
                onChange={(e) => {
                  const nextSize = Number(e.target.value);
                  setPageSize(nextSize);
                  if (onChangePageSize) {
                    onChangePageSize(nextSize);
                  } else {
                    setCurrentPage(1);
                    onChangePage?.(1);
                  }
                }}
                disabled={loading}
                className="h-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 text-xs font-bold text-slate-700 dark:text-slate-200 shadow-xs focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 cursor-pointer disabled:opacity-50"
              >
                {Array.from(new Set([...pageSizeOptions, pageSize || 10]))
                  .sort((a, b) => a - b)
                  .map((size) => (
                    <option key={size} value={size}>
                      {size}
                    </option>
                  ))}
              </select>
            </label>
          )}
        </div>
        <div className="flex items-center gap-1">
          <Button
            variant="outline"
            size="icon"
            onClick={() => handlePageChange(1)}
            disabled={activeCurrentPage === 1 || loading}
            className="h-8 w-8 rounded-lg border dark:border-slate-800 text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-900 cursor-pointer"
          >
            <ChevronsLeft className="h-4 w-4" />
          </Button>
          <Button
            variant="outline"
            size="icon"
            onClick={() => handlePageChange(Math.max(activeCurrentPage - 1, 1))}
            disabled={activeCurrentPage === 1 || loading}
            className="h-8 w-8 rounded-lg border dark:border-slate-800 text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-900 cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <div className="flex items-center justify-center text-xs font-bold px-3 text-slate-700 dark:text-slate-300">
            Page {activeCurrentPage} of {activeTotalPages}
          </div>
          <Button
            variant="outline"
            size="icon"
            onClick={() => handlePageChange(Math.min(activeCurrentPage + 1, activeTotalPages))}
            disabled={activeCurrentPage === activeTotalPages || loading}
            className="h-8 w-8 rounded-lg border dark:border-slate-800 text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-900 cursor-pointer"
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
          <Button
            variant="outline"
            size="icon"
            onClick={() => handlePageChange(activeTotalPages)}
            disabled={activeCurrentPage === activeTotalPages || loading}
            className="h-8 w-8 rounded-lg border dark:border-slate-800 text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-900 cursor-pointer"
          >
            <ChevronsRight className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}
