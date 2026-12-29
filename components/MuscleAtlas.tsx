import React, { useState, useMemo, useRef, useEffect } from 'react';
import { Camera, Image as ImageIcon, Loader2, Plus, Search, Trash2, X, Check, ExternalLink, RefreshCw } from 'lucide-react';
import {
  AtlasMuscleId,
  CustomGymMachine,
  GymPreferences,
  MachineLoadType,
} from '../types';
import {
  ATLAS_MUSCLES,
  ATLAS_MUSCLE_MAP,
  GymCatalogItem,
  getAllCatalogItems,
  getAllGymBranches,
  getMachineVisualMeta,
  isMachineStarredInBranch,
  toggleMachineStarForBranch,
} from '../machineCatalog';
import { resolveExerciseDiagram } from '../exerciseVisuals';
import {
  identifyGymMachineFromPhoto,
  identifyGymMachineFromText,
  readAiApiKey,
  IdentifiedGymMachine,
} from '../services/aiNutrition';
import { storage } from '../services/storage';
import { hapticLight, hapticSelection, isNativeIos } from '../services/nativeIos';
import { preparePhotoUpload } from './NutritionTracker';

export const LOCAL_MACHINE_PHOTOS_KEY = 'fitness_machine_photos';

async function downscaleCoverDataUrl(dataUrl: string, maxEdge = 380): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const w = img.naturalWidth || img.width || maxEdge;
        const h = img.naturalHeight || img.height || maxEdge;
        const scale = Math.min(1, maxEdge / Math.max(w, h));
        const tw = Math.max(1, Math.round(w * scale));
        const th = Math.max(1, Math.round(h * scale));
        const canvas = document.createElement('canvas');
        canvas.width = tw;
        canvas.height = th;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        ctx.fillStyle = '#FAF9F6';
        ctx.fillRect(0, 0, tw, th);
        ctx.drawImage(img, 0, 0, tw, th);
        resolve(canvas.toDataURL('image/jpeg', 0.74));
      } catch {
        resolve(dataUrl);
      }
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

export interface QueuedAtlasExercise {
  item: GymCatalogItem;
  seatNote: string;
}

interface MuscleAtlasProps {
  gymPrefs?: GymPreferences;
  onUpdateGymPrefs: (updater: (prev: GymPreferences) => GymPreferences) => void;
  /** Called in 'page' mode when user finishes picking 1+ exercises and clicks "開始記錄組數" */
  onStartSessionWithItems?: (items: QueuedAtlasExercise[], suggestedTitle: string) => void;
  /** Called in 'modal' mode when user adds an exercise directly into an already-open session */
  onQuickAddDirect?: (entry: QueuedAtlasExercise) => void;
  /** Called in 'swap' mode when user converts/replaces an existing exercise into a selected machine or Free Weight */
  onSwapSelect?: (entry: QueuedAtlasExercise) => void;
  swapCurrentName?: string;
  initialMuscle?: AtlasMuscleId;
  alreadyInSessionNames?: string[];
  getLastSummary?: (workoutName: string) => string | null;
  mode?: 'page' | 'modal' | 'swap';
  onCloseModal?: () => void;
}

const LOAD_FILTER_OPTIONS: { id: 'all' | 'plate' | 'pin' | 'cable' | 'free'; label: string }[] = [
  { id: 'all', label: '全部' },
  { id: 'plate', label: '掛片機' },
  { id: 'pin', label: '插銷機' },
  { id: 'cable', label: 'Cable' },
  { id: 'free', label: '自由重量 / 徒手' },
];

const LOAD_BADGE_STYLE: Record<MachineLoadType, { text: string; bg: string; fg: string }> = {
  plate: { text: '掛片 PLATE', bg: '#FDEBEC', fg: '#9F2F2D' },
  pin: { text: '插銷 PIN', bg: '#E1F3FE', fg: '#1F6C9F' },
  cable: { text: 'CABLE', bg: '#EDF3EC', fg: '#2E5A36' },
  free: { text: '自由重量', bg: '#FBF3DB', fg: '#956400' },
  bodyweight: { text: '徒手 BW', bg: '#ECEBE4', fg: '#57534E' },
};

