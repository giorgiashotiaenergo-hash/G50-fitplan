import React from 'react';
import { User, X } from 'lucide-react';
import { User as FirebaseUser } from 'firebase/auth';
import { SavedAppProfile } from '../types/workout';
import { SharedAppProfile } from '../utils/firebaseProfiles';
import { ProfileSummaryMeta } from '../utils/profileShare';
import { ProfilesPanel } from './ProfilesPanel';

interface ProfilesModalProps {
  isOpen: boolean;
  onClose: () => void;
  savedProfiles: SavedAppProfile[];
  activeSavedProfileId?: string;
  incomingSharedProfiles?: SharedAppProfile[];
  authUser?: FirebaseUser | null;
  currentProfileSummary: ProfileSummaryMeta;
  currentProgramTitle: string;
  onSaveNewProfile: (name: string) => void;
  onUpdateActiveProfile: (profileId: string) => void;
  onApplyProfile: (profile: SavedAppProfile) => void;
  onRenameProfile: (profileId: string, newName: string) => void;
  onDeleteProfile: (profileId: string) => void;
  onSelectIncomingProfile: (shared: SharedAppProfile) => void;
  onImportProfileFile: (file: File) => void;
  onShareProfile: (profileId?: string) => void;
  onSignIn?: () => Promise<void>;
}

export const ProfilesModal: React.FC<ProfilesModalProps> = ({
  isOpen,
  onClose,
  ...panelProps
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-md animate-in fade-in">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl w-full max-w-2xl max-h-[92vh] shadow-2xl flex flex-col overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-orange-500/15 text-orange-500 flex items-center justify-center shrink-0">
              <User className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white truncate">
                პროფილები და პარამეტრების გადართვა
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                აირჩიეთ პროფილი პარამეტრებისა და ვარჯიშების დასაყენებლად, გადაარქვით ან გააზიარეთ
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center justify-center text-slate-500 shrink-0"
            aria-label="დახურვა"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 sm:p-5 overflow-y-auto">
          <ProfilesPanel
            {...panelProps}
            onApplyProfile={(profile) => {
              panelProps.onApplyProfile(profile);
              onClose();
            }}
            onShareProfile={(profileId) => {
              onClose();
              panelProps.onShareProfile(profileId);
            }}
            onSelectIncomingProfile={(shared) => {
              onClose();
              panelProps.onSelectIncomingProfile(shared);
            }}
          />
        </div>
      </div>
    </div>
  );
};
