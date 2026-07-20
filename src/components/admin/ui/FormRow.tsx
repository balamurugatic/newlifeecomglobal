import { ReactNode } from "react";

export const FormCard = ({ title, children }: { title?: string; children: ReactNode }) => (
  <div className="bg-white border border-[#E5E7EB] rounded-lg shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
    {title && (
      <div className="px-6 py-4 border-b border-[#E5E7EB]">
        <h3 className="text-base font-semibold text-[#111827]">{title}</h3>
      </div>
    )}
    <div className="p-6">{children}</div>
  </div>
);

export const FormGrid = ({ children }: { children: ReactNode }) => (
  <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-5">{children}</div>
);

interface FieldProps {
  label: string;
  hint?: string;
  required?: boolean;
  children: ReactNode;
  className?: string;
}

export const Field = ({ label, hint, required, children, className }: FieldProps) => (
  <div className={className}>
    <label className="block text-sm font-medium text-[#374151] mb-1.5">
      {label} {required && <span className="text-red-500">*</span>}
    </label>
    {children}
    {hint && <p className="mt-1 text-xs text-[#6B7280]">{hint}</p>}
  </div>
);

export const FormActions = ({ children }: { children: ReactNode }) => (
  <div className="mt-6 pt-5 border-t border-[#E5E7EB] flex items-center justify-end gap-3">
    {children}
  </div>
);
