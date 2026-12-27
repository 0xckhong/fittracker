import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  Plus,
  Trash2,
  X,
  Search,
  ChevronDown,
  ChevronUp,
  Copy,
  ChevronRight,
  ChevronLeft,
  RefreshCw,
  ExternalLink,
  Timer,
} from 'lucide-react';
import {
  WorkoutSession,
  Exercise,
  ExerciseType,
  UserProfile,
  WorkoutTemplate,
  ExerciseSet,
  CustomExercise,
  AppSettings,
  GymPreferences,
} from '../types';
import { EXERCISE_DATABASE, DatabaseExercise } from '../exerciseDatabase';
import {
  ATLAS_MUSCLE_MAP,
  GymCatalogItem,
  findCatalogItemByExerciseName,
  getAllCatalogItems,
  getMachineVisualMeta,
  getSeatNoteForExercise,
  inferAtlasMuscleFromName,
} from '../machineCatalog';
import {
  DIAGRAM_CATEGORY_LABELS,
  DiagramCategory,
  EXERCISE_DIAGRAMS,
  buildExerciseGooglePhotoUrl,
  buildExerciseYouTubeUrl,
  normalizeExerciseVisualKey,
  resolveExerciseDiagram,
} from '../exerciseVisuals';
import { storage } from '../services/storage';
import {
  cancelRestNotification,
  hapticLight,
  hapticSuccess,
  playRestCompleteChime,
  scheduleRestNotification,
} from '../services/nativeIos';
import { LOCAL_MACHINE_PHOTOS_KEY, MuscleAtlas, QueuedAtlasExercise } from './MuscleAtlas';

interface WorkoutTrackerProps {
  workouts: WorkoutSession[];
  setWorkouts: React.Dispatch<React.SetStateAction<WorkoutSession[]>>;
  templates: WorkoutTemplate[];
  setTemplates: React.Dispatch<React.SetStateAction<WorkoutTemplate[]>>;
  profile: UserProfile;
  selectedDate: string;
  setSelectedDate: React.Dispatch<React.SetStateAction<string>>;
  customExercises: CustomExercise[];
  setCustomExercises: React.Dispatch<React.SetStateAction<CustomExercise[]>>;
  appSettings?: AppSettings;
  setAppSettings?: React.Dispatch<React.SetStateAction<AppSettings>>;
  pendingTemplateEdit?: string | null;
  onPendingTemplateHandled?: () => void;
  onTemplateEditorClosed?: () => void;
}

const getLocalDateString = (date: Date | string) => {
  const d = new Date(date);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const WEEKDAY_ZH = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];

