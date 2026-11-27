import React, { useState } from 'react';
import { X, Smartphone, Download, Share2, PlusSquare, CheckCircle2, ArrowRight, ShieldCheck, Sparkles } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import zhoraAppLogo from '../assets/images/zhora_app_logo_1795603972888.jpg';

interface PWAInstallModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const PWAInstallModal: React.FC<PWAInstallModalProps> = ({ isOpen, onClose }) => {
  const { isInstallable, isInstalled, isIOS, isAndroid, install } = usePWAInstall();
  // Default to user's detected OS, or Android if unknown
  const [activeTab, setActiveTab] = useState<'android' | 'ios'>(isIOS ? 'ios' : 'android');
  const [isInstalling, setIsInstalling] = useState(false);

  if (!isOpen) return null;

  const handleInstallClick = async () => {
    setIsInstalling(true);
    const success = await install();
    setIsInstalling(false);
    if (success) {
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-md animate-in fade-in">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl w-full max-w-md shadow-2xl flex flex-col overflow-hidden relative">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between shrink-0 bg-slate-50/70 dark:bg-slate-900/70">
          <div className="flex items-center gap-3">
            <img
              src={zhoraAppLogo}
              alt="G50 fitplan — ჟორა"
              referrerPolicy="no-referrer"
              className="w-10 h-10 rounded-2xl object-cover border border-orange-500/45 shadow-md shadow-orange-600/30 shrink-0"
            />
            <div>
              <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white">
                აპლიკაციის დაყენება ეკრანზე
              </h3>
              <p className="text-xs text-slate-500">Android და iOS (iPhone / iPad)</p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            aria-label="დახურვა"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* OS Platform Tabs */}
        <div className="flex border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 p-2 gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('android')}
            className={`flex-1 py-2 rounded-xl font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-all ${
              activeTab === 'android'
                ? 'bg-white dark:bg-slate-800 text-orange-600 dark:text-orange-400 shadow-sm border border-slate-200/60 dark:border-slate-700'
                : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <span>🤖 Android</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('ios')}
            className={`flex-1 py-2 rounded-xl font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-all ${
              activeTab === 'ios'
                ? 'bg-white dark:bg-slate-800 text-orange-600 dark:text-orange-400 shadow-sm border border-slate-200/60 dark:border-slate-700'
                : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <span>🍏 iOS (iPhone)</span>
          </button>
        </div>

        {/* Content Body */}
        <div className="p-4 sm:p-6 space-y-4 max-h-[75vh] overflow-y-auto">
          {/* Status banner if already running installed */}
          {isInstalled && (
            <div className="p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
              <span>აპლიკაცია უკვე დაყენებულია თქვენს ეკრანზე და მუშაობს ავტონომიურ რეჟიმში!</span>
            </div>
          )}

          {activeTab === 'android' && (
            <div className="space-y-4">
              {/* Direct 1-tap install button if browser supports prompt */}
              {isInstallable && (
                <button
                  type="button"
                  onClick={handleInstallClick}
                  disabled={isInstalling}
                  className="w-full py-3.5 px-4 rounded-2xl bg-gradient-to-r from-orange-600 to-amber-600 hover:from-orange-500 hover:to-amber-500 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-lg shadow-orange-600/30 transition-transform active:scale-98"
                >
                  <Download className="w-4 h-4" />
                  <span>{isInstalling ? 'მიმდინარეობს დაყენება...' : 'ეკრანზე დაყენება (1 დაჭერით)'}</span>
                </button>
              )}

              <div className="space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Android-ზე დაყენების ნაბიჯები (Chrome / Samsung):
                </h4>

                <div className="space-y-2.5">
                  <div className="flex items-start gap-3 p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800 text-xs sm:text-sm text-slate-700 dark:text-slate-200">
                    <span className="w-6 h-6 rounded-full bg-orange-100 dark:bg-orange-950/60 text-orange-600 dark:text-orange-400 font-bold font-mono flex items-center justify-center shrink-0">
                      1
                    </span>
                    <div>
                      <span className="font-bold block">გახსენით Chrome-ში</span>
                      <span className="text-slate-500 text-xs">გახსენით აპლიკაციის ბმული Chrome ან Samsung Internet ბრაუზერში.</span>
                    </div>
                  </div>

                  <div className="flex items-start gap-3 p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800 text-xs sm:text-sm text-slate-700 dark:text-slate-200">
                    <span className="w-6 h-6 rounded-full bg-orange-100 dark:bg-orange-950/60 text-orange-600 dark:text-orange-400 font-bold font-mono flex items-center justify-center shrink-0">
                      2
                    </span>
                    <div>
                      <span className="font-bold block">დააჭირეთ მენიუს (⋮)</span>
                      <span className="text-slate-500 text-xs">ეკრანის ზედა მარჯვენა კუთხეში დააჭირეთ 3 წერტილს.</span>
                    </div>
                  </div>

                  <div className="flex items-start gap-3 p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800 text-xs sm:text-sm text-slate-700 dark:text-slate-200">
                    <span className="w-6 h-6 rounded-full bg-orange-100 dark:bg-orange-950/60 text-orange-600 dark:text-orange-400 font-bold font-mono flex items-center justify-center shrink-0">
                      3
                    </span>
                    <div>
                      <span className="font-bold block">«Install app» ან «Add to Home screen»</span>
                      <span className="text-slate-500 text-xs">აირჩიეთ <strong>«აპის ინსტალაცია»</strong> ან <strong>«მთავარ ეკრანზე დამატება»</strong>.</span>
                    </div>
                  </div>

                  <div className="flex items-start gap-3 p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800 text-xs sm:text-sm text-slate-700 dark:text-slate-200">
                    <span className="w-6 h-6 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 font-bold font-mono flex items-center justify-center shrink-0">
                      ✓
                    </span>
                    <div>
                      <span className="font-bold block text-emerald-600 dark:text-emerald-400">მზადაა!</span>
                      <span className="text-slate-500 text-xs">G50 fitplan გამოჩნდება თქვენს ტელეფონზე ჩვეულებრივი აპლიკაციის სახით სრული ეკრანით.</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'ios' && (
            <div className="space-y-4">
              <div className="p-3 rounded-2xl bg-orange-500/10 border border-orange-500/20 text-orange-900 dark:text-orange-200 text-xs flex items-start gap-2">
                <Sparkles className="w-4 h-4 text-orange-500 shrink-0 mt-0.5" />
                <span>
                  iPhone-ზე (iOS) აპლიკაციის დასაყენებლად გამოიყენეთ <strong>Safari</strong> ბრაუზერი (Apple-ის წესით ინსტალაცია ხდება Safari-დან).
                </span>
              </div>

              <div className="space-y-2.5">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  iPhone / iPad-ზე დაყენების ნაბიჯები:
                </h4>

                <div className="flex items-start gap-3 p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800 text-xs sm:text-sm text-slate-700 dark:text-slate-200">
                  <span className="w-6 h-6 rounded-full bg-orange-100 dark:bg-orange-950/60 text-orange-600 dark:text-orange-400 font-bold font-mono flex items-center justify-center shrink-0">
                    1
                  </span>
                  <div>
                    <span className="font-bold block">გახსენით Safari-ში</span>
                    <span className="text-slate-500 text-xs">დარწმუნდით, რომ ბმული გახსნილი გაქვთ Safari ბრაუზერში.</span>
                  </div>
                </div>

                <div className="flex items-start gap-3 p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800 text-xs sm:text-sm text-slate-700 dark:text-slate-200">
                  <div className="w-6 h-6 rounded-full bg-blue-100 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 font-bold flex items-center justify-center shrink-0">
                    <Share2 className="w-3.5 h-3.5" />
                  </div>
                  <div>
                    <span className="font-bold block">დააჭირეთ «Share» (გაზიარების) ღილაკს</span>
                    <span className="text-slate-500 text-xs">Safari-ს ქვედა პანელზე დააჭირეთ კვადრატს ისრით ზემოთ (⬆️).</span>
                  </div>
                </div>

                <div className="flex items-start gap-3 p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800 text-xs sm:text-sm text-slate-700 dark:text-slate-200">
                  <div className="w-6 h-6 rounded-full bg-orange-100 dark:bg-orange-950/60 text-orange-600 dark:text-orange-400 font-bold flex items-center justify-center shrink-0">
                    <PlusSquare className="w-3.5 h-3.5" />
                  </div>
                  <div>
                    <span className="font-bold block">აირჩიეთ «Add to Home Screen»</span>
                    <span className="text-slate-500 text-xs">ჩამოსქროლეთ მენიუ და დააჭირეთ <strong>«მთავარ ეკრანზე დამატება» (+)</strong>.</span>
                  </div>
                </div>

                <div className="flex items-start gap-3 p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800 text-xs sm:text-sm text-slate-700 dark:text-slate-200">
                  <span className="w-6 h-6 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 font-bold font-mono flex items-center justify-center shrink-0">
                    ✓
                  </span>
                  <div>
                    <span className="font-bold block text-emerald-600 dark:text-emerald-400">დააჭირეთ «Add» (დამატება)</span>
                    <span className="text-slate-500 text-xs">ზედა მარჯვენა კუთხეში დააჭირეთ Add-ს და აპლიკაცია დაყენდება თქვენს iPhone-ზე!</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Benefits Box */}
          <div className="p-3.5 rounded-2xl bg-slate-100 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 text-xs space-y-1.5 text-slate-600 dark:text-slate-300">
            <span className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-500" />
              <span>რას იძლევა ეკრანზე დაყენება:</span>
            </span>
            <ul className="space-y-1 pl-4 list-disc text-[11px] text-slate-500 dark:text-slate-400">
              <li>სრული ეკრანი ბრაუზერის ზოლების გარეშე (Full-Screen Native App)</li>
              <li>მყისიერი გახსნა 1 შეხებით თქვენი სმარტფონის ეკრანიდან</li>
              <li>სეტების, წონების და ტაიმერების მონაცემების შენახვა</li>
            </ul>
          </div>
        </div>

        {/* Footer */}
        <div className="p-3.5 sm:p-4 bg-slate-50 dark:bg-slate-900/80 border-t border-slate-100 dark:border-slate-800 flex justify-end">
          <button
            onClick={onClose}
            className="px-5 py-2.5 rounded-xl bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 font-bold text-xs transition-colors"
          >
            გასაგებია
          </button>
        </div>
      </div>
    </div>
  );
};