export const MuscleAtlas: React.FC<MuscleAtlasProps> = ({
  gymPrefs,
  onUpdateGymPrefs,
  onStartSessionWithItems,
  onQuickAddDirect,
  onSwapSelect,
  swapCurrentName,
  initialMuscle,
  alreadyInSessionNames = [],
  getLastSummary,
  mode = 'page',
  onCloseModal,
}) => {
  const [selectedMuscle, setSelectedMuscle] = useState<AtlasMuscleId>(
    initialMuscle || 'upper-chest'
  );
  const [viewSide, setViewSide] = useState<'front' | 'back' | 'both'>(
    initialMuscle ? ATLAS_MUSCLE_MAP[initialMuscle]?.side || 'front' : 'front'
  );

  useEffect(() => {
    if (!initialMuscle) return;
    setSelectedMuscle(initialMuscle);
    const meta = ATLAS_MUSCLE_MAP[initialMuscle];
    if (meta) {
      setViewSide((prev) => (prev === 'both' ? 'both' : meta.side));
    }
  }, [initialMuscle]);
  const [hoverMuscle, setHoverMuscle] = useState<AtlasMuscleId | null>(null);
  const [loadFilter, setLoadFilter] = useState<'all' | 'plate' | 'pin' | 'cable' | 'free'>('all');
  const [brandFilter, setBrandFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [queuedIds, setQueuedIds] = useState<string[]>([]);

  // Custom branch modal / inline form
  const [showAddBranch, setShowAddBranch] = useState(false);
  const [newBranchName, setNewBranchName] = useState('');

  // AI Machine Scanner Modal state
  const [showAiScanner, setShowAiScanner] = useState(false);
  const [aiNoteInput, setAiNoteInput] = useState('');
  const [aiTextQuery, setAiTextQuery] = useState('');
  const [isAiBusy, setIsAiBusy] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiDraft, setAiDraft] = useState<IdentifiedGymMachine | null>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const libraryInputRef = useRef<HTMLInputElement>(null);

  // Local Machine Cover Photos (stored strictly in local IndexedDB, excluded from <1 MB cloud backups) & Zoom Preview Modal
  const [localPhotos, setLocalPhotos] = useState<Record<string, string>>({});
  const [previewItem, setPreviewItem] = useState<GymCatalogItem | null>(null);
  const [previewMode, setPreviewMode] = useState<'diagram' | 'machine'>('diagram');
  const [coverPhotoError, setCoverPhotoError] = useState<string | null>(null);
  const [isCoverBusy, setIsCoverBusy] = useState(false);
  const coverPhotoInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let alive = true;
    storage.get<Record<string, string>>(LOCAL_MACHINE_PHOTOS_KEY, {}).then((saved) => {
      if (alive && saved && typeof saved === 'object') {
        setLocalPhotos(saved);
      }
    });
    return () => {
      alive = false;
    };
  }, []);

  const handleCoverPhotoFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !previewItem) return;
    setIsCoverBusy(true);
    setCoverPhotoError(null);
    try {
      const prepared = await preparePhotoUpload(file);
      if (!prepared.startsWith('data:image/')) {
        setCoverPhotoError('相片格式未能讀取，請揀選普通相片或用相機近拍再試。');
        return;
      }
      const thumb = await downscaleCoverDataUrl(prepared, 380);
      const targetId = previewItem.id;
      const nextMap = { ...localPhotos, [targetId]: thumb };
      setLocalPhotos(nextMap);
      setPreviewMode('machine');
      await storage.set(LOCAL_MACHINE_PHOTOS_KEY, nextMap);
    } catch (err: any) {
      setCoverPhotoError(String(err?.message || '儲存封面相失敗'));
    } finally {
      setIsCoverBusy(false);
    }
  };

  const handleResetCoverPhoto = async (machineId: string) => {
    const nextMap = { ...localPhotos };
    delete nextMap[machineId];
    setLocalPhotos(nextMap);
    await storage.set(LOCAL_MACHINE_PHOTOS_KEY, nextMap);
  };

  const activeGymId = gymPrefs?.activeGymId || (isNativeIos() ? 'global-all' : 'efx-lohas');
  const onlyStarred = Boolean(gymPrefs?.onlyStarred);

  const allBranches = useMemo(() => getAllGymBranches(gymPrefs), [gymPrefs]);
  const activeBranch = useMemo(
    () => allBranches.find((b) => b.id === activeGymId) || allBranches[0],
    [allBranches, activeGymId]
  );

  const allCatalogItems = useMemo(() => getAllCatalogItems(gymPrefs), [gymPrefs]);

  const isUniversalLoad = (load: MachineLoadType) =>
    load === 'cable' || load === 'free' || load === 'bodyweight';

  const matchesActiveBranchBrand = (item: GymCatalogItem) => {
    // Free weights, bodyweight, cables, and user's custom AI machines stay visible in every gym
    if (isUniversalLoad(item.load) || item.isCustom) return true;
    if (!activeBranch?.machineBrands) return true;
    return activeBranch.machineBrands.includes(item.brand);
  };

  const handleSelectMuscle = (mId: AtlasMuscleId) => {
    hapticSelection();
    setSelectedMuscle(mId);
    setSearchQuery('');
    setBrandFilter('all');
    const meta = ATLAS_MUSCLE_MAP[mId];
    if (viewSide !== 'both' && meta) {
      // If muscle exists on current side (e.g. traps/forearms/calves exist on both), keep current side if paths exist
      const hasOnCurrent =
        (viewSide === 'front' && Boolean(meta.frontPaths)) ||
        (viewSide === 'back' && Boolean(meta.backPaths));
      if (!hasOnCurrent) {
        setViewSide(meta.side);
      }
    }
  };

  const brandsInCurrentScope = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const scoped = allCatalogItems.filter((item) => {
      if (!q && item.muscle !== selectedMuscle) return false;
      if (!matchesActiveBranchBrand(item)) return false;
      return true;
    });
    return Array.from(new Set(scoped.map((i) => i.brand)));
  }, [allCatalogItems, selectedMuscle, searchQuery, activeBranch]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allCatalogItems
      .filter((item) => {
        if (!q && item.muscle !== selectedMuscle) return false;
        if (!matchesActiveBranchBrand(item)) return false;

        const starred = isMachineStarredInBranch(item, activeGymId, gymPrefs);
        // "只睇 ★ 本店有" filters commercial machines, while keeping Free Weight / Cable available unless loadFilter excludes them
        if (onlyStarred && !isUniversalLoad(item.load) && !starred) return false;

        if (loadFilter === 'plate' && item.load !== 'plate') return false;
        if (loadFilter === 'pin' && item.load !== 'pin') return false;
        if (loadFilter === 'cable' && item.load !== 'cable') return false;
        if (loadFilter === 'free' && item.load !== 'free' && item.load !== 'bodyweight')
          return false;

        if (brandFilter !== 'all' && item.brand !== brandFilter) return false;

        if (q) {
          const mMeta = ATLAS_MUSCLE_MAP[item.muscle];
          const hay = `${item.brand} ${item.series} ${item.code} ${item.name} ${item.workoutName} ${item.zh} ${mMeta?.label || ''} ${mMeta?.en || ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        // Put starred commercial machines first, then cables/free weights
        const aStar = isMachineStarredInBranch(a, activeGymId, gymPrefs) ? 1 : 0;
        const bStar = isMachineStarredInBranch(b, activeGymId, gymPrefs) ? 1 : 0;
        if (bStar !== aStar) return bStar - aStar;
        return 0;
      });
  }, [
    allCatalogItems,
    selectedMuscle,
    activeBranch,
    activeGymId,
    gymPrefs,
    onlyStarred,
    loadFilter,
    brandFilter,
    searchQuery,
  ]);

  const getSeatNote = (item: GymCatalogItem) =>
    gymPrefs?.seatNotes?.[item.id] ?? gymPrefs?.seatNotes?.[item.workoutName] ?? '';

  const saveSeatNote = (item: GymCatalogItem, note: string) => {
    const trimmed = note.trim();
    onUpdateGymPrefs((prev) => {
      const nextNotes = { ...(prev.seatNotes || {}) };
      if (trimmed) {
        nextNotes[item.id] = trimmed;
        nextNotes[item.workoutName] = trimmed;
      } else {
        delete nextNotes[item.id];
        delete nextNotes[item.workoutName];
      }
      return { ...prev, seatNotes: nextNotes };
    });
  };

  const handleToggleQueueOrAdd = (item: GymCatalogItem) => {
    hapticLight();
    const entry: QueuedAtlasExercise = {
      item,
      seatNote: getSeatNote(item),
    };
    if (mode === 'swap' && onSwapSelect) {
      onSwapSelect(entry);
      return;
    }
    if (mode === 'modal' && onQuickAddDirect) {
      onQuickAddDirect(entry);
      return;
    }
    setQueuedIds((prev) =>
      prev.includes(item.id) ? prev.filter((x) => x !== item.id) : [...prev, item.id]
    );
  };

  const handleLaunchSession = () => {
    if (!onStartSessionWithItems || queuedIds.length === 0) return;
    const entries: QueuedAtlasExercise[] = queuedIds
      .map((id) => allCatalogItems.find((m) => m.id === id))
      .filter((m): m is GymCatalogItem => Boolean(m))
      .map((item) => ({ item, seatNote: getSeatNote(item) }));
    if (entries.length === 0) return;

    const muscleLabels = Array.from(
      new Set(entries.map((e) => ATLAS_MUSCLE_MAP[e.item.muscle]?.label).filter(Boolean))
    );
    const suggestedTitle = `${muscleLabels.slice(0, 3).join(' + ')} 訓練`;
    onStartSessionWithItems(entries, suggestedTitle);
    setQueuedIds([]);
  };

  const handleAddCustomBranch = () => {
    const name = newBranchName.trim();
    if (!name) return;
    const id = `custom-gym-${Date.now().toString(36)}`;
    onUpdateGymPrefs((prev) => ({
      ...prev,
      activeGymId: id,
      customBranches: [...(prev.customBranches || []), { id, name }],
    }));
    setNewBranchName('');
    setShowAddBranch(false);
  };

  const handleDeleteActiveCustomBranch = () => {
    if (!activeGymId.startsWith('custom-gym-')) return;
    onUpdateGymPrefs((prev) => ({
      ...prev,
      activeGymId: 'efx-lohas',
      customBranches: (prev.customBranches || []).filter((b) => b.id !== activeGymId),
    }));
  };

  const handleDeleteCustomMachine = (machineId: string) => {
    onUpdateGymPrefs((prev) => ({
      ...prev,
      customMachines: (prev.customMachines || []).filter((m) => m.id !== machineId),
    }));
    setQueuedIds((prev) => prev.filter((x) => x !== machineId));
  };

  const handleAiPhotoFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const key = readAiApiKey();
    if (!key) {
      setAiError('請先去「設定 → 01 AI 營養估算」貼入 Gemini API Key（AIza...）或 OpenRouter Key。');
      return;
    }
    setIsAiBusy(true);
    setAiError(null);
    setAiDraft(null);
    try {
      const prepared = await preparePhotoUpload(file);
      if (!prepared.startsWith('data:image/')) {
        setAiError('相片格式未能壓縮讀取，請用普通相機近距離影機身或銘牌再試。');
        return;
      }
      const res = await identifyGymMachineFromPhoto(prepared, aiNoteInput, key);
      setAiDraft(res);
    } catch (err: any) {
      const raw = String(err?.message || err);
      setAiError(
        raw.includes('INVALID_KEY')
          ? 'API Key 無效或已過期，請到「設定」檢查。'
          : raw.includes('KEY_REQUIRED')
          ? '請先到「設定」貼入 Gemini 或 OpenRouter API Key。'
          : raw
      );
    } finally {
      setIsAiBusy(false);
    }
  };

  const handleAiTextIdentify = async () => {
    const q = aiTextQuery.trim();
    if (!q) return;
    const key = readAiApiKey();
    if (!key) {
      setAiError('請先去「設定 → 01 AI 營養估算」貼入 Gemini API Key（AIza...）或 OpenRouter Key。');
      return;
    }
    setIsAiBusy(true);
    setAiError(null);
    setAiDraft(null);
    try {
      const res = await identifyGymMachineFromText(q, key);
      setAiDraft(res);
    } catch (err: any) {
      setAiError(String(err?.message || err));
    } finally {
      setIsAiBusy(false);
    }
  };

  const handleConfirmSaveAiMachine = () => {
    if (!aiDraft) return;
    const id = `ai-m-${Date.now().toString(36)}`;
    const newMachine: CustomGymMachine = {
      id,
      muscle: aiDraft.muscle,
      brand: aiDraft.brand.trim() || 'Commercial',
      series: aiDraft.series.trim() || 'AI',
      code: aiDraft.code.trim() || 'AI',
      name: aiDraft.name.trim() || 'Strength Machine',
      zh: aiDraft.zh.trim() || aiDraft.name.trim(),
      load: aiDraft.load,
      unilateral: aiDraft.unilateral,
      createdAt: Date.now(),
    };

    onUpdateGymPrefs((prev) => {
      const branchList = new Set(prev.branchStars?.[activeGymId] || []);
      branchList.delete(`!${id}`);
      branchList.add(id);
      const nextSeatNotes = { ...(prev.seatNotes || {}) };
      if (aiDraft.tip) {
        nextSeatNotes[id] = aiDraft.tip;
      }
      return {
        ...prev,
        customMachines: [newMachine, ...(prev.customMachines || [])],
        branchStars: {
          ...(prev.branchStars || {}),
          [activeGymId]: Array.from(branchList),
        },
        seatNotes: nextSeatNotes,
      };
    });

    const targetMuscle = aiDraft.muscle;
    setShowAiScanner(false);
    setAiDraft(null);
    setAiTextQuery('');
    setAiNoteInput('');
    handleSelectMuscle(targetMuscle);
  };

  const activeMuscleMeta = ATLAS_MUSCLE_MAP[selectedMuscle];
  const hoverMuscleMeta = hoverMuscle ? ATLAS_MUSCLE_MAP[hoverMuscle] : null;
  const shortBranchTag = (activeBranch?.name || '本店').split('（')[0].replace('EFX24 · ', '');

  return (
    <div className="space-y-3 tnum">
      <style>{`
        .atlas-zone {
          fill: transparent;
          stroke: transparent;
          stroke-width: 1;
          cursor: pointer;
          transition: fill 150ms ease, stroke 150ms ease;
        }
        .atlas-zone:hover {
          fill: rgba(185, 28, 28, 0.24);
          stroke: rgba(185, 28, 28, 0.45);
        }
        .atlas-zone.is-active {
          fill: rgba(185, 28, 28, 0.52);
          stroke: rgba(153, 27, 27, 0.88);
          stroke-width: 1.25;
        }
      `}</style>

      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*,.heic,.heif"
        capture="environment"
        className="hidden"
        onChange={handleAiPhotoFile}
      />
      <input
        ref={libraryInputRef}
        type="file"
        accept="image/*,.heic,.heif"
        className="hidden"
        onChange={handleAiPhotoFile}
      />
      <input
        ref={coverPhotoInputRef}
        type="file"
        accept="image/*,.heic,.heif"
        className="hidden"
        onChange={handleCoverPhotoFile}
      />

      {/* Sticky Queue Bar when exercises are queued in 'page' mode */}
      {mode === 'page' && queuedIds.length > 0 && (
        <div className="sticky top-2 z-30 border border-[#171717] bg-[#171717] text-[#F5F5F1] rounded px-3 py-2 flex items-center justify-between gap-2 shadow-sm">
          <div className="min-w-0">
            <p className="text-xs font-bold">
              已選 {queuedIds.length} 個動作準備開練
            </p>
            <p className="font-mono text-[11px] text-[#A8A29E] truncate">
              {queuedIds
                .map((id) => allCatalogItems.find((m) => m.id === id)?.zh)
                .filter(Boolean)
                .join(' · ')}
            </p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setQueuedIds([])}
              className="px-2 py-1 text-xs text-[#CFCBC0] hover:text-white"
            >
              清空
            </button>
            <button
              type="button"
              onClick={handleLaunchSession}
              className="px-3 py-1.5 bg-[#F5F5F1] text-[#171717] rounded text-xs font-bold"
            >
              開始記錄組數 →
            </button>
          </div>
        </div>
      )}

      {/* Top Gym Branch & AI Scanner Control Bar */}
      <div className="border border-[#CFCBC0] bg-[#FAF9F6] rounded p-2.5 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5 flex-1 min-w-[200px]">
            <select
              value={activeGymId}
              onChange={(e) => {
                if (e.target.value === '__add_new__') {
                  setShowAddBranch(true);
                  return;
                }
                onUpdateGymPrefs((prev) => ({ ...prev, activeGymId: e.target.value }));
                setBrandFilter('all');
              }}
              className="max-w-full px-2.5 py-1.5 bg-[#F5F5F1] border border-[#CFCBC0] focus:border-[#171717] rounded text-xs font-semibold text-[#171717] outline-none"
            >
              {(['EFX24 分店', '其他香港 Gym 房', '全部 / 自訂'] as const).map((grp) => {
                const list = allBranches.filter((b) => b.group === grp);
                if (list.length === 0) return null;
                return (
                  <optgroup key={grp} label={grp}>
                    {list.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </optgroup>
                );
              })}
              <option value="__add_new__">+ 新增自訂分店 / Gym 房...</option>
            </select>

            {activeGymId.startsWith('custom-gym-') && (
              <button
                type="button"
                onClick={handleDeleteActiveCustomBranch}
                className="px-2 py-1.5 border border-[#E6B8B7] bg-[#FDEBEC] text-[#9F2F2D] rounded text-xs"
                title="刪除此自訂分店"
              >
                刪除分店
              </button>
            )}

            <label className="flex items-center gap-1.5 px-2.5 py-1.5 bg-[#F5F5F1] border border-[#CFCBC0] rounded text-xs cursor-pointer select-none">
              <input
                type="checkbox"
                checked={onlyStarred}
                onChange={(e) =>
                  onUpdateGymPrefs((prev) => ({ ...prev, onlyStarred: e.target.checked }))
                }
                className="accent-[#171717]"
              />
              <span className="font-medium">只睇 ★ {shortBranchTag}有</span>
            </label>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                setAiError(null);
                setAiDraft(null);
                setShowAiScanner(true);
              }}
              className="px-2.5 py-1.5 bg-[#171717] text-[#F5F5F1] rounded text-xs font-semibold flex items-center gap-1.5"
            >
              <Camera className="w-3.5 h-3.5" />
              <span>AI 影機認型號</span>
            </button>
            {(mode === 'modal' || mode === 'swap') && onCloseModal && (
              <button
                type="button"
                onClick={onCloseModal}
                className="px-2.5 py-1.5 border border-[#171717] bg-[#F5F5F1] text-[#171717] rounded text-xs font-semibold"
              >
                返回記組數
              </button>
            )}
          </div>
        </div>

        {showAddBranch && (
          <div className="flex items-center gap-1.5 pt-1.5 border-t border-[#DCDAD2]">
            <input
              type="text"
              value={newBranchName}
              onChange={(e) => setNewBranchName(e.target.value)}
              placeholder="輸入分店或 Gym 名稱（例：EFX24 石門 / 東京酒店 Gym）"
              className="flex-1 min-w-0 px-2.5 py-1.5 bg-[#F5F5F1] border border-[#CFCBC0] focus:border-[#171717] rounded text-xs outline-none"
            />
            <button
              type="button"
              onClick={handleAddCustomBranch}
              disabled={!newBranchName.trim()}
              className="px-3 py-1.5 bg-[#171717] text-[#F5F5F1] rounded text-xs font-semibold disabled:opacity-40"
            >
              儲存
            </button>
            <button
              type="button"
              onClick={() => setShowAddBranch(false)}
              className="px-2 py-1.5 text-xs text-[#57534E]"
            >
              取消
            </button>
          </div>
        )}

        {/* Search Input */}
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-[#78716C] absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="跨肌群搜尋品牌 / 型號 / 動作（例：Panatta、1FW087、ISO、M Torture、Booty、啞鈴）"
            className="w-full pl-8 pr-7 py-1.5 bg-[#F5F5F1] border border-[#CFCBC0] focus:border-[#171717] rounded text-xs outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-[#78716C]"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Main 2-Column Split: Left Anatomy Plate | Right Filtered Catalog */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-start">
        {/* LEFT: Interactive Nano Banana Anatomy Plate */}
        <div className="lg:col-span-5 border border-[#CFCBC0] bg-[#FAF9F6] rounded p-3 space-y-2.5">
          <div className="flex items-center justify-between pb-2 border-b border-[#DCDAD2]">
            <div>
              <p className="font-mono text-[10px] text-[#78716C] uppercase">ANATOMY SELECTOR</p>
              <h3 className="text-xs font-bold text-[#171717]">點選肌肉篩選機型及自由重量</h3>
            </div>
            <div className="flex border border-[#CFCBC0] rounded overflow-hidden text-xs bg-[#ECEBE4]">
              {(
                [
                  ['front', '正面'],
                  ['back', '背面'],
                  ['both', '並排'],
                ] as const
              ).map(([side, label]) => (
                <button
                  key={side}
                  type="button"
                  onClick={() => setViewSide(side)}
                  className={`px-2 py-0.5 transition-colors ${
                    viewSide === side
                      ? 'bg-[#171717] text-[#F5F5F1] font-semibold'
                      : 'text-[#57534E] font-medium'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between bg-[#F5F5F1] border border-[#DCDAD2] rounded px-2.5 py-1.5 text-xs">
            <div className="min-w-0">
              <span className="text-[#78716C]">目標：</span>
              <span className="font-bold text-[#B91C1C]">
                {activeMuscleMeta.label} · {activeMuscleMeta.en}
              </span>
            </div>
            <span className="font-mono text-[11px] text-[#78716C] truncate ml-2">
              {hoverMuscleMeta ? `${hoverMuscleMeta.label}` : '點圖切換'}
            </span>
          </div>

          {/* Front / Back / Side-by-Side Anatomy Plates */}
          <div
            className={`grid ${
              viewSide === 'both' ? 'grid-cols-2 gap-1.5' : 'grid-cols-1'
            } items-center justify-items-center`}
          >
            {(viewSide === 'front' || viewSide === 'both') && (
              <div className="w-full max-w-[240px]">
                <p className="text-center font-mono text-[10px] text-[#78716C] mb-0.5">
                  FRONT · 正面
                </p>
                <div
                  className="relative w-full overflow-hidden rounded bg-[#FAF9F6]"
                  style={{ aspectRatio: '2 / 3' }}
                >
                  <img
                    src="./anatomy-front.jpg"
                    alt="正面人體肌肉解剖圖"
                    className="w-full h-full object-contain block select-none"
                    style={{ mixBlendMode: 'multiply' }}
                    draggable={false}
                  />
                  <svg
                    viewBox="0 0 200 300"
                    className="absolute inset-0 w-full h-full select-none"
                    style={{ mixBlendMode: 'multiply' }}
                  >
                    <defs>
                      <filter id="atlasBlurFront" x="-10%" y="-10%" width="120%" height="120%">
                        <feGaussianBlur stdDeviation="1.3" />
                      </filter>
                    </defs>
                    <g filter="url(#atlasBlurFront)">
                      {ATLAS_MUSCLES.filter((m) => Boolean(m.frontPaths)).map((m) => (
                        <path
                          key={`f-${m.id}`}
                          d={m.frontPaths}
                          onClick={() => handleSelectMuscle(m.id)}
                          onMouseEnter={() => setHoverMuscle(m.id)}
                          onMouseLeave={() => setHoverMuscle(null)}
                          className={`atlas-zone ${selectedMuscle === m.id ? 'is-active' : ''}`}
                        />
                      ))}
                    </g>
                  </svg>
                </div>
              </div>
            )}

            {(viewSide === 'back' || viewSide === 'both') && (
              <div className="w-full max-w-[240px]">
                <p className="text-center font-mono text-[10px] text-[#78716C] mb-0.5">
                  BACK · 背面
                </p>
                <div
                  className="relative w-full overflow-hidden rounded bg-[#FAF9F6]"
                  style={{ aspectRatio: '2 / 3' }}
                >
                  <img
                    src="./anatomy-back.jpg"
                    alt="背面人體肌肉解剖圖"
                    className="w-full h-full object-contain block select-none"
                    style={{ mixBlendMode: 'multiply' }}
                    draggable={false}
                  />
                  <svg
                    viewBox="0 0 200 300"
                    className="absolute inset-0 w-full h-full select-none"
                    style={{ mixBlendMode: 'multiply' }}
                  >
                    <defs>
                      <filter id="atlasBlurBack" x="-10%" y="-10%" width="120%" height="120%">
                        <feGaussianBlur stdDeviation="1.3" />
                      </filter>
                    </defs>
                    <g filter="url(#atlasBlurBack)">
                      {ATLAS_MUSCLES.filter((m) => Boolean(m.backPaths)).map((m) => (
                        <path
                          key={`b-${m.id}`}
                          d={m.backPaths}
                          onClick={() => handleSelectMuscle(m.id)}
                          onMouseEnter={() => setHoverMuscle(m.id)}
                          onMouseLeave={() => setHoverMuscle(null)}
                          className={`atlas-zone ${selectedMuscle === m.id ? 'is-active' : ''}`}
                        />
                      ))}
                    </g>
                  </svg>
                </div>
              </div>
            )}
          </div>

          {/* Thumb-friendly 19 Sub-muscle Pill Bar */}
          <div className="pt-2 border-t border-[#DCDAD2] space-y-1.5">
            <p className="font-mono text-[10px] text-[#78716C]">細分肌群快速點選</p>
            <div className="flex flex-wrap gap-1">
              {ATLAS_MUSCLES.map((m) => {
                const count = allCatalogItems.filter(
                  (i) => i.muscle === m.id && matchesActiveBranchBrand(i)
                ).length;
                const active = selectedMuscle === m.id && !searchQuery.trim();
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => handleSelectMuscle(m.id)}
                    className={`px-2 py-0.5 rounded text-[11px] border transition-colors ${
                      active
                        ? 'bg-[#B91C1C] text-white border-[#B91C1C] font-semibold'
                        : 'bg-[#F5F5F1] text-[#57534E] border-[#DCDAD2] hover:border-[#171717]'
                    }`}
                  >
                    {m.label}{' '}
                    <span className="font-mono text-[10px] opacity-75">{count}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* RIGHT: Filtered Machine + Free Weight Catalog */}
        <div className="lg:col-span-7 space-y-2.5">
          <div className="border border-[#CFCBC0] bg-[#FAF9F6] rounded p-3 space-y-2">
            <div className="flex items-baseline justify-between gap-2 pb-1.5 border-b border-[#DCDAD2]">
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-[#171717]">
                  {searchQuery.trim()
                    ? `搜尋「${searchQuery.trim()}」`
                    : `${activeMuscleMeta.label}（${activeMuscleMeta.en}）器械與自由重量`}
                </h3>
                <p className="text-xs text-[#57534E] mt-0.5 leading-relaxed">
                  {searchQuery.trim()
                    ? `正於「${activeBranch?.name}」範圍內跨肌群搜尋`
                    : activeMuscleMeta.tip}
                </p>
              </div>
              <span className="font-mono text-xs text-[#78716C] shrink-0">
                {filteredItems.length} 項
              </span>
            </div>

            {/* Load Type Filter Bar (Machines + Cable + Free Weight all in one row!) */}
            <div className="flex items-center gap-1.5 overflow-x-auto whitespace-nowrap pb-0.5">
              {LOAD_FILTER_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setLoadFilter(opt.id)}
                  className={`px-2.5 py-1 rounded text-xs border transition-colors ${
                    loadFilter === opt.id
                      ? 'bg-[#171717] text-[#F5F5F1] border-[#171717] font-semibold'
                      : 'bg-[#F5F5F1] text-[#57534E] border-[#CFCBC0]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {/* Brand Filter Bar */}
            <div className="flex items-center gap-1 overflow-x-auto whitespace-nowrap pb-0.5">
              {['all', ...brandsInCurrentScope].map((brand) => (
                <button
                  key={brand}
                  type="button"
                  onClick={() => setBrandFilter(brand)}
                  className={`px-2 py-0.5 rounded-sm font-mono text-[11px] border transition-colors ${
                    brandFilter === brand
                      ? 'bg-[#ECEBE4] text-[#171717] border-[#171717] font-bold'
                      : 'bg-transparent text-[#78716C] border-[#DCDAD2]'
                  }`}
                >
                  {brand === 'all' ? '全部品牌/器材' : brand}
                </button>
              ))}
            </div>
          </div>

          {/* Cards List */}
          {filteredItems.length === 0 ? (
            <div className="border border-dashed border-[#CFCBC0] bg-[#FAF9F6] rounded p-6 text-center space-y-2 text-xs text-[#57534E]">
              <p className="font-semibold text-[#171717]">呢個篩選條件下暫時冇項目</p>
              <p>
                可取消「只睇 ★ 本店有」、切換至「全部 15+ 商用品牌總庫」，或撳右上角「AI 影機認型號」即影即加。
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {filteredItems.map((item) => {
                const badge = LOAD_BADGE_STYLE[item.load] || LOAD_BADGE_STYLE.pin;
                const isUniversal = isUniversalLoad(item.load);
                const starred = isMachineStarredInBranch(item, activeGymId, gymPrefs);
                const seatVal = getSeatNote(item);
                const lastSummary = getLastSummary ? getLastSummary(item.workoutName) : null;
                const isQueued = queuedIds.includes(item.id);
                const isCurrentSwapTarget =
                  mode === 'swap' &&
                  Boolean(swapCurrentName) &&
                  swapCurrentName!.trim().toLowerCase() === item.workoutName.toLowerCase();
                const isAlreadyInModalSession = alreadyInSessionNames.some(
                  (n) => n.toLowerCase() === item.workoutName.toLowerCase()
                );
                const visual = getMachineVisualMeta(item);
                const customPhoto = localPhotos[item.id];
                const { diagram: itemDiagram } = resolveExerciseDiagram(item.workoutName, {
                  exerciseType: 'strength',
                  catalogItem: item,
                  overrides: gymPrefs?.exerciseDiagramOverrides,
                });

                return (
                  <div
                    key={item.id}
                    className="border border-[#CFCBC0] bg-[#FAF9F6] rounded p-2.5 space-y-2"
                  >
                    <div className="flex items-start gap-2.5">
                      {/* Left Clickable 3D Exercise Diagram Thumbnail (click to inspect / switch to machine photo) */}
                      <button
                        type="button"
                        onClick={() => {
                          setCoverPhotoError(null);
                          setPreviewMode('diagram');
                          setPreviewItem(item);
                        }}
                        className="w-[74px] h-[74px] sm:w-[82px] sm:h-[82px] shrink-0 rounded border border-[#DCD8CE] hover:border-[#171717] bg-[#FAF9F6] relative overflow-hidden group transition-colors"
                        title="點擊放大 3D 動作示意圖及切換器械外觀／實拍相"
                      >
                        <img
                          src={itemDiagram.imageUrl}
                          alt={itemDiagram.labelZh}
                          loading="lazy"
                          className="w-full h-full object-contain p-1 block"
                          style={{ mixBlendMode: 'multiply' }}
                        />
                        <span className="absolute bottom-0 right-0 px-1 py-0.5 font-mono text-[9px] leading-none bg-[#171717]/75 text-[#FAF9F6]">
                          {customPhoto ? '3D·實拍' : '3D'}
                        </span>
                      </button>

                      <div className="flex-1 min-w-0 flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-mono text-[11px] font-bold text-[#171717]">
                              {item.brand}
                            </span>
                            <span className="font-mono text-[10px] text-[#78716C]">
                              {item.series} · {item.code}
                            </span>
                            <span
                              style={{ background: badge.bg, color: badge.fg }}
                              className="font-mono text-[10px] font-semibold px-1.5 py-0.5 rounded-sm"
                            >
                              {badge.text}
                            </span>
                            {item.unilateral && (
                              <span className="font-mono text-[10px] px-1.5 py-0.5 rounded-sm bg-[#ECEBE4] text-[#57534E]">
                                單邊獨立臂
                              </span>
                            )}
                          </div>

                          <p className="text-[13px] font-bold text-[#171717] mt-1 leading-snug">
                            {item.name}
                          </p>
                          <p className="text-xs text-[#57534E]">
                            {item.zh}
                            {searchQuery.trim() && (
                              <span className="font-mono text-[11px] text-[#78716C]">
                                {' '}
                                · {ATLAS_MUSCLE_MAP[item.muscle]?.label}
                              </span>
                            )}
                          </p>
                          <p className="text-[11px] text-[#78716C] line-clamp-1 mt-0.5">
                            {visual.visualCue}
                          </p>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          {item.isCustom && (
                            <button
                              type="button"
                              onClick={() => handleDeleteCustomMachine(item.id)}
                              className="p-1 text-[#78716C] hover:text-[#9F2F2D]"
                              title="刪除此自訂機型"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {!isUniversal && (
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateGymPrefs((prev) =>
                                  toggleMachineStarForBranch(prev, activeGymId, item)
                                )
                              }
                              className={`px-2 py-1 rounded text-[11px] border transition-colors ${
                                starred
                                  ? 'bg-[#171717] text-[#F5F5F1] border-[#171717] font-semibold'
                                  : 'bg-[#F5F5F1] text-[#78716C] border-[#CFCBC0]'
                              }`}
                              title="標記此分店實際有呢部機"
                            >
                              {starred ? `★ ${shortBranchTag}有` : '☆ 標記有'}
                            </button>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Bottom Row: Seat/Setup Note + Previous Weight + Video + Add Button */}
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-1.5 pt-1.5 border-t border-[#ECEAE2] items-center">
                      <div className="sm:col-span-6 flex items-center gap-1.5">
                        <span className="font-mono text-[10px] text-[#78716C] shrink-0">
                          {isUniversal ? '備註' : '格數'}
                        </span>
                        <input
                          type="text"
                          defaultValue={seatVal}
                          key={`${item.id}-${seatVal}`}
                          onBlur={(e) => {
                            if (e.target.value.trim() !== seatVal) {
                              saveSeatNote(item, e.target.value);
                            }
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              (e.target as HTMLInputElement).blur();
                            }
                          }}
                          placeholder={
                            isUniversal
                              ? '握距 / 長凳角度（例：凳第2格）'
                              : '座椅/墊位格數（例：Seat #4 · Pad #2）'
                          }
                          className="flex-1 min-w-0 px-2 py-1 bg-[#F5F5F1] border border-[#DCDAD2] focus:border-[#171717] rounded text-xs outline-none"
                        />
                      </div>

                      <div className="sm:col-span-6 flex items-center justify-between sm:justify-end gap-2">
                        <span className="font-mono text-[11px] text-[#57534E] truncate">
                          {lastSummary ? `上次 ${lastSummary}` : '未有紀錄'}
                        </span>
                        <a
                          href={visual.googlePhotoUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[11px] text-[#57534E] hover:text-[#171717] underline flex items-center gap-0.5 shrink-0"
                          title="喺 Google 圖片查看此型號官方實機相"
                        >
                          <span>實機相</span>
                          <ExternalLink className="w-2.5 h-2.5" />
                        </a>
                        <a
                          href={item.videoUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[11px] text-[#57534E] hover:text-[#171717] underline flex items-center gap-0.5 shrink-0"
                        >
                          <span>示範</span>
                          <ExternalLink className="w-2.5 h-2.5" />
                        </a>
                        <button
                          type="button"
                          onClick={() => handleToggleQueueOrAdd(item)}
                          className={`px-2.5 py-1 rounded text-xs font-semibold shrink-0 flex items-center gap-1 transition-colors ${
                            mode === 'swap'
                              ? isCurrentSwapTarget
                                ? 'bg-[#EDF3EC] text-[#2E5A36] border border-[#B8D4BC]'
                                : 'bg-[#B91C1C] text-white'
                              : mode === 'modal'
                              ? isAlreadyInModalSession
                                ? 'bg-[#EDF3EC] text-[#2E5A36] border border-[#B8D4BC]'
                                : 'bg-[#171717] text-[#F5F5F1]'
                              : isQueued
                              ? 'bg-[#B91C1C] text-white'
                              : 'bg-[#171717] text-[#F5F5F1]'
                          }`}
                        >
                          {mode === 'swap' ? (
                            isCurrentSwapTarget ? (
                              <>
                                <Check className="w-3 h-3" />
                                <span>目前動作</span>
                              </>
                            ) : (
                              <>
                                <RefreshCw className="w-3 h-3" />
                                <span>換成此項</span>
                              </>
                            )
                          ) : mode === 'modal' ? (
                            isAlreadyInModalSession ? (
                              <>
                                <Check className="w-3 h-3" />
                                <span>再加一組</span>
                              </>
                            ) : (
                              <>
                                <Plus className="w-3 h-3" />
                                <span>加入課表</span>
                              </>
                            )
                          ) : isQueued ? (
                            <>
                              <Check className="w-3 h-3" />
                              <span>已揀</span>
                            </>
                          ) : (
                            <>
                              <Plus className="w-3 h-3" />
                              <span>揀選</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* AI Camera / Model Text Machine Scanner Modal */}
      {showAiScanner && (
        <div className="fixed inset-0 z-[230] bg-[#171717]/55 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full sm:max-w-md max-h-[88dvh] bg-[#F5F5F1] border border-[#171717] sm:rounded-md flex flex-col overflow-hidden">
            <div className="px-3.5 py-2.5 border-b border-[#171717] bg-[#FAF9F6] flex items-center justify-between">
              <div>
                <p className="font-mono text-[10px] text-[#78716C]">OPENROUTER VISION · 器材辨識</p>
                <h3 className="text-sm font-bold text-[#171717]">AI 影機身 / 輸入型號新增器材</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowAiScanner(false)}
                className="p-1 text-[#57534E] hover:text-[#171717]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3.5 space-y-3 overflow-y-auto text-xs">
              <p className="text-[#57534E] leading-relaxed">
                喺「{activeBranch?.name}」遇到未收錄嘅器械？直接影一張機身或銘牌貼紙相（或輸入牌子型號），AI 會自動辨識型號、掛片/插銷及主練肌肉，並自動同步至雲端備份。
              </p>

              <div>
                <label className="block text-[11px] text-[#57534E] mb-1">
                  影相補充提示（選填，例如：Panatta 企身飛鳥 / 練後膊）
                </label>
                <input
                  type="text"
                  value={aiNoteInput}
                  onChange={(e) => setAiNoteInput(e.target.value)}
                  placeholder="可留空直接影相..."
                  className="w-full px-2.5 py-1.5 bg-[#FAF9F6] border border-[#CFCBC0] focus:border-[#171717] rounded text-xs outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={isAiBusy}
                  onClick={() => cameraInputRef.current?.click()}
                  className="py-2 px-3 bg-[#171717] text-[#F5F5F1] rounded font-semibold flex items-center justify-center gap-1.5 disabled:opacity-40"
                >
                  <Camera className="w-3.5 h-3.5" />
                  <span>即場影部機</span>
                </button>
                <button
                  type="button"
                  disabled={isAiBusy}
                  onClick={() => libraryInputRef.current?.click()}
                  className="py-2 px-3 border border-[#CFCBC0] bg-[#ECEBE4] text-[#171717] rounded font-semibold flex items-center justify-center gap-1.5 disabled:opacity-40"
                >
                  <ImageIcon className="w-3.5 h-3.5" />
                  <span>從相簿揀相</span>
                </button>
              </div>

              <div className="pt-2 border-t border-[#DCDAD2] space-y-1.5">
                <label className="block text-[11px] text-[#57534E]">
                  或者直接輸入機身型號編號 / 名稱交畀 AI 歸類：
                </label>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={aiTextQuery}
                    onChange={(e) => setAiTextQuery(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleAiTextIdentify();
                    }}
                    placeholder="例如：Panatta 1FW083 / Arsenal Vertical Leg Press"
                    className="flex-1 min-w-0 px-2.5 py-1.5 bg-[#FAF9F6] border border-[#CFCBC0] focus:border-[#171717] rounded text-xs outline-none"
                  />
                  <button
                    type="button"
                    disabled={isAiBusy || !aiTextQuery.trim()}
                    onClick={handleAiTextIdentify}
                    className="px-3 py-1.5 bg-[#171717] text-[#F5F5F1] rounded font-semibold shrink-0 disabled:opacity-40"
                  >
                    AI 辨識
                  </button>
                </div>
              </div>

              {isAiBusy && (
                <div className="py-4 flex items-center justify-center gap-2 font-mono text-xs text-[#57534E]">
                  <Loader2 className="w-4 h-4 animate-spin text-[#171717]" />
                  <span>AI 正在辨識器械結構與目標肌群...</span>
                </div>
              )}

              {aiError && (
                <div className="p-2.5 rounded border border-[#E6B8B7] bg-[#FDEBEC] text-[#9F2F2D] font-medium">
                  {aiError}
                </div>
              )}

              {aiDraft && (
                <div className="p-3 border border-[#171717] bg-[#FAF9F6] rounded space-y-2.5">
                  <div className="flex items-center justify-between pb-1.5 border-b border-[#DCDAD2]">
                    <span className="font-bold text-[#2E5A36]">
                      AI 辨識完成（{aiDraft.modelUsed}）
                    </span>
                    <span className="font-mono text-[10px] text-[#78716C]">可微調後儲存</span>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] text-[#78716C] mb-0.5">品牌</label>
                      <input
                        type="text"
                        value={aiDraft.brand}
                        onChange={(e) => setAiDraft({ ...aiDraft, brand: e.target.value })}
                        className="w-full px-2 py-1 bg-[#F5F5F1] border border-[#CFCBC0] rounded text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-[#78716C] mb-0.5">系列 / 型號碼</label>
                      <input
                        type="text"
                        value={aiDraft.code}
                        onChange={(e) => setAiDraft({ ...aiDraft, code: e.target.value })}
                        className="w-full px-2 py-1 bg-[#F5F5F1] border border-[#CFCBC0] rounded text-xs"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[10px] text-[#78716C] mb-0.5">英文型號名</label>
                    <input
                      type="text"
                      value={aiDraft.name}
                      onChange={(e) => setAiDraft({ ...aiDraft, name: e.target.value })}
                      className="w-full px-2 py-1 bg-[#F5F5F1] border border-[#CFCBC0] rounded text-xs font-semibold"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] text-[#78716C] mb-0.5">中文名稱</label>
                    <input
                      type="text"
                      value={aiDraft.zh}
                      onChange={(e) => setAiDraft({ ...aiDraft, zh: e.target.value })}
                      className="w-full px-2 py-1 bg-[#F5F5F1] border border-[#CFCBC0] rounded text-xs"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] text-[#78716C] mb-0.5">主練肌群</label>
                      <select
                        value={aiDraft.muscle}
                        onChange={(e) =>
                          setAiDraft({ ...aiDraft, muscle: e.target.value as AtlasMuscleId })
                        }
                        className="w-full px-2 py-1 bg-[#F5F5F1] border border-[#CFCBC0] rounded text-xs"
                      >
                        {ATLAS_MUSCLES.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.label} ({m.en})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] text-[#78716C] mb-0.5">負重類型</label>
                      <select
                        value={aiDraft.load}
                        onChange={(e) =>
                          setAiDraft({ ...aiDraft, load: e.target.value as MachineLoadType })
                        }
                        className="w-full px-2 py-1 bg-[#F5F5F1] border border-[#CFCBC0] rounded text-xs"
                      >
                        <option value="plate">掛片機 Plate</option>
                        <option value="pin">插銷機 Pin</option>
                        <option value="cable">Cable</option>
                        <option value="free">自由重量</option>
                        <option value="bodyweight">徒手</option>
                      </select>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleConfirmSaveAiMachine}
                    className="w-full py-2 bg-[#171717] text-[#F5F5F1] rounded font-semibold text-xs"
                  >
                    確認加入「★ {shortBranchTag}有」並跳轉查看
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Zoom / Dual-Mode 3D Exercise Diagram & Machine Cover Photo Modal */}
      {previewItem && (() => {
        const pVisual = getMachineVisualMeta(previewItem);
        const pCustomPhoto = localPhotos[previewItem.id];
        const { diagram: pDiagram } = resolveExerciseDiagram(previewItem.workoutName, {
          exerciseType: 'strength',
          catalogItem: previewItem,
          overrides: gymPrefs?.exerciseDiagramOverrides,
        });
        const pBadge = LOAD_BADGE_STYLE[previewItem.load] || LOAD_BADGE_STYLE.pin;
        const pQueued = queuedIds.includes(previewItem.id);
        const pIsCurrentSwap =
          mode === 'swap' &&
          Boolean(swapCurrentName) &&
          swapCurrentName!.trim().toLowerCase() === previewItem.workoutName.toLowerCase();
        const pInModal = alreadyInSessionNames.some(
          (n) => n.toLowerCase() === previewItem.workoutName.toLowerCase()
        );
        const showingMachine = previewMode === 'machine';

        return (
          <div
            className="fixed inset-0 z-[360] bg-[#171717]/60 flex items-end sm:items-center justify-center p-0 sm:p-4"
            onClick={() => setPreviewItem(null)}
          >
            <div
              className="w-full sm:max-w-md max-h-[90dvh] bg-[#F5F5F1] border border-[#171717] sm:rounded-md flex flex-col overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-3.5 py-2.5 border-b border-[#171717] bg-[#FAF9F6] flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-mono text-[11px] font-bold text-[#171717]">
                      {previewItem.brand}
                    </span>
                    <span className="font-mono text-[10px] text-[#78716C]">
                      {previewItem.series} · {previewItem.code}
                    </span>
                    <span
                      style={{ background: pBadge.bg, color: pBadge.fg }}
                      className="font-mono text-[10px] font-semibold px-1.5 py-0.5 rounded-sm"
                    >
                      {pBadge.text}
                    </span>
                  </div>
                  <h3 className="text-sm font-bold text-[#171717] truncate mt-0.5">
                    {previewItem.name}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setPreviewItem(null)}
                  className="p-1 text-[#57534E] hover:text-[#171717] shrink-0"
                  aria-label="關閉預覽"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-3.5 space-y-3 overflow-y-auto text-xs">
                {/* Dual-Mode Toggle: 3D Exercise Diagram vs Machine Illustration / Real Gym Photo */}
                <div className="grid grid-cols-2 border border-[#CFCBC0] rounded p-0.5 bg-[#ECEBE4] text-[11px]">
                  <button
                    type="button"
                    onClick={() => setPreviewMode('diagram')}
                    className={`py-1 rounded-sm font-semibold transition-colors ${
                      previewMode === 'diagram'
                        ? 'bg-[#171717] text-[#F5F5F1]'
                        : 'text-[#57534E] hover:text-[#171717]'
                    }`}
                  >
                    3D 動作示意圖
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewMode('machine')}
                    className={`py-1 rounded-sm font-semibold transition-colors ${
                      previewMode === 'machine'
                        ? 'bg-[#171717] text-[#F5F5F1]'
                        : 'text-[#57534E] hover:text-[#171717]'
                    }`}
                  >
                    {pCustomPhoto ? '實拍認機相' : '器械外觀圖'}
                  </button>
                </div>

                {/* Large Artwork / Real Photo Frame */}
                <div className="w-full max-w-[268px] mx-auto aspect-square rounded border border-[#DCD8CE] bg-[#FAF9F6] overflow-hidden flex items-center justify-center relative">
                  {showingMachine ? (
                    <img
                      src={pCustomPhoto || pVisual.imageUrl}
                      alt={previewItem.name}
                      className={
                        pCustomPhoto
                          ? 'w-full h-full object-cover block'
                          : 'w-full h-full object-contain p-2 block'
                      }
                      style={pCustomPhoto ? undefined : { mixBlendMode: 'multiply' }}
                    />
                  ) : (
                    <img
                      src={pDiagram.imageUrl}
                      alt={pDiagram.labelZh}
                      className="w-full h-full object-contain p-1.5 block"
                      style={{ mixBlendMode: 'multiply' }}
                    />
                  )}
                  <span className="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 font-mono text-[10px] bg-[#171717]/80 text-[#FAF9F6] rounded-sm">
                    {showingMachine
                      ? pCustomPhoto
                        ? '本機實拍封面'
                        : '器械外觀圖'
                      : '3D 動作圖'}
                  </span>
                </div>

                {/* Title & Recognition Cue */}
                <div className="p-2.5 border border-[#DCDAD2] bg-[#FAF9F6] rounded space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-[#171717] text-[13px]">{previewItem.zh}</span>
                    <span className="font-mono text-[10px] text-[#B91C1C] font-semibold">
                      {ATLAS_MUSCLE_MAP[previewItem.muscle]?.label}
                    </span>
                  </div>
                  <p className="text-[#57534E] leading-relaxed">
                    <span className="font-semibold text-[#171717]">主發力肌群：</span>
                    {pDiagram.musclesZh}
                  </p>
                  <p className="text-[#57534E] leading-relaxed">
                    <span className="font-semibold text-[#171717]">認機特徵：</span>
                    {pVisual.visualCue}
                  </p>
                </div>

                {/* Official Google Photos & YouTube Demo */}
                <div className="grid grid-cols-2 gap-2">
                  <a
                    href={pVisual.googlePhotoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="py-2 px-2.5 border border-[#171717] bg-[#FAF9F6] hover:bg-[#ECEBE4] text-[#171717] rounded font-semibold flex items-center justify-center gap-1"
                  >
                    <span>Google 官方真機相</span>
                    <ExternalLink className="w-3 h-3 shrink-0" />
                  </a>
                  <a
                    href={previewItem.videoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="py-2 px-2.5 border border-[#CFCBC0] bg-[#FAF9F6] hover:bg-[#ECEBE4] text-[#171717] rounded font-semibold flex items-center justify-center gap-1"
                  >
                    <span>YouTube 動作示範</span>
                    <ExternalLink className="w-3 h-3 shrink-0" />
                  </a>
                </div>

                {/* Custom Local Gym Photo Cover Controls */}
                <div className="p-2.5 border border-[#DCDAD2] bg-[#FAF9F6] rounded space-y-1.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      disabled={isCoverBusy}
                      onClick={() => coverPhotoInputRef.current?.click()}
                      className="flex-1 py-1.5 px-2.5 bg-[#ECEBE4] border border-[#CFCBC0] hover:border-[#171717] text-[#171717] rounded font-semibold flex items-center justify-center gap-1.5 disabled:opacity-40"
                    >
                      <Camera className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {isCoverBusy
                          ? '壓縮儲存中...'
                          : pCustomPhoto
                          ? '更換本機實拍封面'
                          : '影低／上載 Gym 房實機相做封面'}
                      </span>
                    </button>
                    {pCustomPhoto && (
                      <button
                        type="button"
                        onClick={() => handleResetCoverPhoto(previewItem.id)}
                        className="py-1.5 px-2.5 border border-[#E6B8B7] bg-[#FDEBEC] text-[#9F2F2D] rounded font-medium shrink-0"
                      >
                        還原素描圖
                      </button>
                    )}
                  </div>
                  {coverPhotoError && (
                    <p className="text-[11px] text-[#9F2F2D] font-medium">{coverPhotoError}</p>
                  )}
                  <p className="text-[10px] text-[#78716C] leading-snug">
                    實拍封面只儲存在此裝置本機資料庫，唔會寫入雲端 JSON 備份（確保備份保持 &lt;1 MB 極速同步）。
                  </p>
                </div>

                {/* Primary Select / Swap / Add Action */}
                <button
                  type="button"
                  onClick={() => {
                    handleToggleQueueOrAdd(previewItem);
                    if (mode === 'modal' || mode === 'swap') {
                      setPreviewItem(null);
                    }
                  }}
                  className={`w-full py-2 rounded font-semibold text-xs flex items-center justify-center gap-1.5 ${
                    mode === 'swap'
                      ? pIsCurrentSwap
                        ? 'bg-[#EDF3EC] text-[#2E5A36] border border-[#B8D4BC]'
                        : 'bg-[#B91C1C] text-white'
                      : mode === 'modal'
                      ? 'bg-[#171717] text-[#F5F5F1]'
                      : pQueued
                      ? 'bg-[#B91C1C] text-white'
                      : 'bg-[#171717] text-[#F5F5F1]'
                  }`}
                >
                  {mode === 'swap'
                    ? pIsCurrentSwap
                      ? '目前已係此動作'
                      : '換成此器材 / 動作'
                    : mode === 'modal'
                    ? pInModal
                      ? '再加一組入課表'
                      : '+ 加入目前課表'
                    : pQueued
                    ? '已揀選（點擊取消）'
                    : '+ 揀選此動作'}
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};