export const WorkoutTracker: React.FC<WorkoutTrackerProps> = ({
  workouts,
  setWorkouts,
  templates,
  setTemplates,
  selectedDate,
  setSelectedDate,
  customExercises,
  setCustomExercises,
  appSettings,
  setAppSettings,
  pendingTemplateEdit,
  onPendingTemplateHandled,
  onTemplateEditorClosed,
}) => {
  const [showAddModal, setShowAddModal] = useState(false);
  const [showAtlasPickerModal, setShowAtlasPickerModal] = useState(false);
  const [swappingExerciseId, setSwappingExerciseId] = useState<string | null>(null);
  const [swapMigrateHistory, setSwapMigrateHistory] = useState<boolean>(false);
  const [trainPane, setTrainPane] = useState<'day' | 'atlas' | 'week'>('day');
  const [previewTarget, setPreviewTarget] = useState<{
    exerciseName: string;
    exerciseType: ExerciseType;
    catalogItem?: GymCatalogItem;
  } | null>(null);
  const [previewTab, setPreviewTab] = useState<'diagram' | 'machine'>('diagram');
  const [showDiagramPicker, setShowDiagramPicker] = useState(false);
  const [diagramPickerCategory, setDiagramPickerCategory] = useState<DiagramCategory | 'ALL'>('ALL');
  const [diagramPickerQuery, setDiagramPickerQuery] = useState('');
  const [localMachinePhotos, setLocalMachinePhotos] = useState<Record<string, string>>({});
  const [expandedHistoryIds, setExpandedHistoryIds] = useState<Record<string, boolean>>({});

  const openExercisePreview = (
    exerciseName: string,
    exerciseType: ExerciseType,
    catalogItem?: GymCatalogItem
  ) => {
    hapticLight();
    setPreviewTarget({ exerciseName, exerciseType, catalogItem });
    setPreviewTab('diagram');
    setShowDiagramPicker(false);
    setDiagramPickerCategory('ALL');
    setDiagramPickerQuery('');
  };

  const setExerciseDiagramOverride = (exerciseName: string, slug: string | null) => {
    const key = normalizeExerciseVisualKey(exerciseName);
    if (!key) return;
    handleUpdateGymPrefs((prev) => {
      const next = { ...(prev.exerciseDiagramOverrides || {}) };
      if (slug) {
        next[key] = slug;
      } else {
        delete next[key];
      }
      return { ...prev, exerciseDiagramOverrides: next };
    });
  };

  // Built-in Workout Rest Timer (wall-clock driven + iOS native Local Notifications & Haptics)
  const [restTotalSec, setRestTotalSec] = useState<number>(90);
  const [restEndAt, setRestEndAt] = useState<number | null>(null);
  const [restRemainingSec, setRestRemainingSec] = useState<number>(0);
  const [restJustFinished, setRestJustFinished] = useState<boolean>(false);

  const startRestTimer = (seconds: number, label?: string) => {
    const clamped = Math.max(5, Math.round(seconds));
    hapticLight();
    setRestJustFinished(false);
    setRestTotalSec(clamped);
    setRestRemainingSec(clamped);
    setRestEndAt(Date.now() + clamped * 1000);
    scheduleRestNotification(clamped, label || sessionName.trim() || undefined);
  };

  const adjustRestTimer = (deltaSec: number) => {
    if (!restEndAt) return;
    hapticLight();
    const nextRem = Math.max(5, Math.ceil((restEndAt - Date.now()) / 1000) + deltaSec);
    setRestTotalSec((prev) => Math.max(prev, nextRem));
    setRestRemainingSec(nextRem);
    setRestEndAt(Date.now() + nextRem * 1000);
    scheduleRestNotification(nextRem, sessionName.trim() || undefined);
  };

  const stopRestTimer = () => {
    hapticLight();
    setRestEndAt(null);
    setRestRemainingSec(0);
    setRestJustFinished(false);
    cancelRestNotification();
  };

  useEffect(() => {
    if (!restEndAt) return;
    const tick = () => {
      const left = Math.ceil((restEndAt - Date.now()) / 1000);
      if (left <= 0) {
        setRestEndAt(null);
        setRestRemainingSec(0);
        setRestJustFinished(true);
        hapticSuccess();
        playRestCompleteChime();
      } else {
        setRestRemainingSec(left);
      }
    };
    tick();
    const id = window.setInterval(tick, 500);
    return () => window.clearInterval(id);
  }, [restEndAt]);

  useEffect(() => {
    if (!restJustFinished) return;
    const id = window.setTimeout(() => setRestJustFinished(false), 6000);
    return () => window.clearTimeout(id);
  }, [restJustFinished]);

  useEffect(() => {
    let alive = true;
    storage.get<Record<string, string>>(LOCAL_MACHINE_PHOTOS_KEY, {}).then((saved) => {
      if (alive && saved && typeof saved === 'object') {
        setLocalMachinePhotos(saved);
      }
    });
    return () => {
      alive = false;
    };
  }, [showAddModal, showAtlasPickerModal, swappingExerciseId, trainPane]);
  const [sessionName, setSessionName] = useState('');
  const [sessionDate, setSessionDate] = useState(selectedDate);
  const [editingWorkoutId, setEditingWorkoutId] = useState<string | null>(null);
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [includeInNetCalories, setIncludeInNetCalories] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [confirmingCardId, setConfirmingCardId] = useState<string | null>(null);
  const [editingTemplateId, setEditingTemplateId] = useState<string | null>(null);
  const [confirmingTemplateId, setConfirmingTemplateId] = useState<string | null>(null);
  const [templateNotice, setTemplateNotice] = useState('');
  const [pendingTemplateOverwrite, setPendingTemplateOverwrite] = useState<{
    closeAfter: boolean;
    name: string;
  } | null>(null);
  const templateFromSettings = useRef(false);

  // History filter in 'week' (all logs) view
  const [historySearch, setHistorySearch] = useState('');

  // Compact Exercise Picker Filter State
  const [selectedType, setSelectedType] = useState<ExerciseType>('strength');
  const [selectedMuscle, setSelectedMuscle] = useState<string>('All');
  const [selectedEquipment, setSelectedEquipment] = useState<
    'All' | 'Machine' | 'Cable' | 'Free Weight' | 'Bodyweight'
  >('All');
  const [searchQuery, setSearchQuery] = useState('');

  // Custom exercise / rename
  const [customNameDraft, setCustomNameDraft] = useState('');
  const [showLibraryManager, setShowLibraryManager] = useState(false);
  const [renameDrafts, setRenameDrafts] = useState<Record<string, string>>({});
  const [newCustomForm, setNewCustomForm] = useState({
    name: '',
    type: 'strength' as ExerciseType,
    muscleGroup: 'Other',
    equipmentType: 'Other' as CustomExercise['equipmentType'],
  });

  const displayName = (name: string) => {
    const alias = customExercises.find((c) => c.aliasOf === name);
    return alias?.name || name;
  };

  const unifiedDb: DatabaseExercise[] = useMemo(() => {
    const stock = EXERCISE_DATABASE.map((e) => {
      const alias = customExercises.find((c) => c.aliasOf === e.name);
      return alias ? { ...e, name: alias.name } : e;
    });
    const customs = customExercises
      .filter((c) => !c.aliasOf)
      .map((c) => ({
        name: c.name,
        muscleGroup: c.muscleGroup || 'Other',
        subMuscle: c.subMuscle || 'Custom',
        videoUrl: c.videoUrl || '',
        equipmentType: c.equipmentType || 'Other',
        type: c.type,
      }));
    const seen = new Set<string>();
    const combined: DatabaseExercise[] = [];
    for (const item of [...customs, ...stock]) {
      const key = `${item.type}::${item.name.trim().toLowerCase()}`;
      if (seen.has(key)) continue;
      seen.add(key);
      combined.push(item);
    }
    return combined;
  }, [customExercises]);

  // Migration Logic: Ensure all strength exercises have setsData
  useEffect(() => {
    let hasChanges = false;
    const migratedWorkouts = workouts.map((session) => {
      const migratedExercises = session.exercises.map((ex) => {
        if (ex.type === 'strength' && (!ex.setsData || ex.setsData.length === 0)) {
          hasChanges = true;
          const sets = ex.sets || 4;
          const reps = ex.reps || 10;
          const weight = ex.weight || 0;
          const setsData: ExerciseSet[] = [];
          for (let i = 0; i < sets; i++) {
            setsData.push({ id: Math.random().toString(36).substr(2, 9), reps, weight });
          }
          return { ...ex, sets, setsData };
        }
        return ex;
      });
      if (migratedExercises !== session.exercises) {
        return { ...session, exercises: migratedExercises };
      }
      return session;
    });

    if (hasChanges) {
      setWorkouts(migratedWorkouts);
    }
  }, [workouts, setWorkouts]);

  const getHistoricalData = (exerciseName: string, limit = 10) => {
    const history: { date: string; sets: ExerciseSet[]; remark?: string }[] = [];
    const sortedWorkouts = [...workouts].sort(
      (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
    );

    for (const session of sortedWorkouts) {
      if (editingWorkoutId && session.id === editingWorkoutId) continue;
      const ex = session.exercises.find(
        (e) => e.name === exerciseName || displayName(e.name) === exerciseName
      );
      if (ex && ex.setsData && ex.setsData.length > 0) {
        const d = new Date(session.date);
        history.push({
          date: `${d.getMonth() + 1}/${d.getDate()}`,
          sets: ex.setsData,
          remark: ex.remark?.trim() || undefined,
        });
      }
      if (history.length >= limit) break;
    }
    return history;
  };

  const categories = useMemo(() => {
    const cats = Array.from(
      new Set(unifiedDb.filter((e) => e.type === selectedType).map((e) => e.muscleGroup))
    );
    if (!cats.includes('Other')) cats.push('Other');
    if (!cats.includes('Custom')) {
      const hasCustom = unifiedDb.some(
        (e) => e.type === selectedType && (e.muscleGroup === 'Custom' || e.subMuscle === 'Custom')
      );
      if (hasCustom) cats.unshift('Custom');
    }
    return ['All', ...cats];
  }, [selectedType, unifiedDb]);

  const filteredExercises = useMemo(() => {
    let list = unifiedDb.filter((e) => e.type === selectedType);
    if (selectedMuscle && selectedMuscle !== 'All') {
      list = list.filter(
        (e) =>
          e.muscleGroup === selectedMuscle ||
          (selectedMuscle === 'Custom' && e.subMuscle === 'Custom')
      );
    }
    if (selectedEquipment !== 'All' && selectedType === 'strength') {
      list = list.filter(
        (e) =>
          e.equipmentType === selectedEquipment ||
          e.equipmentType === 'Other' ||
          e.equipmentType === 'Bodyweight' ||
          e.equipmentType === 'None'
      );
    }
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      list = list.filter(
        (e) =>
          e.name.toLowerCase().includes(q) ||
          (e.muscleGroup || '').toLowerCase().includes(q) ||
          (e.subMuscle || '').toLowerCase().includes(q)
      );
    }
    return list;
  }, [selectedMuscle, selectedEquipment, selectedType, searchQuery, unifiedDb]);

  const catalogItems = useMemo(
    () => getAllCatalogItems(appSettings?.gymPrefs),
    [appSettings?.gymPrefs]
  );

  const handleUpdateGymPrefs = (updater: (prev: GymPreferences) => GymPreferences) => {
    setAppSettings?.((prev) => ({
      ...(prev || {}),
      gymPrefs: updater(prev?.gymPrefs || {}),
    }));
  };

  const getMuscleFocus = (session: WorkoutSession) => {
    const muscles = new Set<string>();
    session.exercises.forEach((ex) => {
      const dbEx =
        unifiedDb.find((d) => d.name === ex.name) ||
        EXERCISE_DATABASE.find((d) => d.name === ex.name);
      if (dbEx) {
        muscles.add(dbEx.muscleGroup);
        return;
      }
      const catMatch = catalogItems.find(
        (m) =>
          m.workoutName.toLowerCase() === ex.name.trim().toLowerCase() ||
          m.name.toLowerCase() === ex.name.trim().toLowerCase()
      );
      if (catMatch) {
        muscles.add(ATLAS_MUSCLE_MAP[catMatch.muscle]?.muscleGroup || 'Strength');
      } else if (ex.type === 'cardio') muscles.add('Cardio');
      else if (ex.type === 'sport') muscles.add('Sport');
      else muscles.add('Custom');
    });
    return Array.from(muscles);
  };

  const calculateTotalStats = (session: WorkoutSession) => {
    return session.exercises.reduce(
      (acc, ex) => {
        if (ex.type === 'strength') {
          if (ex.setsData && ex.setsData.length > 0) {
            acc.sets += ex.setsData.length;
            ex.setsData.forEach((s) => {
              acc.reps += s.reps;
              acc.volume += s.reps * s.weight;
            });
          } else {
            acc.sets += ex.sets || 0;
            acc.reps += (ex.sets || 0) * (ex.reps || 0);
            acc.volume += (ex.sets || 0) * (ex.reps || 0) * (ex.weight || 0);
          }
        }
        return acc;
      },
      { sets: 0, reps: 0, volume: 0 }
    );
  };

  const nid = () =>
    Math.random().toString(36).substr(2, 9) + Date.now() + Math.random().toString(36).slice(2, 6);

  const addExercise = (type: ExerciseType, name: string, videoUrl?: string, initialRemark = '') => {
    const defaultSets = 4;
    const defaultReps = 10;
    const savedSeat = initialRemark || getSeatNoteForExercise(name, appSettings?.gymPrefs);
    const ex: Exercise = {
      id: nid(),
      name,
      type,
      sets: type === 'strength' ? defaultSets : undefined,
      reps: type === 'strength' ? defaultReps : undefined,
      weight: type === 'strength' ? 0 : undefined,
      setsData:
        type === 'strength'
          ? Array.from({ length: defaultSets }, () => ({
              id: nid(),
              reps: defaultReps,
              weight: 0,
            }))
          : undefined,
      duration: type !== 'strength' ? 30 : undefined,
      caloriesBurned: 100,
      videoUrl,
      remark: savedSeat || '',
    };
    setExercises((prev) => [...prev, ex]);
  };

  const getLastSummaryForCatalog = (workoutName: string): string | null => {
    const hist = getHistoricalData(workoutName);
    if (!hist.length || !hist[0].sets.length) return null;
    const topSet = hist[0].sets.reduce(
      (best, cur) => (cur.weight > best.weight ? cur : best),
      hist[0].sets[0]
    );
    return `${topSet.weight} kg × ${topSet.reps} (${hist[0].date})`;
  };

  const buildExerciseFromAtlas = (entry: QueuedAtlasExercise): Exercise => {
    const defaultSets = 4;
    const defaultReps = 10;
    const hist = getHistoricalData(entry.item.workoutName);
    const lastSets = hist[0]?.sets || [];
    const setsData: ExerciseSet[] = Array.from({ length: defaultSets }, (_, idx) => {
      const ref = lastSets[idx] || lastSets[lastSets.length - 1];
      return {
        id: nid(),
        reps: ref?.reps ?? defaultReps,
        weight: ref?.weight ?? 0,
      };
    });
    return {
      id: nid(),
      name: entry.item.workoutName,
      type: 'strength',
      sets: defaultSets,
      reps: defaultReps,
      weight: setsData[0]?.weight ?? 0,
      setsData,
      caloriesBurned: 100,
      videoUrl: entry.item.videoUrl,
      remark: entry.seatNote || '',
    };
  };

  const handleStartSessionFromAtlas = (
    entries: QueuedAtlasExercise[],
    suggestedTitle: string
  ) => {
    if (entries.length === 0) return;
    setEditingWorkoutId(null);
    setEditingTemplateId(null);
    setSessionName(suggestedTitle);
    setExercises(entries.map(buildExerciseFromAtlas));
    setSessionDate(selectedDate);
    setIncludeInNetCalories(false);
    setIsDeleting(false);
    setPendingTemplateOverwrite(null);
    setTemplateNotice('');
    setShowAddModal(true);
  };

  const handleQuickAddFromAtlasModal = (entry: QueuedAtlasExercise) => {
    setExercises((prev) => [...prev, buildExerciseFromAtlas(entry)]);
  };

  const swappingExercise = useMemo(
    () => exercises.find((e) => e.id === swappingExerciseId) || null,
    [exercises, swappingExerciseId]
  );

  const swapUsageStats = useMemo(() => {
    if (!swappingExercise) return { workoutsCount: 0, templatesCount: 0 };
    const oldLower = swappingExercise.name.trim().toLowerCase();
    if (!oldLower) return { workoutsCount: 0, templatesCount: 0 };
    const workoutsCount = workouts.filter(
      (w) =>
        w.id !== editingWorkoutId &&
        w.exercises.some(
          (e) =>
            e.name.trim().toLowerCase() === oldLower ||
            displayName(e.name).trim().toLowerCase() === oldLower
        )
    ).length;
    const templatesCount = templates.filter(
      (t) =>
        t.id !== editingTemplateId &&
        t.exercises.some(
          (e) =>
            e.name.trim().toLowerCase() === oldLower ||
            displayName(e.name).trim().toLowerCase() === oldLower
        )
    ).length;
    return { workoutsCount, templatesCount };
  }, [swappingExercise, workouts, templates, editingWorkoutId, editingTemplateId, customExercises]);

  const handleConfirmSwapExercise = (entry: QueuedAtlasExercise) => {
    if (!swappingExercise) return;
    const oldName = swappingExercise.name.trim();
    const oldLower = oldName.toLowerCase();
    const newName = entry.item.workoutName;

    // 1) Update the target exercise inside the current session/template editor, preserving all logged sets & weights
    setExercises((prev) =>
      prev.map((ex) => {
        if (ex.id !== swappingExercise.id) return ex;
        return {
          ...ex,
          name: newName,
          type: 'strength',
          videoUrl: entry.item.videoUrl || ex.videoUrl,
          remark: ex.remark?.trim() ? ex.remark : entry.seatNote || '',
        };
      })
    );

    // 2) Optional: migrate all past workouts & saved templates with the old generic name so PR history seamlessly follows
    if (swapMigrateHistory && oldLower && oldLower !== newName.trim().toLowerCase()) {
      setWorkouts((prev) =>
        prev.map((w) => {
          const hit = w.exercises.some(
            (e) =>
              e.name.trim().toLowerCase() === oldLower ||
              displayName(e.name).trim().toLowerCase() === oldLower
          );
          if (!hit) return w;
          return {
            ...w,
            exercises: w.exercises.map((e) =>
              e.name.trim().toLowerCase() === oldLower ||
              displayName(e.name).trim().toLowerCase() === oldLower
                ? { ...e, name: newName, videoUrl: entry.item.videoUrl || e.videoUrl }
                : e
            ),
          };
        })
      );

      setTemplates((prev) =>
        prev.map((t) => {
          const hit = t.exercises.some(
            (e) =>
              e.name.trim().toLowerCase() === oldLower ||
              displayName(e.name).trim().toLowerCase() === oldLower
          );
          if (!hit) return t;
          return {
            ...t,
            exercises: t.exercises.map((e) =>
              e.name.trim().toLowerCase() === oldLower ||
              displayName(e.name).trim().toLowerCase() === oldLower
                ? { ...e, name: newName, videoUrl: entry.item.videoUrl || e.videoUrl }
                : e
            ),
          };
        })
      );

      setCustomExercises((prev) =>
        prev.map((c) =>
          c.name.trim().toLowerCase() === oldLower ? { ...c, name: newName } : c
        )
      );

      setTemplateNotice(
        `已將「${oldName}」連同 ${swapUsageStats.workoutsCount} 堂歷史及 ${swapUsageStats.templatesCount} 個範本統一轉為「${newName}」`
      );
    }

    setSwappingExerciseId(null);
    setSwapMigrateHistory(false);
  };

  const addCustomAndUse = () => {
    const name = customNameDraft.trim();
    if (!name) return;
    const exists =
      customExercises.some((c) => c.name.toLowerCase() === name.toLowerCase()) ||
      EXERCISE_DATABASE.some((e) => e.name.toLowerCase() === name.toLowerCase());
    if (!exists) {
      setCustomExercises((prev) => [
        ...prev,
        {
          id: nid(),
          name,
          type: selectedType,
          muscleGroup: selectedMuscle !== 'All' ? selectedMuscle : 'Custom',
          subMuscle: 'Custom',
          equipmentType: (selectedEquipment !== 'All' ? selectedEquipment : 'Other') as any,
          createdAt: Date.now(),
        },
      ]);
    }
    addExercise(selectedType, name);
    setCustomNameDraft('');
  };

  const renameExerciseInSession = (id: string, newName: string) => {
    setExercises((prev) => prev.map((ex) => (ex.id === id ? { ...ex, name: newName } : ex)));
  };

  const commitExerciseName = (id: string) => {
    setExercises((prev) =>
      prev.map((ex) => (ex.id === id ? { ...ex, name: (ex.name || '').trim() || ex.name } : ex))
    );
  };

  const saveExerciseToLibrary = (ex: Exercise) => {
    const name = ex.name.trim();
    if (!name) return;
    if (customExercises.some((c) => c.name.toLowerCase() === name.toLowerCase())) return;
    setCustomExercises((prev) => [
      ...prev,
      {
        id: nid(),
        name,
        type: ex.type,
        muscleGroup: 'Custom',
        subMuscle: 'Custom',
        equipmentType: 'Other',
        videoUrl: ex.videoUrl,
        createdAt: Date.now(),
      },
    ]);
  };

  const addCustomFromManager = () => {
    const name = newCustomForm.name.trim();
    if (!name) return;
    setCustomExercises((prev) => [
      ...prev,
      {
        id: nid(),
        name,
        type: newCustomForm.type,
        muscleGroup: newCustomForm.muscleGroup || 'Custom',
        subMuscle: 'Custom',
        equipmentType: newCustomForm.equipmentType || 'Other',
        createdAt: Date.now(),
      },
    ]);
    setNewCustomForm({ name: '', type: 'strength', muscleGroup: 'Other', equipmentType: 'Other' });
  };

  const renameCustomExercise = (id: string, newName: string) => {
    const trimmed = newName.trim();
    if (!trimmed) return;
    const target = customExercises.find((c) => c.id === id);
    if (!target) return;
    const oldName = target.name;
    setCustomExercises((prev) => prev.map((c) => (c.id === id ? { ...c, name: trimmed } : c)));
    setWorkouts((prev) =>
      prev.map((w) => ({
        ...w,
        exercises: w.exercises.map((e) => (e.name === oldName ? { ...e, name: trimmed } : e)),
      }))
    );
    setExercises((prev) => prev.map((e) => (e.name === oldName ? { ...e, name: trimmed } : e)));
  };

  const deleteCustomExercise = (id: string) => {
    setCustomExercises((prev) => prev.filter((c) => c.id !== id));
  };

  const updateExercise = (id: string, updates: Partial<Exercise>) => {
    setExercises((prev) => prev.map((ex) => (ex.id === id ? { ...ex, ...updates } : ex)));
  };

  const moveExercise = (index: number, direction: 'up' | 'down') => {
    const newExercises = [...exercises];
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= newExercises.length) return;
    [newExercises[index], newExercises[targetIndex]] = [
      newExercises[targetIndex],
      newExercises[index],
    ];
    setExercises(newExercises);
  };

  const handleLogWorkout = () => {
    if (!sessionName.trim() || exercises.length === 0) return;
    hapticSuccess();
    cancelRestNotification();
    setRestEndAt(null);
    setRestRemainingSec(0);
    const session: WorkoutSession = {
      id: editingWorkoutId || nid(),
      date: new Date(sessionDate).toISOString(),
      name: sessionName.trim(),
      exercises,
      totalCaloriesBurned: exercises.reduce((acc, ex) => acc + (ex.caloriesBurned || 0), 0),
      includeInNetCalories,
    };
    setWorkouts((prev) =>
      editingWorkoutId ? prev.map((w) => (w.id === editingWorkoutId ? session : w)) : [...prev, session]
    );
    setSelectedDate(sessionDate);
    setShowAddModal(false);
    setIsDeleting(false);
  };

  const handleDeleteWorkout = (id: string) => {
    setWorkouts((prev) => prev.filter((w) => w.id !== id));
    setShowAddModal(false);
    setIsDeleting(false);
    setConfirmingCardId(null);
  };

  const cloneExercises = (list: Exercise[]): Exercise[] =>
    list.map((ex) => {
      const sets = ex.sets || ex.setsData?.length || (ex.type === 'strength' ? 4 : 0);
      const reps = ex.reps || ex.setsData?.[0]?.reps || 10;
      const weight = ex.weight || ex.setsData?.[0]?.weight || 0;
      const setsData =
        ex.type === 'strength'
          ? (ex.setsData && ex.setsData.length > 0
              ? ex.setsData
              : Array.from({ length: sets }, () => ({ id: '', reps, weight }))
            ).map((s) => ({ ...s, id: nid() }))
          : ex.setsData?.map((s) => ({ ...s, id: nid() }));
      return {
        ...ex,
        id: nid(),
        sets: ex.type === 'strength' ? setsData?.length || sets : ex.sets,
        setsData,
      };
    });

  const resetSelection = () => {
    setSelectedType('strength');
    setSelectedMuscle('All');
    setSelectedEquipment('All');
    setSearchQuery('');
  };

  const handleCopyWorkout = (session: WorkoutSession) => {
    setEditingWorkoutId(null);
    setEditingTemplateId(null);
    setSessionName(`${session.name}`);
    setSessionDate(selectedDate);
    setExercises(cloneExercises(session.exercises));
    setIncludeInNetCalories(session.includeInNetCalories !== false);
    resetSelection();
    setShowAddModal(true);
    setIsDeleting(false);
  };

  const openBlankSession = () => {
    setEditingWorkoutId(null);
    setEditingTemplateId(null);
    setExercises([]);
    setSessionName('');
    setSessionDate(selectedDate);
    setIncludeInNetCalories(false);
    resetSelection();
    setIsDeleting(false);
    setConfirmingCardId(null);
    setPendingTemplateOverwrite(null);
    setTemplateNotice('');
    setShowAddModal(true);
  };

  const openFromTemplate = (tpl: WorkoutTemplate) => {
    setEditingWorkoutId(null);
    setEditingTemplateId(null);
    setSessionName(tpl.name);
    setExercises(cloneExercises(tpl.exercises));
    setSessionDate(selectedDate);
    setIncludeInNetCalories(false);
    resetSelection();
    setIsDeleting(false);
    setPendingTemplateOverwrite(null);
    setTemplateNotice('');
    setShowAddModal(true);
  };

  const openTemplateEditor = (tpl?: WorkoutTemplate) => {
    setEditingWorkoutId(null);
    setEditingTemplateId(tpl?.id || 'new');
    setSessionName(tpl?.name || '');
    setExercises(tpl ? cloneExercises(tpl.exercises) : []);
    setIncludeInNetCalories(false);
    resetSelection();
    setIsDeleting(false);
    setPendingTemplateOverwrite(null);
    setTemplateNotice('');
    setShowAddModal(true);
  };

  const saveCurrentAsTemplate = (closeAfter = false, confirmed = false) => {
    const name = sessionName.trim();
    if (!name || exercises.length === 0) return;
    const byName = templates.find((t) => t.name.trim().toLowerCase() === name.toLowerCase());
    if (byName && !confirmed) {
      setPendingTemplateOverwrite({ closeAfter, name: byName.name });
      setTemplateNotice('');
      return;
    }
    const editingExisting =
      editingTemplateId && editingTemplateId !== 'new'
        ? templates.find((t) => t.id === editingTemplateId)
        : undefined;
    const target = byName || editingExisting;
    const id = target?.id || nid();
    const payload: WorkoutTemplate = { id, name, exercises: cloneExercises(exercises) };
    setTemplates((prev) =>
      prev.some((t) => t.id === id) ? prev.map((t) => (t.id === id ? payload : t)) : [...prev, payload]
    );
    setTemplateNotice(byName ? `已覆寫範本：${byName.name}` : `已儲存範本：${name}`);
    setPendingTemplateOverwrite(null);
    if (closeAfter) closeEditor();
  };

  const closeEditor = () => {
    const back = templateFromSettings.current;
    templateFromSettings.current = false;
    setShowAddModal(false);
    setEditingTemplateId(null);
    setPendingTemplateOverwrite(null);
    if (back) onTemplateEditorClosed?.();
  };

  useEffect(() => {
    if (!pendingTemplateEdit) return;
    templateFromSettings.current = true;
    if (pendingTemplateEdit === 'new') openTemplateEditor();
    else {
      const tpl = templates.find((t) => t.id === pendingTemplateEdit);
      if (tpl) openTemplateEditor(tpl);
      else openTemplateEditor();
    }
    onPendingTemplateHandled?.();
  }, [pendingTemplateEdit]);

  const deleteTemplate = (id: string) => {
    setTemplates((prev) => prev.filter((t) => t.id !== id));
    setConfirmingTemplateId(null);
  };

  const templateSetCount = (tpl: WorkoutTemplate) =>
    tpl.exercises.reduce((n, ex) => n + (ex.setsData?.length || ex.sets || 0), 0);

  const shiftTrainDate = (days: number) => {
    const [y, m, d] = selectedDate.split('-').map(Number);
    const date = new Date(y, (m || 1) - 1, d || 1);
    date.setDate(date.getDate() + days);
    setSelectedDate(getLocalDateString(date));
  };

  const trainViewed = (() => {
    const [y, m, d] = selectedDate.split('-').map(Number);
    return new Date(y, (m || 1) - 1, d || 1);
  })();
  const isToday = selectedDate === getLocalDateString(new Date());
  const trainDateLabel = `${trainViewed.getMonth() + 1}月${trainViewed.getDate()}日 ${
    WEEKDAY_ZH[trainViewed.getDay()]
  }`;

  const todaySessions = useMemo(
    () => workouts.filter((w) => getLocalDateString(new Date(w.date)) === selectedDate),
    [workouts, selectedDate]
  );

  const todaySummary = useMemo(() => {
    return todaySessions.reduce(
      (acc, s) => {
        const st = calculateTotalStats(s);
        acc.moves += s.exercises.length;
        acc.sets += st.sets;
        acc.volume += st.volume;
        acc.kcal += s.totalCaloriesBurned || 0;
        return acc;
      },
      { moves: 0, sets: 0, volume: 0, kcal: 0 }
    );
  }, [todaySessions]);

  const sortedHistoryWorkouts = useMemo(() => {
    const sorted = [...workouts].sort(
      (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
    );
    if (!historySearch.trim()) return sorted;
    const q = historySearch.trim().toLowerCase();
    return sorted.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.exercises.some(
          (e) => e.name.toLowerCase().includes(q) || displayName(e.name).toLowerCase().includes(q)
        )
    );
  }, [workouts, historySearch, customExercises]);

  const openSession = (session: WorkoutSession) => {
    const d = getLocalDateString(new Date(session.date));
    setEditingWorkoutId(session.id);
    setEditingTemplateId(null);
    setSessionName(session.name);
    setExercises(cloneExercises(session.exercises));
    setSessionDate(d);
    setSelectedDate(d);
    setIncludeInNetCalories(session.includeInNetCalories !== false);
    resetSelection();
    setIsDeleting(false);
    setPendingTemplateOverwrite(null);
    setTemplateNotice('');
    setShowAddModal(true);
  };

  const formatExerciseCompactSummary = (ex: Exercise) => {
    if (ex.type !== 'strength') {
      return `${ex.duration || 0} 分鐘 · ${ex.caloriesBurned || 0} kcal`;
    }
    const sets = ex.setsData || [];
    if (sets.length === 0) {
      return `${ex.sets || 0} 組 × ${ex.reps || 0}${ex.weight ? ` @ ${ex.weight}kg` : ''}`;
    }
    const maxWeight = Math.max(...sets.map((s) => s.weight || 0));
    const compactSets = sets
      .slice(0, 5)
      .map((s) => `${s.weight} kg × ${s.reps}`)
      .join(' / ');
    return `${sets.length}組${maxWeight > 0 ? ` (最高 ${maxWeight} kg)` : ''} · ${compactSets}${
      sets.length > 5 ? ` +${sets.length - 5}` : ''
    }`;
  };

  return (
    <div className="space-y-3 tnum">
      {/* Editorial Top Rule Bar */}
      <div className="flex items-center justify-between pb-2 border-b border-[#171717]">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => shiftTrainDate(-1)}
            className="p-1 -ml-1 text-[#57534E] hover:text-[#171717]"
            aria-label="Previous day"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="text-[15px] font-bold tracking-tight">{trainDateLabel}</span>
          {isToday && <span className="font-mono text-[11px] text-[#57534E] ml-1">今日</span>}
          <button
            type="button"
            onClick={() => shiftTrainDate(1)}
            className="p-1 text-[#57534E] hover:text-[#171717]"
            aria-label="Next day"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center border border-[#CFCBC0] rounded p-0.5 text-xs">
          <button
            type="button"
            onClick={() => setTrainPane('day')}
            className={`px-2 py-0.5 rounded-sm font-medium transition-colors ${
              trainPane === 'day' ? 'bg-[#171717] text-[#F5F5F1]' : 'text-[#57534E]'
            }`}
          >
            今日
          </button>
          <button
            type="button"
            onClick={() => setTrainPane('atlas')}
            className={`px-2 py-0.5 rounded-sm font-medium transition-colors ${
              trainPane === 'atlas' ? 'bg-[#171717] text-[#F5F5F1]' : 'text-[#57534E]'
            }`}
          >
            肌群圖譜
          </button>
          <button
            type="button"
            onClick={() => setTrainPane('week')}
            className={`px-2 py-0.5 rounded-sm font-medium transition-colors ${
              trainPane === 'week' ? 'bg-[#171717] text-[#F5F5F1]' : 'text-[#57534E]'
            }`}
          >
            全部紀錄
          </button>
        </div>
      </div>

      {/* Action & Summary Strip */}
      <div className="py-2 border-b border-[#DCDAD2] flex items-end justify-between gap-2">
        <div>
          <span className="text-xs text-[#57534E]">
            {trainPane === 'day'
              ? '當日訓練總計'
              : trainPane === 'atlas'
              ? '肌群圖譜與商用機型庫'
              : '歷史訓練檔案'}
          </span>
          {trainPane === 'day' ? (
            todaySessions.length > 0 ? (
              <div className="flex items-baseline gap-2 mt-0.5">
                <span className="font-mono text-[26px] leading-none font-bold text-[#171717]">
                  {todaySummary.sets > 0 ? `${todaySummary.sets}` : `${todaySummary.moves}`}
                </span>
                <span className="font-mono text-xs text-[#57534E]">
                  {todaySummary.sets > 0 ? '組' : '項'} · {todaySummary.moves} 動作
                  {todaySummary.volume > 0 ? ` · ${todaySummary.volume.toLocaleString()} kg 容量` : ''}
                </span>
              </div>
            ) : (
              <p className="text-[16px] font-bold text-[#57534E] mt-0.5">未有訓練紀錄</p>
            )
          ) : trainPane === 'atlas' ? (
            <div className="flex items-baseline gap-2 mt-0.5">
              <span className="font-mono text-[22px] leading-none font-bold text-[#171717]">
                {catalogItems.length}
              </span>
              <span className="font-mono text-xs text-[#57534E]">
                款商用機型與自由重量 · 點肌群揀機開練
              </span>
            </div>
          ) : (
            <div className="flex items-baseline gap-2 mt-0.5">
              <span className="font-mono text-[24px] leading-none font-bold text-[#171717]">
                {workouts.length}
              </span>
              <span className="font-mono text-xs text-[#57534E]">
                次訓練 · {templates.length} 個範本 · {customExercises.length} 自訂動作
              </span>
            </div>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {trainPane !== 'atlas' && (
            <button
              type="button"
              onClick={() => setTrainPane('atlas')}
              className="px-2.5 py-1.5 border border-[#171717] bg-[#FAF9F6] rounded text-xs font-semibold text-[#171717]"
            >
              肌群揀機
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowLibraryManager(true)}
            className="px-2.5 py-1.5 border border-[#CFCBC0] bg-[#FAF9F6] rounded text-xs font-medium text-[#171717] hover:border-[#171717]"
          >
            動作庫
          </button>
          <button
            type="button"
            onClick={openBlankSession}
            className="px-3 py-1.5 bg-[#171717] text-[#F5F5F1] rounded text-xs font-semibold flex items-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>新增訓練</span>
          </button>
        </div>
      </div>

      {templateNotice && (
        <div className="px-2.5 py-1.5 bg-[#EDF3EC] border border-[#B8D4BC] text-[#2E5A36] rounded text-xs font-medium flex items-center justify-between">
          <span>{templateNotice}</span>
          <button type="button" onClick={() => setTemplateNotice('')} className="text-xs underline">
            關閉
          </button>
        </div>
      )}

      {/* DAY VIEW */}
      {trainPane === 'day' && (
        <div className="space-y-4">
          {todaySessions.map((session) => {
            const stats = calculateTotalStats(session);
            const isConfirming = confirmingCardId === session.id;
            return (
              <div key={session.id} className="border border-[#171717] rounded bg-[#FAF9F6]">
                {/* Session Header */}
                <div className="px-3 py-2 border-b border-[#171717] bg-[#ECEBE4] flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="text-sm font-bold text-[#171717]">{session.name}</h2>
                      {getMuscleFocus(session).map((m) => (
                        <span
                          key={m}
                          className="font-mono text-[10px] px-1.5 py-0.5 border border-[#CFCBC0] bg-[#FAF9F6] rounded-sm text-[#57534E]"
                        >
                          {m}
                        </span>
                      ))}
                    </div>
                    <p className="font-mono text-[11px] text-[#57534E] mt-0.5">
                      {session.exercises.length} 動作
                      {stats.sets > 0 ? ` · ${stats.sets} 組 · ${stats.volume.toLocaleString()} kg` : ''}
                      {session.totalCaloriesBurned > 0
                        ? ` · 消耗 ${session.totalCaloriesBurned} kcal${
                            session.includeInNetCalories !== false ? ' (已計入淨熱量)' : ''
                          }`
                        : ''}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {isConfirming ? (
                      <>
                        <button
                          type="button"
                          onClick={() => setConfirmingCardId(null)}
                          className="px-2 py-1 text-xs text-[#57534E] border border-[#CFCBC0] bg-[#FAF9F6] rounded"
                        >
                          取消
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteWorkout(session.id)}
                          className="px-2.5 py-1 text-xs font-semibold bg-[#9F2F2D] text-[#F5F5F1] rounded"
                        >
                          確定刪除
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => handleCopyWorkout(session)}
                          className="px-2 py-1 text-xs text-[#57534E] hover:text-[#171717] border border-[#CFCBC0] bg-[#FAF9F6] rounded"
                          title="複製此課表"
                        >
                          複製
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmingCardId(session.id)}
                          className="px-2 py-1 text-xs text-[#9F2F2D] border border-[#E6B8B7] bg-[#FDEBEC] rounded"
                        >
                          刪除
                        </button>
                        <button
                          type="button"
                          onClick={() => openSession(session)}
                          className="px-2.5 py-1 text-xs font-semibold bg-[#171717] text-[#F5F5F1] rounded"
                        >
                          編輯組數
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {/* Exercise Rows */}
                <div className="divide-y divide-[#DCDAD2]">
                  {session.exercises.map((ex, idx) => {
                    const shownName = displayName(ex.name);
                    const matchedCat =
                      ex.type === 'strength'
                        ? findCatalogItemByExerciseName(shownName, appSettings?.gymPrefs) ||
                          findCatalogItemByExerciseName(ex.name, appSettings?.gymPrefs)
                        : undefined;
                    const { diagram: exDiagram } = resolveExerciseDiagram(shownName, {
                      exerciseType: ex.type,
                      catalogItem: matchedCat,
                      overrides: appSettings?.gymPrefs?.exerciseDiagramOverrides,
                    });

                    return (
                      <div
                        key={ex.id}
                        className="w-full px-3 py-2 hover:bg-[#ECEBE4]/60 transition-colors flex items-start justify-between gap-2.5"
                      >
                        <div className="flex items-start gap-2.5 min-w-0 flex-1">
                          <span className="font-mono text-xs text-[#78716C] pt-1 shrink-0">
                            {String(idx + 1).padStart(2, '0')}
                          </span>
                          <button
                            type="button"
                            onClick={() => openExercisePreview(shownName, ex.type, matchedCat)}
                            className="w-11 h-11 shrink-0 rounded border border-[#DCD8CE] hover:border-[#171717] bg-[#FAF9F6] overflow-hidden"
                            title="點擊放大 3D 動作示意圖、切換器械外觀或手動換圖"
                          >
                            <img
                              src={exDiagram.imageUrl}
                              alt={exDiagram.labelZh}
                              loading="lazy"
                              className="w-full h-full object-contain p-0.5 block"
                              style={{ mixBlendMode: 'multiply' }}
                            />
                          </button>
                          <button
                            type="button"
                            onClick={() => openSession(session)}
                            className="min-w-0 flex-1 text-left"
                          >
                            <p className="text-[13px] font-semibold text-[#171717] leading-snug">
                              {shownName}
                            </p>
                            <p className="font-mono text-[11px] text-[#57534E] mt-0.5">
                              {formatExerciseCompactSummary(ex)}
                            </p>
                            {ex.remark && (
                              <p className="text-[11px] text-[#78716C] mt-0.5">備註：{ex.remark}</p>
                            )}
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => openSession(session)}
                          className="font-mono text-[11px] text-[#57534E] hover:text-[#171717] shrink-0 pt-0.5"
                        >
                          編輯
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}

          {/* Templates Ledger Section */}
          <div className="pt-1">
            <div className="flex items-center justify-between pb-1.5 border-b border-[#171717]">
              <span className="text-xs font-bold text-[#171717]">
                訓練範本（一鍵套用到 {trainViewed.getMonth() + 1}/{trainViewed.getDate()}）
              </span>
              <button
                type="button"
                onClick={() => openTemplateEditor()}
                className="font-mono text-xs text-[#171717] underline"
              >
                + 新增範本
              </button>
            </div>

            {templates.length === 0 ? (
              <p className="py-4 text-xs text-[#78716C]">
                未有儲存範本。新增訓練後可按「存為範本」，下次一撳即套用。
              </p>
            ) : (
              <div className="divide-y divide-[#DCDAD2] border-b border-[#DCDAD2]">
                {templates.map((tpl) => (
                  <div
                    key={tpl.id}
                    className="py-2 flex items-center justify-between gap-2"
                  >
                    <button
                      type="button"
                      onClick={() => openFromTemplate(tpl)}
                      className="flex-1 min-w-0 text-left group"
                    >
                      <div className="flex items-baseline gap-2">
                        <span className="text-[13px] font-semibold text-[#171717] group-hover:underline truncate">
                          {tpl.name}
                        </span>
                        <span className="font-mono text-[11px] text-[#78716C] shrink-0">
                          {tpl.exercises.length} 動作 · {templateSetCount(tpl)} 組
                        </span>
                      </div>
                      <p className="text-[11px] text-[#57534E] truncate mt-0.5">
                        {tpl.exercises.map((e) => displayName(e.name)).join(' · ')}
                      </p>
                    </button>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openFromTemplate(tpl)}
                        className="px-2 py-1 bg-[#171717] text-[#F5F5F1] rounded text-[11px] font-semibold"
                      >
                        套用
                      </button>
                      <button
                        type="button"
                        onClick={() => openTemplateEditor(tpl)}
                        className="px-2 py-1 border border-[#CFCBC0] bg-[#FAF9F6] text-[#57534E] hover:text-[#171717] rounded text-[11px]"
                      >
                        改範本
                      </button>
                      {confirmingTemplateId === tpl.id ? (
                        <button
                          type="button"
                          onClick={() => deleteTemplate(tpl.id)}
                          className="px-2 py-1 bg-[#9F2F2D] text-[#F5F5F1] rounded text-[11px] font-semibold"
                        >
                          確定
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmingTemplateId(tpl.id)}
                          className="p-1 text-[#78716C] hover:text-[#9F2F2D]"
                          aria-label="Delete template"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* MUSCLE ATLAS & COMMERCIAL MACHINE CATALOG VIEW */}
      {trainPane === 'atlas' && (
        <MuscleAtlas
          mode="page"
          gymPrefs={appSettings?.gymPrefs}
          onUpdateGymPrefs={handleUpdateGymPrefs}
          onStartSessionWithItems={handleStartSessionFromAtlas}
          getLastSummary={getLastSummaryForCatalog}
        />
      )}

      {/* ALL WORKOUT HISTORY VIEW */}
      {trainPane === 'week' && (
        <div className="space-y-2.5">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#78716C] absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="搜尋課表名稱或動作（例如：Chest / Bench / RDL）..."
              value={historySearch}
              onChange={(e) => setHistorySearch(e.target.value)}
              className="w-full pl-8 pr-7 py-1.5 bg-[#FAF9F6] border border-[#CFCBC0] focus:border-[#171717] rounded text-xs outline-none"
            />
            {historySearch && (
              <button
                type="button"
                onClick={() => setHistorySearch('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-[#78716C]"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {sortedHistoryWorkouts.length === 0 ? (
            <p className="py-10 text-center text-xs text-[#78716C] border border-dashed border-[#CFCBC0] rounded">
              找不到相符的訓練紀錄
            </p>
          ) : (
            <div className="divide-y divide-[#DCDAD2] border-t border-b border-[#DCDAD2]">
              {sortedHistoryWorkouts.map((session) => {
                const stats = calculateTotalStats(session);
                const isConfirming = confirmingCardId === session.id;
                const dStr = getLocalDateString(new Date(session.date));

                return (
                  <div key={session.id} className="py-2.5 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => openSession(session)}
                        className="flex items-baseline gap-2 min-w-0 flex-1 text-left group"
                      >
                        <span className="font-mono text-xs text-[#57534E] shrink-0">{dStr}</span>
                        <span className="text-sm font-bold text-[#171717] group-hover:underline truncate">
                          {session.name}
                        </span>
                      </button>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            const updatedSession = {
                              ...session,
                              includeInNetCalories: session.includeInNetCalories === false,
                            };
                            setWorkouts((prev) =>
                              prev.map((w) => (w.id === session.id ? updatedSession : w))
                            );
                          }}
                          className={`font-mono text-[10px] px-1.5 py-0.5 rounded-sm border ${
                            session.includeInNetCalories !== false
                              ? 'bg-[#171717] text-[#F5F5F1] border-[#171717]'
                              : 'bg-[#FAF9F6] text-[#78716C] border-[#CFCBC0]'
                          }`}
                          title="切換是否計入當日淨熱量"
                        >
                          {session.totalCaloriesBurned} kcal
                        </button>

                        {isConfirming ? (
                          <>
                            <button
                              type="button"
                              onClick={() => setConfirmingCardId(null)}
                              className="px-2 py-0.5 text-[11px] border border-[#CFCBC0] rounded text-[#57534E]"
                            >
                              取消
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteWorkout(session.id)}
                              className="px-2 py-0.5 text-[11px] font-semibold bg-[#9F2F2D] text-[#F5F5F1] rounded"
                            >
                              確定
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => handleCopyWorkout(session)}
                              className="p-1 text-[#57534E] hover:text-[#171717]"
                              title="複製到新訓練"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmingCardId(session.id)}
                              className="p-1 text-[#78716C] hover:text-[#9F2F2D]"
                              title="刪除"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => openSession(session)}
                              className="px-2 py-0.5 border border-[#CFCBC0] bg-[#FAF9F6] hover:border-[#171717] rounded text-[11px] font-medium"
                            >
                              詳情
                            </button>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="flex items-baseline justify-between gap-2 text-xs text-[#57534E]">
                      <p className="truncate flex-1">
                        {session.exercises
                          .map((ex) => {
                            if (ex.type !== 'strength') return `${displayName(ex.name)} (${ex.duration}m)`;
                            const maxW = ex.setsData?.length
                              ? Math.max(...ex.setsData.map((s) => s.weight || 0))
                              : ex.weight || 0;
                            const cnt = ex.setsData?.length || ex.sets || 0;
                            return `${displayName(ex.name)} (${cnt}組${maxW > 0 ? `·${maxW}kg` : ''})`;
                          })
                          .join(' · ')}
                      </p>
                      {stats.sets > 0 && (
                        <span className="font-mono text-[11px] text-[#78716C] shrink-0">
                          {stats.sets}組 · {stats.volume.toLocaleString()}kg
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* SESSION & TEMPLATE EDITOR MODAL (SCHEME C COMPACT LOGBOOK) */}
      {showAddModal && (
        <div className="fixed inset-0 z-[300] bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-[#F5F5F1] text-[#171717] w-full max-w-3xl border-t border-[#171717] sm:border sm:rounded-md h-[86dvh] sm:h-auto sm:max-h-[90vh] flex flex-col overflow-hidden">
            {/* Sticky Modal Header */}
            <div className="px-3.5 py-2.5 border-b border-[#171717] bg-[#F5F5F1] flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <button
                  type="button"
                  onClick={closeEditor}
                  className="p-1 -ml-1 text-[#57534E] hover:text-[#171717]"
                  aria-label="Close"
                >
                  <X className="w-4 h-4" />
                </button>
                <h2 className="text-sm font-bold tracking-tight truncate">
                  {editingTemplateId
                    ? editingTemplateId === 'new'
                      ? '新增訓練範本'
                      : '編輯訓練範本'
                    : editingWorkoutId
                    ? '編輯訓練紀錄'
                    : '新增訓練紀錄'}
                </h2>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {!editingTemplateId && (
                  <button
                    type="button"
                    onClick={() => saveCurrentAsTemplate(false)}
                    disabled={!sessionName.trim() || exercises.length === 0}
                    className="px-2.5 py-1 border border-[#CFCBC0] bg-[#FAF9F6] rounded text-xs font-medium text-[#171717] disabled:opacity-40"
                  >
                    存為範本
                  </button>
                )}
                <button
                  type="button"
                  onClick={() =>
                    editingTemplateId ? saveCurrentAsTemplate(true) : handleLogWorkout()
                  }
                  disabled={!sessionName.trim() || exercises.length === 0}
                  className="px-3 py-1 bg-[#171717] text-[#F5F5F1] rounded text-xs font-semibold disabled:opacity-40"
                >
                  {editingTemplateId ? '儲存範本' : '儲存訓練'}
                </button>
              </div>
            </div>

            {/* Scrollable Editor Body */}
            <div className="flex-1 overflow-y-auto px-3.5 py-3 space-y-4">
              {pendingTemplateOverwrite && (
                <div className="p-3 border border-[#171717] bg-[#FAF9F6] rounded space-y-2">
                  <p className="text-xs font-semibold text-[#171717]">
                    已有同名範本「{pendingTemplateOverwrite.name}」，確定覆寫舊動作及組數？
                  </p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setPendingTemplateOverwrite(null)}
                      className="flex-1 py-1.5 border border-[#CFCBC0] bg-[#F5F5F1] rounded text-xs font-medium"
                    >
                      取消
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        saveCurrentAsTemplate(pendingTemplateOverwrite.closeAfter, true)
                      }
                      className="flex-1 py-1.5 bg-[#171717] text-[#F5F5F1] rounded text-xs font-semibold"
                    >
                      確定覆寫
                    </button>
                  </div>
                </div>
              )}

              {templateNotice && (
                <div className="px-2.5 py-1.5 bg-[#EDF3EC] border border-[#B8D4BC] text-[#2E5A36] rounded text-xs font-medium">
                  {templateNotice}
                </div>
              )}

              {/* Built-in Rest Timer Bar (native iOS local notification + haptics when resting between sets) */}
              {!editingTemplateId && (
                <div className="border border-[#CFCBC0] bg-[#FAF9F6] rounded px-2.5 py-2 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <Timer className="w-3.5 h-3.5 text-[#171717] shrink-0" />
                      <span className="text-xs font-bold text-[#171717]">組間休息</span>
                      {restEndAt ? (
                        <span className="font-mono text-sm font-bold text-[#B91C1C] ml-1">
                          {String(Math.floor(restRemainingSec / 60)).padStart(2, '0')}:
                          {String(restRemainingSec % 60).padStart(2, '0')}
                        </span>
                      ) : restJustFinished ? (
                        <span className="font-mono text-xs font-semibold text-[#2E5A36] ml-1">
                          休息完成！準備下一組
                        </span>
                      ) : (
                        <span className="font-mono text-[11px] text-[#78716C]">
                          鎖屏都會響通知提醒
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1 flex-wrap">
                      {restEndAt ? (
                        <>
                          <button
                            type="button"
                            onClick={() => adjustRestTimer(15)}
                            className="px-2 py-0.5 bg-[#ECEBE4] border border-[#CFCBC0] hover:border-[#171717] rounded font-mono text-[11px] font-semibold text-[#171717]"
                          >
                            +15s
                          </button>
                          <button
                            type="button"
                            onClick={stopRestTimer}
                            className="px-2 py-0.5 border border-[#E6B8B7] bg-[#FDEBEC] text-[#9F2F2D] rounded text-[11px] font-semibold"
                          >
                            停止
                          </button>
                        </>
                      ) : (
                        ([60, 90, 120, 180] as const).map((sec) => (
                          <button
                            key={sec}
                            type="button"
                            onClick={() => startRestTimer(sec)}
                            className="px-2 py-0.5 bg-[#F5F5F1] border border-[#CFCBC0] hover:border-[#171717] rounded font-mono text-[11px] font-semibold text-[#171717]"
                          >
                            {sec >= 120 ? `${sec / 60}m` : `${sec}s`}
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                  {restEndAt && (
                    <div className="w-full h-1 bg-[#ECEBE4] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#B91C1C] transition-all duration-500"
                        style={{
                          width: `${Math.min(
                            100,
                            Math.max(0, (restRemainingSec / Math.max(1, restTotalSec)) * 100)
                          )}%`,
                        }}
                      />
                    </div>
                  )}
                </div>
              )}

              {/* Session Name / Date / Quick Template Load */}
              <div className="grid grid-cols-12 gap-2 pb-2.5 border-b border-[#DCDAD2]">
                <div className={editingTemplateId ? 'col-span-12' : 'col-span-7'}>
                  <label className="block text-[11px] text-[#57534E] mb-0.5">
                    {editingTemplateId ? '範本名稱' : '課表名稱'}
                  </label>
                  <input
                    type="text"
                    placeholder="例如：Push A / Leg Day"
                    value={sessionName}
                    onChange={(e) => {
                      setSessionName(e.target.value);
                      setPendingTemplateOverwrite(null);
                    }}
                    className="w-full px-2 py-1 bg-[#FAF9F6] border border-[#CFCBC0] focus:border-[#171717] rounded text-sm font-semibold outline-none"
                  />
                </div>

                {!editingTemplateId && (
                  <div className="col-span-5 min-w-0">
                    <label className="block text-[11px] text-[#57534E] mb-0.5">訓練日期</label>
                    <input
                      type="date"
                      value={sessionDate}
                      onChange={(e) => {
                        setSessionDate(e.target.value);
                        setSelectedDate(e.target.value);
                      }}
                      className="block w-full max-w-full min-w-0 box-border appearance-none px-2 py-1 bg-[#FAF9F6] border border-[#CFCBC0] focus:border-[#171717] rounded font-mono text-xs outline-none"
                    />
                  </div>
                )}

                {!editingTemplateId && !editingWorkoutId && templates.length > 0 && (
                  <div className="col-span-12">
                    <select
                      value=""
                      onChange={(e) => {
                        const tpl = templates.find((t) => t.id === e.target.value);
                        if (!tpl) return;
                        setSessionName(tpl.name);
                        setExercises(cloneExercises(tpl.exercises));
                      }}
                      className="w-full px-2.5 py-1.5 bg-[#ECEBE4] border border-[#CFCBC0] rounded text-xs font-medium text-[#171717] outline-none"
                    >
                      <option value="">從已儲存範本快速套用動作...</option>
                      {templates.map((tpl) => (
                        <option key={tpl.id} value={tpl.id}>
                          {tpl.name}（{tpl.exercises.length} 動作 · {templateSetCount(tpl)} 組）
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              {/* Exercises Compact Set Table List */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#171717]">
                    訓練動作（{exercises.length}）
                  </span>
                  {exercises.length > 0 && (
                    <span className="font-mono text-[11px] text-[#78716C]">
                      點「上次參考」可一鍵帶入重量及次數
                    </span>
                  )}
                </div>

                {exercises.length === 0 ? (
                  <div className="py-6 text-center border border-dashed border-[#CFCBC0] rounded bg-[#FAF9F6] text-xs text-[#78716C]">
                    尚未加入動作，請從下方動作庫點選或輸入自訂動作。
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {exercises.map((ex, index) => {
                      const hist = ex.type === 'strength' ? getHistoricalData(ex.name) : [];
                      const lastRecord = hist[0];
                      const savedSeat = getSeatNoteForExercise(ex.name, appSettings?.gymPrefs);
                      const inCustomLib = customExercises.some(
                        (c) => c.name.toLowerCase() === ex.name.trim().toLowerCase()
                      );
                      const matchedCat =
                        ex.type === 'strength'
                          ? findCatalogItemByExerciseName(ex.name, appSettings?.gymPrefs)
                          : undefined;
                      const { diagram: exDiagram } = resolveExerciseDiagram(ex.name, {
                        exerciseType: ex.type,
                        catalogItem: matchedCat,
                        overrides: appSettings?.gymPrefs?.exerciseDiagramOverrides,
                      });

                      return (
                        <div
                          key={ex.id}
                          className="border border-[#CFCBC0] bg-[#FAF9F6] rounded p-2.5 space-y-2"
                        >
                          {/* Exercise Title & Controls (2 clean compact rows so full machine names never truncate early) */}
                          <div className="space-y-1">
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-xs font-bold text-[#78716C] shrink-0">
                                {String(index + 1).padStart(2, '0')}
                              </span>
                              <button
                                type="button"
                                onClick={() => openExercisePreview(ex.name, ex.type, matchedCat)}
                                className="w-11 h-11 shrink-0 rounded border border-[#DCD8CE] hover:border-[#171717] bg-[#FAF9F6] overflow-hidden"
                                title="點擊放大 3D 動作示意圖、切換器械外觀或手動換圖"
                              >
                                <img
                                  src={exDiagram.imageUrl}
                                  alt={exDiagram.labelZh}
                                  loading="lazy"
                                  className="w-full h-full object-contain p-0.5 block"
                                  style={{ mixBlendMode: 'multiply' }}
                                />
                              </button>
                              <input
                                type="text"
                                inputMode="text"
                                autoComplete="off"
                                autoCorrect="off"
                                spellCheck={false}
                                value={ex.name}
                                onChange={(e) => renameExerciseInSession(ex.id, e.target.value)}
                                onBlur={() => commitExerciseName(ex.id)}
                                placeholder="動作名稱"
                                className="flex-1 min-w-0 bg-transparent border-b border-transparent focus:border-[#171717] py-0.5 text-[13px] font-bold text-[#171717] outline-none"
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  setExercises((prev) => prev.filter((e) => e.id !== ex.id))
                                }
                                className="p-1 text-[#78716C] hover:text-[#9F2F2D] shrink-0"
                                aria-label="刪除動作"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-1.5 pl-5">
                              <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSwapMigrateHistory(false);
                                    setSwappingExerciseId(ex.id);
                                  }}
                                  className="px-2 py-0.5 bg-[#ECEBE4] border border-[#CFCBC0] hover:border-[#171717] rounded text-[11px] font-semibold text-[#171717] flex items-center gap-1 shrink-0"
                                  title="轉換為其他商用機型或 Free Weight 動作"
                                >
                                  <RefreshCw className="w-2.5 h-2.5" />
                                  <span>換機 / Free Weight</span>
                                </button>
                                {savedSeat && (
                                  <span className="font-mono text-[11px] text-[#57534E] truncate">
                                    設定：{savedSeat}
                                  </span>
                                )}
                              </div>

                              <div className="flex items-center gap-0.5 shrink-0 ml-auto">
                                <button
                                  type="button"
                                  onClick={() => moveExercise(index, 'up')}
                                  disabled={index === 0}
                                  className="p-1 text-[#57534E] hover:text-[#171717] disabled:opacity-25"
                                  aria-label="上移"
                                >
                                  <ChevronUp className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => moveExercise(index, 'down')}
                                  disabled={index === exercises.length - 1}
                                  className="p-1 text-[#57534E] hover:text-[#171717] disabled:opacity-25"
                                  aria-label="下移"
                                >
                                  <ChevronDown className="w-3.5 h-3.5" />
                                </button>
                                {!inCustomLib && (
                                  <button
                                    type="button"
                                    onClick={() => saveExerciseToLibrary(ex)}
                                    className="px-1.5 py-0.5 border border-[#CFCBC0] rounded text-[10px] text-[#57534E] hover:text-[#171717]"
                                    title="儲存名稱至自訂動作庫"
                                  >
                                    存庫
                                  </button>
                                )}
                                {ex.type === 'strength' && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      hapticLight();
                                      const lastSet = ex.setsData?.[ex.setsData.length - 1];
                                      const newSet: ExerciseSet = {
                                        id: nid(),
                                        reps: lastSet?.reps ?? 10,
                                        weight: lastSet?.weight ?? 0,
                                      };
                                      updateExercise(ex.id, {
                                        setsData: [...(ex.setsData || []), newSet],
                                      });
                                    }}
                                    className="px-2 py-0.5 bg-[#ECEBE4] border border-[#CFCBC0] hover:border-[#171717] rounded text-[11px] font-semibold text-[#171717]"
                                  >
                                    +組
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>

                          {/* Strength Set Rows */}
                          {ex.type === 'strength' ? (
                            <div className="space-y-1">
                              <div className="grid grid-cols-12 gap-1.5 px-0.5 font-mono text-[10px] text-[#78716C]">
                                <span className="col-span-1">組</span>
                                <span className="col-span-4 truncate">
                                  {lastRecord ? `上次 (${lastRecord.date})` : '上次參考'}
                                </span>
                                <span className="col-span-3 text-center">kg</span>
                                <span className="col-span-3 text-center">次數</span>
                                <span className="col-span-1" />
                              </div>

                              {(ex.setsData || []).map((set, sIndex) => {
                                const prevSet =
                                  lastRecord?.sets[sIndex] ||
                                  lastRecord?.sets[lastRecord.sets.length - 1];
                                return (
                                  <div
                                    key={set.id}
                                    className="grid grid-cols-12 gap-1.5 items-center font-mono text-xs"
                                  >
                                    <span className="col-span-1 text-[#57534E]">
                                      #{sIndex + 1}
                                    </span>

                                    <div className="col-span-4 min-w-0">
                                      {prevSet ? (
                                        <button
                                          type="button"
                                          onClick={() => {
                                            const newSets = [...(ex.setsData || [])];
                                            newSets[sIndex] = {
                                              ...set,
                                              weight: prevSet.weight,
                                              reps: prevSet.reps,
                                            };
                                            updateExercise(ex.id, { setsData: newSets });
                                          }}
                                          className="text-left text-[11px] text-[#78716C] hover:text-[#171717] truncate block w-full"
                                          title="點擊帶入上次重量與次數"
                                        >
                                          {prevSet.weight} kg × {prevSet.reps}
                                        </button>
                                      ) : (
                                        <span className="text-[11px] text-[#CFCBC0]">—</span>
                                      )}
                                    </div>

                                    <div className="col-span-3">
                                      <input
                                        type="number"
                                        step="0.5"
                                        inputMode="decimal"
                                        value={set.weight}
                                        onFocus={(e) => e.target.select()}
                                        onChange={(e) => {
                                          const newSets = [...(ex.setsData || [])];
                                          newSets[sIndex] = {
                                            ...set,
                                            weight:
                                              e.target.value === '' ? 0 : Number(e.target.value),
                                          };
                                          updateExercise(ex.id, { setsData: newSets });
                                        }}
                                        className="w-full py-0.5 text-center border-b border-[#171717] bg-[#F5F5F1] focus:bg-white font-mono font-semibold text-[#171717] outline-none rounded-none"
                                      />
                                    </div>

                                    <div className="col-span-3">
                                      <input
                                        type="number"
                                        inputMode="numeric"
                                        value={set.reps}
                                        onFocus={(e) => e.target.select()}
                                        onChange={(e) => {
                                          const newSets = [...(ex.setsData || [])];
                                          newSets[sIndex] = {
                                            ...set,
                                            reps:
                                              e.target.value === '' ? 0 : Number(e.target.value),
                                          };
                                          updateExercise(ex.id, { setsData: newSets });
                                        }}
                                        className="w-full py-0.5 text-center border-b border-[#171717] bg-[#F5F5F1] focus:bg-white font-mono font-semibold text-[#171717] outline-none rounded-none"
                                      />
                                    </div>

                                    <div className="col-span-1 flex justify-end">
                                      <button
                                        type="button"
                                        disabled={(ex.setsData?.length || 0) <= 1}
                                        onClick={() => {
                                          if ((ex.setsData?.length || 0) <= 1) return;
                                          updateExercise(ex.id, {
                                            setsData: ex.setsData?.filter((s) => s.id !== set.id),
                                          });
                                        }}
                                        className="p-0.5 text-[#78716C] hover:text-[#9F2F2D] disabled:opacity-20"
                                        aria-label="刪除組數"
                                      >
                                        <X className="w-3 h-3" />
                                      </button>
                                    </div>
                                  </div>
                                );
                              })}

                              {hist.length > 1 && (() => {
                                const older = hist.slice(1);
                                const isExpanded = Boolean(expandedHistoryIds[ex.id]);
                                const shownOlder = isExpanded ? older : older.slice(0, 3);
                                const hasMore = older.length > 3;

                                return (
                                  <div className="pt-1.5 mt-1 border-t border-dashed border-[#DCDAD2] space-y-1">
                                    <div className="flex items-center justify-between gap-2">
                                      <span className="font-mono text-[10px] text-[#78716C]">
                                        更早紀錄（顯示 {shownOlder.length}/{older.length} 次）
                                      </span>
                                      {hasMore && (
                                        <button
                                          type="button"
                                          onClick={() => {
                                            hapticLight();
                                            setExpandedHistoryIds((prev) => ({
                                              ...prev,
                                              [ex.id]: !prev[ex.id],
                                            }));
                                          }}
                                          className="font-mono text-[10px] font-semibold text-[#171717] underline shrink-0"
                                        >
                                          {isExpanded ? '收起' : `展開全部 ${older.length} 次`}
                                        </button>
                                      )}
                                    </div>
                                    <div className="space-y-0.5">
                                      {shownOlder.map((h, hIdx) => (
                                        <div
                                          key={`${h.date}_${hIdx}`}
                                          className="flex items-baseline gap-2 font-mono text-[10.5px] leading-snug text-[#57534E]"
                                        >
                                          <span className="text-[#78716C] shrink-0 w-9 tabular-nums">
                                            {h.date}
                                          </span>
                                          <span className="flex-1 min-w-0 break-words">
                                            {h.sets.map((s) => `${s.weight} kg × ${s.reps}`).join(', ')}
                                            {h.remark ? (
                                              <span className="text-[#78716C]"> · {h.remark}</span>
                                            ) : null}
                                          </span>
                                        </div>
                                      ))}
                                    </div>
                                  </div>
                                );
                              })()}
                            </div>
                          ) : (
                            <div className="grid grid-cols-2 gap-2.5 pt-1">
                              <div>
                                <label className="block font-mono text-[10px] text-[#78716C] mb-0.5">
                                  時間 (分鐘)
                                </label>
                                <input
                                  type="number"
                                  inputMode="numeric"
                                  value={ex.duration === 0 ? '' : ex.duration}
                                  onFocus={(e) => e.target.select()}
                                  onChange={(e) =>
                                    updateExercise(ex.id, {
                                      duration: e.target.value === '' ? 0 : Number(e.target.value),
                                    })
                                  }
                                  className="w-full py-1 px-2 border-b border-[#171717] bg-[#F5F5F1] font-mono font-semibold text-sm outline-none rounded-none"
                                />
                              </div>
                              <div>
                                <label className="block font-mono text-[10px] text-[#78716C] mb-0.5">
                                  估計消耗 (kcal)
                                </label>
                                <input
                                  type="number"
                                  inputMode="numeric"
                                  value={ex.caloriesBurned === 0 ? '' : ex.caloriesBurned}
                                  onFocus={(e) => e.target.select()}
                                  onChange={(e) =>
                                    updateExercise(ex.id, {
                                      caloriesBurned:
                                        e.target.value === '' ? 0 : Number(e.target.value),
                                    })
                                  }
                                  className="w-full py-1 px-2 border-b border-[#171717] bg-[#F5F5F1] font-mono font-semibold text-sm outline-none rounded-none"
                                />
                              </div>
                            </div>
                          )}

                          {/* Slim 1-line Remark */}
                          <div className="pt-1 border-t border-[#DCDAD2]">
                            <input
                              type="text"
                              value={ex.remark || ''}
                              onChange={(e) => updateExercise(ex.id, { remark: e.target.value })}
                              placeholder="備註（例如：座椅格數、RPE、動作感受...）"
                              className="w-full bg-transparent text-xs text-[#57534E] placeholder:text-[#78716C] outline-none"
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* COMPACT EXERCISE PICKER */}
              <div className="border-t border-[#171717] pt-3 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-[#171717]">加入動作</span>
                    <button
                      type="button"
                      onClick={() => setShowAtlasPickerModal(true)}
                      className="px-2.5 py-1 bg-[#171717] text-[#F5F5F1] rounded text-[11px] font-semibold"
                    >
                      + 從人體肌群圖揀機 / Free Weight
                    </button>
                  </div>
                  <div className="flex items-center border border-[#CFCBC0] rounded p-0.5 text-xs">
                    {(
                      [
                        ['strength', '重量'],
                        ['cardio', '帶氧'],
                        ['sport', '運動'],
                      ] as [ExerciseType, string][]
                    ).map(([t, label]) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => {
                          setSelectedType(t);
                          setSelectedMuscle('All');
                          setSelectedEquipment('All');
                        }}
                        className={`px-2.5 py-0.5 rounded-sm font-medium ${
                          selectedType === t
                            ? 'bg-[#171717] text-[#F5F5F1]'
                            : 'text-[#57534E]'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Muscle Pills */}
                <div className="flex flex-wrap gap-1">
                  {categories.map((muscle) => (
                    <button
                      key={muscle}
                      type="button"
                      onClick={() => setSelectedMuscle(muscle)}
                      className={`px-2 py-0.5 rounded-sm text-[11px] font-medium border transition-colors ${
                        selectedMuscle === muscle
                          ? 'bg-[#171717] text-[#F5F5F1] border-[#171717]'
                          : 'bg-[#FAF9F6] text-[#57534E] border-[#CFCBC0] hover:border-[#171717]'
                      }`}
                    >
                      {muscle === 'All' ? '全部部位' : muscle}
                    </button>
                  ))}
                </div>

                {/* Equipment Pills (Strength only) */}
                {selectedType === 'strength' && (
                  <div className="flex flex-wrap gap-1">
                    {(['All', 'Machine', 'Cable', 'Free Weight', 'Bodyweight'] as const).map(
                      (eq) => (
                        <button
                          key={eq}
                          type="button"
                          onClick={() => setSelectedEquipment(eq)}
                          className={`px-2 py-0.5 rounded-sm text-[11px] font-mono border transition-colors ${
                            selectedEquipment === eq
                              ? 'bg-[#57534E] text-[#F5F5F1] border-[#57534E]'
                              : 'bg-[#ECEBE4] text-[#57534E] border-[#CFCBC0]'
                          }`}
                        >
                          {eq === 'All' ? '全部器材' : eq}
                        </button>
                      )
                    )}
                  </div>
                )}

                {/* Search + Custom Quick Add */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-[#78716C] absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="搜尋動作庫..."
                      className="w-full pl-8 pr-7 py-1.5 bg-[#FAF9F6] border border-[#CFCBC0] focus:border-[#171717] rounded text-xs outline-none"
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

                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={customNameDraft}
                      onChange={(e) => setCustomNameDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') addCustomAndUse();
                      }}
                      placeholder="或輸入自訂動作（如 Hip Thrust）"
                      className="flex-1 min-w-0 px-2.5 py-1.5 bg-[#FAF9F6] border border-[#CFCBC0] focus:border-[#171717] rounded text-xs outline-none"
                    />
                    <button
                      type="button"
                      onClick={addCustomAndUse}
                      disabled={!customNameDraft.trim()}
                      className="px-2.5 py-1.5 bg-[#171717] text-[#F5F5F1] rounded text-xs font-semibold shrink-0 disabled:opacity-40"
                    >
                      新增並加入
                    </button>
                  </div>
                </div>

                {/* Matching Exercise Rows */}
                <div className="max-h-48 overflow-y-auto divide-y divide-[#DCDAD2] border border-[#CFCBC0] bg-[#FAF9F6] rounded">
                  {filteredExercises.length > 0 ? (
                    filteredExercises.map((ex, idx) => (
                      <button
                        type="button"
                        key={`${ex.name}_${ex.subMuscle || ''}_${idx}`}
                        onClick={() => addExercise(ex.type, ex.name, ex.videoUrl)}
                        className="w-full px-2.5 py-1.5 text-left hover:bg-[#ECEBE4] flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0 flex-1">
                          <span className="text-xs font-semibold text-[#171717] block truncate">
                            {ex.name}
                          </span>
                          <span className="font-mono text-[10px] text-[#78716C]">
                            {ex.muscleGroup}
                            {ex.subMuscle && ex.subMuscle !== ex.muscleGroup
                              ? ` · ${ex.subMuscle}`
                              : ''}
                            {ex.equipmentType ? ` · ${ex.equipmentType}` : ''}
                          </span>
                        </div>
                        <span className="font-mono text-xs text-[#171717] shrink-0">+ 加入</span>
                      </button>
                    ))
                  ) : (
                    <p className="py-6 text-center text-xs text-[#78716C]">
                      找不到相符動作，可於右上方直接輸入自訂名稱並加入。
                    </p>
                  )}
                </div>
              </div>

              {/* Net Calorie Toggle & Delete Footer */}
              {!editingTemplateId && (
                <div className="pt-2 border-t border-[#DCDAD2] flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold text-[#171717]">計入當日淨熱量消耗</p>
                    <p className="text-[11px] text-[#57534E]">
                      開啟後，總覽剩餘卡路里會加上本次消耗（共{' '}
                      {exercises.reduce((acc, ex) => acc + (ex.caloriesBurned || 0), 0)} kcal）
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIncludeInNetCalories(!includeInNetCalories)}
                    className={`w-10 h-5 rounded-sm border transition-colors relative shrink-0 ${
                      includeInNetCalories
                        ? 'bg-[#171717] border-[#171717]'
                        : 'bg-[#ECEBE4] border-[#CFCBC0]'
                    }`}
                    aria-label="切換計入淨熱量"
                  >
                    <span
                      className={`block w-3.5 h-3.5 rounded-sm transition-transform ${
                        includeInNetCalories
                          ? 'bg-[#F5F5F1] translate-x-5'
                          : 'bg-[#57534E] translate-x-0.5'
                      }`}
                    />
                  </button>
                </div>
              )}

              {/* Bottom Save / Delete Bar */}
              {!pendingTemplateOverwrite && (
                <div className="pt-2 border-t border-[#171717] flex flex-wrap items-center justify-between gap-2">
                  {editingWorkoutId && !editingTemplateId ? (
                    isDeleting ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setIsDeleting(false)}
                          className="px-2.5 py-1.5 border border-[#CFCBC0] bg-[#FAF9F6] rounded text-xs"
                        >
                          取消
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteWorkout(editingWorkoutId)}
                          className="px-3 py-1.5 bg-[#9F2F2D] text-[#F5F5F1] rounded text-xs font-semibold"
                        >
                          確定刪除此訓練
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setIsDeleting(true)}
                        className="px-2.5 py-1.5 border border-[#E6B8B7] bg-[#FDEBEC] text-[#9F2F2D] rounded text-xs font-medium"
                      >
                        刪除紀錄
                      </button>
                    )
                  ) : (
                    <span />
                  )}

                  <div className="flex items-center gap-2 ml-auto">
                    <button
                      type="button"
                      onClick={closeEditor}
                      className="px-3 py-1.5 border border-[#CFCBC0] bg-[#FAF9F6] rounded text-xs font-medium"
                    >
                      取消
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        editingTemplateId ? saveCurrentAsTemplate(true) : handleLogWorkout()
                      }
                      disabled={!sessionName.trim() || exercises.length === 0}
                      className="px-4 py-1.5 bg-[#171717] text-[#F5F5F1] rounded text-xs font-semibold disabled:opacity-40"
                    >
                      {editingTemplateId
                        ? '儲存範本'
                        : editingWorkoutId
                        ? '更新訓練紀錄'
                        : '儲存訓練紀錄'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* CUSTOM EXERCISE LIBRARY MANAGER MODAL */}
      {showLibraryManager && (
        <div className="fixed inset-0 z-[310] bg-black/50 flex items-center justify-center p-4">
          <div className="bg-[#F5F5F1] text-[#171717] border border-[#171717] rounded-md w-full max-w-md max-h-[85vh] flex flex-col overflow-hidden">
            <div className="px-3.5 py-2.5 border-b border-[#171717] flex items-center justify-between">
              <h2 className="text-sm font-bold">自訂動作庫（{customExercises.length}）</h2>
              <button
                type="button"
                onClick={() => setShowLibraryManager(false)}
                className="p-1 text-[#57534E] hover:text-[#171717]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3.5 overflow-y-auto space-y-3">
              <div className="p-2.5 border border-[#CFCBC0] bg-[#FAF9F6] rounded space-y-2">
                <span className="block text-xs font-bold text-[#171717]">新增自訂動作</span>
                <input
                  type="text"
                  placeholder="動作名稱（例如：Hip Thrust / RDL）"
                  value={newCustomForm.name}
                  onChange={(e) => setNewCustomForm({ ...newCustomForm, name: e.target.value })}
                  className="w-full px-2.5 py-1.5 bg-[#F5F5F1] border border-[#CFCBC0] focus:border-[#171717] rounded text-xs outline-none"
                />
                <div className="grid grid-cols-3 gap-1.5">
                  <select
                    value={newCustomForm.type}
                    onChange={(e) =>
                      setNewCustomForm({
                        ...newCustomForm,
                        type: e.target.value as ExerciseType,
                      })
                    }
                    className="px-2 py-1.5 bg-[#F5F5F1] border border-[#CFCBC0] rounded text-xs outline-none"
                  >
                    <option value="strength">重量</option>
                    <option value="cardio">帶氧</option>
                    <option value="sport">運動</option>
                  </select>
                  <input
                    type="text"
                    placeholder="部位 (如 Legs)"
                    value={newCustomForm.muscleGroup}
                    onChange={(e) =>
                      setNewCustomForm({ ...newCustomForm, muscleGroup: e.target.value })
                    }
                    className="px-2 py-1.5 bg-[#F5F5F1] border border-[#CFCBC0] rounded text-xs outline-none"
                  />
                  <select
                    value={newCustomForm.equipmentType}
                    onChange={(e) =>
                      setNewCustomForm({
                        ...newCustomForm,
                        equipmentType: e.target.value as any,
                      })
                    }
                    className="px-2 py-1.5 bg-[#F5F5F1] border border-[#CFCBC0] rounded text-xs outline-none"
                  >
                    <option value="Other">其他</option>
                    <option value="Machine">Machine</option>
                    <option value="Cable">Cable</option>
                    <option value="Free Weight">Free Weight</option>
                    <option value="Bodyweight">Bodyweight</option>
                  </select>
                </div>
                <button
                  type="button"
                  onClick={addCustomFromManager}
                  disabled={!newCustomForm.name.trim()}
                  className="w-full py-1.5 bg-[#171717] text-[#F5F5F1] rounded text-xs font-semibold disabled:opacity-40"
                >
                  加入動作庫
                </button>
              </div>

              {customExercises.length === 0 ? (
                <p className="py-6 text-center text-xs text-[#78716C]">
                  尚未有自訂動作。
                </p>
              ) : (
                <div className="divide-y divide-[#DCDAD2] border-t border-b border-[#DCDAD2]">
                  {customExercises.map((c) => (
                    <div key={c.id} className="py-2 flex items-center gap-1.5">
                      <input
                        type="text"
                        value={renameDrafts[c.id] ?? c.name}
                        onChange={(e) =>
                          setRenameDrafts((prev) => ({ ...prev, [c.id]: e.target.value }))
                        }
                        className="flex-1 min-w-0 px-2 py-1 bg-[#FAF9F6] border border-[#CFCBC0] focus:border-[#171717] rounded text-xs font-medium outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          renameCustomExercise(c.id, renameDrafts[c.id] ?? c.name);
                          setRenameDrafts((prev) => {
                            const n = { ...prev };
                            delete n[c.id];
                            return n;
                          });
                        }}
                        className="px-2 py-1 border border-[#CFCBC0] bg-[#FAF9F6] hover:border-[#171717] rounded text-[11px] font-medium shrink-0"
                      >
                        改名
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteCustomExercise(c.id)}
                        className="p-1 text-[#78716C] hover:text-[#9F2F2D] shrink-0"
                        aria-label="刪除自訂動作"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* IN-SESSION MUSCLE ATLAS PICKER OVERLAY */}
      {showAtlasPickerModal && (
        <div className="fixed inset-0 z-[320] bg-black/55 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-[#F5F5F1] text-[#171717] border border-[#171717] sm:rounded-md w-full max-w-4xl h-[90dvh] flex flex-col overflow-hidden">
            <div className="px-3.5 py-2.5 border-b border-[#171717] bg-[#FAF9F6] flex items-center justify-between shrink-0">
              <div>
                <h2 className="text-sm font-bold">人體肌群圖譜揀機 / Free Weight</h2>
                <p className="font-mono text-[11px] text-[#78716C]">
                  目前課表已有 {exercises.length} 個動作 · 點「+ 加入課表」即自動帶入上次重量與格數
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAtlasPickerModal(false)}
                className="px-3 py-1 bg-[#171717] text-[#F5F5F1] rounded text-xs font-semibold"
              >
                返回記組數
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-3">
              <MuscleAtlas
                mode="modal"
                gymPrefs={appSettings?.gymPrefs}
                onUpdateGymPrefs={handleUpdateGymPrefs}
                onQuickAddDirect={handleQuickAddFromAtlasModal}
                alreadyInSessionNames={exercises.map((e) => e.name)}
                getLastSummary={getLastSummaryForCatalog}
                onCloseModal={() => setShowAtlasPickerModal(false)}
              />
            </div>
          </div>
        </div>
      )}
      {/* SWAP / CONVERT EXISTING EXERCISE TO COMMERCIAL MACHINE OR FREE WEIGHT */}
      {swappingExercise && (
        <div className="fixed inset-0 z-[330] bg-black/55 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-[#F5F5F1] text-[#171717] border border-[#171717] sm:rounded-md w-full max-w-4xl h-[92dvh] flex flex-col overflow-hidden">
            <div className="px-3.5 py-2.5 border-b border-[#171717] bg-[#FAF9F6] space-y-2 shrink-0">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-mono text-[10px] text-[#78716C]">SWAP / CONVERT EXERCISE</p>
                  <h2 className="text-sm font-bold truncate">
                    轉換動作：{swappingExercise.name || '未命名動作'}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setSwappingExerciseId(null)}
                  className="px-2.5 py-1 border border-[#CFCBC0] bg-[#F5F5F1] rounded text-xs font-medium shrink-0"
                >
                  取消
                </button>
              </div>

              {/* Scope Toggle: This session only vs Migrate all past workouts & templates */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs">
                <button
                  type="button"
                  onClick={() => setSwapMigrateHistory(false)}
                  className={`py-1.5 px-2.5 rounded border text-left transition-colors ${
                    !swapMigrateHistory
                      ? 'bg-[#171717] text-[#F5F5F1] border-[#171717] font-semibold'
                      : 'bg-[#F5F5F1] text-[#57534E] border-[#CFCBC0]'
                  }`}
                >
                  只換呢堂動作（保留目前已填組數）
                </button>
                <button
                  type="button"
                  onClick={() => setSwapMigrateHistory(true)}
                  className={`py-1.5 px-2.5 rounded border text-left transition-colors ${
                    swapMigrateHistory
                      ? 'bg-[#B91C1C] text-white border-[#B91C1C] font-semibold'
                      : 'bg-[#F5F5F1] text-[#57534E] border-[#CFCBC0]'
                  }`}
                >
                  連同舊紀錄＋範本統一轉名（{swapUsageStats.workoutsCount} 堂 ·{' '}
                  {swapUsageStats.templatesCount} 範本）
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-3">
              <MuscleAtlas
                mode="swap"
                initialMuscle={inferAtlasMuscleFromName(
                  swappingExercise.name,
                  appSettings?.gymPrefs
                )}
                swapCurrentName={swappingExercise.name}
                gymPrefs={appSettings?.gymPrefs}
                onUpdateGymPrefs={handleUpdateGymPrefs}
                onSwapSelect={handleConfirmSwapExercise}
                getLastSummary={getLastSummaryForCatalog}
                onCloseModal={() => setSwappingExerciseId(null)}
              />
            </div>
          </div>
        </div>
      )}

      {/* DUAL-MODE 3D EXERCISE DIAGRAM & MACHINE PREVIEW + MANUAL PICKER MODAL */}
      {previewTarget && (() => {
        const pCat = previewTarget.catalogItem;
        const pVis = pCat ? getMachineVisualMeta(pCat) : undefined;
        const pCustomPhoto = pCat ? localMachinePhotos[pCat.id] : undefined;
        const { diagram: pDiagram, isOverridden: pIsOverridden } = resolveExerciseDiagram(
          previewTarget.exerciseName,
          {
            exerciseType: previewTarget.exerciseType,
            catalogItem: pCat,
            overrides: appSettings?.gymPrefs?.exerciseDiagramOverrides,
          }
        );
        const pSeat = getSeatNoteForExercise(previewTarget.exerciseName, appSettings?.gymPrefs);
        const showingMachine = previewTab === 'machine' && Boolean(pVis);
        const filteredPicker = EXERCISE_DIAGRAMS.filter((d) => {
          if (diagramPickerCategory !== 'ALL' && d.category !== diagramPickerCategory) return false;
          const q = diagramPickerQuery.trim().toLowerCase();
          if (!q) return true;
          return (
            d.labelZh.toLowerCase().includes(q) ||
            d.labelEn.toLowerCase().includes(q) ||
            d.musclesZh.toLowerCase().includes(q) ||
            d.slug.includes(q)
          );
        });

        return (
          <div
            className="fixed inset-0 z-[360] bg-[#171717]/60 flex items-end sm:items-center justify-center p-0 sm:p-4"
            onClick={() => setPreviewTarget(null)}
          >
            <div
              className="w-full sm:max-w-md max-h-[90dvh] bg-[#F5F5F1] border border-[#171717] sm:rounded-md flex flex-col overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-3.5 py-2.5 border-b border-[#171717] bg-[#FAF9F6] flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-mono text-[10px] text-[#78716C] truncate">
                    {pCat
                      ? `${pCat.brand} · ${pCat.series} · ${pCat.code}`
                      : `${DIAGRAM_CATEGORY_LABELS[pDiagram.category]} · 3D 動作示意圖`}
                  </p>
                  <h3 className="text-sm font-bold text-[#171717] truncate">
                    {previewTarget.exerciseName}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setPreviewTarget(null)}
                  className="p-1 text-[#57534E] hover:text-[#171717] shrink-0"
                  aria-label="關閉示意圖"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-3.5 space-y-3 overflow-y-auto text-xs">
                {/* Dual-mode switch: 3D Exercise Diagram vs Gym Machine / Real Photo */}
                {pVis && (
                  <div className="grid grid-cols-2 border border-[#CFCBC0] rounded p-0.5 bg-[#ECEBE4] text-[11px]">
                    <button
                      type="button"
                      onClick={() => setPreviewTab('diagram')}
                      className={`py-1 rounded-sm font-semibold transition-colors ${
                        previewTab === 'diagram'
                          ? 'bg-[#171717] text-[#F5F5F1]'
                          : 'text-[#57534E] hover:text-[#171717]'
                      }`}
                    >
                      3D 動作示意圖
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewTab('machine')}
                      className={`py-1 rounded-sm font-semibold transition-colors ${
                        previewTab === 'machine'
                          ? 'bg-[#171717] text-[#F5F5F1]'
                          : 'text-[#57534E] hover:text-[#171717]'
                      }`}
                    >
                      {pCustomPhoto ? '實拍認機相' : '器械外觀圖'}
                    </button>
                  </div>
                )}

                {/* Main Square Artwork Frame */}
                <div className="w-full max-w-[260px] mx-auto aspect-square rounded border border-[#DCD8CE] bg-[#FAF9F6] overflow-hidden flex items-center justify-center relative">
                  {showingMachine && pVis ? (
                    <img
                      src={pCustomPhoto || pVis.imageUrl}
                      alt={pCat?.name || previewTarget.exerciseName}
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
                      : pIsOverridden
                      ? '已手動鎖定'
                      : '3D 動作圖'}
                  </span>
                </div>

                {/* Active Muscles & Machine Recognition Cue */}
                <div className="p-2.5 border border-[#DCDAD2] bg-[#FAF9F6] rounded space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-bold text-[#171717] text-[13px] truncate">
                      {showingMachine && pCat ? pCat.zh : pDiagram.labelZh}
                    </p>
                    <span className="font-mono text-[10px] px-1.5 py-0.5 rounded-sm bg-[#FDEBEC] text-[#B83B2A] font-semibold shrink-0">
                      {DIAGRAM_CATEGORY_LABELS[pDiagram.category]}
                    </span>
                  </div>
                  <p className="text-[#57534E] leading-relaxed">
                    <span className="font-semibold text-[#171717]">主發力肌群：</span>
                    {pDiagram.musclesZh}
                  </p>
                  {pVis && (
                    <p className="text-[#57534E] leading-relaxed">
                      <span className="font-semibold text-[#171717]">認機特徵：</span>
                      {pVis.visualCue}
                    </p>
                  )}
                  {pSeat && (
                    <p className="font-mono text-[11px] text-[#2E5A36]">
                      座椅／格數備註：{pSeat}
                    </p>
                  )}
                </div>

                {/* Manual Diagram Override Controls */}
                <div className="border border-[#DCDAD2] bg-[#FAF9F6] rounded p-2.5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setShowDiagramPicker((v) => !v)}
                      className="text-xs font-semibold text-[#171717] underline"
                    >
                      {showDiagramPicker ? '收起配圖庫' : '手動換配圖（從 3D 動作庫自選）'}
                    </button>
                    {pIsOverridden && (
                      <button
                        type="button"
                        onClick={() => setExerciseDiagramOverride(previewTarget.exerciseName, null)}
                        className="font-mono text-[11px] text-[#9F2F2D] underline"
                      >
                        恢復自動配對
                      </button>
                    )}
                  </div>

                  {showDiagramPicker && (
                    <div className="space-y-2 pt-1.5 border-t border-[#DCDAD2]">
                      <div className="flex flex-wrap gap-1">
                        {(['ALL', 'Chest', 'Back', 'Shoulders', 'Arms', 'Legs', 'Core', 'Cardio'] as const).map(
                          (cat) => (
                            <button
                              key={cat}
                              type="button"
                              onClick={() => setDiagramPickerCategory(cat)}
                              className={`px-2 py-0.5 rounded-sm text-[11px] font-medium border ${
                                diagramPickerCategory === cat
                                  ? 'bg-[#171717] text-[#F5F5F1] border-[#171717]'
                                  : 'bg-[#F5F5F1] text-[#57534E] border-[#CFCBC0]'
                              }`}
                            >
                              {DIAGRAM_CATEGORY_LABELS[cat]}
                            </button>
                          )
                        )}
                      </div>
                      <input
                        type="text"
                        value={diagramPickerQuery}
                        onChange={(e) => setDiagramPickerQuery(e.target.value)}
                        placeholder="搜尋動作中英文（如 pulldown / 側平舉 / 飛鳥）"
                        className="w-full px-2.5 py-1.5 bg-[#F5F5F1] border border-[#CFCBC0] focus:border-[#171717] rounded text-xs outline-none"
                      />
                      <div className="grid grid-cols-3 gap-1.5 max-h-52 overflow-y-auto pr-0.5">
                        {filteredPicker.map((d) => {
                          const selected = d.slug === pDiagram.slug;
                          return (
                            <button
                              key={d.slug}
                              type="button"
                              onClick={() => {
                                hapticLight();
                                setExerciseDiagramOverride(previewTarget.exerciseName, d.slug);
                                setPreviewTab('diagram');
                                setShowDiagramPicker(false);
                              }}
                              className={`p-1 rounded border text-left transition-colors ${
                                selected
                                  ? 'border-[#171717] bg-[#ECEBE4]'
                                  : 'border-[#DCDAD2] bg-[#FAF9F6] hover:border-[#171717]'
                              }`}
                            >
                              <div className="aspect-square w-full bg-[#FAF9F6] rounded-sm overflow-hidden flex items-center justify-center">
                                <img
                                  src={d.imageUrl}
                                  alt={d.labelZh}
                                  loading="lazy"
                                  className="w-full h-full object-contain block"
                                  style={{ mixBlendMode: 'multiply' }}
                                />
                              </div>
                              <p className="text-[10px] font-medium text-[#171717] leading-tight mt-1 line-clamp-2">
                                {d.labelZh}
                              </p>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                {/* Official Google Photos & YouTube Demo */}
                <div className="grid grid-cols-2 gap-2">
                  <a
                    href={
                      pVis?.googlePhotoUrl ||
                      buildExerciseGooglePhotoUrl(previewTarget.exerciseName, pCat)
                    }
                    target="_blank"
                    rel="noopener noreferrer"
                    className="py-2 px-2.5 border border-[#171717] bg-[#FAF9F6] hover:bg-[#ECEBE4] text-[#171717] rounded font-semibold flex items-center justify-center gap-1"
                  >
                    <span>Google 參考圖</span>
                    <ExternalLink className="w-3 h-3 shrink-0" />
                  </a>
                  <a
                    href={buildExerciseYouTubeUrl(previewTarget.exerciseName, pCat)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="py-2 px-2.5 border border-[#CFCBC0] bg-[#FAF9F6] hover:bg-[#ECEBE4] text-[#171717] rounded font-semibold flex items-center justify-center gap-1"
                  >
                    <span>YouTube 動作示範</span>
                    <ExternalLink className="w-3 h-3 shrink-0" />
                  </a>
                </div>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};
