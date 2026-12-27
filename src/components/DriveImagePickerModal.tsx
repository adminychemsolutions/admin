import React, { useCallback, useEffect, useState } from 'react';
import { FileImage, Loader2, Search, X } from 'lucide-react';
import {
  DriveApiError,
  downloadDriveFileBlob,
  formatDriveDate,
  formatFileSize,
  listDriveFiles,
  type DriveFile,
} from '../lib/googleDrive';
import { GoogleSignInButton } from './GoogleSignInButton';

interface DriveImagePickerModalProps {
  open: boolean;
  needsAuth: boolean;
  isSigningIn: boolean;
  authNotice: string | null;
  accessToken: string | null;
  onSignIn: () => void;
  onAuthExpired: (message?: string) => void;
  onPickFile: (file: File) => Promise<void>;
  onClose: () => void;
}

export const DriveImagePickerModal: React.FC<DriveImagePickerModalProps> = ({
  open,
  needsAuth,
  isSigningIn,
  authNotice,
  accessToken,
  onSignIn,
  onAuthExpired,
  onPickFile,
  onClose,
}) => {
  const [files, setFiles] = useState<DriveFile[]>([]);
  const [loading, setLoading] = useState(false);
  const [pickingId, setPickingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [activeSearch, setActiveSearch] = useState('');

  const loadImages = useCallback(
    async (query: string) => {
      if (!accessToken) return;
      setLoading(true);
      setErrorMsg(null);
      try {
        const res = await listDriveFiles(accessToken, {
          onlyImages: true,
          search: query,
          pageSize: 36,
        });
        setFiles(res.files);
      } catch (err) {
        if (err instanceof DriveApiError && err.status === 401) {
          onAuthExpired('Your Google Drive session expired. Please sign in again.');
          return;
        }
        setErrorMsg(err instanceof Error ? err.message : 'Failed to load images from Drive.');
      } finally {
        setLoading(false);
      }
    },
    [accessToken, onAuthExpired]
  );

  useEffect(() => {
    if (open && !needsAuth && accessToken) {
      void loadImages(activeSearch);
    }
  }, [open, needsAuth, accessToken, activeSearch, loadImages]);

  if (!open) return null;

  const handleSelect = async (df: DriveFile) => {
    if (!accessToken) return;
    setPickingId(df.id);
    setErrorMsg(null);
    try {
      const blob = await downloadDriveFileBlob(accessToken, df.id);
      const imageFile = new File([blob], df.name, {
        type: blob.type || df.mimeType || 'image/png',
      });
      await onPickFile(imageFile);
      onClose();
    } catch (err) {
      if (err instanceof DriveApiError && err.status === 401) {
        onAuthExpired('Your Google Drive session expired. Please sign in again.');
        return;
      }
      setErrorMsg(err instanceof Error ? err.message : 'Could not download selected image.');
    } finally {
      setPickingId(null);
    }
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[80vh] w-full max-w-lg flex-col rounded-2xl border border-[#DCE4DD] bg-white shadow-xl"
      >
        <div className="flex items-center justify-between border-b border-[#E5EAE6] px-5 py-4">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900">
              Pick Image from Google Drive
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Select a photo or logo stored in your Drive.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close picker"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {needsAuth || !accessToken ? (
          <div className="p-8 text-center space-y-4">
            <p className="text-sm text-slate-600">
              Sign in with Google to browse and pick images from your Google Drive.
            </p>
            {authNotice && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                {authNotice}
              </div>
            )}
            <div className="flex justify-center">
              <GoogleSignInButton
                onClick={onSignIn}
                disabled={isSigningIn}
                label={isSigningIn ? 'Connecting...' : 'Sign in with Google'}
              />
            </div>
          </div>
        ) : (
          <>
            <div className="border-b border-[#E5EAE6] px-5 py-3">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setActiveSearch(search.trim());
                }}
                className="flex gap-2"
              >
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Filter images by name..."
                    className="w-full rounded-lg border border-slate-200 py-1.5 pl-8 pr-3 text-xs text-slate-900"
                  />
                </div>
                <button
                  type="submit"
                  className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap"
                >
                  Search
                </button>
              </form>
            </div>

            {errorMsg && (
              <div className="mx-5 mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
                {errorMsg}
              </div>
            )}

            <div className="thin-scroll flex-1 overflow-y-auto px-5 py-3">
              {loading ? (
                <div className="flex items-center justify-center gap-2 py-12 text-xs text-slate-500">
                  <Loader2 className="h-4 w-4 animate-spin text-[#1B652E]" />
                  Loading images...
                </div>
              ) : files.length === 0 ? (
                <div className="py-12 text-center text-xs text-slate-500">
                  No images found in your Google Drive.
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {files.map((df) => (
                    <button
                      key={df.id}
                      type="button"
                      disabled={Boolean(pickingId)}
                      onClick={() => void handleSelect(df)}
                      className="flex w-full items-center justify-between gap-3 py-2.5 text-left transition-colors hover:bg-[#F5F9F5] rounded-lg px-2 disabled:opacity-50"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <FileImage className="h-5 w-5 shrink-0 text-[#1B652E]" />
                        <div className="min-w-0">
                          <div className="truncate text-xs font-medium text-slate-900">
                            {df.name}
                          </div>
                          <div className="text-[11px] text-slate-500 tabular-nums">
                            {formatDriveDate(df.modifiedTime)} · {formatFileSize(df.size)}
                          </div>
                        </div>
                      </div>
                      {pickingId === df.id ? (
                        <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[#1B652E]" />
                      ) : (
                        <span className="shrink-0 text-xs font-medium text-[#1B652E]">
                          Select
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
};
