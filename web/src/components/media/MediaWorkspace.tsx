"use client";

import React, {
  ChangeEvent,
  DragEvent,
  FormEvent,
  MouseEvent,
  useEffect,
  useMemo,
  useState,
} from "react";
import { API } from "@/constants/API";

type PublicShare = {
  userId: string;
  email: string;
  sharedAt: string;
};

type PublicMedia = {
  id: string;
  ownerId: string;
  ownerEmail: string;
  albumId?: string;
  fileName: string;
  contentType: string;
  size: number;
  status: "pending" | "ready";
  sharedWith: PublicShare[];
  createdAt: string;
  updatedAt: string;
};

type PublicAlbum = {
  id: string;
  ownerId: string;
  ownerEmail: string;
  name: string;
  sharedWith: PublicShare[];
  createdAt: string;
  updatedAt: string;
};

type MediaResponse = {
  owned: PublicMedia[];
  shared: PublicMedia[];
  albums?: {
    owned: PublicAlbum[];
    shared: PublicAlbum[];
  };
  pinnedAlbumIds?: string[];
};

type CompletedUploadPart = {
  etag: string;
  partNumber: number;
};

type ResumableUpload = {
  albumId?: string;
  completedParts: CompletedUploadPart[];
  contentType: string;
  fileKey: string;
  fileName: string;
  mediaId: string;
  partSize: number;
  size: number;
  uploadId: string;
};

type UploadProgress = {
  currentFileName: string;
  filePercent: number;
  phase: "idle" | "preparing" | "uploading" | "completing" | "failed";
  queueLoadedBytes: number;
  queuePercent: number;
};

type ViewMode = "all" | "shared" | "folder";

type ContextMenu =
  | {
      item: PublicAlbum;
      type: "folder";
      x: number;
      y: number;
    }
  | {
      item: PublicMedia;
      type: "file";
      x: number;
      y: number;
    };

type ShareModal =
  | {
      item: PublicAlbum;
      type: "folder";
    }
  | {
      item: PublicMedia;
      type: "file";
    };

const MEDIA_FILE_ACCEPT =
  "image/*,video/*,audio/*,.arw,.cr2,.cr3,.dng,.nef,.orf,.raf,.raw,.rw2";
const RESUME_STORAGE_KEY = "photoshots:media-upload-queue";
const UPLOAD_PART_RETRIES = 3;

const MEDIA_FILE_EXTENSIONS = new Set([
  "arw",
  "cr2",
  "cr3",
  "dng",
  "nef",
  "orf",
  "raf",
  "raw",
  "rw2",
]);

const EMPTY_PROGRESS: UploadProgress = {
  currentFileName: "",
  filePercent: 0,
  phase: "idle",
  queueLoadedBytes: 0,
  queuePercent: 0,
};

const formatBytes = (bytes: number) => {
  if (bytes < 1024) {
    return `${bytes} B`;
  }

  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }

  if (bytes < 1024 * 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  return `${(bytes / (1024 * 1024 * 1024)).toFixed(1)} GB`;
};

const getErrorMessage = async (response: Response) => {
  const data = (await response.json().catch(() => ({}))) as { error?: string };
  return data.error ?? "Something went wrong. Please try again.";
};

const getFileContentType = (file: File) => file.type || "application/octet-stream";

const getFileKey = (file: File) =>
  [file.name, file.size, getFileContentType(file)].join(":");

const isMediaFile = (file: File) => {
  if (
    file.type.startsWith("image/") ||
    file.type.startsWith("video/") ||
    file.type.startsWith("audio/")
  ) {
    return true;
  }

  const extension = file.name.split(".").pop()?.toLowerCase() ?? "";

  return MEDIA_FILE_EXTENSIONS.has(extension);
};

const getPartCount = (fileSize: number, partSize: number) =>
  Math.ceil(fileSize / partSize);

const getPartBounds = (file: File, partSize: number, partNumber: number) => {
  const start = (partNumber - 1) * partSize;
  const end = Math.min(start + partSize, file.size);

  return { end, start };
};

const getCompletedBytes = (
  fileSize: number,
  partSize: number,
  completedParts: CompletedUploadPart[]
) =>
  completedParts.reduce((totalBytes, part) => {
    const start = (part.partNumber - 1) * partSize;
    const end = Math.min(start + partSize, fileSize);

    return totalBytes + Math.max(end - start, 0);
  }, 0);

const getUploadPercent = (loadedBytes: number, totalBytes: number) =>
  totalBytes > 0 ? Math.min(100, Math.round((loadedBytes / totalBytes) * 100)) : 0;

const normalizeEtag = (etag: string) => etag.trim();

const getMediaKindLabel = (contentType: string) => {
  if (contentType.startsWith("image/")) {
    return "Image";
  }

  if (contentType.startsWith("video/")) {
    return "Video";
  }

  if (contentType.startsWith("audio/")) {
    return "Audio";
  }

  return "File";
};

