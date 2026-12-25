/**
 * src/components/river-editor/RiverStudioDialog.tsx
 * Hộp thoại xác nhận / nhập tên nội bộ chuẩn A11y cho River Studio (thay thế window.confirm & window.prompt)
 */

import React from 'react';
import { ModalDialog } from '../ui/ModalDialog';

export interface StudioDialogState {
  mode: 'confirm' | 'prompt';
  title: string;
  message: string;
  confirmLabel: string;
  danger?: boolean;
  inputValue?: string;
  placeholder?: string;
  onConfirm: (value?: string) => void | Promise<void>;
}

interface RiverStudioDialogProps {
  dialog: StudioDialogState | null;
  onChangeInput: (value: string) => void;
  onClose: () => void;
}

export const RiverStudioDialog: React.FC<RiverStudioDialogProps> = ({
  dialog,
  onChangeInput,
  onClose,
}) => {
  if (!dialog) return null;

  const handleConfirm = () => {
    const cb = dialog.onConfirm;
    const val = dialog.inputValue;
    onClose();
    void cb(val);
  };

  return (
    <ModalDialog
      isOpen={Boolean(dialog)}
      onClose={onClose}
      ariaLabelledBy="river-studio-dialog-title"
      overlayClassName="pointer-events-auto"
      className="w-full max-w-md rounded-2xl border border-slate-700 bg-slate-900/97 p-5 shadow-2xl text-slate-100 space-y-4"
    >
      <div className="space-y-1">
        <h3 id="river-studio-dialog-title" className="text-sm font-bold text-white">
          {dialog.title}
        </h3>
        <p className="text-xs text-slate-300 leading-relaxed">{dialog.message}</p>
      </div>
      {dialog.mode === 'prompt' && (
        <input
          type="text"
          aria-label={dialog.title}
          value={dialog.inputValue ?? ''}
          placeholder={dialog.placeholder}
          onChange={(e) => onChangeInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              handleConfirm();
            }
          }}
          className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-xs text-cyan-200 focus:outline-none focus:border-cyan-400"
        />
      )}
      <div className="flex items-center justify-end gap-2 pt-1">
        <button
          type="button"
          onClick={onClose}
          className="px-3.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-300 transition"
        >
          Hủy
        </button>
        <button
          type="button"
          onClick={handleConfirm}
          className={`px-3.5 py-1.5 rounded-xl text-xs font-bold text-white transition ${
            dialog.danger
              ? 'bg-rose-600 hover:bg-rose-500'
              : 'bg-cyan-600 hover:bg-cyan-500'
          }`}
        >
          {dialog.confirmLabel}
        </button>
      </div>
    </ModalDialog>
  );
};
