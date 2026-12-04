import GoogleApi from '../api/googleApi';

const googleApi = new GoogleApi();

export interface RemoteBackupFetchResult {
  exists: boolean;
  folderId: string;
  fileId: string | null;
  modifiedTime: number | null;
  rawData: unknown;
}

export async function ensureAppFolder(token: string): Promise<string> {
  const existing = await googleApi.findAppFolder(token);
  if (existing) return existing;
  const created = await googleApi.createAppFolder(token);
  if (!created) {
    throw new Error('Failed to create MemoFlow folder in Google Drive.');
  }
  return created;
}

export async function downloadInfo(folderId: string, token: string) {
  const fileId = await googleApi.findBackupFile(token, folderId);
  if (fileId === null) {
    throw new Error('No backup file found in Google Drive.');
  }
  const data = await googleApi.downloadBackup(token, fileId);
  return data;
}

export async function fetchRemoteBackup(
  token: string
): Promise<RemoteBackupFetchResult> {
  const folderId = await ensureAppFolder(token);
  const meta = await googleApi.findBackupFileMeta(token, folderId);

  if (!meta) {
    return {
      exists: false,
      folderId,
      fileId: null,
      modifiedTime: null,
      rawData: null,
    };
  }

  const rawData = await googleApi.downloadBackup(token, meta.id);
  const parsedModifiedTime = meta.modifiedTime
    ? Date.parse(meta.modifiedTime)
    : NaN;

  return {
    exists: true,
    folderId,
    fileId: meta.id,
    modifiedTime: Number.isFinite(parsedModifiedTime)
      ? parsedModifiedTime
      : null,
    rawData,
  };
}

export async function uploadFlow(token: string, memoData: unknown) {
  const folderId = await ensureAppFolder(token);
  const fileId = await googleApi.findBackupFile(token, folderId);

  if (!fileId) {
    await googleApi.createBackupFile(token, folderId, memoData);
  } else {
    await googleApi.updateBackupFile(token, fileId, memoData);
  }
}
