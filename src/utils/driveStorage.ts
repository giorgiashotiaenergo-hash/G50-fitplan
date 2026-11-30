import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth, signInWithPopup, GoogleAuthProvider, onAuthStateChanged, User } from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';
import { WorkoutDay, ExerciseVideoSource } from '../types/workout';

// Initialize Firebase App (reuse singleton if already initialized)
const app = !getApps().length ? initializeApp(firebaseConfig) : getApp();
export const auth = getAuth(app);

const provider = new GoogleAuthProvider();
provider.addScope('https://www.googleapis.com/auth/drive.readonly');
provider.addScope('https://www.googleapis.com/auth/drive');
provider.setCustomParameters({ prompt: 'select_account' });

let isSigningIn = false;
// In-memory only OAuth access token cache (never persisted to storage)
let cachedToken: string | null = null;

export const DEFAULT_DRIVE_FOLDER_ID = '1jgdb_pEevRcrjIcUuQsvfm5DWxD_A3wf';

export interface DriveVideoFile {
  id: string;
  name: string;
  mimeType: string;
  webViewLink?: string;
  embedUrl: string;
}

export interface DriveFolderMetadata {
  id: string;
  name: string;
  mimeType: string;
  webViewLink?: string;
}

export interface DrivePermission {
  id: string;
  emailAddress?: string;
  role: string;
  type: string;
  displayName?: string;
}

/**
 * Exact pre-extracted Google Drive file ID map for all exercises in folder 1jgdb_pEevRcrjIcUuQsvfm5DWxD_A3wf
 */
