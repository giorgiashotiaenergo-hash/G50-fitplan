import React, { useState, useEffect, useRef } from 'react';
import { Exercise, ExerciseVideoSource } from '../types/workout';
import {
  X,
  ExternalLink,
  Play,
  CheckCircle2,
  ShieldAlert,
  Wind,
  Sparkles,
  Smartphone,
  Monitor,
  Volume2,
  RotateCcw,
  Upload,
  Link as LinkIcon,
  Star,
  Trash2,
  Edit2,
  FileVideo,
  Plus,
  Check,
  Maximize2,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { getExerciseVideoId, extractYoutubeId } from '../data/exerciseVideos';
import { saveLocalVideo, getLocalVideoBlob, deleteLocalVideo } from '../utils/videoStorage';
import { sound } from '../utils/audio';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';
import { useBackHandler } from '../utils/backNavigation';

interface VideoModalProps {
  exercise: Exercise | null;
  isOpen: boolean;
  onClose: () => void;
  onUpdateExerciseVideos?: (
    exerciseId: string,
    updatedVideos: ExerciseVideoSource[],
    activeVideoUrl?: string
  ) => void;
  hasPrevExercise?: boolean;
  hasNextExercise?: boolean;
  onPrevExercise?: () => void;
  onNextExercise?: () => void;
  exerciseCounterLabel?: string;
}

export const VideoModal: React.FC<VideoModalProps> = ({
  exercise,
  isOpen,
  onClose,
  onUpdateExerciseVideos,
  hasPrevExercise = false,
  hasNextExercise = false,
  onPrevExercise,
  onNextExercise,
  exerciseCounterLabel,
}) => {
  const [videoFormat, setVideoFormat] = useState<'reel' | 'landscape'>('reel');
  const [videoFit, setVideoFit] = useState<'contain' | 'cover'>('contain');
  const [activeTab, setActiveTab] = useState<'player' | 'manager' | 'technique'>('player');

  // Video library state
  const [videos, setVideos] = useState<ExerciseVideoSource[]>([]);
  const [activeVideo, setActiveVideo] = useState<ExerciseVideoSource | null>(null);

  // Local object URL for uploaded video blob playback
  const [localBlobUrl, setLocalBlobUrl] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);

  // Link addition / editing state
  const [isAddingUrl, setIsAddingUrl] = useState(false);
  const [newUrlTitle, setNewUrlTitle] = useState('');
  const [newUrlValue, setNewUrlValue] = useState('');
  const [editingVideoId, setEditingVideoId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editUrl, setEditUrl] = useState('');
  const [pendingDeleteVideo, setPendingDeleteVideo] = useState<{ id: string; title: string } | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const touchStartRef = useRef<{ x: number; y: number; ignored: boolean } | null>(null);

  const handleSwipeTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if ((!onPrevExercise && !onNextExercise) || e.touches.length !== 1) return;
    const targetEl = e.target as HTMLElement | null;
    const isInteractive = Boolean(
      targetEl?.closest('input, textarea, select, video, iframe, [data-no-swipe="true"]')
    );
    touchStartRef.current = {
      x: e.touches[0].clientX,
      y: e.touches[0].clientY,
      ignored: isInteractive || Boolean(editingVideoId) || isAddingUrl,
    };
  };

  const handleSwipeTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    if (!start || start.ignored || e.changedTouches.length === 0) return;
    const dx = e.changedTouches[0].clientX - start.x;
    const dy = e.changedTouches[0].clientY - start.y;
    if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.4 || Math.abs(dy) > 95) {
      return;
    }
    if (dx < 0 && hasNextExercise && onNextExercise) {
      sound.playTick();
      onNextExercise();
    } else if (dx > 0 && hasPrevExercise && onPrevExercise) {
      sound.playTick();
      onPrevExercise();
    }
  };

  // Initialize videos whenever modal opens or exercise changes
  useEffect(() => {
    if (!exercise) return;

    let initialVideos: ExerciseVideoSource[] = [];

    if (exercise.videos && exercise.videos.length > 0) {
      initialVideos = [...exercise.videos];
    } else {
      // Create defaults from existing exercise properties
      if (exercise.videoUrl) {
        initialVideos.push({
          id: `vid_preset_tiktok_${Date.now()}`,
          title: 'TikTok Reel (ორიგინალი)',
          type: 'preset',
          url: exercise.videoUrl,
          isPrimary: true,
          createdAt: Date.now(),
        });
      }

      const defaultYtId = getExerciseVideoId(exercise.name, exercise.youtubeVideoId, exercise.videoUrl);
      initialVideos.push({
        id: `vid_preset_yt_${Date.now() + 1}`,
        title: 'YouTube Shorts Reel გაიდი',
        type: 'preset',
        url: `https://www.youtube.com/watch?v=${defaultYtId}`,
        isPrimary: !exercise.videoUrl,
        createdAt: Date.now() + 1,
      });
    }

    // Completely remove any ExRx traces from videos
    initialVideos = initialVideos.filter(
      (v) =>
        !v.title?.toLowerCase().includes('exrx') &&
        !v.url?.toLowerCase().includes('exrx.net')
    );

    // Enforce rule: uploaded video or local:// video must ALWAYS be recognized as the main/primary video!
    if (exercise.videoUrl && exercise.videoUrl.startsWith('local://')) {
      const localKey = exercise.videoUrl.replace('local://', '');
      const existingLocal = initialVideos.find((v) => v.storageKey === localKey || v.url === exercise.videoUrl);
      if (!existingLocal) {
        initialVideos.unshift({
          id: `vid_local_${Date.now()}`,
          title: '📁 შიდა მეხსიერების ვიდეო',
          type: 'local_upload',
          storageKey: localKey,
          url: exercise.videoUrl,
          isPrimary: true,
          createdAt: Date.now(),
        });
      }
    }

    const uploadedVideo = initialVideos.find((v) => v.type === 'local_upload' || v.url?.startsWith('local://'));
    if (uploadedVideo) {
      initialVideos = initialVideos.map((v) => ({
        ...v,
        isPrimary: v.id === uploadedVideo.id,
      }));
    }

    setVideos(initialVideos);

    const primary = uploadedVideo || initialVideos.find((v) => v.isPrimary) || initialVideos[0] || null;
    setActiveVideo(primary);
  }, [exercise, isOpen]);

  // Load blob when active video is a local upload or local:// URL
  useEffect(() => {
    let currentObjectUrl: string | null = null;

    async function loadBlob() {
      const storageKey =
        activeVideo?.storageKey ||
        (activeVideo?.url?.startsWith('local://') ? activeVideo.url.replace('local://', '') : undefined) ||
        (exercise?.videoUrl?.startsWith('local://') ? exercise.videoUrl.replace('local://', '') : undefined);

      if (storageKey) {
        const blob = await getLocalVideoBlob(storageKey);
        if (blob) {
          currentObjectUrl = URL.createObjectURL(blob);
          setLocalBlobUrl(currentObjectUrl);
          return;
        }
      }
      setLocalBlobUrl(null);
    }

    loadBlob();

    return () => {
      if (currentObjectUrl) {
        URL.revokeObjectURL(currentObjectUrl);
      }
    };
  }, [activeVideo, exercise]);

  useBackHandler(Boolean(isOpen && exercise), () => {
    if (pendingDeleteVideo) {
      setPendingDeleteVideo(null);
      return true;
    }
    onClose();
    return true;
  });

  if (!isOpen || !exercise) return null;

  // Sync back to parent & storage
  const commitVideos = (updatedList: ExerciseVideoSource[]) => {
    // If there is an uploaded video, always prioritize it as primary
    const uploaded = updatedList.find((v) => v.type === 'local_upload');
    let normalized = updatedList;
    if (uploaded && !updatedList.some((v) => v.type === 'local_upload' && v.isPrimary)) {
      normalized = updatedList.map((v) => ({
        ...v,
        isPrimary: v.id === uploaded.id,
      }));
    }

    setVideos(normalized);
    const primary = normalized.find((v) => v.isPrimary) || normalized[0] || null;
    setActiveVideo(primary);

    if (onUpdateExerciseVideos) {
      const activeUrl = primary?.url || (primary?.type === 'local_upload' ? `local://${primary.storageKey}` : '');
      onUpdateExerciseVideos(exercise.id, normalized, activeUrl);
    }
  };

  // Upload video from local device storage / camera
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    try {
      const storageKey = `vid_upload_${exercise.id}_${Date.now()}`;
      const defaultName = file.name.replace(/\.[^/.]+$/, '') || 'ატვირთული ვიდეო';

      await saveLocalVideo(storageKey, file, defaultName);

      const newSource: ExerciseVideoSource = {
        id: `src_${Date.now()}`,
        title: `📱 ${defaultName}`,
        type: 'local_upload',
        storageKey,
        isPrimary: true, // Automatically set newly uploaded video as primary/default!
        createdAt: Date.now(),
      };

      // Set all others to non-primary
      const updatedList = [
        newSource,
        ...videos.map((v) => ({ ...v, isPrimary: false })),
      ];

      commitVideos(updatedList);
      sound.playCompleteChord();
      setActiveTab('player');
    } catch (err) {
      console.error('Video upload error:', err);
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  // Set any video as primary / default
  const handleSetPrimary = (videoId: string) => {
    const updated = videos.map((v) => ({
      ...v,
      isPrimary: v.id === videoId,
    }));
    commitVideos(updated);
    sound.playTick();
  };

  // Delete a video
  const handleDeleteVideo = async (videoId: string) => {
    const target = videos.find((v) => v.id === videoId);
    if (!target) return;

    if (target.storageKey) {
      await deleteLocalVideo(target.storageKey);
    }

    const filtered = videos.filter((v) => v.id !== videoId);

    // If we deleted the primary, make the first remaining primary
    if (target.isPrimary && filtered.length > 0) {
      filtered[0].isPrimary = true;
    }

    commitVideos(filtered);
    sound.playTick();
  };

  // Save new URL video
  const handleAddUrlVideo = () => {
    if (!newUrlValue.trim()) return;

    const newSource: ExerciseVideoSource = {
      id: `src_url_${Date.now()}`,
      title: newUrlTitle.trim() || 'ახალი ვიდეო ბმული',
      type: 'url',
      url: newUrlValue.trim(),
      isPrimary: true, // Make primary
      createdAt: Date.now(),
    };

    const updated = [
      newSource,
      ...videos.map((v) => ({ ...v, isPrimary: false })),
    ];

    commitVideos(updated);
    setNewUrlTitle('');
    setNewUrlValue('');
    setIsAddingUrl(false);
    sound.playCompleteChord();
    setActiveTab('player');
  };

  // Save edited video
  const handleSaveEdit = (videoId: string) => {
    const updated = videos.map((v) => {
      if (v.id === videoId) {
        return {
          ...v,
          title: editTitle.trim() || v.title,
          url: editUrl.trim() || v.url,
        };
      }
      return v;
    });

    commitVideos(updated);
    setEditingVideoId(null);
    sound.playTick();
  };

  // Determine video playback strategy for active video
  const activeUrl = activeVideo?.url || exercise.videoUrl || '';

  // 1. Check Google Drive file/folder ID
  const driveFileIdMatch = activeUrl.match(/(?:file\/d\/|open\?id=|uc\?id=|folders\/|id=)([a-zA-Z0-9_-]{25,45})/);
  const driveId = driveFileIdMatch ? driveFileIdMatch[1] : null;
  const isDriveUrl = Boolean(activeUrl.includes('drive.google.com') || driveId);
  const driveDirectStreamUrl = driveId ? `https://drive.google.com/uc?export=download&id=${driveId}` : null;
  const driveEmbedUrl = driveId ? `https://drive.google.com/file/d/${driveId}/preview` : null;
  const driveWebUrl = driveId ? `https://drive.google.com/file/d/${driveId}/view` : null;

  // 2. Check local uploaded blob or direct mp4/mov file or Drive direct stream
  const isDirectFileUrl =
    activeUrl &&
    (activeUrl.startsWith('/') ||
      /\.(mp4|mov|webm|m4v)(\?.*)?$/i.test(activeUrl));

  const directSrc = localBlobUrl || driveDirectStreamUrl || (isDirectFileUrl ? activeUrl : null);

  // 3. YouTube ID & embed URL
  const activeYtId = extractYoutubeId(activeUrl) || getExerciseVideoId(exercise.name, exercise.youtubeVideoId, activeUrl);
  const youtubeEmbedUrl = `https://www.youtube-nocookie.com/embed/${activeYtId}?autoplay=1&mute=1&loop=1&playlist=${activeYtId}&controls=1&modestbranding=1&rel=0&playsinline=1`;
  const youtubeWatchUrl = `https://www.youtube.com/watch?v=${activeYtId}`;

  // Final resolved iframe src to load
  const resolvedIframeSrc = driveEmbedUrl || (activeUrl && !activeUrl.includes('youtube.com') && !activeUrl.includes('youtu.be') ? activeUrl : youtubeEmbedUrl);

  const defaultBreathing =
    exercise.breathingCue ||
    (exercise.isTimed
      ? 'შეინარჩუნეთ თანაბარი, ღრმა და უწყვეტი სუნთქვა ცხვირით.'
      : 'დაშვებისას (ექსცენტრულ ფაზაში) შეისუნთქეთ ცხვირით, სიმძიმის აწევისას (კონცენტრულ ფაზაში) ამოისუნთქეთ პირით.');

  const defaultMistakes = exercise.mistakesToAvoid || [
    'სხეულის ინერციით რწევა და ზედმეტი წონის აღება (ეგო-ლიფტინგი)',
    'მოძრაობის არასრული ამპლიტუდა',
    'სუნთქვის შეკავება დატვირთვის დროს',
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-black/85 backdrop-blur-md animate-in fade-in">
      {/* Hidden file input for device storage upload */}
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileUpload}
        accept="video/*"
        className="hidden"
      />

      <div
        onTouchStart={handleSwipeTouchStart}
        onTouchEnd={handleSwipeTouchEnd}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl w-full max-w-lg max-h-[94vh] shadow-2xl flex flex-col overflow-hidden relative touch-pan-y"
      >
        {/* Header */}
        <div className="p-3.5 sm:p-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between shrink-0 bg-slate-50/70 dark:bg-slate-900/70">
          <div className="min-w-0 flex-1 pr-2">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-orange-100 dark:bg-orange-950/60 text-orange-600 dark:text-orange-400 flex items-center gap-1">
                <Smartphone className="w-3 h-3" /> Reels გაიდი
              </span>
              <span className="text-xs text-slate-500 font-medium truncate">{exercise.muscleGroup}</span>
            </div>
            <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white mt-0.5 truncate">
              {exercise.name}
            </h3>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {/* Format toggle: Reel (9:16) vs Landscape (16:9) */}
            <div className="flex items-center bg-slate-200/80 dark:bg-slate-800 p-0.5 rounded-lg text-xs font-semibold">
              <button
                type="button"
                onClick={() => setVideoFormat('reel')}
                className={`p-1.5 sm:px-2 sm:py-1 rounded-md flex items-center gap-1 transition-colors ${
                  videoFormat === 'reel'
                    ? 'bg-orange-500 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
                title="ვერტიკალური Reels (9:16)"
              >
                <Smartphone className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Reels</span>
              </button>
              <button
                type="button"
                onClick={() => setVideoFormat('landscape')}
                className={`p-1.5 sm:px-2 sm:py-1 rounded-md flex items-center gap-1 transition-colors ${
                  videoFormat === 'landscape'
                    ? 'bg-orange-500 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
                title="ჰორიზონტალური (16:9)"
              >
                <Monitor className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">16:9</span>
              </button>
            </div>

            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors ml-1"
              aria-label="დახურვა"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Tab Switcher */}
        <div className="flex border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 px-3 pt-2 gap-2 shrink-0 text-xs font-bold">
          <button
            type="button"
            onClick={() => setActiveTab('player')}
            className={`pb-2.5 px-3 border-b-2 flex items-center gap-1.5 transition-colors ${
              activeTab === 'player'
                ? 'border-orange-500 text-orange-600 dark:text-orange-400'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            <span>ვიდეოს ნახვა</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('manager')}
            className={`pb-2.5 px-3 border-b-2 flex items-center gap-1.5 transition-colors ${
              activeTab === 'manager'
                ? 'border-orange-500 text-orange-600 dark:text-orange-400'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <FileVideo className="w-3.5 h-3.5" />
            <span>ყველა ვიდეო ({videos.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('technique')}
            className={`pb-2.5 px-3 border-b-2 flex items-center gap-1.5 transition-colors ${
              activeTab === 'technique'
                ? 'border-orange-500 text-orange-600 dark:text-orange-400'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>ტექნიკის წესები</span>
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-3.5 sm:p-5 space-y-4">
          {/* TAB 1: PLAYER */}
          {activeTab === 'player' && (
            <div className="space-y-4">
              {/* Active Video Header Info */}
              <div className="flex items-center justify-between text-xs px-1">
                <span className="font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5 truncate mr-2">
                  <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500 shrink-0" />
                  <span className="truncate">
                    {activeVideo?.title
                      ? `ინსტრუქცია: ${activeVideo.title}`
                      : `ინსტრუქცია: ${exercise.name}`}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => setActiveTab('manager')}
                  className="text-orange-500 hover:underline font-semibold shrink-0"
                >
                  ლინკის განახლება / მართვა
                </button>
              </div>

              {/* Video Player Container (Reel 9:16 or Landscape) */}
              <div className="flex flex-col items-center justify-center">
                <div
                  className={`relative overflow-hidden bg-black shadow-2xl transition-all duration-300 w-full ${
                    activeVideo?.type === 'local_upload'
                      ? 'w-full max-w-sm sm:max-w-md h-[55vh] max-h-[500px] rounded-3xl border-2 border-emerald-500/40 ring-4 ring-emerald-500/10 flex items-center justify-center'
                      : videoFormat === 'reel'
                      ? 'max-w-[280px] xs:max-w-[310px] aspect-[9/16] max-h-[56vh] rounded-3xl border-2 border-slate-800 ring-4 ring-orange-500/10'
                      : 'aspect-video rounded-2xl border border-slate-800'
                  }`}
                >
                  {/* DIRECT VIDEO PLAYER (Local Uploads, Hosted Assets, MP4/MOV) */}
                  {directSrc ? (
                    <video
                      key={`${directSrc}_${videoFit}`}
                      src={directSrc}
                      autoPlay
                      loop
                      muted
                      playsInline
                      controls
                      className={`w-full h-full bg-black ${
                        videoFit === 'cover' ? 'object-cover' : 'object-contain'
                      }`}
                    />
                  ) : (
                    /* EMBEDDED IFRAME PLAYER (Google Drive, YouTube, Custom URLs) */
                    <iframe
                      key={resolvedIframeSrc}
                      src={resolvedIframeSrc}
                      title={`${exercise.name} video tutorial`}
                      className="w-full h-full border-0 bg-black"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                      allowFullScreen
                    />
                  )}

                  {/* Floating Badge */}
                  <div className="absolute top-2.5 left-2.5 pointer-events-none z-10">
                    <span className="px-2.5 py-0.5 rounded-full bg-black/70 backdrop-blur-md text-[10px] text-white font-bold flex items-center gap-1 border border-white/10">
                      <RotateCcw className="w-2.5 h-2.5 text-orange-400 animate-spin" style={{ animationDuration: '6s' }} />
                      <span>{isDriveUrl ? '📁 Google Drive ინსტრუქცია' : '📹 ინსტრუქცია'}</span>
                    </span>
                  </div>
                </div>

                {/* Fit Mode Toggle for Uploaded Video (Full uncropped vs Cover) */}
                {activeVideo?.type === 'local_upload' && (
                  <div className="flex items-center gap-1.5 mt-2.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 text-[11px] font-bold">
                    <button
                      type="button"
                      onClick={() => setVideoFit('contain')}
                      className={`px-3 py-1 rounded-lg transition-all flex items-center gap-1.5 ${
                        videoFit === 'contain'
                          ? 'bg-emerald-600 text-white shadow-sm'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                      title="სრული ვიდეოს ჩვენება ჩამოჭრილი გვერდების გარეშე"
                    >
                      <Maximize2 className="w-3.5 h-3.5" />
                      <span>სრული ვიდეო (გვერდები არ ჩამოიჭრება)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setVideoFit('cover')}
                      className={`px-2.5 py-1 rounded-lg transition-all flex items-center gap-1 ${
                        videoFit === 'cover'
                          ? 'bg-slate-700 text-white shadow-sm'
                          : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                      }`}
                      title="ჩარჩოში გაჭიმვა (შესაძლოა ჩამოიჭრას)"
                    >
                      <span>ჩარჩოში მორგება</span>
                    </button>
                  </div>
                )}

                {/* Hint & Audio Tip */}
                <div className="flex items-center justify-between w-full max-w-[360px] mt-2 text-[11px] text-slate-500 dark:text-slate-400 px-1">
                  <span className="flex items-center gap-1">
                    <Volume2 className="w-3 h-3 text-orange-500" />
                    <span>ხმისთვის დააჭირეთ ვიდეოს</span>
                  </span>
                  <span className="font-mono text-orange-600 dark:text-orange-400 font-bold">
                    {exercise.setsReps}
                  </span>
                </div>
              </div>

              {/* Direct Actions: Upload from storage or Add URL */}
              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isUploading}
                  className="py-2.5 px-3 rounded-xl bg-gradient-to-r from-orange-600 to-amber-600 hover:from-orange-500 hover:to-amber-500 text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-md shadow-orange-600/20 active:scale-95 transition-all"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>{isUploading ? 'იტვირთება...' : 'ვიდეოს ატვირთვა'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('manager');
                    setIsAddingUrl(true);
                  }}
                  className="py-2.5 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 font-bold text-xs flex items-center justify-center gap-1.5 border border-slate-200 dark:border-slate-700 transition-colors"
                >
                  <LinkIcon className="w-3.5 h-3.5 text-orange-500" />
                  <span>ლინკის დამატება</span>
                </button>
              </div>

              {/* External open links if available */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {driveWebUrl && (
                  <a
                    href={driveWebUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full min-h-[44px] py-2 px-3 rounded-xl bg-blue-600/10 hover:bg-blue-600/20 border border-blue-500/30 text-blue-600 dark:text-blue-400 font-bold text-xs flex items-center justify-center gap-1.5"
                  >
                    <ExternalLink className="w-3.5 h-3.5 text-blue-500" />
                    <span>Google Drive-ზე გახსნა</span>
                  </a>
                )}

                {activeVideo?.url && activeVideo.url.includes('tiktok.com') && (
                  <a
                    href={activeVideo.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full min-h-[44px] py-2 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-white font-bold text-xs flex items-center justify-center gap-1.5"
                  >
                    <Play className="w-3.5 h-3.5 fill-current text-orange-500" />
                    <span>TikTok-ზე გახსნა</span>
                    <ExternalLink className="w-3 h-3 text-slate-400" />
                  </a>
                )}

                <a
                  href={youtubeWatchUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full min-h-[44px] py-2 px-3 rounded-xl bg-red-600/10 hover:bg-red-600/20 border border-red-500/30 text-red-600 dark:text-red-400 font-bold text-xs flex items-center justify-center gap-1.5"
                >
                  <Smartphone className="w-3.5 h-3.5" />
                  <span>YouTube Shorts</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>
          )}

          {/* TAB 2: VIDEO MANAGER (ყველა ვიდეო, მთავრად დაყენება, წაშლა, რედაქტირება) */}
          {activeTab === 'manager' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                    ვიდეოების ბიბლიოთეკა
                  </h4>
                  <p className="text-[11px] text-slate-500">
                    ატვირთეთ ტელეფონიდან ან ჩასვით ბმული. ნებისმიერი ვიდეო შეგიძლიათ დააყენოთ მთავრად.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-3 py-1.5 rounded-xl bg-orange-600 hover:bg-orange-500 text-white font-bold text-xs flex items-center gap-1 shadow-sm shrink-0"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>ატვირთვა</span>
                </button>
              </div>

              {/* Add URL Form Drawer */}
              {isAddingUrl ? (
                <div className="p-3.5 rounded-2xl bg-orange-50/50 dark:bg-orange-950/20 border border-orange-500/20 space-y-2.5">
                  <div className="flex items-center justify-between text-xs font-bold text-slate-800 dark:text-slate-200">
                    <span className="flex items-center gap-1.5">
                      <LinkIcon className="w-3.5 h-3.5 text-orange-500" />
                      <span>ახალი ვიდეო ბმულის დამატება</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setIsAddingUrl(false)}
                      className="text-slate-400 hover:text-slate-600"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <input
                    type="text"
                    value={newUrlTitle}
                    onChange={(e) => setNewUrlTitle(e.target.value)}
                    placeholder="ვიდეოს სახელი (მაგ. ჩემი TikTok გაიდი)..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs outline-none focus:ring-1 focus:ring-orange-500"
                  />

                  <input
                    type="url"
                    value={newUrlValue}
                    onChange={(e) => setNewUrlValue(e.target.value)}
                    placeholder="ჩასვით ვიდეოს ლინკი (TikTok, YouTube Shorts, MP4)..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs outline-none focus:ring-1 focus:ring-orange-500"
                  />

                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setIsAddingUrl(false)}
                      className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold"
                    >
                      გაუქმება
                    </button>
                    <button
                      type="button"
                      onClick={handleAddUrlVideo}
                      className="px-4 py-1.5 rounded-xl bg-orange-600 hover:bg-orange-500 text-white font-bold text-xs shadow-sm"
                    >
                      დამატება & მთავრად დაყენება
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setIsAddingUrl(true)}
                  className="w-full py-2.5 px-3 rounded-2xl border-2 border-dashed border-slate-200 dark:border-slate-800 hover:border-orange-500 text-slate-600 dark:text-slate-400 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
                >
                  <Plus className="w-4 h-4 text-orange-500" />
                  <span>+ ახალი ლინკის დამატება (TikTok / YouTube / Shorts)</span>
                </button>
              )}

              {/* Videos List */}
              <div className="space-y-2.5">
                {videos.map((vid) => {
                  const isPrimary = vid.isPrimary;
                  const isEditing = editingVideoId === vid.id;

                  return (
                    <div
                      key={vid.id}
                      className={`p-3.5 rounded-2xl border transition-all ${
                        isPrimary
                          ? 'bg-orange-50/40 dark:bg-orange-950/20 border-orange-500/40 shadow-sm'
                          : 'bg-slate-50/80 dark:bg-slate-800/40 border-slate-200 dark:border-slate-800'
                      }`}
                    >
                      {isEditing ? (
                        <div className="space-y-2">
                          <input
                            type="text"
                            value={editTitle}
                            onChange={(e) => setEditTitle(e.target.value)}
                            placeholder="ვიდეოს სახელი"
                            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                          />
                          {vid.type !== 'local_upload' && (
                            <input
                              type="url"
                              value={editUrl}
                              onChange={(e) => setEditUrl(e.target.value)}
                              placeholder="ვიდეოს ლინკი"
                              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                            />
                          )}
                          <div className="flex justify-end gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => setEditingVideoId(null)}
                              className="px-2.5 py-1 text-xs rounded-lg border border-slate-200 dark:border-slate-700"
                            >
                              გაუქმება
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSaveEdit(vid.id)}
                              className="px-3 py-1 text-xs rounded-lg bg-orange-600 text-white font-bold"
                            >
                              შენახვა
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center justify-between gap-3">
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                                {vid.title}
                              </span>
                              {isPrimary && (
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-600 dark:text-amber-400 border border-amber-500/30 flex items-center gap-1">
                                  <Star className="w-2.5 h-2.5 fill-current" />
                                  <span>მთავარი (დეფოლტი)</span>
                                </span>
                              )}
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300 font-medium">
                                {vid.type === 'local_upload' ? '📁 შიდა მეხსიერება' : '🌐 ბმული'}
                              </span>
                            </div>

                            {vid.url && (
                              <p className="text-[11px] text-slate-400 truncate mt-0.5 font-mono">
                                {vid.url}
                              </p>
                            )}
                          </div>

                          {/* Action Buttons: Set as Primary, Edit, Delete */}
                          <div className="flex items-center gap-1.5 shrink-0">
                            {!isPrimary && (
                              <button
                                type="button"
                                onClick={() => handleSetPrimary(vid.id)}
                                className="px-2.5 py-1 rounded-lg bg-slate-200 dark:bg-slate-700 hover:bg-orange-500 hover:text-white text-slate-700 dark:text-slate-300 text-xs font-bold transition-colors flex items-center gap-1"
                                title="მთავარ ვიდეოდ დაყენება"
                              >
                                <Star className="w-3 h-3" />
                                <span className="hidden sm:inline">მთავრად</span>
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => {
                                setEditingVideoId(vid.id);
                                setEditTitle(vid.title);
                                setEditUrl(vid.url || '');
                              }}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                              title="რედაქტირება"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>

                            {videos.length > 1 && (
                              <button
                                type="button"
                                onClick={() => setPendingDeleteVideo({ id: vid.id, title: vid.title })}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 transition-colors"
                                title="ვიდეოს წაშლა"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 3: TECHNIQUE INSTRUCTIONS */}
          {activeTab === 'technique' && (
            <div className="space-y-4">
              <div className="space-y-2.5">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                  <span>ტექნიკის ეტაპობრივი წესები</span>
                </h4>

                <div className="space-y-2 text-xs sm:text-sm">
                  {exercise.tips && exercise.tips.length > 0 ? (
                    exercise.tips.map((tip, idx) => (
                      <div
                        key={idx}
                        className="flex items-start gap-2.5 text-slate-700 dark:text-slate-300 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800"
                      >
                        <span className="w-5 h-5 rounded-full bg-orange-100 dark:bg-orange-950/60 text-orange-600 dark:text-orange-400 font-mono text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                          {idx + 1}
                        </span>
                        <span>{tip}</span>
                      </div>
                    ))
                  ) : (
                    <div className="space-y-1.5 text-slate-700 dark:text-slate-300">
                      <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800 flex items-start gap-2">
                        <span className="font-bold text-orange-500">1.</span>
                        <span>საწყისი პოზიცია: კორი დაჭიმული, მხრები უკან და დაბლა, მყარი საყრდენი.</span>
                      </div>
                      <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800 flex items-start gap-2">
                        <span className="font-bold text-orange-500">2.</span>
                        <span>შესრულება: სრული ამპლიტუდით, ინერციის გარეშე, კუნთის შეგრძნებით.</span>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Breathing Cue Box */}
              <div className="p-3 rounded-xl bg-sky-50 dark:bg-sky-950/30 border border-sky-100 dark:border-sky-900/40 space-y-1">
                <h4 className="text-xs font-bold text-sky-800 dark:text-sky-300 flex items-center gap-1.5">
                  <Wind className="w-3.5 h-3.5 text-sky-500" />
                  <span>სუნთქვის სწორი ტექნიკა:</span>
                </h4>
                <p className="text-xs text-sky-900 dark:text-sky-200 leading-relaxed">
                  {defaultBreathing}
                </p>
              </div>

              {/* Mistakes to Avoid Box */}
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-100 dark:border-rose-900/40 space-y-1.5">
                <h4 className="text-xs font-bold text-rose-800 dark:text-rose-300 flex items-center gap-1.5">
                  <ShieldAlert className="w-3.5 h-3.5 text-rose-500" />
                  <span>მთავარი შეცდომები, რასაც უნდა მოვერიდოთ:</span>
                </h4>
                <ul className="text-xs text-rose-900 dark:text-rose-200 space-y-1 pl-4 list-disc">
                  {defaultMistakes.map((m, i) => (
                    <li key={i}>{m}</li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-3 sm:p-3.5 bg-slate-50 dark:bg-slate-900/80 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 text-xs">
          {(onPrevExercise || onNextExercise) ? (
            <div className="flex items-center gap-1.5 min-w-0">
              <button
                type="button"
                onClick={onPrevExercise}
                disabled={!hasPrevExercise}
                className="w-8 h-8 rounded-lg bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 disabled:opacity-30 text-slate-800 dark:text-slate-200 flex items-center justify-center shrink-0 transition-colors"
                title="წინა ვარჯიში"
                aria-label="წინა ვარჯიში"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              {exerciseCounterLabel && (
                <span className="font-mono font-bold text-orange-600 dark:text-orange-400 px-1 shrink-0">
                  {exerciseCounterLabel}
                </span>
              )}
              <button
                type="button"
                onClick={onNextExercise}
                disabled={!hasNextExercise}
                className="w-8 h-8 rounded-lg bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 disabled:opacity-30 text-slate-800 dark:text-slate-200 flex items-center justify-center shrink-0 transition-colors"
                title="შემდეგი ვარჯიში"
                aria-label="შემდეგი ვარჯიში"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              <span className="text-slate-500 font-mono truncate ml-1">
                {exercise.setsReps}
              </span>
            </div>
          ) : (
            <span className="text-slate-500 font-mono truncate mr-2">
              {exercise.name} · {exercise.setsReps}
            </span>
          )}
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 font-semibold transition-colors shrink-0"
          >
            დახურვა
          </button>
        </div>
      </div>

      {/* Confirmation Modal Before Deleting Video */}
      <ConfirmDeleteModal
        isOpen={Boolean(pendingDeleteVideo)}
        title="ვიდეოს წაშლა"
        itemName={pendingDeleteVideo?.title}
        message="ნამდვილად გსურთ ამ ვიდეოს წაშლა ბიბლიოთეკიდან?"
        confirmText="დიახ, წაშლა"
        cancelText="გაუქმება"
        onConfirm={() => {
          if (pendingDeleteVideo) {
            handleDeleteVideo(pendingDeleteVideo.id);
            setPendingDeleteVideo(null);
          }
        }}
        onClose={() => setPendingDeleteVideo(null)}
      />
    </div>
  );
};
