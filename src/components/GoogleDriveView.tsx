import React, { useCallback, useEffect, useState } from 'react';
import {
  ChevronRight,
  Download,
  ExternalLink,
  FileImage,
  FileJson,
  FileText,
  Folder,
  FolderPlus,
  HardDrive,
  ImagePlus,
  Loader2,
  LogOut,
  RefreshCw,
  Search,
  Trash2,
  Upload,
  UserCircle2,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  DriveApiError,
  FOLDER_MIME,
  createDriveFolder,
  downloadDriveFileBlob,
  downloadDriveFileText,
  formatDriveDate,
  formatFileSize,
  isImageFile,
  isJsonFile,
  listDriveFiles,
  trashDriveFile,
  updateDriveFileContent,
  uploadDriveFile,
  type DriveFile,
} from '../lib/googleDrive';
import type { OrgChartState, OrgExportBundle, OrgNode } from '../types/org';
import { buildChartBackupBlob, renderChartPngBlob } from '../utils/exportChart';
import { GoogleSignInButton } from './GoogleSignInButton';

interface GoogleDriveViewProps {
  isCheckingAuth: boolean;
  needsAuth: boolean;
  isSigningIn: boolean;
  authNotice: string | null;
  user: User | null;
  accessToken: string | null;
  orgState: OrgChartState;
  images: Record<string, string>;
  onSignIn: () => void;
  onSignOut: () => void;
  onAuthExpired: (message?: string) => void;
  onImportBundle: (bundle: OrgExportBundle) => Promise<void>;
  onUseImageForNode: (nodeId: string, file: File) => Promise<void>;
  onUseImageForLogo: (file: File) => Promise<void>;
  onNotify: (message: string, tone?: 'ok' | 'error') => void;
}

interface FolderCrumb {
  id: string;
  name: string;
}

interface PendingConfirm {
  title: string;
  description: string;
  confirmLabel: string;
  destructive?: boolean;
  action: () => Promise<void>;
}