export const PRESET_DRIVE_VIDEOS: Record<string, string> = {
  barbellbenchpress: '1Syz4v-8Ugqs7I1Tn8odf4hvi0DjOast9',
  barbellbenchpresspowerlift: '1Syz4v-8Ugqs7I1Tn8odf4hvi0DjOast9',
  chestpress: '1Syz4v-8Ugqs7I1Tn8odf4hvi0DjOast9',
  barbellcurl: '1R7CTMeBnrPWVOLXKAjglnbyW18xtjf22',
  barbelldeadlift: '1zehwAum8n1LIO1ssRqKWn7DSlURSZ_Q2',
  barbellhipthrust: '1XkJwC6_ogfLT0pHmFp_34y2Kke5KwTdX',
  barbellinclinebenchpress: '1CK9LySCLiaihGVz-gDUhBURahJjzFrOT',
  inclinechestpress: '1CK9LySCLiaihGVz-gDUhBURahJjzFrOT',
  barbellpreachercurl: '1IO_bHxkbT33ZXVYATN4RHxALK363d35q',
  cableclosegrippulldown: '1g7jT8YcwQYJNeIOolm6vlYZSqhFqzGP4',
  cablepulldown: '1FZbWDOOPkSJVWnxalBCGxIP4UhSOTulI',
  latpulldown: '1FZbWDOOPkSJVWnxalBCGxIP4UhSOTulI',
  straightarmpulldown: '1FZbWDOOPkSJVWnxalBCGxIP4UhSOTulI',
  cablepushdownwithvbar: '1ZZgp-ReekWwzjIkAImASIJKBPWiW8maf',
  cablepushdown: '1JObHpJ79WHYoVXDwqntzK9pOS3zNC4M7',
  tricepspushdown: '1JObHpJ79WHYoVXDwqntzK9pOS3zNC4M7',
  overheadtricepsextension: '1JObHpJ79WHYoVXDwqntzK9pOS3zNC4M7',
  cableseatedrow: '19lRpM0uyUQa901qH8FeM1FZO0UjbGiR8',
  seatedcablerow: '19lRpM0uyUQa901qH8FeM1FZO0UjbGiR8',
  seatedrow: '19lRpM0uyUQa901qH8FeM1FZO0UjbGiR8',
  chestdip: '1TLdJRohx6mkSc-W6s3mzGrZbSDJE1w84',
  dumbbellalternatingcurl: '1WWj74-nzWfvS8G--BeNX3IlQe5r0WEd6',
  dumbbellbicepscurl: '1WWj74-nzWfvS8G--BeNX3IlQe5r0WEd6',
  hammercurl: '1WWj74-nzWfvS8G--BeNX3IlQe5r0WEd6',
  dumbbellbenchpress: '1xQyOI3w9r6ZaIpPzXuG-l6F7UKYxdX4x',
  dumbbellinclinebenchpress: '15MbbQPb6mOScWXodAICxZwGdv38BwIXG',
  dumbbelllateralraise: '1zvJvT7HNPWYmP2vt5AKGYL-ooPMW1D-s',
  lateralraises: '1zvJvT7HNPWYmP2vt5AKGYL-ooPMW1D-s',
  dumbbellshoulderpress: '12g6eR1JN02ue_Cx8KlrRrVBz46IXy9Lj',
  shoulderpress: '12g6eR1JN02ue_Cx8KlrRrVBz46IXy9Lj',
  hangingleghipraisewithabstraps: '1e-leF6edzH-Kgqt2inIsRCkI4szIlLmU',
  lever45legpressplateloaded: '1_6HLaPHbUX3lFt1gEvrsw0_rz4nRv9Kv',
  legpress: '1_6HLaPHbUX3lFt1gEvrsw0_rz4nRv9Kv',
  gobletsquat: '1Kn8qf0HGRN-7FjH5-uXz6DerGMFNIVPS',
  leverbarbellsquatplateloaded: '1Kn8qf0HGRN-7FjH5-uXz6DerGMFNIVPS',
  levercalfextension: '19nrjfU9K7SVgW9W0sPbL51Q-lwlzgaO0',
  calfraises: '19nrjfU9K7SVgW9W0sPbL51Q-lwlzgaO0',
  leverdeclinechestpressplateloaded: '1hMPNQlzDPbc5YfJnNozCxgowcCHbYnC1',
  leverisolaterallateralraise: '12xCRlDKQXbabsQDVgqVr8_y-PXLtt39D',
  leverisolaterallyinglegcurlplateloaded: '1k9haHw98m855kcR_oUD6zhAtvUSz1r6a',
  legcurl: '1k9haHw98m855kcR_oUD6zhAtvUSz1r6a',
  leverisolateralseatedfly: '10zp4HnraUNRiBnlpLBqLj2B1uhvnuSfw',
  pecdeck: '10zp4HnraUNRiBnlpLBqLj2B1uhvnuSfw',
  leverisolateralseatedreverseflypronatedparallelgrip: '1e1-bxcrr2DX3k9LeHZNz_gmDW8T5tlop',
  leverisolateralwidegripseatedrowhighbarplateloaded: '1rVD_0RgiQEboUNfx-s7dTdtrqiDTv2w2',
  leverlegextension: '1OJQRW3tar_TJoknm4nhP3oxMYFc1TqeB',
  legextension: '1OJQRW3tar_TJoknm4nhP3oxMYFc1TqeB',
  leverpreachercurl: '13LcwfHSZ7DnO20MEU3Qu1UonwkdEjEkP',
  leverseatedhipadduction: '1lFZWf4Zr2bqiPdKGCLm3co08v8weyOfm',
  leverseatedlegraisecrunchplateloaded: '16j-cJq6MnFB7Gcf7C3pvdlAkRDhgLUe0',
  abdominalcrunch: '16j-cJq6MnFB7Gcf7C3pvdlAkRDhgLUe0',
  pullup: '1de-eotR4eq-hbxZo-da-2eHRC9LfI92H',
  sledseatedlegpress: '12gPXgGC2Aii2HgL6txFnD-MqPtuzBSqf',
  smithshoulderpress: '1l5Xe9rY6S9X8vasb9zdRDr68Q04fG5Qw',
  weightedcrunch: '1xSprATNkPWVD_83kLAzkBJYcETOYQJvK',
  weightedhyperextension: '1XsG2uH2_6jYd3oLurBHmc6hdbBIjJPJq',
  dumbbelllunges: '12gPXgGC2Aii2HgL6txFnD-MqPtuzBSqf',
};

