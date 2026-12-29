/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Download,
  FileText,
  GitBranch,
  Plus,
  Presentation,
  Printer,
  Redo2,
  Search,
  Settings,
  Undo2,
  X,
} from 'lucide-react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { CrossLinksModal } from './components/CrossLinksModal';
import { DirectoryView } from './components/DirectoryView';
import { DriveImagePickerModal } from './components/DriveImagePickerModal';
import { GoogleDriveView } from './components/GoogleDriveView';
import { NodeEditorDrawer } from './components/NodeEditorDrawer';
import { OrgChartCanvas } from './components/OrgChartCanvas';
import { ReferenceView } from './components/ReferenceView';
import { SettingsModal } from './components/SettingsModal';
import {
  DEFAULT_ORG_STATE,
  createNodeId,
  normalizeDepartment,
  separateMarketingAndSalesNodes,
} from './data/defaultOrg';
import { auth } from './lib/firebase';
import {
  clearAccessToken,
  googleSignIn,
  initAuth,
  logout as googleLogout,
} from './lib/googleAuth';
import {
  loadWorkspace,
  seedInitialWorkspace,
  syncWorkspaceDiff,
  type WorkspaceSnapshot,
} from './lib/orgFirestore';
import type {
  OrgChartSettings,
  OrgChartState,
  OrgExportBundle,
  OrgNode,
  ViewMode,
} from './types/org';
import {
  exportChartAsJson,
  exportChartAsPdf,
  exportChartAsPng,
  exportChartAsPptx,
} from './utils/exportChart';
import {
  createImageId,
  deleteImage,
  getAllImages,
  processImageFile,
  replaceAllImages,
  saveImage,
} from './utils/imageStore';

const STORAGE_KEY = 'ychem-besteam-org-state-v1';
const MAX_HISTORY = 30;

function loadInitialState(): OrgChartState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_ORG_STATE;
    const parsed = JSON.parse(raw) as Partial<OrgChartState>;
    if (!parsed || !Array.isArray(parsed.nodes) || parsed.nodes.length === 0) {
      return DEFAULT_ORG_STATE;
    }
    const normalizedNodes = parsed.nodes.map((n) => ({
      ...n,
      department: normalizeDepartment(n.department),
    }));
    const rawCrossLinks = Array.isArray(parsed.crossLinks)
      ? parsed.crossLinks
      : DEFAULT_ORG_STATE.crossLinks;
    const merged = separateMarketingAndSalesNodes(normalizedNodes, rawCrossLinks);
    return {
      settings: {
        ...DEFAULT_ORG_STATE.settings,
        ...(parsed.settings || {}),
      },
      nodes: merged.nodes,
      crossLinks: merged.crossLinks ?? rawCrossLinks,
    };
  } catch {
    return DEFAULT_ORG_STATE;
  }
}