const MediaWorkspace = () => {
  const [owned, setOwned] = useState<PublicMedia[]>([]);
  const [shared, setShared] = useState<PublicMedia[]>([]);
  const [ownedAlbums, setOwnedAlbums] = useState<PublicAlbum[]>([]);
  const [sharedAlbums, setSharedAlbums] = useState<PublicAlbum[]>([]);
  const [pinnedAlbumIds, setPinnedAlbumIds] = useState<string[]>([]);
  const [pausedUploads, setPausedUploads] = useState<ResumableUpload[]>([]);
  const [selectedAlbumId, setSelectedAlbumId] = useState("");
  const [viewMode, setViewMode] = useState<ViewMode>("all");
  const [newFolderName, setNewFolderName] = useState("");
  const [shareEmail, setShareEmail] = useState("");
  const [contextMenu, setContextMenu] = useState<ContextMenu | null>(null);
  const [shareModal, setShareModal] = useState<ShareModal | null>(null);
  const [isCreatingFolder, setIsCreatingFolder] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] =
    useState<UploadProgress>(EMPTY_PROGRESS);
  const [busyMediaId, setBusyMediaId] = useState("");
  const [busyAlbumId, setBusyAlbumId] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const allAlbums = useMemo(
    () => [...ownedAlbums, ...sharedAlbums],
    [ownedAlbums, sharedAlbums]
  );
  const selectedAlbum = allAlbums.find((album) => album.id === selectedAlbumId);
  const selectedOwnedAlbum = ownedAlbums.find((album) => album.id === selectedAlbumId);
  const selectedSharedAlbum = sharedAlbums.find(
    (album) => album.id === selectedAlbumId
  );
  const canUploadHere = viewMode === "all" || Boolean(selectedOwnedAlbum);
  const currentTitle =
    viewMode === "shared" ? "Shared with me" : selectedAlbum?.name ?? "All files";
  const currentSubtitle =
    viewMode === "shared"
      ? "Shared files and folders"
      : selectedAlbum
      ? selectedOwnedAlbum
        ? "Folder"
        : `Shared by ${selectedAlbum.ownerEmail}`
      : "Media library";
  const pinnedAlbums = pinnedAlbumIds
    .map((id) => allAlbums.find((album) => album.id === id))
    .filter((album): album is PublicAlbum => Boolean(album));
  const sharedAlbumIds = new Set(sharedAlbums.map((album) => album.id));

  const visibleFolders =
    viewMode === "all"
      ? ownedAlbums
      : viewMode === "shared"
      ? sharedAlbums
      : [];
  const visibleFiles =
    viewMode === "all"
      ? owned.filter((media) => !media.albumId)
      : viewMode === "shared"
      ? shared.filter(
          (media) => media.sharedWith.length > 0 || !media.albumId
        )
      : selectedOwnedAlbum
      ? owned.filter((media) => media.albumId === selectedOwnedAlbum.id)
      : selectedSharedAlbum
      ? shared.filter((media) => media.albumId === selectedSharedAlbum.id)
      : [];
  const isCurrentFolderPinned = selectedAlbum
    ? pinnedAlbumIds.includes(selectedAlbum.id)
    : false;

  const loadMedia = async () => {
    setIsLoading(true);

    try {
      const response = await fetch(API.MEDIA, { cache: "no-store" });

      if (!response.ok) {
        throw new Error(await getErrorMessage(response));
      }

      const data = (await response.json()) as MediaResponse;
      setOwned(data.owned);
      setShared(data.shared);
      setOwnedAlbums(data.albums?.owned ?? []);
      setSharedAlbums(data.albums?.shared ?? []);
      setPinnedAlbumIds(data.pinnedAlbumIds ?? []);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Unable to load media.");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadMedia();
    setPausedUploads(getStoredUploads());
  }, []);

  useEffect(() => {
    const closeContextMenu = () => setContextMenu(null);

    window.addEventListener("click", closeContextMenu);

    return () => window.removeEventListener("click", closeContextMenu);
  }, []);

  const getStoredUploads = () => {
    if (typeof window === "undefined") {
      return [];
    }

    const value = window.localStorage.getItem(RESUME_STORAGE_KEY);

    if (!value) {
      return [];
    }

    try {
      const uploads = JSON.parse(value) as ResumableUpload[];
      return Array.isArray(uploads) ? uploads : [];
    } catch {
      window.localStorage.removeItem(RESUME_STORAGE_KEY);
      return [];
    }
  };

  const saveStoredUploads = (uploads: ResumableUpload[]) => {
    window.localStorage.setItem(RESUME_STORAGE_KEY, JSON.stringify(uploads));
    setPausedUploads(uploads);
  };

  const upsertStoredUpload = (upload: ResumableUpload) => {
    const uploads = getStoredUploads();
    const nextUploads = uploads.filter((item) => item.fileKey !== upload.fileKey);
    nextUploads.push(upload);
    saveStoredUploads(nextUploads);
  };

  const clearStoredUploads = (mediaIds: string[]) => {
    const uploadIds = new Set(mediaIds);
    const remainingUploads = getStoredUploads().filter(
      (upload) => !uploadIds.has(upload.mediaId)
    );

    if (remainingUploads.length > 0) {
      saveStoredUploads(remainingUploads);
    } else {
      window.localStorage.removeItem(RESUME_STORAGE_KEY);
      setPausedUploads([]);
    }
  };

  const getStoredUploadForFile = (file: File) =>
    getStoredUploads().find((upload) => upload.fileKey === getFileKey(file)) ?? null;

  const mergeCompletedParts = (
    currentParts: CompletedUploadPart[],
    nextParts: CompletedUploadPart[]
  ) => {
    const partsByNumber = new Map<number, CompletedUploadPart>();

    for (const part of [...currentParts, ...nextParts]) {
      partsByNumber.set(part.partNumber, {
        etag: normalizeEtag(part.etag),
        partNumber: part.partNumber,
      });
    }

    return Array.from(partsByNumber.values()).sort(
      (a, b) => a.partNumber - b.partNumber
    );
  };

  const requestUploadPart = async (mediaId: string, partNumber: number) => {
    const response = await fetch(API.MEDIA_PARTS(mediaId), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ partNumbers: [partNumber] }),
    });

    if (!response.ok) {
      throw new Error(await getErrorMessage(response));
    }

    return (await response.json()) as {
      existingParts: CompletedUploadPart[];
      parts: { partNumber: number; uploadUrl: string }[];
    };
  };

  const uploadPart = (
    file: File,
    partSize: number,
    partNumber: number,
    uploadUrl: string,
    completedBytes: number,
    onProgress: (loadedBytes: number) => void
  ) =>
    new Promise<CompletedUploadPart>((resolve, reject) => {
      const { end, start } = getPartBounds(file, partSize, partNumber);
      const request = new XMLHttpRequest();

      request.open("PUT", uploadUrl);
      request.setRequestHeader("Content-Type", getFileContentType(file));
      request.upload.onprogress = (event) => {
        if (event.lengthComputable) {
          onProgress(completedBytes + event.loaded);
        }
      };
      request.onerror = () => reject(new Error("Network error during upload."));
      request.onload = () => {
        if (request.status >= 200 && request.status < 300) {
          const etag = request.getResponseHeader("ETag");

          if (!etag) {
            reject(new Error("Upload part completed without an ETag."));
            return;
          }

          resolve({ etag: normalizeEtag(etag), partNumber });
          return;
        }

        reject(new Error("Oracle upload failed. Please try again."));
      };
      request.send(file.slice(start, end));
    });

  const uploadPartWithRetry = async (
    file: File,
    upload: ResumableUpload,
    partNumber: number,
    completedBytes: number,
    onProgress: (loadedBytes: number) => void
  ) => {
    let lastError: unknown;

    for (let attempt = 1; attempt <= UPLOAD_PART_RETRIES; attempt += 1) {
      try {
      const partResponse = await requestUploadPart(upload.mediaId, partNumber);
      const existingParts = mergeCompletedParts(
        upload.completedParts,
        partResponse.existingParts
      );
      upload = {
        ...upload,
        completedParts: existingParts,
      };
      upsertStoredUpload(upload);
      const existingPart = existingParts.find(
        (part) => part.partNumber === partNumber
      );

        if (existingPart) {
          return { existingParts, uploadedPart: existingPart };
        }

        const signedPart = partResponse.parts.find(
          (part) => part.partNumber === partNumber
        );

        if (!signedPart) {
          throw new Error("Unable to prepare upload part.");
        }

        return {
          existingParts,
          uploadedPart: await uploadPart(
            file,
            upload.partSize,
            partNumber,
            signedPart.uploadUrl,
            completedBytes,
            onProgress
          ),
        };
      } catch (uploadError) {
        lastError = uploadError;
      }
    }

    throw lastError instanceof Error ? lastError : new Error("Upload failed.");
  };

  const createUploadBatch = async (files: File[]) => {
    const response = await fetch(API.MEDIA_UPLOADS_BATCH, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        albumId: selectedOwnedAlbum?.id,
        files: files.map((file) => ({
          contentType: getFileContentType(file),
          fileName: file.name,
          size: file.size,
        })),
      }),
    });

    if (!response.ok) {
      throw new Error(await getErrorMessage(response));
    }

    return (await response.json()) as {
      album: PublicAlbum | null;
      uploads: {
        media: PublicMedia;
        partSize: number;
        uploadId: string;
      }[];
    };
  };

  const completeUpload = async (upload: ResumableUpload) => {
    const completeResponse = await fetch(API.MEDIA_COMPLETE(upload.mediaId), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ parts: upload.completedParts }),
    });

    if (!completeResponse.ok) {
      throw new Error(await getErrorMessage(completeResponse));
    }
  };

  const uploadSingleFile = async (
    file: File,
    upload: ResumableUpload,
    completedQueueBytes: number,
    queueTotalBytes: number
  ) => {
    const partCount = getPartCount(file.size, upload.partSize);

    for (let partNumber = 1; partNumber <= partCount; partNumber += 1) {
      if (upload.completedParts.some((part) => part.partNumber === partNumber)) {
        continue;
      }

      const completedBytes = getCompletedBytes(
        file.size,
        upload.partSize,
        upload.completedParts
      );
      const { existingParts, uploadedPart } = await uploadPartWithRetry(
        file,
        upload,
        partNumber,
        completedBytes,
        (loadedBytes) => {
          setUploadProgress({
            currentFileName: file.name,
            filePercent: getUploadPercent(loadedBytes, file.size),
            phase: "uploading",
            queueLoadedBytes: completedQueueBytes + loadedBytes,
            queuePercent: getUploadPercent(
              completedQueueBytes + loadedBytes,
              queueTotalBytes
            ),
          });
        }
      );

      upload = {
        ...upload,
        completedParts: mergeCompletedParts(existingParts, [uploadedPart]),
      };
      upsertStoredUpload(upload);
    }

    setUploadProgress({
      currentFileName: file.name,
      filePercent: 100,
      phase: "completing",
      queueLoadedBytes: completedQueueBytes + file.size,
      queuePercent: getUploadPercent(completedQueueBytes + file.size, queueTotalBytes),
    });
    await completeUpload(upload);

    return upload;
  };

  const startUpload = async (files: File[]) => {
    if (files.length === 0) {
      setError("Choose media files to upload.");
      return;
    }

    if (files.some((file) => !isMediaFile(file))) {
      setError("Choose image, video, audio, or supported RAW media files.");
      return;
    }

    const filesMissingSessions = files.filter((file) => !getStoredUploadForFile(file));

    if (filesMissingSessions.length > 0 && !canUploadHere) {
      setError("You can only upload new files into your own folders.");
      return;
    }

    const queueTotalBytes = files.reduce((totalBytes, file) => totalBytes + file.size, 0);

    setIsUploading(true);
    setUploadProgress({ ...EMPTY_PROGRESS, phase: "preparing" });
    setError("");
    setMessage("");

    try {
      if (filesMissingSessions.length > 0) {
        const batch = await createUploadBatch(filesMissingSessions);

        for (let index = 0; index < filesMissingSessions.length; index += 1) {
          const file = filesMissingSessions[index];
          const upload = batch.uploads[index];

          upsertStoredUpload({
            albumId: upload.media.albumId,
            completedParts: [],
            contentType: getFileContentType(file),
            fileKey: getFileKey(file),
            fileName: file.name,
            mediaId: upload.media.id,
            partSize: upload.partSize,
            size: file.size,
            uploadId: upload.uploadId,
          });
        }
      }

      let completedQueueBytes = 0;
      const completedMediaIds: string[] = [];

      for (const file of files) {
        const storedUpload = getStoredUploadForFile(file);

        if (!storedUpload) {
          throw new Error("Unable to resume upload session.");
        }

        const completedFileBytes = getCompletedBytes(
          file.size,
          storedUpload.partSize,
          storedUpload.completedParts
        );
        setUploadProgress({
          currentFileName: file.name,
          filePercent: getUploadPercent(completedFileBytes, file.size),
          phase: "uploading",
          queueLoadedBytes: completedQueueBytes + completedFileBytes,
          queuePercent: getUploadPercent(
            completedQueueBytes + completedFileBytes,
            queueTotalBytes
          ),
        });

        const completedUpload = await uploadSingleFile(
          file,
          storedUpload,
          completedQueueBytes,
          queueTotalBytes
        );
        completedQueueBytes += file.size;
        completedMediaIds.push(completedUpload.mediaId);
      }

      clearStoredUploads(completedMediaIds);
      setUploadProgress(EMPTY_PROGRESS);
      setMessage(files.length === 1 ? "Upload complete." : `${files.length} uploads complete.`);
      await loadMedia();
    } catch (uploadError) {
      setPausedUploads(getStoredUploads());
      setUploadProgress((currentProgress) => ({
        ...currentProgress,
        phase: getStoredUploads().length > 0 ? "failed" : "idle",
      }));
      setError(
        uploadError instanceof Error ? uploadError.message : "Unable to upload media."
      );
    } finally {
      setIsUploading(false);
    }
  };

  const selectFiles = (event: ChangeEvent<HTMLInputElement>) => {
    startUpload(Array.from(event.target.files ?? []));
    event.target.value = "";
  };

  const selectResumeFile = (
    upload: ResumableUpload,
    event: ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0] ?? null;
    event.target.value = "";

    if (!file) {
      return;
    }

    if (getFileKey(file) !== upload.fileKey) {
      setError(`Choose ${upload.fileName} to resume this upload.`);
      return;
    }

    startUpload([file]);
  };

  const discardPausedUpload = async (upload: ResumableUpload) => {
    setBusyMediaId(upload.mediaId);
    setError("");
    setMessage("");

    try {
      const response = await fetch(API.MEDIA_ABORT(upload.mediaId), {
        method: "POST",
      });

      if (!response.ok) {
        throw new Error(await getErrorMessage(response));
      }

      clearStoredUploads([upload.mediaId]);
      setMessage("Paused upload removed.");
      await loadMedia();
    } catch (discardError) {
      setError(
        discardError instanceof Error
          ? discardError.message
          : "Unable to remove paused upload."
      );
    } finally {
      setBusyMediaId("");
    }
  };

  const dropFiles = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    startUpload(Array.from(event.dataTransfer.files ?? []));
  };

  const createFolder = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!newFolderName.trim()) {
      setError("Enter a folder name.");
      return;
    }

    setIsCreatingFolder(true);
    setError("");
    setMessage("");

    try {
      const response = await fetch(API.ALBUMS, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: newFolderName }),
      });

      if (!response.ok) {
        throw new Error(await getErrorMessage(response));
      }

      const data = (await response.json()) as { album: PublicAlbum };
      setNewFolderName("");
      setViewMode("folder");
      setSelectedAlbumId(data.album.id);
      setMessage("Folder created.");
      await loadMedia();
    } catch (folderError) {
      setError(
        folderError instanceof Error ? folderError.message : "Unable to create folder."
      );
    } finally {
      setIsCreatingFolder(false);
    }
  };

  const openFolder = (album: PublicAlbum) => {
    setViewMode("folder");
    setSelectedAlbumId(album.id);
    setContextMenu(null);
    setMessage("");
    setError("");
  };

  const openAllFiles = () => {
    setViewMode("all");
    setSelectedAlbumId("");
    setMessage("");
    setError("");
  };

  const openShared = () => {
    setViewMode("shared");
    setSelectedAlbumId("");
    setMessage("");
    setError("");
  };

  const openMedia = (media: PublicMedia) => {
    window.location.assign(`/media/${media.id}`);
  };

  const downloadMedia = async (media: PublicMedia) => {
    setBusyMediaId(media.id);
    setError("");
    setMessage("");

    try {
      const response = await fetch(API.MEDIA_DOWNLOAD(media.id), {
        cache: "no-store",
      });

      if (!response.ok) {
        throw new Error(await getErrorMessage(response));
      }

      const data = (await response.json()) as { downloadUrl: string };
      window.location.assign(data.downloadUrl);
    } catch (downloadError) {
      setError(
        downloadError instanceof Error
          ? downloadError.message
          : "Unable to create download link."
      );
    } finally {
      setBusyMediaId("");
    }
  };

  const togglePin = async (album: PublicAlbum) => {
    const nextPinned = !pinnedAlbumIds.includes(album.id);

    setBusyAlbumId(album.id);
    setError("");
    setMessage("");

    try {
      const response = await fetch(API.ALBUM_PIN(album.id), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pinned: nextPinned }),
      });

      if (!response.ok) {
        throw new Error(await getErrorMessage(response));
      }

      setPinnedAlbumIds((currentIds) =>
        nextPinned
          ? [...currentIds.filter((id) => id !== album.id), album.id]
          : currentIds.filter((id) => id !== album.id)
      );
      setMessage(nextPinned ? "Folder pinned." : "Folder unpinned.");
    } catch (pinError) {
      setError(pinError instanceof Error ? pinError.message : "Unable to update pin.");
    } finally {
      setBusyAlbumId("");
      setContextMenu(null);
    }
  };

  const shareItem = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!shareModal) {
      return;
    }

    const isFolder = shareModal.type === "folder";
    const itemId = shareModal.item.id;

    if (isFolder) {
      setBusyAlbumId(itemId);
    } else {
      setBusyMediaId(itemId);
    }

    setError("");
    setMessage("");

    try {
      const response = await fetch(
        isFolder ? API.ALBUM_SHARE(itemId) : API.MEDIA_SHARE(itemId),
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: shareEmail }),
        }
      );

      if (!response.ok) {
        throw new Error(await getErrorMessage(response));
      }

      setShareEmail("");
      setMessage(isFolder ? "Folder shared." : "File shared.");
      await loadMedia();
      const data = await response.json().catch(() => null);

      if (data?.album && isFolder) {
        setShareModal({ type: "folder", item: data.album });
      }

      if (data?.media && !isFolder) {
        setShareModal({ type: "file", item: data.media });
      }
    } catch (shareError) {
      setError(
        shareError instanceof Error ? shareError.message : "Unable to share item."
      );
    } finally {
      setBusyAlbumId("");
      setBusyMediaId("");
    }
  };

  const revokeShare = async (share: PublicShare) => {
    if (!shareModal) {
      return;
    }

    const isFolder = shareModal.type === "folder";
    const itemId = shareModal.item.id;

    if (isFolder) {
      setBusyAlbumId(itemId);
    } else {
      setBusyMediaId(itemId);
    }

    setError("");
    setMessage("");

    try {
      const response = await fetch(
        isFolder ? API.ALBUM_SHARE(itemId) : API.MEDIA_SHARE(itemId),
        {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: share.email }),
        }
      );

      if (!response.ok) {
        throw new Error(await getErrorMessage(response));
      }

      setMessage("Share removed.");
      await loadMedia();
      const data = await response.json().catch(() => null);

      if (data?.album && isFolder) {
        setShareModal({ type: "folder", item: data.album });
      }

      if (data?.media && !isFolder) {
        setShareModal({ type: "file", item: data.media });
      }
    } catch (shareError) {
      setError(
        shareError instanceof Error ? shareError.message : "Unable to remove share."
      );
    } finally {
      setBusyAlbumId("");
      setBusyMediaId("");
    }
  };

  const deleteMedia = async (media: PublicMedia) => {
    const confirmed = window.confirm(`Delete ${media.fileName}?`);

    if (!confirmed) {
      return;
    }

    setBusyMediaId(media.id);
    setError("");
    setMessage("");

    try {
      const response = await fetch(API.MEDIA_DETAIL(media.id), {
        method: "DELETE",
      });

      if (!response.ok) {
        throw new Error(await getErrorMessage(response));
      }

      clearStoredUploads([media.id]);
      setMessage("File deleted.");
      await loadMedia();
    } catch (deleteError) {
      setError(
        deleteError instanceof Error ? deleteError.message : "Unable to delete file."
      );
    } finally {
      setBusyMediaId("");
      setContextMenu(null);
    }
  };

  const deleteAlbum = async (album: PublicAlbum) => {
    const confirmed = window.confirm(
      `Delete ${album.name} and all files inside this folder?`
    );

    if (!confirmed) {
      return;
    }

    setBusyAlbumId(album.id);
    setError("");
    setMessage("");

    try {
      const response = await fetch(API.ALBUM_DETAIL(album.id), {
        method: "DELETE",
      });

      if (!response.ok) {
        throw new Error(await getErrorMessage(response));
      }

      const deletedMediaIds = owned
        .filter((media) => media.albumId === album.id)
        .map((media) => media.id);
      clearStoredUploads(deletedMediaIds);
      setPinnedAlbumIds((ids) => ids.filter((id) => id !== album.id));

      if (selectedAlbumId === album.id) {
        openAllFiles();
      }

      setMessage("Folder deleted.");
      await loadMedia();
    } catch (deleteError) {
      setError(
        deleteError instanceof Error ? deleteError.message : "Unable to delete folder."
      );
    } finally {
      setBusyAlbumId("");
      setContextMenu(null);
    }
  };

  const showContextMenu = (
    event: MouseEvent<HTMLElement>,
    menu: Omit<ContextMenu, "x" | "y">
  ) => {
    event.preventDefault();
    event.stopPropagation();
    setContextMenu({
      ...menu,
      x: event.clientX,
      y: event.clientY,
    } as ContextMenu);
  };

  const showButtonMenu = (
    event: MouseEvent<HTMLButtonElement>,
    menu: Omit<ContextMenu, "x" | "y">
  ) => {
    event.preventDefault();
    event.stopPropagation();
    const rect = event.currentTarget.getBoundingClientRect();
    setContextMenu({
      ...menu,
      x: rect.right - 180,
      y: rect.bottom + 6,
    } as ContextMenu);
  };

  const isOwnedFolder = (album: PublicAlbum) =>
    ownedAlbums.some((ownedAlbum) => ownedAlbum.id === album.id);

  const isOwnedFile = (media: PublicMedia) =>
    owned.some((ownedMedia) => ownedMedia.id === media.id);

  const folderCountText =
    visibleFolders.length === 1 ? "1 folder" : `${visibleFolders.length} folders`;
  const fileCountText =
    visibleFiles.length === 1 ? "1 file" : `${visibleFiles.length} files`;

  return (
    <div className="grid min-h-[680px] overflow-hidden rounded-xl bg-white lg:grid-cols-[230px_minmax(0,1fr)]">
      <aside className="border-b border-steel-300 bg-steel-200 p-4 lg:border-b-0 lg:border-r">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-steel-900">Locations</h2>
          <button
            type="button"
            onClick={loadMedia}
            className="h-8 rounded-md border border-steel-600 bg-white px-3 text-xs font-semibold text-steel-700 shadow-sm transition hover:bg-steel-100"
          >
            Refresh
          </button>
        </div>

        <nav className="mt-5 space-y-1">
          <button
            type="button"
            onClick={openAllFiles}
            className={`flex h-10 w-full items-center gap-3 rounded-md px-3 text-left text-sm font-medium transition ${
              viewMode === "all"
                ? "bg-steel-200 text-steel-800"
                : "text-steel-700 hover:bg-white"
            }`}
          >
            <span className="w-5 text-center" aria-hidden="true">
              A
            </span>
            All files
          </button>
          <button
            type="button"
            onClick={openShared}
            className={`flex h-10 w-full items-center gap-3 rounded-md px-3 text-left text-sm font-medium transition ${
              viewMode === "shared"
                ? "bg-steel-200 text-steel-800"
                : "text-steel-700 hover:bg-white"
            }`}
          >
            <span className="w-5 text-center" aria-hidden="true">
              S
            </span>
            Shared with me
          </button>

          <p className="px-3 pt-5 text-[11px] font-semibold uppercase tracking-[0.12em] text-steel-700">
            Pinned folders
          </p>
          {pinnedAlbums.length === 0 ? (
            <p className="px-3 py-2 text-xs text-steel-700">No pinned folders.</p>
          ) : (
            pinnedAlbums.map((album) => (
              <button
                key={album.id}
                type="button"
                onClick={() => openFolder(album)}
                className={`flex h-10 w-full items-center gap-3 rounded-md px-3 text-left text-sm font-medium transition ${
                  viewMode === "folder" && selectedAlbumId === album.id
                    ? "bg-steel-200 text-steel-800"
                    : "text-steel-700 hover:bg-white"
                }`}
              >
                <span className="w-5 text-center" aria-hidden="true">
                  F
                </span>
                <span className="truncate">{album.name}</span>
              </button>
            ))
          )}
        </nav>
      </aside>

      <section className="flex min-w-0 flex-col">
        <header className="border-b border-steel-300 px-5 py-4">
          <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
            <div className="min-w-0">
              <p className="text-xs font-medium text-steel-700">{currentSubtitle}</p>
              <h2 className="mt-1 truncate text-2xl font-semibold text-steel-900">
                {currentTitle}
              </h2>
              <p className="mt-1 text-xs text-steel-700">
                {folderCountText} - {fileCountText}
              </p>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row">
              {viewMode === "all" ? (
                <form className="flex gap-2" onSubmit={createFolder}>
                  <input
                    type="text"
                    value={newFolderName}
                    onChange={(event) => setNewFolderName(event.target.value)}
                    placeholder="New folder"
                    className="h-10 min-w-0 rounded-md border border-steel-600 bg-white px-3 text-sm outline-none transition placeholder:text-steel-700 focus:border-steel-700 focus:ring-2 focus:ring-steel-300"
                  />
                  <button
                    type="submit"
                    disabled={isCreatingFolder}
                    className="h-10 rounded-md border border-steel-600 bg-white px-3 text-sm font-semibold text-steel-700 shadow-sm transition hover:bg-steel-100 disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    New folder
                  </button>
                </form>
              ) : null}
              <label
                className={`inline-flex h-10 cursor-pointer items-center justify-center rounded-md px-4 text-sm font-semibold shadow-sm transition ${
                  canUploadHere
                    ? "bg-steel-900 text-white hover:bg-steel-800"
                    : "cursor-not-allowed bg-steel-300 text-steel-700"
                }`}
              >
                Upload
                <input
                  type="file"
                  multiple
                  accept={MEDIA_FILE_ACCEPT}
                  onChange={selectFiles}
                  disabled={!canUploadHere || isUploading}
                  className="sr-only"
                />
              </label>
              {selectedAlbum ? (
                <button
                  type="button"
                  onClick={() => togglePin(selectedAlbum)}
                  disabled={busyAlbumId === selectedAlbum.id}
                  className="h-10 rounded-md border border-steel-600 bg-white px-4 text-sm font-semibold text-steel-700 shadow-sm transition hover:bg-steel-100 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  {isCurrentFolderPinned ? "Unpin" : "Pin"}
                </button>
              ) : null}
              {selectedOwnedAlbum ? (
                <>
                  <button
                    type="button"
                    onClick={() => setShareModal({ type: "folder", item: selectedOwnedAlbum })}
                    className="h-10 rounded-md border border-steel-600 bg-white px-4 text-sm font-semibold text-steel-700 shadow-sm transition hover:bg-steel-100"
                  >
                    Share folder
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteAlbum(selectedOwnedAlbum)}
                    disabled={busyAlbumId === selectedOwnedAlbum.id}
                    className="h-10 rounded-md border border-red-200 bg-white px-4 text-sm font-semibold text-red-700 shadow-sm transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    Delete folder
                  </button>
                </>
              ) : null}
            </div>
          </div>
        </header>

        {(isUploading || uploadProgress.phase === "failed") && (
          <div className="border-b border-steel-300 bg-steel-200 px-5 py-3">
            <div className="flex items-center justify-between text-xs font-semibold text-steel-900">
              <span>
                {uploadProgress.phase === "failed"
                  ? "Upload paused"
                  : uploadProgress.currentFileName || "Preparing upload"}
              </span>
              <span>{uploadProgress.queuePercent}%</span>
            </div>
            <div
              className="mt-2 h-2 overflow-hidden rounded-full bg-steel-300"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={uploadProgress.queuePercent}
            >
              <div
                className="h-full rounded-full bg-steel-900 transition-all"
                style={{ width: `${uploadProgress.queuePercent}%` }}
              />
            </div>
            <p className="mt-1 text-xs text-steel-900">
              Current file {uploadProgress.filePercent}% -{" "}
              {formatBytes(uploadProgress.queueLoadedBytes)} uploaded
            </p>
          </div>
        )}

        {!isUploading && pausedUploads.length > 0 ? (
          <div className="border-b border-steel-300 bg-amber-50 px-5 py-3">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <p className="text-sm font-semibold text-amber-900">
                  {pausedUploads.length === 1
                    ? "Paused upload"
                    : `${pausedUploads.length} paused uploads`}
                </p>
                <p className="mt-1 text-xs text-amber-800">
                  Select the same local file to continue from uploaded parts.
                </p>
              </div>
            </div>
            <div className="mt-3 space-y-2">
              {pausedUploads.map((upload) => {
                const uploadedBytes = getCompletedBytes(
                  upload.size,
                  upload.partSize,
                  upload.completedParts
                );

                return (
                  <div
                    key={upload.mediaId}
                    className="flex flex-col gap-2 rounded-md border border-amber-200 bg-white px-3 py-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-steel-900">
                        {upload.fileName}
                      </p>
                      <p className="mt-1 text-xs text-steel-700">
                        {formatBytes(uploadedBytes)} / {formatBytes(upload.size)} saved
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <label className="inline-flex h-9 cursor-pointer items-center rounded-md bg-steel-900 px-3 text-xs font-semibold text-white shadow-sm transition hover:bg-steel-800">
                        Resume
                        <input
                          type="file"
                          accept={MEDIA_FILE_ACCEPT}
                          onChange={(event) => selectResumeFile(upload, event)}
                          className="sr-only"
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() => discardPausedUpload(upload)}
                        disabled={busyMediaId === upload.mediaId}
                        className="h-9 rounded-md border border-red-200 bg-white px-3 text-xs font-semibold text-red-700 shadow-sm transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-45"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : null}

        {(message || error) && (
          <div className="border-b border-steel-300 px-5 py-3">
            {message ? (
              <p className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-700">
                {message}
              </p>
            ) : null}
            {error ? (
              <p className="mt-2 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                {error}
              </p>
            ) : null}
          </div>
        )}

        <div
          onDragOver={(event) => {
            event.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={dropFiles}
          className={`flex-1 overflow-auto p-5 transition ${
            isDragging && canUploadHere ? "bg-steel-200" : "bg-white"
          }`}
        >
          <div
            className={`mb-5 flex min-h-[92px] items-center justify-center rounded-lg border border-dashed px-4 py-5 text-center text-sm transition ${
              canUploadHere
                ? "border-steel-600 text-steel-700"
                : "border-steel-300 bg-steel-100 text-steel-700"
            }`}
          >
            {canUploadHere
              ? "Drop files here to upload into this location."
              : "This location is read-only."}
          </div>

          {isLoading ? (
            <div className="rounded-lg border border-steel-300 bg-white px-4 py-5 text-sm text-steel-700">
              Loading files...
            </div>
          ) : visibleFolders.length + visibleFiles.length === 0 ? (
            <div className="rounded-lg border border-steel-300 bg-white px-4 py-5 text-sm text-steel-700">
              This location is empty.
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
              {visibleFolders.map((album) => (
                <article
                  key={album.id}
                  onContextMenu={(event) =>
                    showContextMenu(event, { type: "folder", item: album })
                  }
                  className="group rounded-lg border border-steel-300 bg-white px-4 py-4 shadow-sm transition hover:border-steel-400 hover:bg-steel-200/30"
                >
                  <div className="flex items-start justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => openFolder(album)}
                      onDoubleClick={() => openFolder(album)}
                      className="block min-w-0 flex-1 text-left"
                    >
                      <div className="flex h-12 w-14 items-center justify-center rounded-md bg-steel-200 text-xs font-semibold text-steel-800">
                        FOLDER
                      </div>
                      <p className="mt-3 truncate text-sm font-semibold text-steel-900">
                        {album.name}
                      </p>
                      <p className="mt-1 text-xs text-steel-700">
                        {isOwnedFolder(album) ? "Folder" : `Shared by ${album.ownerEmail}`}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={(event) =>
                        showButtonMenu(event, { type: "folder", item: album })
                      }
                      className="h-8 w-8 rounded-md text-sm font-semibold text-steel-700 transition hover:bg-steel-200"
                      aria-label={`More actions for ${album.name}`}
                    >
                      ...
                    </button>
                  </div>
                </article>
              ))}

              {visibleFiles.map((media) => {
                const ownedFile = isOwnedFile(media);

                return (
                  <article
                    key={media.id}
                    onContextMenu={(event) =>
                      showContextMenu(event, { type: "file", item: media })
                    }
                    className="rounded-lg border border-steel-300 bg-white px-4 py-4 shadow-sm transition hover:border-steel-400 hover:bg-steel-200/30"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <button
                        type="button"
                        onDoubleClick={() => openMedia(media)}
                        className="block min-w-0 flex-1 text-left"
                      >
                        <div className="flex h-12 w-10 items-center justify-center rounded-md bg-steel-200 text-xs font-semibold text-steel-700">
                          FILE
                        </div>
                        <p className="mt-3 truncate text-sm font-semibold text-steel-900">
                          {media.fileName}
                        </p>
                        <p className="mt-1 text-xs text-steel-700">
                          {getMediaKindLabel(media.contentType)} - {formatBytes(media.size)}
                        </p>
                        <p className="mt-1 text-xs text-steel-700">{media.status}</p>
                      </button>
                      <button
                        type="button"
                        onClick={(event) =>
                          showButtonMenu(event, { type: "file", item: media })
                        }
                        className="h-8 w-8 rounded-md text-sm font-semibold text-steel-700 transition hover:bg-steel-200"
                        aria-label={`More actions for ${media.fileName}`}
                      >
                        ...
                      </button>
                    </div>
                    {media.sharedWith.length > 0 && ownedFile ? (
                      <p className="mt-3 truncate border-t border-steel-200 pt-2 text-xs text-steel-700">
                        Shared with {media.sharedWith.map((share) => share.email).join(", ")}
                      </p>
                    ) : null}
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {contextMenu ? (
        <div
          className="fixed z-50 w-44 rounded-md border border-steel-300 bg-white py-1 text-sm shadow-xl"
          style={{ left: contextMenu.x, top: contextMenu.y }}
          onClick={(event) => event.stopPropagation()}
        >
          {contextMenu.type === "folder" ? (
            <>
              <button
                type="button"
                onClick={() => openFolder(contextMenu.item)}
                className="block w-full px-3 py-2 text-left text-steel-700 hover:bg-steel-100"
              >
                Open
              </button>
              <button
                type="button"
                onClick={() => togglePin(contextMenu.item)}
                className="block w-full px-3 py-2 text-left text-steel-700 hover:bg-steel-100"
              >
                {pinnedAlbumIds.includes(contextMenu.item.id) ? "Unpin" : "Pin"}
              </button>
              {isOwnedFolder(contextMenu.item) ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setShareModal({ type: "folder", item: contextMenu.item });
                      setContextMenu(null);
                    }}
                    className="block w-full px-3 py-2 text-left text-steel-700 hover:bg-steel-100"
                  >
                    Share
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteAlbum(contextMenu.item)}
                    className="block w-full px-3 py-2 text-left text-red-700 hover:bg-red-50"
                  >
                    Delete
                  </button>
                </>
              ) : null}
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => openMedia(contextMenu.item)}
                className="block w-full px-3 py-2 text-left text-steel-700 hover:bg-steel-100"
              >
                Open
              </button>
              <button
                type="button"
                onClick={() => downloadMedia(contextMenu.item)}
                className="block w-full px-3 py-2 text-left text-steel-700 hover:bg-steel-100"
              >
                Download
              </button>
              {isOwnedFile(contextMenu.item) ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setShareModal({ type: "file", item: contextMenu.item });
                      setContextMenu(null);
                    }}
                    className="block w-full px-3 py-2 text-left text-steel-700 hover:bg-steel-100"
                  >
                    Share
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteMedia(contextMenu.item)}
                    className="block w-full px-3 py-2 text-left text-red-700 hover:bg-red-50"
                  >
                    Delete
                  </button>
                </>
              ) : null}
            </>
          )}
        </div>
      ) : null}

      {shareModal ? (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-steel-900/30 px-4">
          <div className="w-full max-w-md rounded-lg bg-white p-5 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <p className="text-xs font-medium uppercase tracking-[0.12em] text-steel-700">
                  Share {shareModal.type === "folder" ? "folder" : "file"}
                </p>
                <h2 className="mt-1 truncate text-lg font-semibold text-steel-900">
                  {shareModal.type === "folder"
                    ? shareModal.item.name
                    : shareModal.item.fileName}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShareModal(null);
                  setShareEmail("");
                }}
                className="h-8 w-8 rounded-md text-steel-700 transition hover:bg-steel-200"
                aria-label="Close share dialog"
              >
                x
              </button>
            </div>

            <form className="mt-5 flex gap-2" onSubmit={shareItem}>
              <input
                type="email"
                value={shareEmail}
                onChange={(event) => setShareEmail(event.target.value)}
                placeholder="registered@email.com"
                className="h-10 min-w-0 flex-1 rounded-md border border-steel-600 bg-white px-3 text-sm outline-none transition placeholder:text-steel-700 focus:border-steel-700 focus:ring-2 focus:ring-steel-300"
              />
              <button
                type="submit"
                disabled={busyAlbumId === shareModal.item.id || busyMediaId === shareModal.item.id}
                className="h-10 rounded-md bg-steel-900 px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-steel-800 disabled:cursor-not-allowed disabled:bg-steel-500"
              >
                Share
              </button>
            </form>

            <div className="mt-5 border-t border-steel-200 pt-4">
              <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-steel-700">
                Shared users
              </h3>
              {shareModal.item.sharedWith.length === 0 ? (
                <p className="mt-3 text-sm text-steel-700">Not shared yet.</p>
              ) : (
                <div className="mt-3 space-y-2">
                  {shareModal.item.sharedWith.map((share) => (
                    <div
                      key={share.userId}
                      className="flex items-center justify-between gap-3 rounded-md border border-steel-300 px-3 py-2"
                    >
                      <span className="truncate text-sm text-steel-700">
                        {share.email}
                      </span>
                      <button
                        type="button"
                        onClick={() => revokeShare(share)}
                        disabled={
                          busyAlbumId === shareModal.item.id ||
                          busyMediaId === shareModal.item.id
                        }
                        className="h-8 rounded-md border border-red-200 bg-white px-2 text-xs font-semibold text-red-700 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-45"
                      >
                        Revoke
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
};

export default MediaWorkspace;