/**
 * Listen to Firebase auth state and clear in-memory Drive token when signed out
 */
export function initDriveAuth(
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: (user: User | null) => void
): () => void {
  return onAuthStateChanged(auth, (user: User | null) => {
    if (user) {
      if (cachedToken) {
        onAuthSuccess?.(user, cachedToken);
      } else if (!isSigningIn) {
        cachedToken = null;
        onAuthFailure?.(user);
      }
    } else {
      cachedToken = null;
      onAuthFailure?.(null);
    }
  });
}

/**
 * Perform Google OAuth Sign In and request Google Drive access
 */
export async function signInWithGoogleDrive(): Promise<{ user: User; accessToken: string }> {
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Google Drive-ის წვდომის ტოკენი ვერ მიიღო.');
    }
    cachedToken = credential.accessToken;
    return { user: result.user, accessToken: cachedToken };
  } catch (err) {
    console.error('Google Drive sign-in error:', err);
    throw err;
  } finally {
    isSigningIn = false;
  }
}

export async function signOutGoogleDrive(): Promise<void> {
  await auth.signOut();
  cachedToken = null;
}

export function getCachedDriveToken(): string | null {
  return cachedToken;
}

export function clearCachedDriveToken(): void {
  cachedToken = null;
}

export function extractDriveFolderId(input: string): string {
  const trimmed = input.trim();
  const folderMatch = trimmed.match(/folders\/([a-zA-Z0-9_-]+)/);
  if (folderMatch) return folderMatch[1];
  const idMatch = trimmed.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (idMatch) return idMatch[1];
  return trimmed;
}

/**
 * Fetch metadata (including folder name) for a Google Drive folder
 */
export async function getDriveFolderMetadata(
  folderId: string,
  accessToken: string
): Promise<DriveFolderMetadata> {
  const fields = encodeURIComponent('id,name,mimeType,webViewLink');
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(folderId)}?fields=${fields}&supportsAllDrives=true`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  if (!res.ok) {
    if (res.status === 401) {
      cachedToken = null;
      throw new Error('სესიას ვადა გაუვიდა — გთხოვთ თავიდან გაიაროთ Google-ით ავტორიზაცია.');
    }
    const errBody = await res.json().catch(() => ({}));
    throw new Error(errBody?.error?.message || `Google Drive ფოლდერი ვერ მოიძებნა (${res.status})`);
  }
  return res.json();
}

/**
 * Fetch files inside a specific Google Drive folder ID
 */
export async function fetchDriveFolderFiles(
  folderId: string,
  accessToken: string
): Promise<DriveVideoFile[]> {
  try {
    const query = encodeURIComponent(`'${folderId}' in parents and trashed = false`);
    const fields = encodeURIComponent('files(id, name, mimeType, webViewLink)');
    const url = `https://www.googleapis.com/drive/v3/files?q=${query}&fields=${fields}&pageSize=100&supportsAllDrives=true&includeItemsFromAllDrives=true`;

    const res = await fetch(url, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });

    if (!res.ok) {
      if (res.status === 401) {
        cachedToken = null;
      }
      const errText = await res.text();
      console.error('Drive API error response:', res.status, errText);
      throw new Error(`Google Drive-იდან ფაილების წამოღება ვერ მოხერხდა (${res.status})`);
    }

    const data = await res.json();
    const files = data.files || [];

    return files.map((f: { id: string; name: string; mimeType: string; webViewLink?: string }) => ({
      id: f.id,
      name: f.name,
      mimeType: f.mimeType,
      webViewLink: f.webViewLink,
      embedUrl: `https://drive.google.com/file/d/${f.id}/preview`,
    }));
  } catch (err) {
    console.error('Error fetching Google Drive folder files:', err);
    throw err;
  }
}

/**
 * List user/viewer permissions on a Google Drive folder
 */
