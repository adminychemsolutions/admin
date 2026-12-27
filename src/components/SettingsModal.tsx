import React, { useRef, useState } from 'react';
import { Cloud, Download, ImagePlus, LogOut, RotateCcw, Trash2, Upload, X } from 'lucide-react';
import type { OrgChartSettings } from '../types/org';
import { GoogleSignInButton } from './GoogleSignInButton';

interface SettingsModalProps {
  open: boolean;
  settings: OrgChartSettings;
  logoSrc?: string;
  secondaryLogoSrc?: string;
  cloudUserEmail?: string | null;
  isSigningIn?: boolean;
  isSyncingCloud?: boolean;
  onSignIn?: () => void;
  onSignOut?: () => void;
  onSyncNow?: () => void;
  onUpdateSettings: (patch: Partial<OrgChartSettings>) => void;
  onUploadLogoFile: (file: File) => void;
  onRemoveLogo: () => void;
  onUploadSecondaryLogoFile: (file: File) => void;
  onRemoveSecondaryLogo: () => void;
  onExportJson: () => void;
  onImportJsonFile: (file: File) => void;
  onResetDefault: () => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  settings,
  logoSrc,
  secondaryLogoSrc,
  cloudUserEmail,
  isSigningIn,
  isSyncingCloud,
  onSignIn,
  onSignOut,
  onSyncNow,
  onUpdateSettings,
  onUploadLogoFile,
  onRemoveLogo,
  onUploadSecondaryLogoFile,
  onRemoveSecondaryLogo,
  onExportJson,
  onImportJsonFile,
  onResetDefault,
  onClose,
}) => {
  const logoInputRef = useRef<HTMLInputElement>(null);
  const secondaryLogoInputRef = useRef<HTMLInputElement>(null);
  const jsonInputRef = useRef<HTMLInputElement>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  if (!open) return null;

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-[#DCE2E9] bg-white shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#E2E6EB] px-6 py-4">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900">
              Chart Settings &amp; Data
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Customize branding, display options, backups, and reset.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="thin-scroll max-h-[75vh] overflow-y-auto px-6 py-5 space-y-5">
          {/* Branding */}
          <section className="space-y-3">
            <div className="text-xs font-semibold text-slate-800">Header &amp; Logo</div>
            <label className="block">
              <span className="text-xs text-slate-600">Organization Title</span>
              <input
                type="text"
                value={settings.orgName}
                onChange={(e) => onUpdateSettings({ orgName: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
              />
            </label>
            <label className="block">
              <span className="text-xs text-slate-600">Subtitle</span>
              <input
                type="text"
                value={settings.subtitle}
                onChange={(e) => onUpdateSettings({ subtitle: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
              />
            </label>

            <div className="flex items-center justify-between gap-3 rounded-xl border border-[#E2E6EB] bg-[#F8FAFC] p-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-12 w-20 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-white p-1">
                  {logoSrc ? (
                    <img
                      src={logoSrc}
                      alt="Company logo preview"
                      referrerPolicy="no-referrer"
                      className="max-h-full max-w-full object-contain"
                    />
                  ) : (
                    <span className="text-[11px] text-slate-400">No logo</span>
                  )}
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-medium text-slate-800">Primary Logo (Left)</div>
                  <div className="text-[11px] text-slate-500">Shown top-left in chart &amp; PNG</div>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <input
                  ref={logoInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) onUploadLogoFile(f);
                    e.currentTarget.value = '';
                  }}
                />
                <button
                  type="button"
                  onClick={() => logoInputRef.current?.click()}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#1B652E] px-2.5 py-1.5 text-xs font-medium text-white hover:bg-[#144D23] whitespace-nowrap"
                >
                  <ImagePlus className="h-3.5 w-3.5" />
                  {logoSrc ? 'Replace' : 'Upload'}
                </button>
                {logoSrc && (
                  <button
                    type="button"
                    onClick={onRemoveLogo}
                    aria-label="Remove logo"
                    className="flex h-7 w-7 items-center justify-center rounded-lg text-red-600 hover:bg-red-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 rounded-xl border border-[#E2E6EB] bg-[#F8FAFC] p-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-12 w-20 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-white p-1">
                  {secondaryLogoSrc ? (
                    <img
                      src={secondaryLogoSrc}
                      alt="Besteam logo preview"
                      referrerPolicy="no-referrer"
                      className="max-h-full max-w-full object-contain"
                    />
                  ) : (
                    <span className="text-[11px] text-slate-400">No logo</span>
                  )}
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-medium text-slate-800">Besteam Logo (Right)</div>
                  <div className="text-[11px] text-slate-500">Shown top-right in chart &amp; PNG</div>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <input
                  ref={secondaryLogoInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) onUploadSecondaryLogoFile(f);
                    e.currentTarget.value = '';
                  }}
                />
                <button
                  type="button"
                  onClick={() => secondaryLogoInputRef.current?.click()}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#1B652E] px-2.5 py-1.5 text-xs font-medium text-white hover:bg-[#144D23] whitespace-nowrap"
                >
                  <ImagePlus className="h-3.5 w-3.5" />
                  {secondaryLogoSrc ? 'Replace' : 'Upload'}
                </button>
                {secondaryLogoSrc && (
                  <button
                    type="button"
                    onClick={onRemoveSecondaryLogo}
                    aria-label="Remove Besteam logo"
                    className="flex h-7 w-7 items-center justify-center rounded-lg text-red-600 hover:bg-red-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          </section>

          {/* Visibility Toggles */}
          <section className="border-t border-[#E2E6EB] pt-4 space-y-2.5">
            <div className="text-xs font-semibold text-slate-800">Card Display</div>
            {(
              [
                { key: 'showPhotos', label: 'Show employee photos / avatars on cards' },
                { key: 'showDuties', label: 'Show responsibilities & duty lists' },
                { key: 'showBrandLabels', label: 'Show YChem / Besteam entity labels' },
                { key: 'showCrossLinks', label: 'Show dashed cross-functional coordination lines' },
              ] as const
            ).map((opt) => (
              <label
                key={opt.key}
                className="flex items-center justify-between gap-3 py-1 text-xs text-slate-700 cursor-pointer"
              >
                <span>{opt.label}</span>
                <input
                  type="checkbox"
                  checked={settings[opt.key]}
                  onChange={(e) => onUpdateSettings({ [opt.key]: e.target.checked })}
                  className="h-4 w-4 rounded border-slate-300 accent-[#1B652E]"
                />
              </label>
            ))}
          </section>

          {/* Cloud Sync */}
          {(onSignIn || onSignOut) && (
            <section className="border-t border-[#E2E6EB] pt-4 space-y-3">
              <div className="text-xs font-semibold text-slate-800">Account &amp; Cloud Sync</div>
              <p className="text-[11px] text-slate-500">
                Sign in with Google to save your organization structure across sessions and devices. Uploaded photos remain stored locally in this browser.
              </p>
              {cloudUserEmail ? (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E2E6EB] bg-[#F8FAFC] p-3">
                  <div className="min-w-0">
                    <div className="truncate text-xs font-medium text-slate-800">
                      {cloudUserEmail}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {onSyncNow && (
                      <button
                        type="button"
                        onClick={onSyncNow}
                        disabled={isSyncingCloud}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#1B652E] px-2.5 py-1.5 text-xs font-medium text-white hover:bg-[#144D23] disabled:opacity-60 whitespace-nowrap"
                      >
                        <Cloud className="h-3.5 w-3.5" />
                        {isSyncingCloud ? 'Saving...' : 'Save Now'}
                      </button>
                    )}
                    {onSignOut && (
                      <button
                        type="button"
                        onClick={onSignOut}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                      >
                        <LogOut className="h-3.5 w-3.5" />
                        Sign Out
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                onSignIn && (
                  <div className="pt-0.5">
                    <GoogleSignInButton
                      onClick={onSignIn}
                      disabled={Boolean(isSigningIn)}
                      label={isSigningIn ? 'Signing in...' : 'Sign in with Google'}
                    />
                  </div>
                )
              )}
            </section>
          )}

          {/* Backup & Restore */}
          <section className="border-t border-[#E2E6EB] pt-4 space-y-3">
            <div className="text-xs font-semibold text-slate-800">Backup &amp; Restore</div>
            <p className="text-[11px] text-slate-500">
              Export a JSON file containing your entire chart and all uploaded photos so you can back up or share with teammates.
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={onExportJson}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5" />
                Export JSON Backup
              </button>
              <input
                ref={jsonInputRef}
                type="file"
                accept="application/json,.json"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) onImportJsonFile(f);
                  e.currentTarget.value = '';
                }}
              />
              <button
                type="button"
                onClick={() => jsonInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
              >
                <Upload className="h-3.5 w-3.5" />
                Import JSON Backup
              </button>
            </div>
          </section>

          {/* Reset */}
          <section className="border-t border-[#E2E6EB] pt-4">
            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset to Original YChem &amp; Besteam Chart
              </button>
            ) : (
              <div className="rounded-xl border border-red-200 bg-red-50 p-3 space-y-2">
                <p className="text-xs text-red-900">
                  This will restore the default organization structure and clear uploaded photos. Consider exporting a JSON backup first.
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onResetDefault();
                      setConfirmReset(false);
                      onClose();
                    }}
                    className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-700"
                  >
                    Yes, Reset Chart
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="rounded-lg px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-red-100/60"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
