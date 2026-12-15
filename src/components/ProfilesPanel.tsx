import React, { useRef, useState } from 'react';
import {
  Check,
  Download,
  Edit3,
  FolderPlus,
  RefreshCw,
  Share2,
  Trash2,
  Upload,
  UserCheck,
  X,
} from 'lucide-react';
import { SavedAppProfile } from '../types/workout';
import {
  ProfileSummaryMeta,
  buildProfileShareSummary,
  exportProfileAsFile,
  sanitizeProfileName,
} from '../utils/profileShare';

interface ProfilesPanelProps {
  savedProfiles: SavedAppProfile[];
  activeSavedProfileId?: string;
  currentProfileSummary: ProfileSummaryMeta;
  currentProgramTitle: string;
  onSaveNewProfile: (name: string) => void;
  onUpdateActiveProfile: (profileId: string) => void;
  onApplyProfile: (profile: SavedAppProfile) => void;
  onRenameProfile: (profileId: string, newName: string) => void;
  onDeleteProfile: (profileId: string) => void;
  onImportProfileFile: (file: File) => void;
  onShareProfile: (profileId?: string) => void;
  compact?: boolean;
}

export const ProfilesPanel: React.FC<ProfilesPanelProps> = ({
  savedProfiles,
  activeSavedProfileId,
  currentProfileSummary,
  currentProgramTitle,
  onSaveNewProfile,
  onUpdateActiveProfile,
  onApplyProfile,
  onRenameProfile,
  onDeleteProfile,
  onImportProfileFile,
  onShareProfile,
  compact = false,
}) => {
  const [newProfileName, setNewProfileName] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const activeSaved = savedProfiles.find((p) => p.id === activeSavedProfileId);

  const showTempStatus = (msg: string) => {
    setStatusMsg(msg);
    setTimeout(() => setStatusMsg(null), 3200);
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const chosenName = sanitizeProfileName(
      newProfileName.trim() || `${currentProgramTitle}`,
      'ახალი პროფილი'
    );
    onSaveNewProfile(chosenName);
    setNewProfileName('');
    showTempStatus(`პროფილი „${chosenName}“ შენახულია.`);
  };

  const handleConfirmRename = (profileId: string) => {
    const cleaned = sanitizeProfileName(editingName, '');
    if (!cleaned) return;
    onRenameProfile(profileId, cleaned);
    setEditingId(null);
    setEditingName('');
    showTempStatus(`სახელი შეიცვალა: „${cleaned}“`);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onImportProfileFile(file);
    }
    e.target.value = '';
  };

  const handleDownloadFile = async (prof: SavedAppProfile) => {
    const res = await exportProfileAsFile(prof);
    if (res.ok) {
      showTempStatus(
        res.location === 'Downloads'
          ? `შენახულია Downloads-ში: ${res.fileName}`
          : `ფაილი ჩამოიტვირთა: ${res.fileName}`
      );
    } else {
      showTempStatus(`⚠️ შენახვა ვერ მოხერხდა: ${res.error || 'შეცდომა'}`);
    }
  };

  return (
    <div className="space-y-4">
      <input
        ref={fileInputRef}
        type="file"
        accept=".json,.fitplan-profile.json,application/json"
        onChange={handleFileChange}
        className="hidden"
      />

      {/* Current Config & Save New Profile */}
      <div className="p-3.5 sm:p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700/80 space-y-3">
        <div className="flex items-start justify-between gap-2 flex-wrap">
          <div className="min-w-0">
            <div className="text-xs font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0 border border-white/40"
                style={{ backgroundColor: currentProfileSummary.themeHex }}
              />
              <span>
                {activeSaved
                  ? `აქტიური პროფილი: ${activeSaved.name}`
                  : 'მიმდინარე აპის კონფიგურაცია'}
              </span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
              {currentProfileSummary.themeName} · {currentProfileSummary.modeLabel} ·{' '}
              {currentProfileSummary.fontLabel} · {currentProgramTitle} (
              {currentProfileSummary.exercisesCount} ვარჯიში)
            </p>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => onShareProfile(activeSaved?.id)}
              className="min-h-[40px] px-3 rounded-xl bg-orange-600 hover:bg-orange-500 text-white text-xs font-bold flex items-center gap-1.5 transition-colors"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>გაზიარება</span>
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="min-h-[40px] px-3 rounded-xl bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 text-xs font-bold flex items-center gap-1.5 transition-colors"
              title="პროფილის ფაილის ატვირთვა (.fitplan-profile.json)"
            >
              <Upload className="w-3.5 h-3.5 text-orange-500" />
              <span>ატვირთვა</span>
            </button>
          </div>
        </div>

        <form onSubmit={handleCreateSubmit} className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={newProfileName}
            onChange={(e) => setNewProfileName(e.target.value)}
            placeholder="ახალი პროფილის სახელი (მაგ: ზამთრის მასა)"
            maxLength={100}
            className="flex-1 min-h-[44px] px-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm text-slate-900 dark:text-white outline-none focus:border-orange-500"
          />
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="submit"
              className="flex-1 sm:flex-none min-h-[44px] px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
            >
              <FolderPlus className="w-4 h-4 shrink-0" />
              <span>ახლად შენახვა</span>
            </button>
            {activeSaved && (
              <button
                type="button"
                onClick={() => {
                  onUpdateActiveProfile(activeSaved.id);
                  showTempStatus(`„${activeSaved.name}“ განახლდა მიმდინარე პარამეტრებით.`);
                }}
                className="min-h-[44px] px-3 rounded-xl bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 dark:hover:bg-slate-600 text-slate-800 dark:text-white text-xs font-bold flex items-center gap-1.5 transition-colors"
                title="მიმდინარე პარამეტრებისა და ვარჯიშების გადაწერა აქტიურ პროფილში"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span className={compact ? 'hidden sm:inline' : ''}>განახლება</span>
              </button>
            )}
          </div>
        </form>

        {statusMsg && (
          <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-500/10 border border-emerald-500/25 rounded-xl px-3 py-2 flex items-center gap-2">
            <Check className="w-4 h-4 shrink-0" />
            <span>{statusMsg}</span>
          </div>
        )}
      </div>

      {/* Saved Profiles List */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            ჩემი შენახული პროფილები ({savedProfiles.length})
          </h4>
        </div>

        {savedProfiles.length === 0 ? (
          <div className="p-4 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 text-center text-xs text-slate-500 dark:text-slate-400">
            შენახული პროფილები ჯერ არ არის. შეინახეთ მიმდინარე პარამეტრები და ვარჯიშები ზემოთ, ან ატვირთეთ ფაილიდან.
          </div>
        ) : (
          <div className="space-y-2.5">
            {savedProfiles.map((prof) => {
              const isActive = prof.id === activeSavedProfileId;
              const isEditing = editingId === prof.id;
              const meta = buildProfileShareSummary(prof);

              return (
                <div
                  key={prof.id}
                  className={`p-3.5 rounded-2xl border transition-colors space-y-2.5 ${
                    isActive
                      ? 'bg-orange-500/8 border-orange-500/45'
                      : 'bg-white dark:bg-slate-900/70 border-slate-200 dark:border-slate-800'
                  }`}
                >
                  {isEditing ? (
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={editingName}
                        onChange={(e) => setEditingName(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleConfirmRename(prof.id);
                          } else if (e.key === 'Escape') {
                            setEditingId(null);
                          }
                        }}
                        autoFocus
                        maxLength={100}
                        className="flex-1 min-h-[44px] px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-orange-500 text-xs sm:text-sm font-bold text-slate-900 dark:text-white outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => handleConfirmRename(prof.id)}
                        className="min-h-[44px] px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1"
                      >
                        <Check className="w-4 h-4" />
                        <span>შენახვა</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="min-h-[44px] px-3 rounded-xl bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold"
                        aria-label="გაუქმება"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span
                            className="w-3 h-3 rounded-full shrink-0 border border-white/30"
                            style={{ backgroundColor: meta.themeHex }}
                          />
                          <span className="text-sm font-extrabold text-slate-900 dark:text-white truncate">
                            {prof.name}
                          </span>
                          {isActive && (
                            <span className="text-[11px] font-bold text-orange-500">
                              · აქტიური
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                          {meta.themeName} · {meta.modeLabel} · {meta.fontLabel} ·{' '}
                          {prof.activeProgramTitle} ({meta.trainingDaysCount} დღე ·{' '}
                          {meta.exercisesCount} ვარჯიში)
                          {meta.customProgramsCount > 0
                            ? ` · +${meta.customProgramsCount} სპლიტი`
                            : ''}
                        </p>
                      </div>
                    </div>
                  )}

                  {!isEditing && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          onApplyProfile(prof);
                          showTempStatus(`პარამეტრები და ვარჯიშები დაყენდა: „${prof.name}“`);
                        }}
                        className={`min-h-[40px] px-3 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors ${
                          isActive
                            ? 'bg-orange-500/15 text-orange-600 dark:text-orange-300 border border-orange-500/35 hover:bg-orange-500/25'
                            : 'bg-orange-600 hover:bg-orange-500 text-white'
                        }`}
                      >
                        <UserCheck className="w-3.5 h-3.5" />
                        <span>{isActive ? 'ხელახლა დაყენება' : 'არჩევა და დაყენება'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(prof.id);
                          setEditingName(prof.name);
                          setConfirmDeleteId(null);
                        }}
                        className="min-h-[40px] px-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center gap-1 transition-colors"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>გადარქმა</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => void handleDownloadFile(prof)}
                        className="min-h-[40px] px-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center gap-1 transition-colors"
                        title="ჩამოტვირთვა .fitplan-profile.json ფაილად"
                      >
                        <Download className="w-3.5 h-3.5 text-orange-500" />
                        <span>ფაილის ჩამოტვირთვა</span>
                      </button>

                      {confirmDeleteId === prof.id ? (
                        <div className="flex items-center gap-1 ml-auto">
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteProfile(prof.id);
                              setConfirmDeleteId(null);
                            }}
                            className="min-h-[40px] px-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold"
                          >
                            დადასტურება
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="min-h-[40px] px-2.5 rounded-xl bg-slate-200 dark:bg-slate-700 text-xs font-bold"
                          >
                            არა
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(prof.id)}
                          className="min-h-[40px] px-2.5 rounded-xl text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 ml-auto transition-colors"
                          title="პროფილის წაშლა"
                          aria-label={`წაშლა: ${prof.name}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