export async function listDriveFolderPermissions(
  folderId: string,
  accessToken: string
): Promise<DrivePermission[]> {
  const fields = encodeURIComponent('permissions(id,emailAddress,role,type,displayName)');
  const url = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(folderId)}/permissions?fields=${fields}&supportsAllDrives=true`;

  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (!res.ok) {
    if (res.status === 401) cachedToken = null;
    const errBody = await res.json().catch(() => ({}));
    throw new Error(errBody?.error?.message || `უფლებების წაკითხვა ვერ მოხერხდა (${res.status})`);
  }

  const data = await res.json();
  return Array.isArray(data.permissions) ? data.permissions : [];
}

/**
 * Grant a Gmail user access to a Google Drive folder via Google Drive Permissions API
 */
export async function shareDriveFolderWithGmail(
  folderId: string,
  accessToken: string,
  emailAddress: string,
  role: 'reader' | 'writer' = 'reader'
): Promise<DrivePermission> {
  const cleanEmail = emailAddress.trim().toLowerCase();
  const url = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(folderId)}/permissions?sendNotificationEmail=true&supportsAllDrives=true&fields=id,emailAddress,role,type,displayName`;

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      type: 'user',
      role,
      emailAddress: cleanEmail,
    }),
  });

  if (!res.ok) {
    if (res.status === 401) cachedToken = null;
    const errBody = await res.json().catch(() => ({}));
    const msg = errBody?.error?.message || `Google Drive გაზიარება ვერ მოხერხდა (${res.status})`;
    throw new Error(msg);
  }

  return res.json();
}

/**
 * Revoke a user's permission from a Google Drive folder
 */
export async function revokeDriveFolderPermission(
  folderId: string,
  permissionId: string,
  accessToken: string
): Promise<void> {
  const url = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(folderId)}/permissions/${encodeURIComponent(permissionId)}?supportsAllDrives=true`;

  const res = await fetch(url, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (!res.ok) {
    if (res.status === 401) cachedToken = null;
    const errBody = await res.json().catch(() => ({}));
    throw new Error(errBody?.error?.message || `წვდომის გაუქმება ვერ მოხერხდა (${res.status})`);
  }
}

/**
 * Create a new folder in the user's Google Drive
 */
export async function createDriveFolder(
  folderName: string,
  accessToken: string
): Promise<DriveFolderMetadata> {
  const res = await fetch('https://www.googleapis.com/drive/v3/files?fields=id,name,mimeType,webViewLink', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      name: folderName.trim() || 'FitPlan GE - სავარჯიშო ვიდეოები',
      mimeType: 'application/vnd.google-apps.folder',
    }),
  });

  if (!res.ok) {
    if (res.status === 401) cachedToken = null;
    const errBody = await res.json().catch(() => ({}));
    throw new Error(errBody?.error?.message || `Google Drive ფოლდერის შექმნა ვერ მოხერხდა (${res.status})`);
  }

  return res.json();
}

/**
 * Upload a local video File into a specific Google Drive folder using multipart/related Blob
 */
export async function uploadVideoFileToDriveFolder(
  file: File,
  folderId: string,
  accessToken: string
): Promise<DriveVideoFile> {
  const metadata = {
    name: file.name,
    parents: [folderId],
  };

  const boundary = `fitplan_boundary_${Date.now()}_${Math.random().toString(36).slice(2)}`;
  const metaPart =
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${JSON.stringify(metadata)}\r\n` +
    `--${boundary}\r\n` +
    `Content-Type: ${file.type || 'video/mp4'}\r\n\r\n`;
  const closePart = `\r\n--${boundary}--`;

  const bodyBlob = new Blob([metaPart, file, closePart], {
    type: `multipart/related; boundary=${boundary}`,
  });

  const res = await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,mimeType,webViewLink',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body: bodyBlob,
    }
  );

  if (!res.ok) {
    if (res.status === 401) cachedToken = null;
    const errBody = await res.json().catch(() => ({}));
    throw new Error(errBody?.error?.message || `${file.name} ატვირთვა ვერ მოხერხდა (${res.status})`);
  }

  const uploaded = await res.json();
  return {
    id: uploaded.id,
    name: uploaded.name || file.name,
    mimeType: uploaded.mimeType || file.type || 'video/mp4',
    webViewLink: uploaded.webViewLink,
    embedUrl: `https://drive.google.com/file/d/${uploaded.id}/preview`,
  };
}