function slugifyName(name: string): string {
  return (name || 'organization-chart')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

export const GoogleDriveView: React.FC<GoogleDriveViewProps> = ({
  isCheckingAuth,
  needsAuth,
  isSigningIn,
  authNotice,
  user,
  accessToken,
  orgState,
  images,
  onSignIn,
  onSignOut,
  onAuthExpired,
  onImportBundle,
  onUseImageForNode,
  onUseImageForLogo,
  onNotify,
}) => {
  const [breadcrumbs, setBreadcrumbs] = useState<FolderCrumb[]>([
    { id: 'root', name: 'My Drive' },
  ]);
  const [files, setFiles] = useState<DriveFile[]>([]);
  const [loading, setLoading] = useState(false);
  const [busyMessage, setBusyMessage] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [searchInput, setSearchInput] = useState('');
  const [activeSearch, setActiveSearch] = useState('');

  const [newFolderOpen, setNewFolderOpen] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [saveBackupOpen, setSaveBackupOpen] = useState(false);
  const [saveBackupName, setSaveBackupName] = useState('');
  const [assignModalFile, setAssignModalFile] = useState<DriveFile | null>(null);
  const [assignTargetId, setAssignTargetId] = useState<string>('logo');
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirm | null>(null);
  const [confirmRunning, setConfirmRunning] = useState(false);

  const currentFolder = breadcrumbs[breadcrumbs.length - 1];

  const handleApiError = useCallback(
    (err: unknown, fallback: string) => {
      if (err instanceof DriveApiError && err.status === 401) {
        onAuthExpired('Your Google Drive session expired. Please sign in again.');
        return;
      }
      const msg = err instanceof Error ? err.message : fallback;
      setErrorMsg(msg);
      onNotify(msg, 'error');
    },
    [onAuthExpired, onNotify]
  );

  const fetchFiles = useCallback(
    async (folderId: string, search: string) => {
      if (!accessToken) return;
      setLoading(true);
      setErrorMsg(null);
      try {
        const res = await listDriveFiles(accessToken, { folderId, search });
        setFiles(res.files);
      } catch (err) {
        handleApiError(err, 'Could not load files from Google Drive.');
      } finally {
        setLoading(false);
      }
    },
    [accessToken, handleApiError]
  );

  useEffect(() => {
    if (!needsAuth && accessToken) {
      void fetchFiles(currentFolder.id, activeSearch);
    }
  }, [needsAuth, accessToken, currentFolder.id, activeSearch, fetchFiles]);

  const handleOpenFolder = (folder: DriveFile) => {
    setActiveSearch('');
    setSearchInput('');
    setBreadcrumbs((prev) => [...prev, { id: folder.id, name: folder.name }]);
  };

  const handleCrumbClick = (idx: number) => {
    setActiveSearch('');
    setSearchInput('');
    setBreadcrumbs((prev) => prev.slice(0, idx + 1));
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setActiveSearch(searchInput.trim());
  };

  const handleCreateFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accessToken || !newFolderName.trim()) return;
    setBusyMessage('Creating folder...');
    try {
      await createDriveFolder(accessToken, newFolderName.trim(), currentFolder.id);
      setNewFolderName('');
      setNewFolderOpen(false);
      onNotify('Folder created in Google Drive');
      await fetchFiles(currentFolder.id, activeSearch);
    } catch (err) {
      handleApiError(err, 'Failed to create folder.');
    } finally {
      setBusyMessage(null);
    }
  };

  const handleSaveNewBackup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accessToken) return;
    const rawName = saveBackupName.trim() || `${slugifyName(orgState.settings.orgName)}.json`;
    const fileName = rawName.toLowerCase().endsWith('.json') ? rawName : `${rawName}.json`;
    setBusyMessage('Saving chart backup to Drive...');
    try {
      const blob = buildChartBackupBlob(orgState, images);
      await uploadDriveFile(accessToken, {
        name: fileName,
        blob,
        mimeType: 'application/json',
        parentId: currentFolder.id,
        description: `${orgState.settings.orgName} organization chart backup`,
      });
      setSaveBackupOpen(false);
      setSaveBackupName('');
      onNotify(`Saved "${fileName}" to Google Drive`);
      await fetchFiles(currentFolder.id, activeSearch);
    } catch (err) {
      handleApiError(err, 'Failed to save backup to Google Drive.');
    } finally {
      setBusyMessage(null);
    }
  };

  const handleUploadPngSnapshot = async () => {
    if (!accessToken) return;
    setBusyMessage('Rendering & uploading PNG to Drive...');
    try {
      const blob = await renderChartPngBlob(orgState, images);
      const stamp = new Date().toISOString().slice(0, 10);
      const fileName = `${slugifyName(orgState.settings.orgName)}-${stamp}.png`;
      await uploadDriveFile(accessToken, {
        name: fileName,
        blob,
        mimeType: 'image/png',
        parentId: currentFolder.id,
        description: `${orgState.settings.orgName} organization chart PNG export`,
      });
      onNotify(`Uploaded "${fileName}" to Google Drive`);
      await fetchFiles(currentFolder.id, activeSearch);
    } catch (err) {
      handleApiError(err, 'Failed to upload PNG to Google Drive.');
    } finally {
      setBusyMessage(null);
    }
  };

  const handleDownloadFile = async (file: DriveFile) => {
    if (!accessToken) return;
    setBusyMessage(`Downloading ${file.name}...`);
    try {
      const blob = await downloadDriveFileBlob(accessToken, file.id);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = file.name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      handleApiError(err, 'Could not download file.');
    } finally {
      setBusyMessage(null);
    }
  };

  const requestLoadBackup = (file: DriveFile) => {
    setPendingConfirm({
      title: `Load "${file.name}"?`,
      description:
        'This will replace your current organization chart and uploaded photos in the editor with the contents of this Google Drive backup.',
      confirmLabel: 'Load Chart',
      action: async () => {
        if (!accessToken) return;
        const text = await downloadDriveFileText(accessToken, file.id);
        const parsed = JSON.parse(text) as OrgExportBundle;
        if (!parsed?.state || !Array.isArray(parsed.state.nodes)) {
          throw new Error('This file is not a valid organization chart backup.');
        }
        await onImportBundle(parsed);
      },
    });
  };

  const requestOverwriteBackup = (file: DriveFile) => {
    setPendingConfirm({
      title: `Overwrite "${file.name}"?`,
      description:
        'The existing file in your Google Drive will be replaced with your current organization chart and photos.',
      confirmLabel: 'Overwrite File',
      destructive: true,
      action: async () => {
        if (!accessToken) return;
        const blob = buildChartBackupBlob(orgState, images);
        await updateDriveFileContent(accessToken, file.id, blob, 'application/json', file.name);
        onNotify(`Updated "${file.name}" in Google Drive`);
        await fetchFiles(currentFolder.id, activeSearch);
      },
    });
  };

  const requestTrashFile = (file: DriveFile) => {
    setPendingConfirm({
      title: `Move "${file.name}" to Trash?`,
      description:
        'This file will be moved to your Google Drive Trash. You can restore it later from Google Drive if needed.',
      confirmLabel: 'Move to Trash',
      destructive: true,
      action: async () => {
        if (!accessToken) return;
        await trashDriveFile(accessToken, file.id);
        onNotify(`Moved "${file.name}" to Trash`);
        await fetchFiles(currentFolder.id, activeSearch);
      },
    });
  };

  const handleConfirmProceed = async () => {
    if (!pendingConfirm) return;
    setConfirmRunning(true);
    try {
      await pendingConfirm.action();
      setPendingConfirm(null);
    } catch (err) {
      handleApiError(err, 'Action failed. Please try again.');
    } finally {
      setConfirmRunning(false);
    }
  };

  const handleAssignImageConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accessToken || !assignModalFile) return;
    setBusyMessage('Loading image from Drive...');
    try {
      const blob = await downloadDriveFileBlob(accessToken, assignModalFile.id);
      const imageFile = new File([blob], assignModalFile.name, {
        type: blob.type || assignModalFile.mimeType || 'image/png',
      });
      if (assignTargetId === 'logo') {
        await onUseImageForLogo(imageFile);
      } else {
        await onUseImageForNode(assignTargetId, imageFile);
      }
      setAssignModalFile(null);
    } catch (err) {
      handleApiError(err, 'Could not load image from Google Drive.');
    } finally {
      setBusyMessage(null);
    }
  };

  const roleOptions: OrgNode[] = orgState.nodes.filter((n) => n.tier !== 'division');

  // Checking auth state
  if (isCheckingAuth) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-[#F1F5F1] p-6">
        <div className="flex items-center gap-2.5 text-sm text-slate-600">
          <Loader2 className="h-4 w-4 animate-spin text-[#1B652E]" />
          Checking Google Drive connection...
        </div>
      </div>
    );
  }

  // Signed-out connect gate (zero fake data)
  if (needsAuth || !accessToken) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-[#F1F5F1] p-6">
        <div className="w-full max-w-md rounded-2xl border border-[#DCE4DD] bg-white p-8 text-center shadow-[0_10px_36px_-18px_rgba(27,101,46,0.2)]">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#E9F2EB] text-[#1B652E]">
            <HardDrive className="h-6 w-6" />
          </div>
          <h2 className="mt-4 font-display text-xl font-bold text-slate-900">
            Connect Google Drive
          </h2>
          <p className="mt-2 text-sm text-slate-600 leading-relaxed">
            Sign in with your Google account to save and restore organization chart backups, upload exported PNG charts, browse your folders, and insert staff photos directly from Google Drive.
          </p>

          {authNotice && (
            <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
              {authNotice}
            </div>
          )}

          <div className="mt-6 flex justify-center">
            <GoogleSignInButton
              onClick={onSignIn}
              disabled={isSigningIn}
              label={isSigningIn ? 'Connecting...' : 'Sign in with Google'}
            />
          </div>

          <p className="mt-4 text-[11px] text-slate-500">
            Your access token stays only in memory for this session and clears when you sign out.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="thin-scroll h-full w-full overflow-y-auto bg-[#F1F5F1] px-6 py-6">
      <div className="mx-auto max-w-[1220px] space-y-5">
        {/* Account & Header Row */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#DCE4DD] pb-4">
          <div className="min-w-0">
            <h2 className="font-display text-xl font-bold text-slate-900 tracking-tight">
              Google Drive
            </h2>
            <div className="mt-1 flex items-center gap-2 text-xs text-slate-600">
              {user?.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || 'Google user'}
                  referrerPolicy="no-referrer"
                  className="h-5 w-5 rounded-full object-cover"
                />
              ) : (
                <UserCircle2 className="h-4 w-4 text-slate-400" />
              )}
              <span className="truncate font-medium">{user?.displayName || 'Connected'}</span>
              {user?.email && (
                <>
                  <span aria-hidden="true" className="text-slate-300">
                    ·
                  </span>
                  <span className="truncate text-slate-500">{user.email}</span>
                </>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setSaveBackupName(`${slugifyName(orgState.settings.orgName)}.json`);
                setSaveBackupOpen(true);
              }}
              disabled={Boolean(busyMessage)}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#1B652E] px-3.5 text-xs font-medium text-white transition-colors hover:bg-[#144D23] disabled:opacity-60 whitespace-nowrap"
            >
              <Upload className="h-3.5 w-3.5" />
              Save Chart Backup
            </button>
            <button
              type="button"
              onClick={() => void handleUploadPngSnapshot()}
              disabled={Boolean(busyMessage)}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#DCE4DD] bg-white px-3 text-xs font-medium text-slate-700 transition-colors hover:border-[#1B652E] hover:text-[#1B652E] disabled:opacity-60 whitespace-nowrap"
            >
              <ImagePlus className="h-3.5 w-3.5" />
              Upload PNG
            </button>
            <button
              type="button"
              onClick={() => setNewFolderOpen(true)}
              disabled={Boolean(busyMessage)}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#DCE4DD] bg-white px-3 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-60 whitespace-nowrap"
            >
              <FolderPlus className="h-3.5 w-3.5" />
              New Folder
            </button>
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#DCE4DD] bg-white px-3 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 whitespace-nowrap"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </button>
          </div>
        </div>

        {/* Busy indicator banner */}
        {busyMessage && (
          <div className="flex items-center gap-2 rounded-xl border border-[#C6D8C9] bg-[#E9F2EB] px-4 py-2.5 text-xs font-medium text-[#1B652E]">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            {busyMessage}
          </div>
        )}

        {/* Inline Error Banner */}
        {errorMsg && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-800">
            <span>{errorMsg}</span>
            <button
              type="button"
              onClick={() => void fetchFiles(currentFolder.id, activeSearch)}
              className="font-medium underline hover:text-red-950 whitespace-nowrap"
            >
              Retry
            </button>
          </div>
        )}

        {/* Breadcrumbs & Search */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <nav className="flex items-center gap-1 text-xs text-slate-600 min-w-0 flex-wrap" aria-label="Drive folders">
            {breadcrumbs.map((crumb, idx) => (
              <React.Fragment key={crumb.id}>
                {idx > 0 && <ChevronRight className="h-3.5 w-3.5 text-slate-400 shrink-0" />}
                <button
                  type="button"
                  onClick={() => handleCrumbClick(idx)}
                  className={`rounded-md px-1.5 py-1 transition-colors whitespace-nowrap ${
                    idx === breadcrumbs.length - 1 && !activeSearch
                      ? 'font-semibold text-[#1B652E]'
                      : 'hover:bg-white hover:text-slate-900'
                  }`}
                >
                  {crumb.name}
                </button>
              </React.Fragment>
            ))}
            {activeSearch && (
              <>
                <ChevronRight className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                <span className="px-1.5 py-1 font-medium text-slate-700">
                  Search: &ldquo;{activeSearch}&rdquo;
                </span>
              </>
            )}
          </nav>

          <div className="flex items-center gap-2">
            <form onSubmit={handleSearchSubmit} className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search Drive files..."
                className="w-56 rounded-lg border border-[#DCE4DD] bg-white py-1.5 pl-8 pr-7 text-xs text-slate-900 placeholder:text-slate-400"
              />
              {searchInput && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchInput('');
                    setActiveSearch('');
                  }}
                  aria-label="Clear search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </form>
            <button
              type="button"
              onClick={() => void fetchFiles(currentFolder.id, activeSearch)}
              title="Refresh Drive files"
              aria-label="Refresh Drive files"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#DCE4DD] bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {/* File Table */}
        <div className="overflow-hidden rounded-xl border border-[#DCE4DD] bg-white">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E5EAE6] bg-[#F8FAF8] text-[11.5px] font-medium text-slate-500">
                  <th className="py-2.5 pl-4 pr-3">Name</th>
                  <th className="py-2.5 px-3">Modified</th>
                  <th className="py-2.5 px-3">Size</th>
                  <th className="py-2.5 pl-3 pr-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-[13px]">
                {loading ? (
                  Array.from({ length: 5 }).map((_, i) => (
                    <tr key={i}>
                      <td className="py-3 pl-4 pr-3">
                        <div className="flex items-center gap-3">
                          <div className="h-5 w-5 rounded bg-slate-200 animate-pulse" />
                          <div className="h-3.5 w-48 rounded bg-slate-200 animate-pulse" />
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <div className="h-3 w-20 rounded bg-slate-100 animate-pulse" />
                      </td>
                      <td className="py-3 px-3">
                        <div className="h-3 w-14 rounded bg-slate-100 animate-pulse" />
                      </td>
                      <td className="py-3 pl-3 pr-4">
                        <div className="ml-auto h-6 w-24 rounded bg-slate-100 animate-pulse" />
                      </td>
                    </tr>
                  ))
                ) : files.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-14 text-center text-sm text-slate-500">
                      {activeSearch
                        ? `No Google Drive files matched "${activeSearch}".`
                        : 'This folder is empty. Save your chart backup or upload a PNG snapshot above.'}
                    </td>
                  </tr>
                ) : (
                  files.map((file) => {
                    const folder = file.mimeType === FOLDER_MIME;
                    const img = isImageFile(file);
                    const json = isJsonFile(file);

                    return (
                      <tr key={file.id} className="hover:bg-[#F7FAF7] transition-colors">
                        <td className="py-2.5 pl-4 pr-3">
                          <div className="flex items-center gap-3 min-w-0">
                            {folder ? (
                              <Folder className="h-4.5 w-4.5 shrink-0 text-[#1B652E]" />
                            ) : img ? (
                              <FileImage className="h-4.5 w-4.5 shrink-0 text-sky-600" />
                            ) : json ? (
                              <FileJson className="h-4.5 w-4.5 shrink-0 text-amber-600" />
                            ) : (
                              <FileText className="h-4.5 w-4.5 shrink-0 text-slate-400" />
                            )}
                            {folder ? (
                              <button
                                type="button"
                                onClick={() => handleOpenFolder(file)}
                                className="truncate font-medium text-slate-900 hover:text-[#1B652E] hover:underline text-left"
                              >
                                {file.name}
                              </button>
                            ) : (
                              <span className="truncate font-medium text-slate-800">{file.name}</span>
                            )}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-xs text-slate-500 tabular-nums whitespace-nowrap">
                          {formatDriveDate(file.modifiedTime)}
                        </td>
                        <td className="py-2.5 px-3 text-xs font-mono text-slate-500 tabular-nums whitespace-nowrap">
                          {folder ? 'Folder' : formatFileSize(file.size)}
                        </td>
                        <td className="py-2.5 pl-3 pr-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            {json && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => requestLoadBackup(file)}
                                  className="rounded-lg border border-[#C6D8C9] bg-[#E9F2EB] px-2.5 py-1 text-xs font-medium text-[#1B652E] hover:bg-[#dceadd]"
                                >
                                  Load Chart
                                </button>
                                <button
                                  type="button"
                                  onClick={() => requestOverwriteBackup(file)}
                                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                                >
                                  Update
                                </button>
                              </>
                            )}
                            {img && (
                              <button
                                type="button"
                                onClick={() => {
                                  setAssignModalFile(file);
                                  setAssignTargetId('logo');
                                }}
                                className="rounded-lg border border-[#C6D8C9] bg-[#E9F2EB] px-2.5 py-1 text-xs font-medium text-[#1B652E] hover:bg-[#dceadd]"
                              >
                                Use in Chart
                              </button>
                            )}
                            {!folder && (
                              <button
                                type="button"
                                onClick={() => void handleDownloadFile(file)}
                                title="Download file"
                                aria-label={`Download ${file.name}`}
                                className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                              >
                                <Download className="h-3.5 w-3.5" />
                              </button>
                            )}
                            {file.webViewLink && (
                              <a
                                href={file.webViewLink}
                                target="_blank"
                                rel="noreferrer"
                                title="Open in Google Drive"
                                aria-label={`Open ${file.name} in Google Drive`}
                                className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                              >
                                <ExternalLink className="h-3.5 w-3.5" />
                              </a>
                            )}
                            <button
                              type="button"
                              onClick={() => requestTrashFile(file)}
                              title="Move to Trash"
                              aria-label={`Move ${file.name} to Trash`}
                              className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* New Folder Modal */}
      {newFolderOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]"
          onClick={() => setNewFolderOpen(false)}
        >
          <form
            onSubmit={(e) => void handleCreateFolder(e)}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl border border-[#DCE4DD] bg-white p-6 shadow-xl space-y-4"
          >
            <h3 className="font-display text-base font-semibold text-slate-900">
              Create Google Drive Folder
            </h3>
            <label className="block">
              <span className="text-xs text-slate-600">Folder name</span>
              <input
                type="text"
                autoFocus
                required
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                placeholder="e.g. Org Chart Backups"
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900"
              />
            </label>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setNewFolderOpen(false)}
                className="rounded-lg px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#1B652E] px-4 py-2 text-xs font-medium text-white hover:bg-[#144D23]"
              >
                Create Folder
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Save Backup Modal */}
      {saveBackupOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]"
          onClick={() => setSaveBackupOpen(false)}
        >
          <form
            onSubmit={(e) => void handleSaveNewBackup(e)}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl border border-[#DCE4DD] bg-white p-6 shadow-xl space-y-4"
          >
            <div>
              <h3 className="font-display text-base font-semibold text-slate-900">
                Save Chart Backup to Drive
              </h3>
              <p className="mt-1 text-xs text-slate-500">
                Saves your full structure, edits, logo, and inserted photos into{' '}
                <strong className="text-slate-700">{currentFolder.name}</strong>.
              </p>
            </div>
            <label className="block">
              <span className="text-xs text-slate-600">File name</span>
              <input
                type="text"
                autoFocus
                required
                value={saveBackupName}
                onChange={(e) => setSaveBackupName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900"
              />
            </label>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setSaveBackupOpen(false)}
                className="rounded-lg px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#1B652E] px-4 py-2 text-xs font-medium text-white hover:bg-[#144D23]"
              >
                Save to Drive
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Assign Drive Image Modal */}
      {assignModalFile && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]"
          onClick={() => setAssignModalFile(null)}
        >
          <form
            onSubmit={(e) => void handleAssignImageConfirm(e)}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl border border-[#DCE4DD] bg-white p-6 shadow-xl space-y-4"
          >
            <div>
              <h3 className="font-display text-base font-semibold text-slate-900">
                Insert Image Into Chart
              </h3>
              <p className="mt-1 truncate text-xs text-slate-500">{assignModalFile.name}</p>
            </div>
            <label className="block">
              <span className="text-xs text-slate-600">Assign to</span>
              <select
                value={assignTargetId}
                onChange={(e) => setAssignTargetId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
              >
                <option value="logo">Company Logo (Chart Header)</option>
                {roleOptions.map((n) => (
                  <option key={n.id} value={n.id}>
                    {n.isVacant ? `${n.title} (Open)` : `${n.name} — ${n.title}`}
                  </option>
                ))}
              </select>
            </label>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setAssignModalFile(null)}
                className="rounded-lg px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#1B652E] px-4 py-2 text-xs font-medium text-white hover:bg-[#144D23]"
              >
                Insert Image
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Explicit Confirmation Modal for Mutating / Destructive Actions */}
      {pendingConfirm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[1px]"
          onClick={() => !confirmRunning && setPendingConfirm(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl border border-[#DCE4DD] bg-white p-6 shadow-xl space-y-4"
          >
            <div>
              <h3 className="font-display text-base font-semibold text-slate-900">
                {pendingConfirm.title}
              </h3>
              <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
                {pendingConfirm.description}
              </p>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={confirmRunning}
                onClick={() => setPendingConfirm(null)}
                className="rounded-lg px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={confirmRunning}
                onClick={() => void handleConfirmProceed()}
                className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-medium text-white disabled:opacity-60 ${
                  pendingConfirm.destructive
                    ? 'bg-red-600 hover:bg-red-700'
                    : 'bg-[#1B652E] hover:bg-[#144D23]'
                }`}
              >
                {confirmRunning && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {pendingConfirm.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
