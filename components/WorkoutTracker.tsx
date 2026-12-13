import React, { useState, useMemo, useEffect, useRef } from 'react';
import { 
  Plus, 
  Trash2, 
  Dumbbell, 
  CheckCircle2,
  X,
  Search,
  Zap,
  Flame,
  Sparkles,
  Loader2,
  Activity,
  ArrowLeft,
  Video,
  CalendarDays,
  Edit2,
  ChevronDown,
  ChevronUp,
  BrainCircuit,
  Target,
  Repeat,
  Youtube,
  AlertTriangle,
  ExternalLink,
  BookOpen,
  Copy,
  ChevronRight,
  ChevronLeft as ChevronLeftIcon,
  Layers,
  Link2,
  MessageSquare,
  StickyNote,
  TrendingUp
} from 'lucide-react';
import { WorkoutSession, Exercise, ExerciseType, UserProfile, WorkoutTemplate, ExerciseSet, CustomExercise } from '../types';
import { EXERCISE_DATABASE, DatabaseExercise } from '../exerciseDatabase';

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

export const WorkoutTracker: React.FC<WorkoutTrackerProps> = ({ workouts, setWorkouts, templates, setTemplates, profile, selectedDate, setSelectedDate, customExercises, setCustomExercises, pendingTemplateEdit, onPendingTemplateHandled, onTemplateEditorClosed }) => {
  const [showAddModal, setShowAddModal] = useState(false);
  const [trainPane, setTrainPane] = useState<'day' | 'week'>('day');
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
  const [pendingTemplateOverwrite, setPendingTemplateOverwrite] = useState<{ closeAfter: boolean; name: string } | null>(null);
  const templateFromSettings = useRef(false);
  
  // Selection State
  const [selectionView, setSelectionView] = useState<'type' | 'muscle' | 'equipment' | 'exercise'>('type');
  const [selectedType, setSelectedType] = useState<ExerciseType | null>(null);
  const [selectedMuscle, setSelectedMuscle] = useState<string | null>(null);
  const [selectedEquipment, setSelectedEquipment] = useState<'Machine' | 'Cable' | 'Free Weight' | 'Bodyweight' | 'All' | null>(null);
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
    const alias = customExercises.find(c => c.aliasOf === name);
    return alias?.name || name;
  };

  const unifiedDb: DatabaseExercise[] = useMemo(() => {
    const stock = EXERCISE_DATABASE.map(e => {
      const alias = customExercises.find(c => c.aliasOf === e.name);
      return alias ? { ...e, name: alias.name } : e;
    });
    const customs = customExercises
      .filter(c => !c.aliasOf)
      .map(c => ({
        name: c.name,
        muscleGroup: c.muscleGroup || 'Other',
        subMuscle: c.subMuscle || 'Custom',
        videoUrl: c.videoUrl || '',
        equipmentType: c.equipmentType || 'Other',
        type: c.type,
      }));
    return [...customs, ...stock];
  }, [customExercises]);

  // Migration Logic: Ensure all strength exercises have setsData
  useEffect(() => {
    let hasChanges = false;
    const migratedWorkouts = workouts.map(session => {
      const migratedExercises = session.exercises.map(ex => {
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

  const getHistoricalData = (exerciseName: string) => {
    const history: { date: string; sets: ExerciseSet[] }[] = [];
    const sortedWorkouts = [...workouts].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    
    for (const session of sortedWorkouts) {
      const ex = session.exercises.find(e => e.name === exerciseName || displayName(e.name) === exerciseName);
      if (ex && ex.setsData && ex.setsData.length > 0) {
        history.push({
          date: new Date(session.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
          sets: ex.setsData
        });
      }
      if (history.length >= 3) break;
    }
    return history;
  };

  const categories = useMemo(() => {
    if (!selectedType) return [];
    const cats = Array.from(new Set(unifiedDb.filter(e => e.type === selectedType).map(e => e.muscleGroup)));
    if (!cats.includes('Other')) cats.push('Other');
    if (!cats.includes('Custom')) {
      const hasCustom = unifiedDb.some(e => e.muscleGroup === 'Custom' || e.subMuscle === 'Custom');
      if (hasCustom) cats.unshift('Custom');
    }
    return cats;
  }, [selectedType, unifiedDb]);

  const filteredExercises = useMemo(() => {
    let list = unifiedDb;
    if (selectedType) {
      list = list.filter(e => e.type === selectedType);
    }
    if (selectedMuscle) {
      list = list.filter(e => e.muscleGroup === selectedMuscle || (selectedMuscle === 'Custom' && e.subMuscle === 'Custom'));
    }
    if (selectedEquipment && selectedEquipment !== 'All' && selectedType === 'strength') {
      list = list.filter(e => e.equipmentType === selectedEquipment || e.equipmentType === 'Other' || e.equipmentType === 'Bodyweight' || e.equipmentType === 'None');
    }
    if (searchQuery) {
      list = list.filter(e => e.name.toLowerCase().includes(searchQuery.toLowerCase()));
    }
    return list;
  }, [selectedMuscle, selectedEquipment, selectedType, searchQuery, unifiedDb]);

  const getMuscleFocus = (session: WorkoutSession) => {
    const muscles = new Set<string>();
    session.exercises.forEach(ex => {
      const dbEx = unifiedDb.find(d => d.name === ex.name) || EXERCISE_DATABASE.find(d => d.name === ex.name);
      if (dbEx) muscles.add(dbEx.muscleGroup);
      else if (ex.type === 'cardio') muscles.add('Cardio');
      else if (ex.type === 'sport') muscles.add('Sport');
      else muscles.add('Custom');
    });
    return Array.from(muscles);
  };

  const calculateTotalStats = (session: WorkoutSession) => {
    return session.exercises.reduce((acc, ex) => {
      if (ex.type === 'strength') {
        if (ex.setsData && ex.setsData.length > 0) {
          acc.sets += ex.setsData.length;
          ex.setsData.forEach(s => {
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
    }, { sets: 0, reps: 0, volume: 0 });
  };

  const addExercise = (type: ExerciseType, name: string, videoUrl?: string) => {
    const defaultSets = 4;
    const defaultReps = 10;
    const ex: Exercise = {
      id: Math.random().toString(36).substr(2, 9) + Date.now(),
      name,
      type,
      sets: type === 'strength' ? defaultSets : undefined,
      reps: type === 'strength' ? defaultReps : undefined,
      weight: type === 'strength' ? 0 : undefined,
      setsData: type === 'strength'
        ? Array.from({ length: defaultSets }, (_, i) => ({
            id: String(i + 1),
            reps: defaultReps,
            weight: 0,
          }))
        : undefined,
      duration: type !== 'strength' ? 30 : undefined,
      caloriesBurned: 100,
      videoUrl,
      remark: ''
    };
    setExercises(prev => [...prev, ex]);
  };

  const addCustomAndUse = () => {
    const name = customNameDraft.trim();
    if (!name || !selectedType) return;
    const exists = customExercises.some(c => c.name.toLowerCase() === name.toLowerCase()) ||
      EXERCISE_DATABASE.some(e => e.name.toLowerCase() === name.toLowerCase());
    if (!exists) {
      setCustomExercises(prev => [
        ...prev,
        {
          id: Math.random().toString(36).substr(2, 9) + Date.now(),
          name,
          type: selectedType,
          muscleGroup: selectedMuscle || 'Custom',
          subMuscle: 'Custom',
          equipmentType: (selectedEquipment && selectedEquipment !== 'All' ? selectedEquipment : 'Other') as any,
          createdAt: Date.now(),
        },
      ]);
    }
    addExercise(selectedType, name);
    setCustomNameDraft('');
  };

  const renameExerciseInSession = (id: string, newName: string) => {
    // Do not trim while typing — iOS caret + long names break otherwise
    setExercises(prev => prev.map(ex => (ex.id === id ? { ...ex, name: newName } : ex)));
  };

  const commitExerciseName = (id: string) => {
    setExercises(prev =>
      prev.map(ex => (ex.id === id ? { ...ex, name: (ex.name || '').trim() || ex.name } : ex))
    );
  };

  const saveExerciseToLibrary = (ex: Exercise) => {
    const name = ex.name.trim();
    if (!name) return;
    if (customExercises.some(c => c.name.toLowerCase() === name.toLowerCase())) return;
    setCustomExercises(prev => [
      ...prev,
      {
        id: Math.random().toString(36).substr(2, 9) + Date.now(),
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
    setCustomExercises(prev => [
      ...prev,
      {
        id: Math.random().toString(36).substr(2, 9) + Date.now(),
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
    const target = customExercises.find(c => c.id === id);
    if (!target) return;
    const oldName = target.name;
    setCustomExercises(prev => prev.map(c => (c.id === id ? { ...c, name: trimmed } : c)));
    // Optionally rewrite logged history names for exact match
    setWorkouts(prev =>
      prev.map(w => ({
        ...w,
        exercises: w.exercises.map(e => (e.name === oldName ? { ...e, name: trimmed } : e)),
      }))
    );
    setExercises(prev => prev.map(e => (e.name === oldName ? { ...e, name: trimmed } : e)));
  };

  const deleteCustomExercise = (id: string) => {
    setCustomExercises(prev => prev.filter(c => c.id !== id));
  };

  const updateExercise = (id: string, updates: Partial<Exercise>) => {
    setExercises(prev => prev.map(ex => ex.id === id ? { ...ex, ...updates } : ex));
  };

  const moveExercise = (index: number, direction: 'up' | 'down') => {
    const newExercises = [...exercises];
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= newExercises.length) return;
    [newExercises[index], newExercises[targetIndex]] = [newExercises[targetIndex], newExercises[index]];
    setExercises(newExercises);
  };

  const handleLogWorkout = () => {
    if (!sessionName || exercises.length === 0) return;
    const session: WorkoutSession = {
      id: editingWorkoutId || (Math.random().toString(36).substr(2, 9) + Date.now()),
      date: new Date(sessionDate).toISOString(),
      name: sessionName,
      exercises,
      totalCaloriesBurned: exercises.reduce((acc, ex) => acc + (ex.caloriesBurned || 0), 0),
      includeInNetCalories
    };
    setWorkouts(prev => editingWorkoutId ? prev.map(w => w.id === editingWorkoutId ? session : w) : [...prev, session]);
    setSelectedDate(sessionDate); // Sync global date on save
    setShowAddModal(false);
    setIsDeleting(false);
  };

  const handleDeleteWorkout = (id: string) => {
    setWorkouts(prev => prev.filter(w => w.id !== id));
    setShowAddModal(false);
    setIsDeleting(false);
    setConfirmingCardId(null);
  };

  const handleCopyWorkout = (session: WorkoutSession) => {
    setEditingWorkoutId(null);
    setEditingTemplateId(null);
    setSessionName(`${session.name} (Copy)`);
    const clonedExercises = session.exercises.map(ex => ({
      ...ex,
      id: Math.random().toString(36).substr(2, 9) + Date.now(),
      setsData: ex.setsData?.map(s => ({
        ...s,
        id: Math.random().toString(36).substr(2, 9) + Date.now() + Math.random()
      }))
    }));
    setExercises(clonedExercises);
    setIncludeInNetCalories(session.includeInNetCalories !== false);
    setShowAddModal(true);
    setIsDeleting(false);
  };

  const nid = () => Math.random().toString(36).substr(2, 9) + Date.now() + Math.random().toString(36).slice(2, 6);

  const cloneExercises = (list: Exercise[]): Exercise[] => list.map(ex => {
    const sets = ex.sets || ex.setsData?.length || (ex.type === 'strength' ? 4 : 0);
    const reps = ex.reps || ex.setsData?.[0]?.reps || 10;
    const weight = ex.weight || ex.setsData?.[0]?.weight || 0;
    const setsData = ex.type === 'strength'
      ? (ex.setsData && ex.setsData.length > 0 ? ex.setsData : Array.from({ length: sets }, () => ({ id: '', reps, weight })))
          .map(s => ({ ...s, id: nid() }))
      : ex.setsData?.map(s => ({ ...s, id: nid() }));
    return { ...ex, id: nid(), sets: ex.type === 'strength' ? (setsData?.length || sets) : ex.sets, setsData };
  });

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
    setShowAddModal(true);
  };

  const saveCurrentAsTemplate = (closeAfter = false, confirmed = false) => {
    const name = sessionName.trim();
    if (!name || exercises.length === 0) return;
    const byName = templates.find(t => t.name.trim().toLowerCase() === name.toLowerCase());
    if (byName && !confirmed) {
      setPendingTemplateOverwrite({ closeAfter, name: byName.name });
      setTemplateNotice('');
      return;
    }
    const editingExisting = editingTemplateId && editingTemplateId !== 'new'
      ? templates.find(t => t.id === editingTemplateId)
      : undefined;
    const target = byName || editingExisting;
    const id = target?.id || nid();
    const payload: WorkoutTemplate = { id, name, exercises: cloneExercises(exercises) };
    setTemplates(prev => prev.some(t => t.id === id) ? prev.map(t => t.id === id ? payload : t) : [...prev, payload]);
    setTemplateNotice(byName ? `已覆寫 template: ${byName.name}` : `Saved template: ${name}`);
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
      const tpl = templates.find(t => t.id === pendingTemplateEdit);
      if (tpl) openTemplateEditor(tpl);
      else openTemplateEditor();
    }
    onPendingTemplateHandled?.();
  }, [pendingTemplateEdit]);

  const deleteTemplate = (id: string) => {
    setTemplates(prev => prev.filter(t => t.id !== id));
    setConfirmingTemplateId(null);
  };

  const templateSetCount = (tpl: WorkoutTemplate) => tpl.exercises.reduce((n, ex) => n + (ex.setsData?.length || ex.sets || 0), 0);

  const resetSelection = () => {
    setSelectionView('type');
    setSelectedType(null);
    setSelectedMuscle(null);
    setSelectedEquipment(null);
    setSearchQuery('');
  };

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
  const trainDateLabel = `${selectedDate === getLocalDateString(new Date()) ? 'Today ' : ''}${trainViewed.getMonth() + 1}/${trainViewed.getDate()} (${trainViewed.toLocaleDateString('en-US', { weekday: 'short' })})`;
  const todaySessions = workouts.filter(w => getLocalDateString(new Date(w.date)) === selectedDate);
  const todaySession = todaySessions[0];
  const openSession = (session: WorkoutSession) => {
    const d = getLocalDateString(new Date(session.date));
    setEditingWorkoutId(session.id);
    setEditingTemplateId(null);
    setSessionName(session.name);
    setExercises(session.exercises);
    setSessionDate(d);
    setSelectedDate(d);
    setIncludeInNetCalories(session.includeInNetCalories !== false);
    resetSelection();
    setIsDeleting(false);
    setShowAddModal(true);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-1 text-[17px] font-semibold tracking-tight">
          <button type="button" onClick={() => shiftTrainDate(-1)} className="p-1 text-[#8E8E93]" aria-label="Previous day"><ChevronLeftIcon className="w-5 h-5" /></button>
          <span>{trainDateLabel}</span>
          <button type="button" onClick={() => shiftTrainDate(1)} className="p-1 text-[#8E8E93]" aria-label="Next day"><ChevronRight className="w-5 h-5" /></button>
        </div>
        <div className="bg-[#E6E5EA] rounded-full p-[3px] flex h-[34px]">
          <button type="button" onClick={() => setTrainPane('day')} className={`px-3 rounded-full text-sm font-semibold ${trainPane === 'day' ? 'bg-white text-[#1C1C1E] shadow-sm' : 'text-[#8E8E93]'}`}>Day</button>
          <button type="button" onClick={() => setTrainPane('week')} className={`px-3 rounded-full text-sm font-semibold ${trainPane === 'week' ? 'bg-white text-[#1C1C1E] shadow-sm' : 'text-[#8E8E93]'}`}>Week</button>
        </div>
      </div>

      {trainPane === 'day' && (
        <>
          <div className="bg-white rounded-[26px] px-[18px] py-4 shadow-[0_8px_24px_rgba(20,20,30,0.03)]">
            <div className="flex items-center justify-between text-[13px] text-[#8E8E93]"><span>{selectedDate}</span><span className="text-[#1A3A6B] font-bold">train</span></div>
            <p className="mt-2 text-[17px] font-bold">{todaySession?.name || 'No session'}</p>
            <div className="flex items-baseline gap-1.5">
              <span className="text-[54px] leading-none font-bold tracking-tight">{todaySession?.exercises?.length || 0}</span>
              <span className="text-[18px] text-[#8E8E93]">moves</span>
            </div>
          </div>
          <div className="bg-white rounded-[26px] px-[18px] pt-4 pb-2 shadow-[0_8px_24px_rgba(20,20,30,0.03)]">
            <div className="flex items-baseline justify-between"><h2 className="text-[20px] font-bold">Session</h2><span className="text-sm text-[#8E8E93]">{todaySession ? 'today' : 'not started'}</span></div>
            {(todaySession?.exercises || []).slice(0, 6).map(ex => (
              <button type="button" key={ex.id} onClick={() => todaySession && openSession(todaySession)} className="w-full flex items-center gap-3 py-3 border-t border-[#F0F0F2] first:border-0 text-left">
                <div className="w-11 h-11 rounded-[14px] bg-[#F3F3F5] text-[#8E8E93] grid place-items-center"><Dumbbell className="w-5 h-5" /></div>
                <div className="flex-1 min-w-0"><p className="font-semibold truncate">{ex.name}</p><p className="text-sm text-[#1A3A6B]">{ex.setsData?.length || ex.sets || 4} sets</p></div>
                <span className="w-[26px] h-[26px] rounded-full border-[1.6px] border-[#1A3A6B] text-[#1A3A6B] grid place-items-center"><Plus className="w-3.5 h-3.5" /></span>
              </button>
            ))}
            {!todaySession && templates.slice(0, 3).map(tpl => (
              <button type="button" key={tpl.id} onClick={() => openFromTemplate(tpl)} className="w-full flex items-center gap-3 py-3 border-t border-[#F0F0F2] first:border-0 text-left">
                <div className="w-11 h-11 rounded-[14px] bg-[#F3F3F5] text-[#8E8E93] grid place-items-center"><Copy className="w-5 h-5" /></div>
                <div className="flex-1 min-w-0"><p className="font-semibold truncate">{tpl.name}</p><p className="text-sm text-[#1A3A6B]">Copy template</p></div>
                <span className="w-[26px] h-[26px] rounded-full border-[1.6px] border-[#1A3A6B] text-[#1A3A6B] grid place-items-center"><Plus className="w-3.5 h-3.5" /></span>
              </button>
            ))}
            <button type="button" onClick={openBlankSession} className="w-full flex items-center gap-2 py-3 border-t border-[#F0F0F2] text-[#1A3A6B] font-semibold">
              <Plus className="w-4 h-4" /> Add exercise
            </button>
          </div>
          <button type="button" onClick={openBlankSession} className={`fixed z-[60] right-[22px] w-[58px] h-[58px] rounded-full bg-[#1A3A6B] text-white grid place-items-center shadow-[0_8px_18px_rgba(26,58,107,0.32)] ${showAddModal ? 'hidden' : ''}`} style={{ bottom: 'calc(env(safe-area-inset-bottom) + 96px)' }} aria-label="New session">
            <Plus className="w-6 h-6" />
          </button>
        </>
      )}

      {trainPane === 'week' && (
      <div className="space-y-10">
      <div className="flex justify-between items-center px-1">
        <div>
          <h1 className="text-[20px] font-semibold text-[#1C1C1E] tracking-tight">Train</h1>
          <p className="text-[10px] text-slate-400 font-black uppercase tracking-widest mt-1">Sessions</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowLibraryManager(true)}
            className="bg-white border border-slate-200 text-slate-600 px-4 py-2.5 rounded-xl flex items-center space-x-2 font-black text-xs uppercase tracking-widest hover:border-indigo-300 transition-all"
          >
            <BookOpen className="w-4 h-4" />
            <span className="hidden sm:inline">Exercises</span>
          </button>
          <button onClick={openBlankSession} className="bg-indigo-600 text-white px-5 py-2.5 rounded-xl flex items-center space-x-2 font-black text-xs uppercase tracking-widest shadow-lg shadow-indigo-100 hover:bg-indigo-700 transition-all">
            <Plus className="w-4 h-4" />
            <span className="hidden sm:inline">New Session</span>
            <span className="sm:hidden">Log</span>
          </button>
        </div>
      </div>

      {templateNotice && <p className="text-xs font-bold text-emerald-700 px-1">{templateNotice}</p>}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {[...workouts].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()).map((session: WorkoutSession) => {
          const isConfirming = confirmingCardId === session.id;
          
          return (
            <div key={session.id} className={`bg-white rounded-[2rem] p-6 shadow-sm border transition-all hover:shadow-md relative group overflow-hidden ${isConfirming ? 'border-rose-200 ring-2 ring-rose-50' : 'border-slate-100'}`}>
              <div className="flex items-center space-x-4 mb-6">
                <div className={`p-3 rounded-2xl transition-colors ${isConfirming ? 'bg-rose-50 text-rose-600' : 'bg-indigo-50 text-indigo-600'}`}>
                  <Activity className="w-6 h-6" />
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="text-lg font-black text-slate-800 truncate leading-tight">{session.name}</h3>
                  <p className="text-[10px] text-slate-400 font-black uppercase tracking-widest mt-0.5">{new Date(session.date).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}</p>
                </div>
              </div>
              
              <div className="space-y-4">
                {/* Muscle Focus Tags */}
                <div className="flex flex-wrap gap-1.5 mb-4">
                  {getMuscleFocus(session).map(muscle => (
                    <span key={muscle} className="text-[8px] font-black bg-indigo-50 text-indigo-600 px-2 py-0.5 rounded-md uppercase tracking-tighter border border-indigo-100/50">
                      {muscle}
                    </span>
                  ))}
                </div>

                <div className="space-y-3">
                  {session.exercises.slice(0, 3).map((ex: Exercise) => (
                    <div key={ex.id} className="flex justify-between items-center group/item">
                      <div className="flex flex-col min-w-0">
                        <span className="text-xs font-bold text-slate-700 truncate group-hover/item:text-indigo-600 transition-colors">{displayName(ex.name)}</span>
                        {ex.remark && <span className="text-[9px] text-slate-400 italic truncate leading-tight">{ex.remark}</span>}
                      </div>
                      <div className="flex items-center space-x-2 ml-2 flex-shrink-0">
                        <span className="text-[10px] font-black text-slate-500 bg-slate-50 px-2 py-1 rounded-lg uppercase">
                          {ex.type === 'strength' ? `${ex.setsData?.length || ex.sets} sets` : `${ex.duration}m`}
                        </span>
                        {ex.type === 'strength' && (ex.setsData?.some(s => s.weight > 0) || (ex.weight && ex.weight > 0)) && (
                          <span className="text-[9px] font-bold text-indigo-400">
                            {ex.setsData ? Math.max(...ex.setsData.map(s => s.weight)) : ex.weight}kg
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
                
                {session.exercises.length > 3 && (
                  <div className="flex items-center justify-center space-x-2 pt-1">
                    <div className="h-px flex-1 bg-slate-50"></div>
                    <p className="text-[9px] font-black text-slate-300 uppercase tracking-widest">+{session.exercises.length - 3} more drills</p>
                    <div className="h-px flex-1 bg-slate-50"></div>
                  </div>
                )}
              </div>
              
              <div className="mt-6 pt-5 border-t border-slate-50 flex justify-between items-center">
                <div className="flex flex-col gap-1.5">
                  <button 
                    onClick={(e) => {
                      e.stopPropagation();
                      const updatedSession = { ...session, includeInNetCalories: session.includeInNetCalories === false };
                      setWorkouts(prev => prev.map(w => w.id === session.id ? updatedSession : w));
                    }}
                    className={`flex items-center space-x-1.5 px-2.5 py-1.5 rounded-xl transition-all border ${
                      session.includeInNetCalories !== false 
                        ? 'bg-rose-50 text-rose-600 border-rose-100 shadow-sm' 
                        : 'bg-slate-50 text-slate-400 border-slate-100 opacity-60 hover:opacity-100'
                    }`}
                    title={session.includeInNetCalories !== false ? "Included in Net Calories" : "Excluded from Net Calories"}
                  >
                    <Flame className={`w-3.5 h-3.5 ${session.includeInNetCalories !== false ? 'animate-pulse' : ''}`} />
                    <span className="font-black text-xs uppercase tracking-tighter">
                      {session.totalCaloriesBurned} <span className="opacity-40 ml-0.5">kcal</span>
                    </span>
                    <div className={`w-1.5 h-1.5 rounded-full ${session.includeInNetCalories !== false ? 'bg-rose-500' : 'bg-slate-300'}`} />
                  </button>
                  
                  {calculateTotalStats(session).sets > 0 && (
                    <div className="flex items-center space-x-3 px-1">
                      <div className="flex items-center space-x-1">
                        <Layers className="w-2.5 h-2.5 text-slate-300" />
                        <span className="text-[9px] font-black text-slate-400 uppercase tracking-tighter">
                          {calculateTotalStats(session).sets} <span className="opacity-40">Sets</span>
                        </span>
                      </div>
                      <div className="flex items-center space-x-1">
                        <TrendingUp className="w-2.5 h-2.5 text-slate-300" />
                        <span className="text-[9px] font-black text-slate-400 uppercase tracking-tighter">
                          {calculateTotalStats(session).volume.toLocaleString()} <span className="opacity-40">kg</span>
                        </span>
                      </div>
                    </div>
                  )}
                </div>
                <div className="flex items-center space-x-1">
                  {isConfirming ? (
                    <div className="flex items-center space-x-2 animate-in slide-in-from-right-2">
                       <button 
                        onClick={(e) => { e.stopPropagation(); setConfirmingCardId(null); }}
                        className="text-[10px] font-black uppercase tracking-widest text-slate-400 px-2 py-1 hover:bg-slate-50 rounded-lg"
                       >
                         Cancel
                       </button>
                       <button 
                        onClick={(e) => { e.stopPropagation(); handleDeleteWorkout(session.id); }}
                        className="bg-rose-600 text-white text-[10px] font-black uppercase tracking-widest px-3 py-1.5 rounded-lg shadow-lg shadow-rose-100"
                       >
                         Confirm
                       </button>
                    </div>
                  ) : (
                    <>
                      <button 
                        onClick={(e) => { e.stopPropagation(); handleCopyWorkout(session); }}
                        className="p-2 text-slate-300 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-all"
                        title="Copy to New Session"
                      >
                        <Copy className="w-4 h-4" />
                      </button>
                      <button 
                        onClick={(e) => { e.stopPropagation(); setConfirmingCardId(session.id); }}
                        className="p-2 text-slate-300 hover:text-rose-500 hover:bg-rose-50 rounded-lg transition-all"
                        title="Delete Protocol"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                      <button 
                        onClick={(e) => { 
                        e.stopPropagation(); 
                        const d = getLocalDateString(new Date(session.date));
                        setEditingWorkoutId(session.id); 
                        setEditingTemplateId(null); 
                        setSessionName(session.name); 
                        setExercises(session.exercises); 
                        setSessionDate(d); 
                        setSelectedDate(d);
                        setIncludeInNetCalories(session.includeInNetCalories !== false); 
                        resetSelection(); 
                        setIsDeleting(false); 
                        setShowAddModal(true); 
                      }} 
                        className="text-indigo-600 font-black text-[10px] uppercase tracking-widest px-3 py-1.5 hover:bg-indigo-50 rounded-lg transition-all"
                      >
                        Details
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>
          );
        })}
        {workouts.length === 0 && (
          <div className="col-span-full py-20 flex flex-col items-center justify-center text-slate-300 space-y-4 border-2 border-dashed border-slate-100 rounded-[3rem]">
            <Dumbbell className="w-12 h-12 opacity-10" />
            <p className="font-black uppercase tracking-widest text-xs italic">No operational data recorded</p>
          </div>
        )}
      </div>
      </div>
      )}

      {showAddModal && (
        <div className="fixed inset-0 z-[300] flex items-end sm:items-center justify-center p-3 sm:p-4 bg-slate-900/80 backdrop-blur-md">
          <div className="bg-white rounded-[1.5rem] sm:rounded-[2.5rem] w-full max-w-5xl p-3 sm:p-6 md:p-10 shadow-2xl max-h-[92vh] overflow-y-auto overflow-x-hidden custom-scrollbar pb-28">
            <div className="flex justify-between items-center mb-8 sticky top-0 bg-white pb-6 z-10 border-b border-slate-50">
              <div>
                <h2 className="text-2xl font-black text-slate-800 tracking-tight uppercase">{editingTemplateId ? 'Protocol template' : editingWorkoutId ? 'Edit Protocol' : 'New Protocol'}</h2>
                <p className="text-[10px] font-black text-indigo-400 uppercase tracking-widest">{editingTemplateId ? 'Saved moves and sets. Use copies them into a new day.' : editingWorkoutId ? 'Updating Archive' : 'Defining Strategy'}</p>
              </div>
              <button onClick={closeEditor} className="p-3 hover:bg-slate-100 rounded-full transition-colors"><X className="w-6 h-6 text-slate-400" /></button>
            </div>
            
            <div className="space-y-10">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">{editingTemplateId ? 'Template name' : 'Session Identity'}</label>
                  <input type="text" className="w-full p-5 bg-slate-50 border border-slate-100 rounded-2xl font-black text-lg outline-none focus:bg-white focus:ring-2 focus:ring-indigo-500/10 transition-all" placeholder="e.g. Chest day" value={sessionName} onChange={e => { setSessionName(e.target.value); setPendingTemplateOverwrite(null); }} />
                  {!editingTemplateId && !editingWorkoutId && templates.length > 0 && (
                    <select
                      className="w-full p-4 bg-white border border-indigo-100 rounded-2xl font-bold text-sm text-slate-700 outline-none"
                      value=""
                      onChange={e => {
                        const tpl = templates.find(t => t.id === e.target.value);
                        if (!tpl) return;
                        setSessionName(tpl.name);
                        setExercises(cloneExercises(tpl.exercises));
                      }}
                    >
                      <option value="">或者從 template 抄一次</option>
                      {templates.map(tpl => (
                        <option key={tpl.id} value={tpl.id}>{tpl.name}</option>
                      ))}
                    </select>
                  )}
                </div>
                {!editingTemplateId && (
                <div className="space-y-2">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Protocol Date</label>
                  <input type="date" className="w-full p-5 bg-slate-50 border border-slate-100 rounded-2xl font-black text-lg outline-none focus:bg-white focus:ring-2 focus:ring-indigo-500/10 transition-all" value={sessionDate} onChange={e => { setSessionDate(e.target.value); setSelectedDate(e.target.value); }} />
                </div>
                )}
              </div>

              <div className="space-y-6">
                <div className="flex items-center justify-between px-1">
                  <h3 className="font-black text-xs uppercase tracking-widest text-slate-800">Operational Drills ({exercises.length})</h3>
                </div>
                
                <div className="space-y-4">
                  {exercises.map((ex, index) => (
                    <div key={ex.id} className="bg-white border border-slate-100 rounded-[2rem] p-4 sm:p-6 relative group transition-all hover:border-indigo-100 hover:shadow-sm overflow-visible">
                      {/* Mobile-first: full-width name so long titles are not clipped */}
                      <div className="mb-5 space-y-3">
                        <div className="flex items-start gap-2">
                          <div className="flex flex-col items-center shrink-0 pt-0.5">
                            <button 
                              onClick={() => moveExercise(index, 'up')}
                              disabled={index === 0}
                              className={`p-1 rounded-md transition-colors ${index === 0 ? 'text-slate-100 cursor-not-allowed' : 'text-slate-300 hover:text-indigo-600 hover:bg-slate-50'}`}
                              aria-label="Move up"
                            >
                              <ChevronUp className="w-4 h-4" />
                            </button>
                            <span className="w-7 h-7 rounded-lg bg-slate-900 text-white flex items-center justify-center text-[10px] font-black">{index + 1}</span>
                            <button 
                              onClick={() => moveExercise(index, 'down')}
                              disabled={index === exercises.length - 1}
                              className={`p-1 rounded-md transition-colors ${index === exercises.length - 1 ? 'text-slate-100 cursor-not-allowed' : 'text-slate-300 hover:text-indigo-600 hover:bg-slate-50'}`}
                              aria-label="Move down"
                            >
                              <ChevronDown className="w-4 h-4" />
                            </button>
                          </div>
                          <div className="flex-1 min-w-0 space-y-1">
                            <div className="flex items-center justify-between gap-2">
                              <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Exercise name</label>
                              <div className="flex items-center shrink-0">
                                <button
                                  type="button"
                                  onClick={() => saveExerciseToLibrary(ex)}
                                  className="p-2 text-slate-300 hover:text-indigo-600 transition-colors"
                                  title="Save name to my exercise list"
                                >
                                  <BookOpen className="w-5 h-5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setExercises(prev => prev.filter(e => e.id !== ex.id))}
                                  className="p-2 text-slate-300 hover:text-rose-500 transition-colors"
                                  title="Remove exercise"
                                >
                                  <Trash2 className="w-5 h-5" />
                                </button>
                              </div>
                            </div>
                            <textarea
                              rows={2}
                              inputMode="text"
                              autoComplete="off"
                              autoCorrect="off"
                              spellCheck={false}
                              className="w-full min-h-[3.25rem] text-[15px] sm:text-base leading-snug font-bold text-slate-800 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 outline-none focus:ring-2 focus:ring-indigo-500/25 focus:bg-white focus:border-indigo-300 resize-y break-words whitespace-pre-wrap"
                              value={ex.name}
                              onChange={e => renameExerciseInSession(ex.id, e.target.value)}
                              onBlur={() => commitExerciseName(ex.id)}
                              placeholder="e.g. Cable Face Pull"
                            />
                          </div>
                        </div>
                      </div>
                      
                       <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                        <div className="lg:col-span-7">
                           {ex.type === 'strength' ? (
                            <div className="space-y-4">
                              <div className="flex items-center justify-between mb-2">
                                <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Set Protocol</span>
                                <button 
                                  onClick={() => {
                                    const newSet: ExerciseSet = { id: Math.random().toString(36).substr(2, 9), reps: ex.setsData?.[ex.setsData.length-1]?.reps || 10, weight: ex.setsData?.[ex.setsData.length-1]?.weight || 0 };
                                    updateExercise(ex.id, { setsData: [...(ex.setsData || []), newSet] });
                                  }}
                                  className="text-[10px] font-black text-indigo-600 uppercase tracking-widest flex items-center space-x-1 hover:text-indigo-700"
                                >
                                  <Plus className="w-3 h-3" />
                                  <span>Add Set</span>
                                </button>
                              </div>
                              
                              <div className="space-y-2">
                                {ex.setsData?.map((set, sIndex) => (
                                  <div key={set.id} className="flex items-center space-x-3 animate-in fade-in slide-in-from-left-2 duration-200">
                                    <div className="w-6 h-6 rounded-full bg-slate-100 flex items-center justify-center text-[10px] font-black text-slate-400">{sIndex + 1}</div>
                                    <div className="flex-1 grid grid-cols-2 gap-3">
                                      <div className="relative">
                                        <input 
                                          type="number" 
                                          className="w-full bg-slate-50 border border-slate-100 rounded-xl px-4 py-2 font-black text-sm outline-none focus:border-indigo-500 focus:bg-white transition-all"
                                          value={set.reps}
                                          onFocus={e => e.target.select()}
                                          onChange={e => {
                                            const newSets = [...(ex.setsData || [])];
                                            newSets[sIndex] = { ...set, reps: Number(e.target.value) };
                                            updateExercise(ex.id, { setsData: newSets });
                                          }}
                                        />
                                        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[8px] font-black text-slate-300 uppercase">Reps</span>
                                      </div>
                                      <div className="relative">
                                        <input 
                                          type="number" 
                                          step="0.5"
                                          className="w-full bg-indigo-50/30 border border-indigo-100/50 rounded-xl px-4 py-2 font-black text-sm outline-none focus:border-indigo-500 focus:bg-white transition-all text-indigo-600"
                                          value={set.weight}
                                          onFocus={e => e.target.select()}
                                          onChange={e => {
                                            const newSets = [...(ex.setsData || [])];
                                            newSets[sIndex] = { ...set, weight: Number(e.target.value) };
                                            updateExercise(ex.id, { setsData: newSets });
                                          }}
                                        />
                                        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[8px] font-black text-indigo-300 uppercase">kg</span>
                                      </div>
                                    </div>
                                    <button 
                                      onClick={() => {
                                        if ((ex.setsData?.length || 0) <= 1) return;
                                        updateExercise(ex.id, { setsData: ex.setsData?.filter(s => s.id !== set.id) });
                                      }}
                                      className="p-2 text-slate-200 hover:text-rose-500 transition-colors"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                ))}
                              </div>

                              {/* Historical Intelligence */}
                              {getHistoricalData(ex.name).length > 0 && (
                                <div className="mt-6 pt-6 border-t border-slate-50">
                                  <div className="flex items-center space-x-2 mb-3">
                                    <BrainCircuit className="w-3 h-3 text-indigo-500" />
                                    <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Historical Intelligence</span>
                                  </div>
                                  <div className="grid grid-cols-3 gap-2">
                                    {getHistoricalData(ex.name).map((h, i) => (
                                      <div key={i} className="bg-slate-50/50 rounded-xl p-2 border border-slate-100">
                                        <p className="text-[8px] font-black text-slate-400 uppercase mb-1">{h.date}</p>
                                        <div className="space-y-0.5">
                                          {h.sets.slice(0, 4).map((s, si) => (
                                            <p key={si} className="text-[9px] font-bold text-slate-600">
                                              {s.reps} <span className="text-[7px] text-slate-400">x</span> {s.weight}kg
                                            </p>
                                          ))}
                                          {h.sets.length > 4 && <p className="text-[7px] text-slate-300 font-bold">+{h.sets.length - 4} more</p>}
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              )}
                            </div>
                          ) : (
                            <div className="grid grid-cols-2 gap-4">
                              <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100 shadow-inner">
                                <span className="block text-[8px] font-black text-slate-400 uppercase tracking-widest mb-1">Duration (Min)</span>
                                <input type="number" className="w-full bg-transparent font-black text-xl outline-none" value={ex.duration === 0 ? '' : ex.duration} onFocus={e => e.target.select()} onChange={e => updateExercise(ex.id, { duration: e.target.value === '' ? 0 : Number(e.target.value) })} />
                              </div>
                              <div className="p-4 bg-rose-50 rounded-2xl border border-rose-100 shadow-inner">
                                <span className="block text-[8px] font-black text-rose-400 uppercase tracking-widest mb-1">Est. Burn (kcal)</span>
                                <input type="number" className="w-full bg-transparent font-black text-xl outline-none text-rose-600" value={ex.caloriesBurned === 0 ? '' : ex.caloriesBurned} onFocus={e => e.target.select()} onChange={e => updateExercise(ex.id, { caloriesBurned: e.target.value === '' ? 0 : Number(e.target.value) })} />
                              </div>
                            </div>
                          )}
                        </div>
                        <div className="lg:col-span-5 relative">
                          <div className="h-full bg-slate-50 rounded-2xl border border-slate-100 p-4 shadow-inner flex flex-col group/remark focus-within:bg-white focus-within:ring-2 focus-within:ring-indigo-500/10 transition-all">
                            <div className="flex items-center space-x-2 mb-2">
                              <MessageSquare className="w-3 h-3 text-slate-300" />
                              <span className="text-[8px] font-black text-slate-400 uppercase tracking-widest">Architect Remark</span>
                            </div>
                            <textarea 
                              className="flex-1 w-full bg-transparent font-bold text-xs outline-none text-slate-600 resize-none min-h-[40px]"
                              placeholder="Notes on form, intensity, or physiological response..."
                              value={ex.remark || ''}
                              onChange={e => updateExercise(ex.id, { remark: e.target.value })}
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                  {exercises.length === 0 && (
                    <div className="py-10 text-center bg-slate-50 rounded-[2rem] border border-dashed border-slate-200">
                      <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">Drill stack is empty</p>
                    </div>
                  )}
                </div>
              </div>

              {/* Dynamic Buffet Exercise Selector */}
              <div className="bg-slate-50 rounded-[2.5rem] p-6 md:p-8 border border-slate-100 space-y-6">
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                  <div className="flex items-center space-x-3">
                    <div className="p-2 bg-indigo-600 text-white rounded-xl shadow-lg"><Zap className="w-4 h-4" /></div>
                    <h3 className="font-black text-xs uppercase tracking-widest">Exercise Buffet</h3>
                  </div>
                  
                  {selectionView !== 'type' && (
                    <button 
                      onClick={() => {
                        if (selectionView === 'exercise') setSelectionView(selectedType === 'strength' ? 'equipment' : 'muscle');
                        else if (selectionView === 'equipment') setSelectionView('muscle');
                        else if (selectionView === 'muscle') setSelectionView('type');
                      }}
                      className="flex items-center space-x-1 text-[10px] font-black text-indigo-600 uppercase tracking-widest hover:text-indigo-700 transition-colors"
                    >
                      <ChevronLeftIcon className="w-3 h-3" />
                      <span>Back</span>
                    </button>
                  )}
                </div>

                {selectionView === 'type' && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <button onClick={() => { setSelectedType('strength'); setSelectionView('muscle'); }} className="p-8 bg-white border border-slate-100 rounded-[2rem] active:border-indigo-500 transition-colors">
                      <Dumbbell className="w-10 h-10 text-slate-300 group-hover:text-indigo-600 mb-4 mx-auto" />
                      <p className="text-center font-black uppercase text-xs tracking-widest">Strength</p>
                    </button>
                    <button onClick={() => { setSelectedType('cardio'); setSelectionView('muscle'); }} className="p-8 bg-white border border-slate-100 rounded-[2rem] active:border-rose-500 transition-colors">
                      <Activity className="w-10 h-10 text-slate-300 group-hover:text-rose-600 mb-4 mx-auto" />
                      <p className="text-center font-black uppercase text-xs tracking-widest">Cardio</p>
                    </button>
                    <button onClick={() => { setSelectedType('sport'); setSelectionView('muscle'); }} className="p-8 bg-white border border-slate-100 rounded-[2rem] active:border-amber-500 transition-colors">
                      <Target className="w-10 h-10 text-slate-300 group-hover:text-amber-600 mb-4 mx-auto" />
                      <p className="text-center font-black uppercase text-xs tracking-widest">Sport</p>
                    </button>
                  </div>
                )}

                {selectionView === 'muscle' && (
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3 animate-in slide-in-from-right-4 duration-300">
                    {categories.map(muscle => (
                      <button key={muscle} onClick={() => { setSelectedMuscle(muscle); setSelectionView(selectedType === 'strength' ? 'equipment' : 'exercise'); }} className="p-5 bg-white border border-slate-100 rounded-2xl hover:border-indigo-600 hover:shadow-md transition-all text-[10px] font-black uppercase text-center group">
                        <span className="text-slate-500 group-hover:text-indigo-600">{muscle}</span>
                      </button>
                    ))}
                  </div>
                )}

                {selectionView === 'equipment' && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 animate-in slide-in-from-right-4 duration-300">
                    {[
                      { id: 'All', icon: <Search className="w-8 h-8" /> },
                      { id: 'Machine', icon: <Layers className="w-8 h-8" /> },
                      { id: 'Cable', icon: <Link2 className="w-8 h-8" /> },
                      { id: 'Free Weight', icon: <Dumbbell className="w-8 h-8" /> },
                      { id: 'Bodyweight', icon: <Activity className="w-8 h-8" /> },
                    ].map(eq => (
                      <button key={eq.id} onClick={() => { setSelectedEquipment(eq.id as any); setSelectionView('exercise'); }} className="p-6 bg-white border border-slate-100 rounded-[2rem] hover:border-indigo-500 hover:shadow-xl hover:-translate-y-1 transition-all group">
                        <div className="text-slate-300 group-hover:text-indigo-600 mb-4 flex justify-center">{eq.icon}</div>
                        <p className="text-center font-black uppercase text-xs tracking-widest">{eq.id}</p>
                      </button>
                    ))}
                  </div>
                )}

                {selectionView === 'exercise' && (
                  <div className="space-y-6 animate-in slide-in-from-right-4 duration-300">
                    <div className="flex flex-col sm:flex-row gap-4 items-center">
                      <div className="relative flex-1 w-full">
                        <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-300 w-4 h-4" />
                        <input 
                          type="text" 
                          placeholder={`Search ${selectedMuscle} ${selectedEquipment || ''} drills...`}
                          className="w-full pl-10 pr-4 py-3 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/10 transition-all font-bold text-xs"
                          value={searchQuery}
                          onChange={e => setSearchQuery(e.target.value)}
                        />
                      </div>
                      {selectedEquipment && (
                        <div className="bg-indigo-50 text-indigo-600 px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest border border-indigo-100 whitespace-nowrap">
                          Filtering: {selectedEquipment}
                        </div>
                      )}
                    </div>

                    <div className="bg-white border border-dashed border-indigo-200 rounded-2xl p-4 flex flex-col sm:flex-row gap-3 items-stretch sm:items-end">
                      <div className="flex-1">
                        <label className="text-[10px] font-black text-indigo-500 uppercase tracking-widest">Add custom exercise name</label>
                        <input
                          type="text"
                          placeholder="e.g. Hip Thrust (Smith) / RDL / Cable Y-Raise..."
                          className="w-full mt-1 p-3 bg-slate-50 border border-slate-200 rounded-xl font-bold text-sm outline-none focus:ring-2 focus:ring-indigo-500/20"
                          value={customNameDraft}
                          onChange={e => setCustomNameDraft(e.target.value)}
                          onKeyDown={e => { if (e.key === 'Enter') addCustomAndUse(); }}
                        />
                      </div>
                      <button
                        type="button"
                        onClick={addCustomAndUse}
                        disabled={!customNameDraft.trim()}
                        className="px-5 py-3 bg-indigo-600 text-white rounded-xl font-black text-xs uppercase tracking-widest disabled:opacity-40"
                      >
                        Add & Use
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-60 overflow-y-auto custom-scrollbar p-1">
                      {filteredExercises.length > 0 ? filteredExercises.map(ex => (
                        <button key={ex.name + (ex.subMuscle || '')} onClick={() => addExercise(ex.type, ex.name, ex.videoUrl)} className="flex items-center justify-between p-4 bg-white border border-slate-100 rounded-xl hover:border-indigo-600 hover:shadow-sm group text-left">
                          <div className="flex-1 min-w-0 pr-2">
                            <p className="text-[11px] font-black text-slate-800 uppercase tracking-tight truncate group-hover:text-indigo-600 transition-colors">{ex.name}</p>
                            <p className="text-[8px] font-bold text-slate-300 uppercase mt-0.5">{ex.subMuscle}{ex.equipmentType ? ` · ${ex.equipmentType}` : ''}</p>
                          </div>
                          <Plus className="w-3.5 h-3.5 text-slate-200 group-hover:text-indigo-600 transition-colors flex-shrink-0" />
                        </button>
                      )) : (
                        <div className="col-span-full py-10 text-center text-slate-300 italic font-bold text-xs">
                          No matches. Type a custom name above and tap Add & Use.
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
              
              {!editingTemplateId && (
              <div className="flex items-center justify-between p-6 bg-slate-50 border border-slate-100 rounded-[2rem]">
                <div className="flex items-center space-x-3">
                  <div className={`p-2 rounded-xl ${includeInNetCalories ? 'bg-emerald-100 text-emerald-600' : 'bg-slate-200 text-slate-500'}`}>
                    <Target className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-sm font-black text-slate-800 uppercase tracking-tight">Net Calorie Integration</h4>
                    <p className="text-[10px] font-bold text-slate-400 uppercase">Include this burn in daily balance calculations</p>
                  </div>
                </div>
                <button 
                  onClick={() => setIncludeInNetCalories(!includeInNetCalories)}
                  className={`relative inline-flex h-8 w-14 items-center rounded-full transition-colors focus:outline-none ${includeInNetCalories ? 'bg-indigo-600' : 'bg-slate-300'}`}
                >
                  <span className={`inline-block h-6 w-6 transform rounded-full bg-white transition-transform ${includeInNetCalories ? 'translate-x-7' : 'translate-x-1'}`} />
                </button>
              </div>
              )}

              {pendingTemplateOverwrite && (
                <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 space-y-3">
                  <p className="text-sm font-bold text-amber-950">
                    已經有 template 叫「{pendingTemplateOverwrite.name}」。未撳確定就唔會改。確定覆寫會取代舊嘅動作同組數。
                  </p>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <button
                      type="button"
                      onClick={() => setPendingTemplateOverwrite(null)}
                      className="flex-1 py-3 rounded-xl bg-white border border-amber-200 text-slate-700 font-black text-xs uppercase tracking-widest"
                    >
                      取消
                    </button>
                    <button
                      type="button"
                      onClick={() => saveCurrentAsTemplate(pendingTemplateOverwrite.closeAfter, true)}
                      className="flex-1 py-3 rounded-xl bg-amber-600 text-white font-black text-xs uppercase tracking-widest"
                    >
                      確定覆寫
                    </button>
                  </div>
                </div>
              )}
              {!pendingTemplateOverwrite && (
              <div className="flex flex-col sm:flex-row gap-4">
                {editingWorkoutId && !editingTemplateId && (
                  <button 
                    onClick={() => setIsDeleting(!isDeleting)} 
                    className={`p-6 rounded-[2rem] border transition-all ${isDeleting ? 'bg-rose-600 border-rose-600 text-white' : 'bg-white border-slate-100 text-slate-300 hover:text-rose-500'}`}
                  >
                    <Trash2 className="w-6 h-6" />
                  </button>
                )}
                {isDeleting && !editingTemplateId ? (
                  <button 
                    onClick={() => editingWorkoutId && handleDeleteWorkout(editingWorkoutId)}
                    className="flex-1 py-6 bg-rose-600 text-white rounded-[2rem] font-black text-xl shadow-xl animate-in zoom-in-95 uppercase tracking-widest"
                  >
                    Confirm Termination
                  </button>
                ) : (
                  <>
                    {!editingTemplateId && (
                      <button
                        type="button"
                        onClick={() => saveCurrentAsTemplate(false)}
                        disabled={!sessionName.trim() || exercises.length === 0}
                        className="sm:w-56 py-6 bg-white border border-slate-200 text-slate-700 rounded-[2rem] font-black text-sm shadow-sm disabled:opacity-40 uppercase tracking-widest"
                      >
                        Save as template
                      </button>
                    )}
                    <button 
                      onClick={() => editingTemplateId ? saveCurrentAsTemplate(true) : handleLogWorkout()} 
                      disabled={!sessionName.trim() || exercises.length === 0}
                      className="flex-1 py-6 bg-indigo-600 text-white rounded-[2rem] font-black text-xl shadow-xl shadow-indigo-100 hover:bg-indigo-700 transition-all disabled:opacity-50 disabled:shadow-none uppercase tracking-widest"
                    >
                      {editingTemplateId ? 'Save template' : editingWorkoutId ? 'Update Operational Data' : 'Commit Training Protocol'}
                    </button>
                  </>
                )}
              </div>
              )}
            </div>
          </div>
        </div>
      )}

      {showLibraryManager && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-slate-900/80 backdrop-blur-md">
          <div className="bg-white rounded-[2rem] w-full max-w-lg p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-6">
              <div>
                <h2 className="text-xl font-black text-slate-800 uppercase">My Exercises</h2>
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Add / rename custom list</p>
              </div>
              <button onClick={() => setShowLibraryManager(false)} className="p-2 hover:bg-slate-100 rounded-full"><X className="w-5 h-5 text-slate-400" /></button>
            </div>

            <div className="space-y-3 mb-6 p-4 bg-slate-50 rounded-2xl border border-slate-100">
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">New custom exercise</p>
              <input
                className="w-full p-3 rounded-xl border border-slate-200 font-bold text-sm"
                placeholder="Name"
                value={newCustomForm.name}
                onChange={e => setNewCustomForm({ ...newCustomForm, name: e.target.value })}
              />
              <div className="grid grid-cols-3 gap-2">
                <select className="p-2 rounded-xl border text-xs font-bold" value={newCustomForm.type} onChange={e => setNewCustomForm({ ...newCustomForm, type: e.target.value as ExerciseType })}>
                  <option value="strength">Strength</option>
                  <option value="cardio">Cardio</option>
                  <option value="sport">Sport</option>
                </select>
                <input className="p-2 rounded-xl border text-xs font-bold" placeholder="Muscle" value={newCustomForm.muscleGroup} onChange={e => setNewCustomForm({ ...newCustomForm, muscleGroup: e.target.value })} />
                <select className="p-2 rounded-xl border text-xs font-bold" value={newCustomForm.equipmentType} onChange={e => setNewCustomForm({ ...newCustomForm, equipmentType: e.target.value as any })}>
                  <option value="Other">Other</option>
                  <option value="Machine">Machine</option>
                  <option value="Cable">Cable</option>
                  <option value="Free Weight">Free Weight</option>
                  <option value="Bodyweight">Bodyweight</option>
                </select>
              </div>
              <button onClick={addCustomFromManager} disabled={!newCustomForm.name.trim()} className="w-full py-3 bg-indigo-600 text-white rounded-xl font-black text-xs uppercase tracking-widest disabled:opacity-40">Save to list</button>
            </div>

            <div className="space-y-3">
              {customExercises.length === 0 && (
                <p className="text-center text-xs font-bold text-slate-300 py-8">No custom exercises yet. Add Hip Thrust, RDL, etc. here.</p>
              )}
              {customExercises.map(c => (
                <div key={c.id} className="flex items-center gap-2 p-3 border border-slate-100 rounded-xl">
                  <input
                    className="flex-1 p-2 rounded-lg bg-slate-50 border border-slate-100 font-bold text-sm"
                    value={renameDrafts[c.id] ?? c.name}
                    onChange={e => setRenameDrafts(prev => ({ ...prev, [c.id]: e.target.value }))}
                  />
                  <button
                    onClick={() => {
                      renameCustomExercise(c.id, renameDrafts[c.id] ?? c.name);
                      setRenameDrafts(prev => {
                        const n = { ...prev };
                        delete n[c.id];
                        return n;
                      });
                    }}
                    className="px-3 py-2 bg-indigo-50 text-indigo-600 rounded-lg text-[10px] font-black uppercase"
                  >
                    Rename
                  </button>
                  <button onClick={() => deleteCustomExercise(c.id)} className="p-2 text-rose-400 hover:bg-rose-50 rounded-lg">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};