/**
 * Helper to normalize string for fuzzy matching (stripping extensions, parenthesis, symbols)
 */
export function normalizeName(str: string): string {
  return str
    .toLowerCase()
    .replace(/\.[^/.]+$/, '') // Remove file extensions (.mp4, .mov)
    .replace(/\(.*?\)/g, '') // Remove parenthesis like (power lift), (plate loaded)
    .replace(/[^a-z0-9\u10A0-\u10FF]/g, '') // Keep alphanumeric and Georgian characters
    .trim();
}

/**
 * Smart fuzzy matching to connect Google Drive video files to exercises by name
 */
export function autoMatchDriveFilesToExercises(
  days: WorkoutDay[],
  driveFiles: DriveVideoFile[] = []
): {
  updatedDays: WorkoutDay[];
  matchedCount: number;
} {
  let matchedCount = 0;

  const updatedDays = days.map((day) => ({
    ...day,
    exercises: day.exercises.map((ex) => {
      const normExName = normalizeName(ex.name);
      const rawNormName = ex.name.toLowerCase().replace(/[^a-z0-9]/g, '');

      // 1. Check direct PRESET_DRIVE_VIDEOS map first
      const mappedId = PRESET_DRIVE_VIDEOS[normExName] || PRESET_DRIVE_VIDEOS[rawNormName];

      // 2. Find matching file in driveFiles list if available
      const matchedFile = driveFiles.find((file) => {
        const normFileName = normalizeName(file.name);
        return (
          normFileName === normExName ||
          normFileName.includes(normExName) ||
          normExName.includes(normFileName)
        );
      });

      const fileId = matchedFile?.id || mappedId;
      const fileName = matchedFile?.name || ex.name;

      if (fileId) {
        matchedCount++;
        const driveEmbedUrl = `https://drive.google.com/file/d/${fileId}/preview`;
        const hasLocalUpload =
          ex.videoUrl?.startsWith('local://') ||
          Boolean(ex.videos?.some((v) => v.type === 'local_upload' || v.url?.startsWith('local://')));

        const driveVideoSource: ExerciseVideoSource = {
          id: `drive_${fileId}`,
          title: `📹 ${fileName}`,
          type: 'preset',
          url: driveEmbedUrl,
          isPrimary: !hasLocalUpload,
          createdAt: Date.now(),
        };

        const existingVideos = ex.videos ? ex.videos.filter((v) => !v.id.startsWith('drive_')) : [];
        const updatedVideos = hasLocalUpload
          ? [
              ...existingVideos,
              driveVideoSource,
            ]
          : [driveVideoSource, ...existingVideos.map((v) => ({ ...v, isPrimary: false }))];

        const primaryLocal = existingVideos.find(
          (v) => v.type === 'local_upload' || v.url?.startsWith('local://')
        );
        const preservedLocalUrl =
          ex.videoUrl?.startsWith('local://')
            ? ex.videoUrl
            : primaryLocal?.url || (primaryLocal?.storageKey ? `local://${primaryLocal.storageKey}` : undefined);

        return {
          ...ex,
          videoUrl: hasLocalUpload && preservedLocalUrl ? preservedLocalUrl : driveEmbedUrl,
          videos: updatedVideos,
        };
      }

      return ex;
    }),
  }));

  return { updatedDays, matchedCount };
}

export interface DriveSplitZipFile {
  id: string;
  name: string;
  sizeBytes?: number;
  modifiedTime?: string;
  webViewLink?: string;
  webContentLink?: string;
  shared?: boolean;
  sharedWithMe?: boolean;
  ownerEmail?: string;
}

