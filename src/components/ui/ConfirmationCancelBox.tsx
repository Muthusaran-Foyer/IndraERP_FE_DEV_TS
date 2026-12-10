import React from "react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Ban } from 'lucide-react';

export interface ConfirmationCancelBoxProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title?: string;
  description?: string;
  code?: string;
  moduleName?: string;
  isCancelling?: boolean;
}

export function ConfirmationCancelBox({
  isOpen,
  onClose,
  onConfirm,
  title,
  description,
  code,
  moduleName = "record",
  isCancelling = false
}: ConfirmationCancelBoxProps) {
  const displayTitle = title || `Cancel Trading ${moduleName}`;
  const displayDesc = description || (
    <>
      Are you sure you want to cancel {moduleName.toLowerCase()}
      {code ? (
        <> <span className="font-semibold text-slate-800 dark:text-slate-200">{code}</span></>
      ) : ''}
      ? The approval status will be set to <span className="font-bold text-amber-600">CANCELLED</span>, allowing you to edit and update it.
    </>
  );

  return (
    <AlertDialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <AlertDialogContent className="dark:bg-slate-900 dark:border-slate-800">
        <AlertDialogHeader>
          <AlertDialogTitle className="dark:text-white flex items-center gap-2">
            <Ban className="h-5 w-5 text-amber-500" /> {displayTitle}
          </AlertDialogTitle>
          <AlertDialogDescription className="dark:text-slate-400">
            {displayDesc}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel onClick={onClose} disabled={isCancelling} className="dark:border-slate-800 dark:hover:bg-slate-800 dark:text-slate-300 cursor-pointer">
            Back
          </AlertDialogCancel>
          <AlertDialogAction
            onClick={(e) => {
              e.preventDefault();
              onConfirm();
            }}
            disabled={isCancelling}
            className="bg-amber-600 hover:bg-amber-700 text-white cursor-pointer"
          >
            {isCancelling ? "Cancelling..." : "Confirm Cancellation"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