export default function App() {
  const [state, setState] = useState<OrgChartState>(loadInitialState);
  const [past, setPast] = useState<OrgChartState[]>([]);
  const [future, setFuture] = useState<OrgChartState[]>([]);
  const [images, setImages] = useState<Record<string, string>>({});

  const [view, setView] = useState<ViewMode>('chart');
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [linksModalOpen, setLinksModalOpen] = useState(false);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [drivePickerNodeId, setDrivePickerNodeId] = useState<string | null>(null);
  const [exportingFormat, setExportingFormat] = useState<'png' | 'pdf' | 'pptx' | null>(null);
  const [toast, setToast] = useState<{ message: string; tone: 'ok' | 'error' } | null>(null);

  // Google Workspace Auth state (access token held in memory only)
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [needsAuth, setNeedsAuth] = useState(true);
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [cloudUser, setCloudUser] = useState<User | null>(null);
  const [cloudReady, setCloudReady] = useState(false);
  const [isSyncingCloud, setIsSyncingCloud] = useState(false);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  const quickPhotoInputRef = useRef<HTMLInputElement>(null);
  const quickPhotoTargetRef = useRef<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const cloudSnapshotRef = useRef<WorkspaceSnapshot | null>(null);
  const cloudLoadedUidRef = useRef<string | null>(null);
  const stateRef = useRef<OrgChartState>(state);
  stateRef.current = state;

  const showToast = useCallback((message: string, tone: 'ok' | 'error' = 'ok') => {
    setToast({ message, tone });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2800);
  }, []);

  useEffect(() => {
    const unsubscribe = initAuth(
      (signedInUser, token) => {
        setAuthUser(signedInUser);
        setAccessToken(token);
        setNeedsAuth(false);
        setIsCheckingAuth(false);
      },
      () => {
        setAuthUser(null);
        setAccessToken(null);
        setNeedsAuth(true);
        setIsCheckingAuth(false);
      }
    );
    return unsubscribe;
  }, []);

  // Firebase Auth readiness gate for Firestore cloud persistence
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setCloudUser(user);
      setCloudReady(true);
      if (!user) {
        cloudSnapshotRef.current = null;
        cloudLoadedUidRef.current = null;
      }
    });
    return unsubscribe;
  }, []);

  // Load or initialize user's Firestore workspace once per sign-in
  useEffect(() => {
    const uid = cloudUser?.uid;
    if (!cloudReady || !uid || !cloudUser?.emailVerified) return;
    if (cloudLoadedUidRef.current === uid) return;

    let active = true;
    (async () => {
      try {
        const remote = await loadWorkspace(uid);
        if (!active) return;
        if (remote) {
          cloudSnapshotRef.current = remote.snapshot;
          cloudLoadedUidRef.current = uid;
          setState(remote.state);
        } else {
          const snapshot = await seedInitialWorkspace(uid, stateRef.current);
          if (!active) return;
          cloudSnapshotRef.current = snapshot;
          cloudLoadedUidRef.current = uid;
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : '';
        if (msg.includes('Quota exceeded')) {
          showToast('Daily cloud database quota exceeded. Resets midnight Pacific.', 'error');
        }
      }
    })();

    return () => {
      active = false;
    };
  }, [cloudReady, cloudUser?.uid, cloudUser?.emailVerified, showToast]);

  const handleGoogleSignIn = useCallback(async () => {
    setIsSigningIn(true);
    setAuthNotice(null);
    try {
      const result = await googleSignIn();
      setAuthUser(result.user);
      setAccessToken(result.accessToken);
      setNeedsAuth(false);
      showToast('Connected to Google Drive');
    } catch {
      setAuthNotice('Sign-in was cancelled or blocked. Please allow pop-ups and try again.');
    } finally {
      setIsSigningIn(false);
    }
  }, [showToast]);

  const handleGoogleSignOut = useCallback(async () => {
    try {
      await googleLogout();
      setAuthUser(null);
      setAccessToken(null);
      setNeedsAuth(true);
      showToast('Signed out of Google Drive');
    } catch {
      showToast('Failed to sign out.', 'error');
    }
  }, [showToast]);

  const handleAuthExpired = useCallback((message?: string) => {
    clearAccessToken();
    setAccessToken(null);
    setNeedsAuth(true);
    setAuthNotice(message || 'Your Google Drive session expired. Please sign in again.');
  }, []);

  // Load persisted uploaded images from IndexedDB on mount
  useEffect(() => {
    let active = true;
    getAllImages().then((loaded) => {
      if (active) setImages(loaded);
    });
    return () => {
      active = false;
    };
  }, []);

  // Persist org chart state to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [state]);

  // Debounced targeted diff sync to Firestore (>= 1.5s, skips no-op writes)
  const syncNowToCloud = useCallback(
    async (notify = false) => {
      const uid = cloudUser?.uid;
      if (!uid || !cloudUser?.emailVerified) return;
      setIsSyncingCloud(true);
      try {
        if (!cloudSnapshotRef.current) {
          const remote = await loadWorkspace(uid);
          if (remote) {
            cloudSnapshotRef.current = await syncWorkspaceDiff(
              uid,
              stateRef.current,
              remote.snapshot
            );
          } else {
            cloudSnapshotRef.current = await seedInitialWorkspace(uid, stateRef.current);
          }
          cloudLoadedUidRef.current = uid;
        } else {
          cloudSnapshotRef.current = await syncWorkspaceDiff(
            uid,
            stateRef.current,
            cloudSnapshotRef.current
          );
        }
        if (notify) showToast('Saved to cloud database');
      } catch (err) {
        const msg = err instanceof Error ? err.message : '';
        if (msg.includes('Quota exceeded')) {
          showToast('Daily cloud database quota exceeded. Resets midnight Pacific.', 'error');
        } else if (notify) {
          showToast('Could not sync to cloud. Local copy is saved.', 'error');
        }
      } finally {
        setIsSyncingCloud(false);
      }
    },
    [cloudUser?.uid, cloudUser?.emailVerified, showToast]
  );

  useEffect(() => {
    const uid = cloudUser?.uid;
    if (!cloudReady || !uid || !cloudUser?.emailVerified || cloudLoadedUidRef.current !== uid) {
      return;
    }
    const timer = window.setTimeout(() => {
      void syncNowToCloud(false);
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [state, cloudReady, cloudUser?.uid, cloudUser?.emailVerified, syncNowToCloud]);

  const commitState = useCallback(
    (updater: (prev: OrgChartState) => OrgChartState, recordHistory = true) => {
      setState((prev) => {
        const next = updater(prev);
        if (next === prev) return prev;
        if (recordHistory) {
          setPast((p) => [...p.slice(-(MAX_HISTORY - 1)), prev]);
          setFuture([]);
        }
        return {
          ...next,
          settings: {
            ...next.settings,
            updatedAt: new Date().toISOString(),
          },
        };
      });
    },
    []
  );

  const handleUndo = useCallback(() => {
    setPast((p) => {
      if (p.length === 0) return p;
      const previous = p[p.length - 1];
      setFuture((f) => [state, ...f.slice(0, MAX_HISTORY - 1)]);
      setState(previous);
      showToast('Undid last change');
      return p.slice(0, -1);
    });
  }, [state, showToast]);

  const handleRedo = useCallback(() => {
    setFuture((f) => {
      if (f.length === 0) return f;
      const next = f[0];
      setPast((p) => [...p.slice(-(MAX_HISTORY - 1)), state]);
      setState(next);
      showToast('Redid change');
      return f.slice(1);
    });
  }, [state, showToast]);

  // Keyboard shortcuts for Undo / Redo / Escape
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT');

      if (e.key === 'Escape') {
        if (linksModalOpen) setLinksModalOpen(false);
        else if (settingsModalOpen) setSettingsModalOpen(false);
        else if (selectedNodeId) setSelectedNodeId(null);
        return;
      }

      if (inInput) return;

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleUndo, handleRedo, linksModalOpen, settingsModalOpen, selectedNodeId]);

  const selectedNode = useMemo(
    () => state.nodes.find((n) => n.id === selectedNodeId) || null,
    [state.nodes, selectedNodeId]
  );

  const handleUpdateNode = useCallback(
    (id: string, patch: Partial<OrgNode>) => {
      commitState((prev) => ({
        ...prev,
        nodes: prev.nodes.map((n) => (n.id === id ? { ...n, ...patch } : n)),
      }));
    },
    [commitState]
  );

  const handleUploadPhotoFile = useCallback(
    async (nodeId: string, file: File) => {
      try {
        const dataUrl = await processImageFile(file, {
          maxDim: 512,
          preserveTransparency: file.type === 'image/png' || file.type === 'image/webp',
          quality: 0.88,
        });
        const imgId = createImageId('photo');
        await saveImage(imgId, dataUrl);

        setImages((prev) => ({ ...prev, [imgId]: dataUrl }));

        commitState((prev) => ({
          ...prev,
          nodes: prev.nodes.map((n) =>
            n.id === nodeId
              ? { ...n, photoId: imgId, photoFocusX: 50, photoFocusY: 35, photoZoom: 1 }
              : n
          ),
        }));
        showToast('Photo inserted');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Could not insert image.', 'error');
      }
    },
    [commitState, showToast]
  );

  const handleSetPhotoUrl = useCallback(
    (nodeId: string, url: string) => {
      const cleaned = url.trim();
      if (!/^https?:\/\//i.test(cleaned)) {
        showToast('Please enter a valid http(s) image URL.', 'error');
        return;
      }
      setImages((prev) => ({ ...prev, [cleaned]: cleaned }));
      handleUpdateNode(nodeId, {
        photoId: cleaned,
        photoFocusX: 50,
        photoFocusY: 35,
        photoZoom: 1,
      });
      showToast('Image URL applied');
    },
    [handleUpdateNode, showToast]
  );

  const handleRemovePhoto = useCallback(
    (nodeId: string) => {
      handleUpdateNode(nodeId, { photoId: undefined });
      showToast('Photo removed');
    },
    [handleUpdateNode, showToast]
  );

  const handleTriggerNodePhotoPicker = useCallback((nodeId: string) => {
    quickPhotoTargetRef.current = nodeId;
    quickPhotoInputRef.current?.click();
  }, []);

  const handleUploadLogoFile = useCallback(
    async (file: File) => {
      try {
        const dataUrl = await processImageFile(file, {
          maxDim: 1200,
          preserveTransparency: true,
        });
        const imgId = createImageId('logo');
        await saveImage(imgId, dataUrl);
        const oldLogoId = state.settings.logoImageId;

        setImages((prev) => {
          const next = { ...prev, [imgId]: dataUrl };
          if (oldLogoId) delete next[oldLogoId];
          return next;
        });
        if (oldLogoId) void deleteImage(oldLogoId);

        commitState((prev) => ({
          ...prev,
          settings: { ...prev.settings, logoImageId: imgId },
        }));
        showToast('Company logo updated');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Could not upload logo.', 'error');
      }
    },
    [state.settings.logoImageId, commitState, showToast]
  );

  const handleRemoveLogo = useCallback(() => {
    const oldLogoId = state.settings.logoImageId;
    commitState((prev) => ({
      ...prev,
      settings: { ...prev.settings, logoImageId: undefined },
    }));
    if (oldLogoId) {
      setImages((prev) => {
        const next = { ...prev };
        delete next[oldLogoId];
        return next;
      });
      void deleteImage(oldLogoId);
    }
    showToast('Logo removed');
  }, [state.settings.logoImageId, commitState, showToast]);

  const handleUploadSecondaryLogoFile = useCallback(
    async (file: File) => {
      try {
        const dataUrl = await processImageFile(file, {
          maxDim: 1200,
          preserveTransparency: true,
        });
        const imgId = createImageId('logo-besteam');
        await saveImage(imgId, dataUrl);
        const oldLogoId = state.settings.secondaryLogoImageId;

        setImages((prev) => {
          const next = { ...prev, [imgId]: dataUrl };
          if (oldLogoId) delete next[oldLogoId];
          return next;
        });
        if (oldLogoId) void deleteImage(oldLogoId);

        commitState((prev) => ({
          ...prev,
          settings: { ...prev.settings, secondaryLogoImageId: imgId },
        }));
        showToast('Besteam logo updated');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Could not upload Besteam logo.', 'error');
      }
    },
    [state.settings.secondaryLogoImageId, commitState, showToast]
  );

  const handleRemoveSecondaryLogo = useCallback(() => {
    const oldLogoId = state.settings.secondaryLogoImageId;
    commitState((prev) => ({
      ...prev,
      settings: { ...prev.settings, secondaryLogoImageId: undefined },
    }));
    if (oldLogoId) {
      setImages((prev) => {
        const next = { ...prev };
        delete next[oldLogoId];
        return next;
      });
      void deleteImage(oldLogoId);
    }
    showToast('Besteam logo removed');
  }, [state.settings.secondaryLogoImageId, commitState, showToast]);

  const handleAddChild = useCallback(
    (parentId: string) => {
      const parent = state.nodes.find((n) => n.id === parentId);
      const siblings = state.nodes.filter((n) => n.parentId === parentId);
      const nextOrder = siblings.reduce((m, s) => Math.max(m, s.order), -1) + 1;

      const newNode: OrgNode = {
        id: createNodeId('role'),
        parentId,
        title: 'New Position',
        name: 'Team Member',
        department: normalizeDepartment(parent?.department || 'ops_technical'),
        brand: parent?.brand || 'shared',
        tier: 'role',
        duties: [],
        photoShape: 'circle',
        order: nextOrder,
      };

      commitState((prev) => ({
        ...prev,
        nodes: prev.nodes
          .map((n) => (n.id === parentId ? { ...n, collapsed: false } : n))
          .concat(newNode),
      }));
      setSelectedNodeId(newNode.id);
      showToast('Position added');
    },
    [state.nodes, commitState, showToast]
  );

  const handleQuickAddRootRole = useCallback(() => {
    const parentId = selectedNodeId || state.nodes.find((n) => n.parentId === null)?.id;
    if (parentId) handleAddChild(parentId);
  }, [selectedNodeId, state.nodes, handleAddChild]);

  const handleDuplicateNode = useCallback(
    (nodeId: string) => {
      const src = state.nodes.find((n) => n.id === nodeId);
      if (!src || src.parentId === null) return;
      const siblings = state.nodes.filter((n) => n.parentId === src.parentId);
      const copy: OrgNode = {
        ...src,
        id: createNodeId('role'),
        title: `${src.title} (Copy)`,
        photoId: undefined,
        order: siblings.reduce((m, s) => Math.max(m, s.order), -1) + 1,
      };
      commitState((prev) => ({ ...prev, nodes: [...prev.nodes, copy] }));
      setSelectedNodeId(copy.id);
      showToast('Position duplicated');
    },
    [state.nodes, commitState, showToast]
  );

  const handleDeleteNode = useCallback(
    (nodeId: string, mode: 'promote' | 'subtree') => {
      const target = state.nodes.find((n) => n.id === nodeId);
      if (!target || target.parentId === null) return;

      commitState((prev) => {
        if (mode === 'promote') {
          return {
            ...prev,
            nodes: prev.nodes
              .filter((n) => n.id !== nodeId)
              .map((n) =>
                n.parentId === nodeId ? { ...n, parentId: target.parentId } : n
              ),
            crossLinks: prev.crossLinks.filter(
              (lk) => lk.fromId !== nodeId && lk.toId !== nodeId
            ),
          };
        }

        // Remove full subtree
        const toRemove = new Set<string>([nodeId]);
        let changed = true;
        while (changed) {
          changed = false;
          for (const n of prev.nodes) {
            if (n.parentId && toRemove.has(n.parentId) && !toRemove.has(n.id)) {
              toRemove.add(n.id);
              changed = true;
            }
          }
        }
        return {
          ...prev,
          nodes: prev.nodes.filter((n) => !toRemove.has(n.id)),
          crossLinks: prev.crossLinks.filter(
            (lk) => !toRemove.has(lk.fromId) && !toRemove.has(lk.toId)
          ),
        };
      });

      setSelectedNodeId(null);
      showToast('Position removed');
    },
    [state.nodes, commitState, showToast]
  );

  const handleMoveOrder = useCallback(
    (nodeId: string, direction: 'prev' | 'next') => {
      const target = state.nodes.find((n) => n.id === nodeId);
      if (!target) return;
      const siblings = state.nodes
        .filter((n) => n.parentId === target.parentId)
        .sort((a, b) => a.order - b.order);
      const idx = siblings.findIndex((s) => s.id === nodeId);
      const swapIdx = direction === 'prev' ? idx - 1 : idx + 1;
      if (swapIdx < 0 || swapIdx >= siblings.length) return;

      const reordered = [...siblings];
      [reordered[idx], reordered[swapIdx]] = [reordered[swapIdx], reordered[idx]];
      const orderMap = new Map(reordered.map((s, i) => [s.id, i]));

      commitState((prev) => ({
        ...prev,
        nodes: prev.nodes.map((n) =>
          orderMap.has(n.id) ? { ...n, order: orderMap.get(n.id)! } : n
        ),
      }));
    },
    [state.nodes, commitState]
  );

  const handleToggleCollapse = useCallback(
    (id: string) => {
      commitState(
        (prev) => ({
          ...prev,
          nodes: prev.nodes.map((n) =>
            n.id === id ? { ...n, collapsed: !n.collapsed } : n
          ),
        }),
        false
      );
    },
    [commitState]
  );

  const handleExpandCollapseAll = useCallback(
    (collapsed: boolean) => {
      commitState(
        (prev) => ({
          ...prev,
          nodes: prev.nodes.map((n) =>
            n.parentId === null ? n : { ...n, collapsed }
          ),
        }),
        false
      );
    },
    [commitState]
  );

  const handleUpdateSettings = useCallback(
    (patch: Partial<OrgChartSettings>) => {
      commitState((prev) => ({
        ...prev,
        settings: { ...prev.settings, ...patch },
      }));
    },
    [commitState]
  );

  const handleAddCrossLink = useCallback(
    (fromId: string, toId: string, label: string, color: string) => {
      commitState((prev) => ({
        ...prev,
        settings: { ...prev.settings, showCrossLinks: true },
        crossLinks: [
          ...prev.crossLinks,
          { id: createNodeId('link'), fromId, toId, label, color },
        ],
      }));
      showToast('Coordination link added');
    },
    [commitState, showToast]
  );

  const handleDeleteCrossLink = useCallback(
    (id: string) => {
      commitState((prev) => ({
        ...prev,
        crossLinks: prev.crossLinks.filter((lk) => lk.id !== id),
      }));
    },
    [commitState]
  );

  const handleExportPng = useCallback(async () => {
    setExportingFormat('png');
    try {
      await exportChartAsPng(state, images);
      showToast('PNG image downloaded');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Export failed.', 'error');
    } finally {
      setExportingFormat(null);
    }
  }, [state, images, showToast]);

  const handleExportPdf = useCallback(async () => {
    setExportingFormat('pdf');
    try {
      await exportChartAsPdf(state, images);
      showToast('PDF downloaded');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'PDF export failed.', 'error');
    } finally {
      setExportingFormat(null);
    }
  }, [state, images, showToast]);

  const handleExportPptx = useCallback(async () => {
    setExportingFormat('pptx');
    try {
      await exportChartAsPptx(state, images);
      showToast('PowerPoint (.pptx) downloaded');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'PPTX export failed.', 'error');
    } finally {
      setExportingFormat(null);
    }
  }, [state, images, showToast]);

  const handleExportJson = useCallback(() => {
    // Only include image entries currently referenced by nodes or logos
    const activeImages: Record<string, string> = {};
    if (state.settings.logoImageId && images[state.settings.logoImageId]?.startsWith('data:')) {
      activeImages[state.settings.logoImageId] = images[state.settings.logoImageId];
    }
    if (
      state.settings.secondaryLogoImageId &&
      images[state.settings.secondaryLogoImageId]?.startsWith('data:')
    ) {
      activeImages[state.settings.secondaryLogoImageId] =
        images[state.settings.secondaryLogoImageId];
    }
    for (const n of state.nodes) {
      if (n.photoId && images[n.photoId]?.startsWith('data:')) {
        activeImages[n.photoId] = images[n.photoId];
      }
    }
    exportChartAsJson(state, activeImages);
    showToast('JSON backup exported');
  }, [state, images, showToast]);

  const handleImportJsonFile = useCallback(
    async (file: File) => {
      try {
        const text = await file.text();
        const parsed = JSON.parse(text) as OrgExportBundle;
        if (!parsed?.state || !Array.isArray(parsed.state.nodes)) {
          throw new Error('Invalid org chart backup file.');
        }
        const importedImages = parsed.images && typeof parsed.images === 'object' ? parsed.images : {};
        await replaceAllImages(importedImages);
        setImages(importedImages);
        commitState(() => ({
          ...parsed.state,
          nodes: parsed.state.nodes.map((n) => ({
            ...n,
            department: normalizeDepartment(n.department),
          })),
        }));
        setSelectedNodeId(null);
        setSettingsModalOpen(false);
        showToast('Backup imported successfully');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Failed to import JSON.', 'error');
      }
    },
    [commitState, showToast]
  );

  const handleResetDefault = useCallback(async () => {
    await replaceAllImages({});
    setImages({});
    setPast([]);
    setFuture([]);
    setState(DEFAULT_ORG_STATE);
    setSelectedNodeId(null);
    showToast('Restored default YChem & Besteam chart');
  }, [showToast]);

  // Pre-hydrate external URL photo IDs into image lookup map
  const resolvedImages = useMemo(() => {
    const map: Record<string, string> = { ...images };
    for (const n of state.nodes) {
      if (n.photoId && /^https?:\/\//i.test(n.photoId)) {
        map[n.photoId] = n.photoId;
      }
    }
    return map;
  }, [images, state.nodes]);

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-[#F4F6F8]">
      {/* Hidden shared file input for quick avatar uploads on cards & directory rows */}
      <input
        ref={quickPhotoInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          const targetId = quickPhotoTargetRef.current;
          if (f && targetId) {
            void handleUploadPhotoFile(targetId, f);
          }
          e.currentTarget.value = '';
          quickPhotoTargetRef.current = null;
        }}
      />

      {/* Top Navigation Bar — strict 3-zone contract */}
      <header className="no-print flex h-14 shrink-0 items-center justify-between gap-4 md:gap-8 border-b border-[#E2E6EB] bg-white px-6">
        <span className="font-display text-[17px] font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
          YChem &amp; Besteam
        </span>

        <nav className="flex items-center gap-6" aria-label="Primary views">
          {(
            [
              { key: 'chart', label: 'Chart' },
              { key: 'directory', label: 'Directory' },
              { key: 'drive', label: 'Drive' },
              { key: 'reference', label: 'Original' },
            ] as { key: ViewMode; label: string }[]
          ).map((tab) => {
            const active = view === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setView(tab.key)}
                className={`relative h-14 px-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active ? 'text-[#1B652E]' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
                {active && (
                  <span className="absolute inset-x-0 bottom-0 h-[2px] bg-[#1B652E]" />
                )}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void handleExportPptx()}
            disabled={exportingFormat !== null}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#DCE2E9] bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:border-[#1B652E] hover:text-[#1B652E] disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            <Presentation className="h-3.5 w-3.5" />
            {exportingFormat === 'pptx' ? 'Exporting...' : 'Export PPTX'}
          </button>
          <button
            type="button"
            onClick={() => void handleExportPdf()}
            disabled={exportingFormat !== null}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#DCE2E9] bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:border-[#1B652E] hover:text-[#1B652E] disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            <FileText className="h-3.5 w-3.5" />
            {exportingFormat === 'pdf' ? 'Exporting...' : 'Export PDF'}
          </button>
          <button
            type="button"
            onClick={() => void handleExportPng()}
            disabled={exportingFormat !== null}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#1B652E] px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-[#144D23] disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5" />
            {exportingFormat === 'png' ? 'Exporting...' : 'Export PNG'}
          </button>
        </div>
      </header>

      {/* Workspace Action Toolbar (below top bar) */}
      {view === 'chart' && (
        <div className="no-print flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-[#E2E6EB] bg-[#F8FAFC] px-6 py-2">
          <div className="flex items-center gap-2 min-w-0 flex-1 max-w-sm">
            <div className="relative w-full">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Find person, role, or team..."
                className="w-full rounded-lg border border-[#DCE2E9] bg-white py-1.5 pl-8 pr-7 text-xs text-slate-800 placeholder:text-slate-400"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto">
            <button
              type="button"
              onClick={handleUndo}
              disabled={past.length === 0}
              title="Undo (Ctrl+Z)"
              aria-label="Undo"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#DCE2E9] bg-white text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 disabled:opacity-35 shrink-0"
            >
              <Undo2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={handleRedo}
              disabled={future.length === 0}
              title="Redo (Ctrl+Shift+Z)"
              aria-label="Redo"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#DCE2E9] bg-white text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 disabled:opacity-35 shrink-0"
            >
              <Redo2 className="h-3.5 w-3.5" />
            </button>

            <span className="mx-1 h-4 w-px bg-slate-200 shrink-0" aria-hidden="true" />

            <button
              type="button"
              onClick={handleQuickAddRootRole}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#DCE2E9] bg-white px-3 text-xs font-medium text-slate-700 transition-colors hover:border-[#1B652E] hover:text-[#1B652E] whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Position
            </button>
            <button
              type="button"
              onClick={() => setLinksModalOpen(true)}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#DCE2E9] bg-white px-3 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <GitBranch className="h-3.5 w-3.5" />
              Links
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#DCE2E9] bg-white px-3 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <Printer className="h-3.5 w-3.5" />
              Print
            </button>
            <button
              type="button"
              onClick={() => setSettingsModalOpen(true)}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#DCE2E9] bg-white px-3 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <Settings className="h-3.5 w-3.5" />
              Settings
            </button>
          </div>
        </div>
      )}

      {/* Main Workspace Area */}
      <main className="relative flex min-h-0 flex-1 overflow-hidden">
        <div className="min-w-0 flex-1 h-full overflow-hidden">
          {view === 'chart' && (
            <OrgChartCanvas
              state={state}
              images={resolvedImages}
              selectedNodeId={selectedNodeId}
              searchQuery={searchQuery}
              onSelectNode={(id) => setSelectedNodeId(id)}
              onQuickAddChild={handleAddChild}
              onToggleCollapse={handleToggleCollapse}
              onUploadPhotoFile={(id, file) => void handleUploadPhotoFile(id, file)}
              onUploadLogoFile={(file) => void handleUploadLogoFile(file)}
              onUploadSecondaryLogoFile={(file) => void handleUploadSecondaryLogoFile(file)}
              onTriggerNodePhotoPicker={handleTriggerNodePhotoPicker}
              onExpandCollapseAll={handleExpandCollapseAll}
            />
          )}
          {view === 'directory' && (
            <DirectoryView
              nodes={state.nodes}
              images={resolvedImages}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              selectedNodeId={selectedNodeId}
              onSelectNode={(id) => setSelectedNodeId(id)}
              onTriggerNodePhotoPicker={handleTriggerNodePhotoPicker}
              onQuickAddRole={handleQuickAddRootRole}
            />
          )}
          {view === 'drive' && (
            <GoogleDriveView
              isCheckingAuth={isCheckingAuth}
              needsAuth={needsAuth}
              isSigningIn={isSigningIn}
              authNotice={authNotice}
              user={authUser}
              accessToken={accessToken}
              orgState={state}
              images={resolvedImages}
              onSignIn={() => void handleGoogleSignIn()}
              onSignOut={() => void handleGoogleSignOut()}
              onAuthExpired={handleAuthExpired}
              onImportBundle={async (bundle) => {
                const importedImages =
                  bundle.images && typeof bundle.images === 'object' ? bundle.images : {};
                await replaceAllImages(importedImages);
                setImages(importedImages);
                commitState(() => ({
                  ...bundle.state,
                  nodes: bundle.state.nodes.map((n) => ({
                    ...n,
                    department: normalizeDepartment(n.department),
                  })),
                }));
                setSelectedNodeId(null);
                setView('chart');
                showToast('Chart loaded from Google Drive');
              }}
              onUseImageForNode={async (nodeId, file) => {
                await handleUploadPhotoFile(nodeId, file);
                setSelectedNodeId(nodeId);
                setView('chart');
              }}
              onUseImageForLogo={async (file) => {
                await handleUploadLogoFile(file);
                setView('chart');
              }}
              onNotify={showToast}
            />
          )}
          {view === 'reference' && <ReferenceView />}
        </div>

        {/* Right-Hand Node Editor Drawer */}
        {selectedNode && view !== 'reference' && view !== 'drive' && (
          <NodeEditorDrawer
            node={selectedNode}
            allNodes={state.nodes}
            photoSrc={selectedNode.photoId ? resolvedImages[selectedNode.photoId] : undefined}
            onClose={() => setSelectedNodeId(null)}
            onUpdate={handleUpdateNode}
            onUploadPhotoFile={(id, file) => void handleUploadPhotoFile(id, file)}
            onSetPhotoUrl={handleSetPhotoUrl}
            onRemovePhoto={handleRemovePhoto}
            onOpenDrivePicker={(id) => setDrivePickerNodeId(id)}
            onAddChild={handleAddChild}
            onDuplicate={handleDuplicateNode}
            onDelete={handleDeleteNode}
            onMoveOrder={handleMoveOrder}
          />
        )}
      </main>

      <DriveImagePickerModal
        open={Boolean(drivePickerNodeId)}
        needsAuth={needsAuth}
        isSigningIn={isSigningIn}
        authNotice={authNotice}
        accessToken={accessToken}
        onSignIn={() => void handleGoogleSignIn()}
        onAuthExpired={handleAuthExpired}
        onPickFile={async (file) => {
          if (drivePickerNodeId) {
            await handleUploadPhotoFile(drivePickerNodeId, file);
          }
        }}
        onClose={() => setDrivePickerNodeId(null)}
      />

      {/* Modals */}
      <CrossLinksModal
        open={linksModalOpen}
        nodes={state.nodes}
        links={state.crossLinks}
        showCrossLinks={state.settings.showCrossLinks}
        onToggleShow={(val) => handleUpdateSettings({ showCrossLinks: val })}
        onAddLink={handleAddCrossLink}
        onDeleteLink={handleDeleteCrossLink}
        onClose={() => setLinksModalOpen(false)}
      />

      <SettingsModal
        open={settingsModalOpen}
        settings={state.settings}
        logoSrc={state.settings.logoImageId ? resolvedImages[state.settings.logoImageId] : undefined}
        secondaryLogoSrc={
          state.settings.secondaryLogoImageId
            ? resolvedImages[state.settings.secondaryLogoImageId]
            : undefined
        }
        cloudUserEmail={cloudUser?.email || null}
        isSigningIn={isSigningIn}
        isSyncingCloud={isSyncingCloud}
        onSignIn={() => void handleGoogleSignIn()}
        onSignOut={() => void handleGoogleSignOut()}
        onSyncNow={() => void syncNowToCloud(true)}
        onUpdateSettings={handleUpdateSettings}
        onUploadLogoFile={(file) => void handleUploadLogoFile(file)}
        onRemoveLogo={handleRemoveLogo}
        onUploadSecondaryLogoFile={(file) => void handleUploadSecondaryLogoFile(file)}
        onRemoveSecondaryLogo={handleRemoveSecondaryLogo}
        onExportJson={handleExportJson}
        onImportJsonFile={(file) => void handleImportJsonFile(file)}
        onResetDefault={() => void handleResetDefault()}
        onClose={() => setSettingsModalOpen(false)}
      />

      {/* Action Feedback Toast */}
      {toast && (
        <div
          role="status"
          className={`no-print fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-xl px-4 py-2.5 text-xs font-medium shadow-lg transition-all ${
            toast.tone === 'error'
              ? 'bg-red-600 text-white'
              : 'bg-slate-900 text-white'
          }`}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
}