export function extractDriveFileId(input: string): string {
  const trimmed = input.trim();
  const hashMatch = trimmed.match(/import_drive_zip=([a-zA-Z0-9_-]+)/);
  if (hashMatch) return hashMatch[1];
  const fileMatch = trimmed.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
  if (fileMatch) return fileMatch[1];
  const idMatch = trimmed.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (idMatch) return idMatch[1];
  return trimmed;
}

export async function findOrCreateDriveSplitsFolder(accessToken: string): Promise<string> {
  const folderName = 'FitPlan GE - სპლიტები (ZIP)';
  const query = encodeURIComponent(
    `mimeType = 'application/vnd.google-apps.folder' and name = '${folderName}' and trashed = false`
  );
  const searchRes = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${query}&fields=files(id,name)&pageSize=5`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  if (searchRes.ok) {
    const data = await searchRes.json();
    if (Array.isArray(data.files) && data.files.length > 0) {
      return data.files[0].id as string;
    }
  } else if (searchRes.status === 401) {
    cachedToken = null;
    throw new Error('სესიას ვადა გაუვიდა — თავიდან გაიარეთ Google-ით ავტორიზაცია.');
  }

  const created = await createDriveFolder(folderName, accessToken);
  return created.id;
}

export async function uploadZipSplitToDrive(
  zipBlob: Blob,
  fileName: string,
  splitTitle: string,
  accessToken: string,
  onProgress?: (percent: number) => void
): Promise<DriveSplitZipFile> {
  const folderId = await findOrCreateDriveSplitsFolder(accessToken);

  const metadata = {
    name: fileName,
    mimeType: 'application/zip',
    parents: [folderId],
    appProperties: {
      fitplanType: 'split_zip',
      splitTitle: splitTitle.slice(0, 100),
    },
  };

  const initRes = await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&fields=id,name,size,modifiedTime,webViewLink,webContentLink,shared',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json; charset=UTF-8',
        'X-Upload-Content-Type': 'application/zip',
        'X-Upload-Content-Length': String(zipBlob.size),
      },
      body: JSON.stringify(metadata),
    }
  );

  if (!initRes.ok) {
    if (initRes.status === 401) cachedToken = null;
    const errBody = await initRes.json().catch(() => ({}));
    throw new Error(
      errBody?.error?.message || `Google Drive ატვირთვის ინიციალიზაცია ვერ მოხერხდა (${initRes.status})`
    );
  }

  const uploadUrl = initRes.headers.get('Location');
  if (!uploadUrl) {
    throw new Error('Google Drive ატვირთვის მისამართი ვერ მოიძებნა.');
  }

  const uploaded = await new Promise<any>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', uploadUrl, true);
    xhr.setRequestHeader('Content-Type', 'application/zip');

    xhr.upload.onprogress = (evt) => {
      if (evt.lengthComputable && evt.total > 0) {
        onProgress?.(Math.min(99, Math.round((evt.loaded / evt.total) * 100)));
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          onProgress?.(100);
          resolve(JSON.parse(xhr.responseText));
        } catch {
          reject(new Error('Google Drive პასუხის წაკითხვა ვერ მოხერხდა.'));
        }
      } else {
        if (xhr.status === 401) cachedToken = null;
        reject(new Error(`Google Drive ატვირთვა ვერ მოხერხდა (${xhr.status})`));
      }
    };

    xhr.onerror = () => reject(new Error('ქსელური შეცდომა Google Drive-ზე ატვირთვისას.'));
    xhr.send(zipBlob);
  });

  return {
    id: uploaded.id,
    name: uploaded.name || fileName,
    sizeBytes: uploaded.size ? Number(uploaded.size) : zipBlob.size,
    modifiedTime: uploaded.modifiedTime,
    webViewLink: uploaded.webViewLink,
    webContentLink: uploaded.webContentLink,
    shared: Boolean(uploaded.shared),
  };
}

export async function makeDriveFileAnyoneReadable(
  fileId: string,
  accessToken: string
): Promise<DrivePermission> {
  const url = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}/permissions?supportsAllDrives=true&fields=id,role,type`;
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      type: 'anyone',
      role: 'reader',
    }),
  });

  if (!res.ok) {
    if (res.status === 401) cachedToken = null;
    const errBody = await res.json().catch(() => ({}));
    throw new Error(errBody?.error?.message || `ბმულით გახსნა ვერ მოხერხდა (${res.status})`);
  }

  return res.json();
}

