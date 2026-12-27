export interface DriveFile {
  id: string;
  name: string;
  mimeType: string;
  size?: string;
  modifiedTime?: string;
  thumbnailLink?: string;
  iconLink?: string;
  webViewLink?: string;
  parents?: string[];
  trashed?: boolean;
}

export class DriveApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'DriveApiError';
    this.status = status;
  }
}

const DRIVE_API = 'https://www.googleapis.com/drive/v3';
const DRIVE_UPLOAD = 'https://www.googleapis.com/upload/drive/v3';

export const FOLDER_MIME = 'application/vnd.google-apps.folder';

async function checkResponse(res: Response): Promise<void> {
  if (res.ok) return;
  let detail = `Google Drive request failed (${res.status})`;
  try {
    const body = await res.json();
    if (body?.error?.message) {
      detail = String(body.error.message);
    }
  } catch {
    // Keep default message
  }
  throw new DriveApiError(detail, res.status);
}

function escapeDriveQueryValue(val: string): string {
  return val.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

export interface ListFilesOptions {
  folderId?: string;
  search?: string;
  onlyImages?: boolean;
  pageSize?: number;
  pageToken?: string;
}

export async function listDriveFiles(
  accessToken: string,
  options: ListFilesOptions = {}
): Promise<{ files: DriveFile[]; nextPageToken?: string }> {
  const { folderId = 'root', search = '', onlyImages = false, pageSize = 40, pageToken } = options;

  const clauses: string[] = ['trashed = false'];
  const trimmedSearch = search.trim();

  if (onlyImages) {
    clauses.push("mimeType contains 'image/'");
  } else if (!trimmedSearch) {
    clauses.push(`'${escapeDriveQueryValue(folderId)}' in parents`);
  }

  if (trimmedSearch) {
    clauses.push(`name contains '${escapeDriveQueryValue(trimmedSearch)}'`);
  }

  const params = new URLSearchParams({
    q: clauses.join(' and '),
    pageSize: String(pageSize),
    fields:
      'nextPageToken,files(id,name,mimeType,size,modifiedTime,thumbnailLink,iconLink,webViewLink,parents)',
    orderBy: 'folder,modifiedTime desc',
    supportsAllDrives: 'true',
    includeItemsFromAllDrives: 'true',
  });
  if (pageToken) params.set('pageToken', pageToken);

  const res = await fetch(`${DRIVE_API}/files?${params.toString()}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  await checkResponse(res);
  const data = await res.json();
  return {
    files: Array.isArray(data.files) ? (data.files as DriveFile[]) : [],
    nextPageToken: typeof data.nextPageToken === 'string' ? data.nextPageToken : undefined,
  };
}

export async function createDriveFolder(
  accessToken: string,
  name: string,
  parentId = 'root'
): Promise<DriveFile> {
  const res = await fetch(`${DRIVE_API}/files?fields=id,name,mimeType,modifiedTime,webViewLink`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      name: name.trim(),
      mimeType: FOLDER_MIME,
      parents: [parentId],
    }),
  });
  await checkResponse(res);
  return (await res.json()) as DriveFile;
}

export async function uploadDriveFile(
  accessToken: string,
  params: {
    name: string;
    blob: Blob;
    mimeType: string;
    parentId?: string;
    description?: string;
  }
): Promise<DriveFile> {
  const metadata: Record<string, unknown> = {
    name: params.name,
    mimeType: params.mimeType,
  };
  if (params.parentId) metadata.parents = [params.parentId];
  if (params.description) metadata.description = params.description;

  const form = new FormData();
  form.append(
    'metadata',
    new Blob([JSON.stringify(metadata)], { type: 'application/json; charset=UTF-8' })
  );
  form.append('file', params.blob, params.name);

  const res = await fetch(
    `${DRIVE_UPLOAD}/files?uploadType=multipart&fields=id,name,mimeType,size,modifiedTime,webViewLink`,
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}` },
      body: form,
    }
  );
  await checkResponse(res);
  return (await res.json()) as DriveFile;
}

export async function updateDriveFileContent(
  accessToken: string,
  fileId: string,
  blob: Blob,
  mimeType: string,
  newName?: string
): Promise<DriveFile> {
  const metadata: Record<string, unknown> = { mimeType };
  if (newName) metadata.name = newName;

  const form = new FormData();
  form.append(
    'metadata',
    new Blob([JSON.stringify(metadata)], { type: 'application/json; charset=UTF-8' })
  );
  form.append('file', blob);

  const res = await fetch(
    `${DRIVE_UPLOAD}/files/${encodeURIComponent(
      fileId
    )}?uploadType=multipart&fields=id,name,mimeType,size,modifiedTime,webViewLink`,
    {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${accessToken}` },
      body: form,
    }
  );
  await checkResponse(res);
  return (await res.json()) as DriveFile;
}

export async function downloadDriveFileBlob(
  accessToken: string,
  fileId: string
): Promise<Blob> {
  const res = await fetch(`${DRIVE_API}/files/${encodeURIComponent(fileId)}?alt=media`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  await checkResponse(res);
  return res.blob();
}

export async function downloadDriveFileText(
  accessToken: string,
  fileId: string
): Promise<string> {
  const res = await fetch(`${DRIVE_API}/files/${encodeURIComponent(fileId)}?alt=media`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  await checkResponse(res);
  return res.text();
}

export async function trashDriveFile(accessToken: string, fileId: string): Promise<void> {
  const res = await fetch(`${DRIVE_API}/files/${encodeURIComponent(fileId)}`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ trashed: true }),
  });
  await checkResponse(res);
}

export async function deleteDriveFilePermanently(
  accessToken: string,
  fileId: string
): Promise<void> {
  const res = await fetch(`${DRIVE_API}/files/${encodeURIComponent(fileId)}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  await checkResponse(res);
}

export function formatFileSize(bytesStr?: string): string {
  if (!bytesStr) return '—';
  const bytes = Number(bytesStr);
  if (!Number.isFinite(bytes) || bytes < 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export function formatDriveDate(iso?: string): string {
  if (!iso) return '—';
  try {
    return new Intl.DateTimeFormat(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }).format(new Date(iso));
  } catch {
    return '—';
  }
}

export function isImageFile(file: DriveFile): boolean {
  return file.mimeType.startsWith('image/');
}

export function isJsonFile(file: DriveFile): boolean {
  return (
    file.mimeType === 'application/json' ||
    file.name.toLowerCase().endsWith('.json')
  );
}