export async function listDriveSplitZips(accessToken: string): Promise<DriveSplitZipFile[]> {
  const query = encodeURIComponent(
    `trashed = false and (name contains '.zip' or mimeType = 'application/zip' or mimeType = 'application/x-zip-compressed')`
  );
  const fields = encodeURIComponent(
    'files(id,name,size,modifiedTime,webViewLink,webContentLink,shared,sharedWithMe,owners(emailAddress))'
  );
  const url = `https://www.googleapis.com/drive/v3/files?q=${query}&fields=${fields}&orderBy=modifiedTime desc&pageSize=30&supportsAllDrives=true&includeItemsFromAllDrives=true`;

  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (!res.ok) {
    if (res.status === 401) cachedToken = null;
    const errBody = await res.json().catch(() => ({}));
    throw new Error(errBody?.error?.message || `Drive ZIP ფაილების წაკითხვა ვერ მოხერხდა (${res.status})`);
  }

  const data = await res.json();
  const files = Array.isArray(data.files) ? data.files : [];
  return files.map((f: any) => ({
    id: f.id,
    name: f.name,
    sizeBytes: f.size ? Number(f.size) : undefined,
    modifiedTime: f.modifiedTime,
    webViewLink: f.webViewLink,
    webContentLink: f.webContentLink,
    shared: Boolean(f.shared),
    sharedWithMe: Boolean(f.sharedWithMe),
    ownerEmail: Array.isArray(f.owners) && f.owners[0]?.emailAddress ? f.owners[0].emailAddress : undefined,
  }));
}

export async function getDriveFileMetadata(
  fileId: string,
  accessToken: string
): Promise<DriveSplitZipFile> {
  const fields = encodeURIComponent(
    'id,name,size,modifiedTime,webViewLink,webContentLink,shared,sharedWithMe,owners(emailAddress)'
  );
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?fields=${fields}&supportsAllDrives=true`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  if (!res.ok) {
    if (res.status === 401) cachedToken = null;
    const errBody = await res.json().catch(() => ({}));
    throw new Error(errBody?.error?.message || `Google Drive ფაილი ვერ მოიძებნა (${res.status})`);
  }
  const f = await res.json();
  return {
    id: f.id,
    name: f.name,
    sizeBytes: f.size ? Number(f.size) : undefined,
    modifiedTime: f.modifiedTime,
    webViewLink: f.webViewLink,
    webContentLink: f.webContentLink,
    shared: Boolean(f.shared),
    sharedWithMe: Boolean(f.sharedWithMe),
    ownerEmail: Array.isArray(f.owners) && f.owners[0]?.emailAddress ? f.owners[0].emailAddress : undefined,
  };
}

export async function downloadDriveZipAsFile(
  fileId: string,
  accessToken: string,
  fileNameFallback = 'split.zip',
  onProgress?: (percent: number) => void
): Promise<File> {
  let resolvedName = fileNameFallback;
  try {
    const meta = await getDriveFileMetadata(fileId, accessToken);
    if (meta.name) resolvedName = meta.name;
  } catch {
    // keep fallback name
  }

  const downloadUrl = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media&supportsAllDrives=true`;

  const blob = await new Promise<Blob>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('GET', downloadUrl, true);
    xhr.setRequestHeader('Authorization', `Bearer ${accessToken}`);
    xhr.responseType = 'blob';

    xhr.onprogress = (evt) => {
      if (evt.lengthComputable && evt.total > 0) {
        onProgress?.(Math.min(99, Math.round((evt.loaded / evt.total) * 100)));
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300 && xhr.response instanceof Blob) {
        onProgress?.(100);
        resolve(xhr.response);
      } else {
        if (xhr.status === 401) cachedToken = null;
        reject(new Error(`Google Drive-იდან გადმოწერა ვერ მოხერხდა (${xhr.status})`));
      }
    };

    xhr.onerror = () => reject(new Error('ქსელური შეცდომა Google Drive-იდან ჩამოტვირთვისას.'));
    xhr.send();
  });

  return new File([blob], resolvedName, { type: 'application/zip' });
}

export async function findOrCreateDriveApkFolder(accessToken: string): Promise<string> {
  const folderName = 'FitPlan GE - APK ფაილები';
  const query = encodeURIComponent(
    `mimeType = 'application/vnd.google-apps.folder' and name = '${folderName}' and trashed = false`
  );
  const searchRes = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${query}&fields=files(id,name)&pageSize=5`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  if (searchRes.ok) {
    const data = await searchRes.json();
    if (Array.isArray(data.files) && data.files.length > 0) {
      return data.files[0].id as string;
    }
  } else if (searchRes.status === 401) {
    cachedToken = null;
    throw new Error('სესიას ვადა გაუვიდა — თავიდან გაიარეთ Google-ით ავტორიზაცია.');
  }

  const created = await createDriveFolder(folderName, accessToken);
  return created.id;
}

export async function uploadApkFileToDrive(
  apkFile: File,
  accessToken: string,
  onProgress?: (percent: number) => void
): Promise<DriveSplitZipFile> {
  const folderId = await findOrCreateDriveApkFolder(accessToken);
  const mimeType = 'application/vnd.android.package-archive';

  const metadata = {
    name: apkFile.name || 'G50-fitplan.apk',
    mimeType,
    parents: [folderId],
    appProperties: {
      fitplanType: 'android_apk',
    },
  };

  const initRes = await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&fields=id,name,size,modifiedTime,webViewLink,webContentLink,shared',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json; charset=UTF-8',
        'X-Upload-Content-Type': mimeType,
        'X-Upload-Content-Length': String(apkFile.size),
      },
      body: JSON.stringify(metadata),
    }
  );

  if (!initRes.ok) {
    if (initRes.status === 401) cachedToken = null;
    const errBody = await initRes.json().catch(() => ({}));
    throw new Error(
      errBody?.error?.message || `Google Drive APK ატვირთვის ინიციალიზაცია ვერ მოხერხდა (${initRes.status})`
    );
  }

  const uploadUrl = initRes.headers.get('Location');
  if (!uploadUrl) {
    throw new Error('Google Drive ატვირთვის მისამართი ვერ მოიძებნა.');
  }

  const uploaded = await new Promise<any>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', uploadUrl, true);
    xhr.setRequestHeader('Content-Type', mimeType);

    xhr.upload.onprogress = (evt) => {
      if (evt.lengthComputable && evt.total > 0) {
        onProgress?.(Math.min(99, Math.round((evt.loaded / evt.total) * 100)));
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          onProgress?.(100);
          resolve(JSON.parse(xhr.responseText));
        } catch {
          reject(new Error('Google Drive პასუხის წაკითხვა ვერ მოხერხდა.'));
        }
      } else {
        if (xhr.status === 401) cachedToken = null;
        reject(new Error(`Google Drive APK ატვირთვა ვერ მოხერხდა (${xhr.status})`));
      }
    };

    xhr.onerror = () => reject(new Error('ქსელური შეცდომა Google Drive-ზე APK ატვირთვისას.'));
    xhr.send(apkFile);
  });

  return {
    id: uploaded.id,
    name: uploaded.name || apkFile.name,
    sizeBytes: uploaded.size ? Number(uploaded.size) : apkFile.size,
    modifiedTime: uploaded.modifiedTime,
    webViewLink: uploaded.webViewLink,
    webContentLink: uploaded.webContentLink,
    shared: Boolean(uploaded.shared),
  };
}


