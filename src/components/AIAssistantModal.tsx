import React, { useState, useRef, useEffect } from 'react';
import { WorkoutProgram, WorkoutDay, UserProfile, Exercise } from '../types/workout';
import { CoachAssistantId, CoachBgStyleId, CoachFrameShapeId, CoachRingStyleId, getCoachAssistantDisplayName, getCoachAssistantOption } from '../types/theme';
import { requestAIGeneratedSplit, requestAIChat, AISplitRequest, ChatMessage, AIAppContext, AppAIAction } from '../utils/aiSplitGenerator';
import { ZhoraAvatarBadge } from './AnimatedCoach';
import { sound } from '../utils/audio';
import confetti from 'canvas-confetti';
import {
  X,
  Sparkles,
  Dumbbell,
  Flame,
  Zap,
  Check,
  Calendar,
  Layers,
  Send,
  MessageSquare,
  Shield,
  Home,
  RefreshCw,
  User,
  HelpCircle,
  Lightbulb,
} from 'lucide-react';

interface AIAssistantModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAddAndActivateProgram: (program: WorkoutProgram) => void;
  userProfile?: UserProfile;
  currentExercise?: Exercise | null;
  appContext?: AIAppContext;
  onExecuteActions?: (actions: AppAIAction[]) => string[];
  initialPrompt?: string | null;
  onClearInitialPrompt?: () => void;
  coachFrameShape?: CoachFrameShapeId;
  coachRingStyle?: CoachRingStyleId;
  coachRingColor?: string;
  coachBgStyle?: CoachBgStyleId;
  coachBgColor?: string;
  coachBgImage?: string;
  assistantId?: CoachAssistantId;
  assistantNames?: Partial<Record<CoachAssistantId, string>>;
  customAssistantName?: string;
  customAvatarImage?: string;
}

const PRESET_GOALS = [
  { id: 'კუნთოვანი მასა (Hypertrophy)', label: 'კუნთოვანი მასა', icon: Dumbbell, desc: 'მაქსიმალური ჰიპერტროფია & კუნთების ზრდა' },
  { id: 'ძალისმიერი ბაზა (Strength)', label: 'ძალა & სიმძლავრე', icon: Zap, desc: 'ბაზისური მოძრაობები და მაღალი წონები' },
  { id: 'ცხიმის წვა & რელიეფი (Shred)', label: 'რელიეფი & ცხიმის წვა', icon: Flame, desc: 'მაღალი ტემპი, სუპერსეტები და ტონუსი' },
  { id: 'დამწყები & ზოგადი ფიტნესი', label: 'დამწყები / ტონუსი', icon: Shield, desc: 'უსაფრთხო ბიომექანიკა და ადაპტაცია' },
  { id: 'სახლის ვარჯიში ჰანტელებით', label: 'სახლის ვარჯიში', icon: Home, desc: 'მხოლოდ ჰანტელებით ან საკუთარი წონით' },
];

const QUICK_QUESTIONS = [
  '📊 სტატისტიკით რა წონები გავზარდო და შემიმოწმე გეგმა',
  '⚡ გაუზარდე წონები რეკომენდაციით',
  '📅 ორშაბათის ვარჯიში დღევანდელ დღეზე გადმოიტანე',
  '🥗 რა ვჭამო ვარჯიშის წინ და შემდეგ?',
  '🛡️ როგორ დავიცვა მხრები Bench Press-ისას?',
];

export const AIAssistantModal: React.FC<AIAssistantModalProps> = ({
  isOpen,
  onClose,
  onAddAndActivateProgram,
  userProfile,
  currentExercise,
  appContext,
  onExecuteActions,
  initialPrompt,
  onClearInitialPrompt,
  coachFrameShape = 'circle',
  coachRingStyle = 'ember',
  coachRingColor,
  coachBgStyle = 'studio_dark',
  coachBgColor,
  coachBgImage,
  assistantId = 'zhora',
  assistantNames,
  customAssistantName,
  customAvatarImage,
}) => {
  const assistantMeta = getCoachAssistantOption(assistantId);
  const assistantDisplayName = getCoachAssistantDisplayName(
    assistantId,
    assistantNames,
    customAssistantName
  );

  const [activeTab, setActiveTab] = useState<'chat' | 'generator'>('chat');
  const [isRecentlySpeaking, setIsRecentlySpeaking] = useState(false);
  const speakingTimerRef = useRef<number | null>(null);

  // Chat State
  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    {
      id: 'welcome',
      role: 'model',
      text: `გამარჯობა${userProfile?.name ? `, ${userProfile.name}` : ''}! მე ვარ **${assistantDisplayName}** — შენი AI მწვრთნელი და ასისტენტი. 🏋️‍♂️

შენი პროფილი და აპის განრიგი დაკავშირებულია (${userProfile?.weightKg || 80} კგ, ${userProfile?.heightCm || 180} სმ).

შემიძლია დაუყოვნებლივ შევცვალო აპში მონაცემებიც და მოგცე რჩევებიც:
• დღეებს შორის ვარჯიშების გადმოტანა/გაცვლა (მაგ: „ორშაბათის ვარჯიში დღევანდელ დღეზე გადმოიტანე“)
• ვარჯიშების, სეტებისა და წონების დამატება ან რედაქტირება
• წყლის, ნაბიჯების, პროფილისა და ტექნიკის მართვა

მომწერე ნებისმიერი მოთხოვნა ან შეკითხვა!`,
      timestamp: Date.now(),
    },
  ]);
  const [chatInput, setChatInput] = useState('');
  const [isChatLoading, setIsChatLoading] = useState(false);
  const chatBottomRef = useRef<HTMLDivElement>(null);

  // Split Generator State - prefilled from user profile if available
  const [selectedGoal, setSelectedGoal] = useState<string>(() => {
    if (userProfile?.primaryGoal === 'strength') return 'ძალისმიერი ბაზა (Strength)';
    if (userProfile?.primaryGoal === 'fat_loss') return 'ცხიმის წვა & რელიეფი (Shred)';
    if (userProfile?.primaryGoal === 'health_mobility') return 'დამწყები & ზოგადი ფიტნესი';
    return 'კუნთოვანი მასა (Hypertrophy)';
  });
  const [daysCount, setDaysCount] = useState<number>(() => userProfile?.weeklyTrainingDays || 4);
  const [intensity, setIntensity] = useState<'ზომიერი' | 'საშუალო' | 'მაღალი' | 'ინტენსიური'>('საშუალო');
  const [equipment, setEquipment] = useState<'gym' | 'dumbbells' | 'bodyweight'>('gym');
  const [focusNotes, setFocusNotes] = useState<string>(() => userProfile?.injuriesOrLimitations || '');

  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [generatedProgram, setGeneratedProgram] = useState<WorkoutProgram | null>(null);
  const [selectedPreviewDayId, setSelectedPreviewDayId] = useState<string>('monday');

  useEffect(() => {
    if (activeTab === 'chat' && chatBottomRef.current) {
      chatBottomRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, activeTab]);

  const handleSendMessage = async (customText?: string) => {
    const textToSend = customText || chatInput.trim();
    if (!textToSend || isChatLoading) return;

    sound.playTick();
    const userMsg: ChatMessage = {
      id: `user_${Date.now()}`,
      role: 'user',
      text: textToSend,
      timestamp: Date.now(),
    };

    setMessages((prev) => [...prev, userMsg]);
    setChatInput('');
    setIsChatLoading(true);

    try {
      // Build history
      const history = messages.slice(-8).map((m) => ({
        role: m.role,
        text: m.text,
      }));

      const result = await requestAIChat(textToSend, history, userProfile, appContext);
      let executedSummaries: string[] = [];

      if (result.actions.length > 0 && onExecuteActions) {
        executedSummaries = onExecuteActions(result.actions);
      }

      const replyText =
        result.reply ||
        (executedSummaries.length > 0
          ? 'ცვლილება დაუყოვნებლივ შესრულდა აპში!'
          : 'მოთხოვნა დამუშავდა.');

      const aiMsg: ChatMessage = {
        id: `ai_${Date.now()}`,
        role: 'model',
        text: replyText,
        timestamp: Date.now(),
        executedSummaries: executedSummaries.length > 0 ? executedSummaries : undefined,
      };

      setMessages((prev) => [...prev, aiMsg]);
      setIsRecentlySpeaking(true);
      if (speakingTimerRef.current) window.clearTimeout(speakingTimerRef.current);
      speakingTimerRef.current = window.setTimeout(() => setIsRecentlySpeaking(false), 3200);
      sound.playCompleteChord();
    } catch (err) {
      console.error('Chat error:', err);
    } finally {
      setIsChatLoading(false);
    }
  };

  useEffect(() => {
    setMessages((prev) =>
      prev.map((m) =>
        m.id === 'welcome'
          ? {
              ...m,
              text: m.text.replace(
                /მე ვარ \*\*[^*]+\*\*/,
                `მე ვარ **${assistantDisplayName}**`
              ),
            }
          : m
      )
    );
  }, [assistantDisplayName]);

  useEffect(() => {
    if (isOpen && initialPrompt) {
      setActiveTab('chat');
      const promptToSend = initialPrompt;
      onClearInitialPrompt?.();
      handleSendMessage(promptToSend);
    }
  }, [isOpen, initialPrompt]);

  if (!isOpen) return null;

  const handleGenerate = async () => {
    setIsLoading(true);
    sound.playTick();

    const request: AISplitRequest = {
      goal: selectedGoal,
      daysPerWeek: daysCount,
      intensity,
      equipment,
      focusNotes: focusNotes.trim() || undefined,
      userProfile,
    };

    try {
      const result = await requestAIGeneratedSplit(request);
      setGeneratedProgram(result);
      const firstWorkoutDay = result.days.find((d) => !d.isRestDay) || result.days[0];
      if (firstWorkoutDay) {
        setSelectedPreviewDayId(firstWorkoutDay.id);
      }
      sound.playCompleteChord();
    } catch (err) {
      console.error('Error in AI split modal:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleConfirmAndAdd = () => {
    if (!generatedProgram) return;

    sound.playWorkoutFinish();
    confetti({
      particleCount: 100,
      spread: 70,
      origin: { y: 0.6 },
    });

    onAddAndActivateProgram(generatedProgram);
    onClose();
  };

  const handleResetForm = () => {
    setGeneratedProgram(null);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-md animate-in fade-in">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl w-full max-w-4xl max-h-[92vh] shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between shrink-0 bg-slate-50/50 dark:bg-slate-900/50">
          <div className="flex items-center gap-3 min-w-0">
            <ZhoraAvatarBadge
              mood={isChatLoading || isLoading ? 'thinking' : isRecentlySpeaking ? 'cheer' : 'idle'}
              isSpeaking={isChatLoading || isLoading || isRecentlySpeaking}
              size="lg"
              frameShape={coachFrameShape}
              ringStyle={coachRingStyle}
              ringColor={coachRingColor}
              bgStyle={coachBgStyle}
              bgColor={coachBgColor}
              bgImage={coachBgImage}
              assistantId={assistantId}
              assistantNames={assistantNames}
              customAssistantName={customAssistantName}
              customAvatarImage={customAvatarImage}
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="text-base sm:text-lg font-black text-slate-900 dark:text-white truncate">
                  {assistantDisplayName} AI • {assistantMeta.role}
                </h2>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                კითხვა-პასუხი, ტექნიკის რჩევები და პერსონალური სპლიტების შერჩევა
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
            aria-label="დახურვა"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Switcher */}
        <div className="px-4 sm:px-6 pt-3 pb-1 border-b border-slate-100 dark:border-slate-800/80 bg-slate-50/30 dark:bg-slate-900/30 flex items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('chat')}
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-all ${
              activeTab === 'chat'
                ? 'bg-orange-600 text-white shadow-sm shadow-orange-600/30'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <MessageSquare className="w-4 h-4" />
            <span>კითხვა-პასუხი & რჩევები</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('generator')}
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-all ${
              activeTab === 'generator'
                ? 'bg-orange-600 text-white shadow-sm shadow-orange-600/30'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Layers className="w-4 h-4" />
            <span>სპლიტების გენერატორი</span>
          </button>
        </div>

        {/* User Profile Context Strip */}
        {userProfile && (
          <div className="px-4 sm:px-6 py-2 bg-amber-500/10 border-b border-amber-500/20 text-xs flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
              <span className="font-semibold text-slate-700 dark:text-slate-300 truncate">
                აქტიური პროფილი: <b className="text-orange-600 dark:text-orange-400">{userProfile.name}</b> ({userProfile.weightKg}კგ, {userProfile.heightCm}სმ)
              </span>
            </div>
            <span className="text-[11px] text-slate-500 dark:text-slate-400 shrink-0 font-medium hidden sm:inline">
              🛡️ {userProfile.injuriesOrLimitations ? userProfile.injuriesOrLimitations : 'სრული დატვირთვა'}
            </span>
          </div>
        )}

        {/* Tab 1: Unrestricted Chat & Advice Mode */}
        {activeTab === 'chat' && (
          <div className="flex-1 flex flex-col min-h-0 overflow-hidden bg-slate-50/20 dark:bg-slate-950/20">
            {/* Messages Area */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
              {messages.map((msg) => {
                const isUser = msg.role === 'user';
                return (
                  <div
                    key={msg.id}
                    className={`flex items-start gap-2.5 max-w-[88%] sm:max-w-[80%] ${
                      isUser ? 'ml-auto flex-row-reverse' : 'mr-auto'
                    }`}
                  >
                    {isUser ? (
                      <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl flex items-center justify-center shrink-0 bg-orange-600 text-white">
                        <User className="w-4 h-4" />
                      </div>
                    ) : (
                      <ZhoraAvatarBadge
                        mood="idle"
                        size="sm"
                        frameShape={coachFrameShape}
                        ringStyle={coachRingStyle}
                        ringColor={coachRingColor}
                        bgStyle={coachBgStyle}
                        bgColor={coachBgColor}
                        bgImage={coachBgImage}
                        assistantId={assistantId}
                        assistantNames={assistantNames}
                        customAssistantName={customAssistantName}
                        customAvatarImage={customAvatarImage}
                      />
                    )}

                    <div
                      className={`p-3.5 sm:p-4 rounded-2xl text-xs sm:text-sm leading-relaxed whitespace-pre-wrap ${
                        isUser
                          ? 'bg-orange-600 text-white rounded-tr-none font-medium shadow-sm'
                          : 'bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/80 text-slate-800 dark:text-slate-200 rounded-tl-none shadow-xs'
                      }`}
                    >
                      {msg.executedSummaries && msg.executedSummaries.length > 0 && (
                        <div className="mb-2.5 p-2.5 rounded-xl bg-emerald-500/12 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 space-y-1">
                          <div className="text-[11px] font-black uppercase tracking-wide flex items-center gap-1.5">
                            <Check className="w-3.5 h-3.5 stroke-[3]" />
                            <span>აპში შესრულდა:</span>
                          </div>
                          {msg.executedSummaries.map((summary, i) => (
                            <div key={i} className="text-xs font-bold leading-snug">
                              • {summary}
                            </div>
                          ))}
                        </div>
                      )}
                      {msg.text}
                    </div>
                  </div>
                );
              })}

              {isChatLoading && (
                <div className="flex items-center gap-2.5 text-slate-400 text-xs py-2 px-1">
                  <ZhoraAvatarBadge
                    mood="thinking"
                    isSpeaking
                    size="sm"
                    frameShape={coachFrameShape}
                    ringStyle={coachRingStyle}
                    ringColor={coachRingColor}
                    bgStyle={coachBgStyle}
                    bgColor={coachBgColor}
                    bgImage={coachBgImage}
                    assistantId={assistantId}
                    assistantNames={assistantNames}
                    customAssistantName={customAssistantName}
                    customAvatarImage={customAvatarImage}
                  />
                  <RefreshCw className="w-3.5 h-3.5 animate-spin text-orange-500" />
                  <span>{assistantDisplayName} ფიქრობს და ამზადებს პასუხს...</span>
                </div>
              )}

              <div ref={chatBottomRef} />
            </div>

            {/* Quick Prompt Chips */}
            <div className="px-4 py-2 border-t border-slate-100 dark:border-slate-800/60 overflow-x-auto scrollbar-none flex items-center gap-1.5 shrink-0 bg-white/50 dark:bg-slate-900/50">
              <span className="text-[11px] font-bold text-slate-400 shrink-0 flex items-center gap-1">
                <Lightbulb className="w-3.5 h-3.5 text-amber-500" />
                რჩევები:
              </span>
              {currentExercise && (
                <button
                  type="button"
                  disabled={isChatLoading}
                  onClick={() =>
                    handleSendMessage(`როგორ შევასრულო სწორად ${currentExercise.name} ტექნიკურად და უსაფრთხოდ?`)
                  }
                  className="text-[11px] px-2.5 py-1 rounded-full bg-orange-500/15 text-orange-600 dark:text-orange-400 border border-orange-500/30 hover:bg-orange-500/25 transition-colors whitespace-nowrap shrink-0 disabled:opacity-50 font-bold"
                >
                  🎯 {currentExercise.name} — ტექნიკა
                </button>
              )}
              {QUICK_QUESTIONS.map((q, idx) => (
                <button
                  key={idx}
                  type="button"
                  disabled={isChatLoading}
                  onClick={() => handleSendMessage(q)}
                  className="text-[11px] px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-orange-500/10 hover:text-orange-600 dark:hover:text-orange-400 transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
                >
                  {q}
                </button>
              ))}
            </div>

            {/* Chat Input Bar */}
            <div className="p-3 sm:p-4 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center gap-2 shrink-0">
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSendMessage();
                  }
                }}
                placeholder="დასვით ნებისმიერი კითხვა (ვარჯიში, კვება, ტექნიკა, სპლიტი)..."
                className="flex-1 p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/80 text-xs sm:text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-orange-500 transition-all"
              />

              <button
                type="button"
                disabled={!chatInput.trim() || isChatLoading}
                onClick={() => handleSendMessage()}
                className="h-11 px-4 rounded-xl bg-orange-600 hover:bg-orange-500 text-white font-bold text-xs sm:text-sm flex items-center gap-1.5 shadow-sm active:scale-95 transition-all disabled:opacity-40 shrink-0"
              >
                <span>გაგზავნა</span>
                <Send className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Tab 2: Split Generator Mode */}
        {activeTab === 'generator' && (
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
            {!generatedProgram ? (
              /* Parameters Selection Form */
              <div className="space-y-6 max-w-2xl mx-auto">
                {/* Goal Selection */}
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2.5">
                    1. ძირითადი მიზანი
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {PRESET_GOALS.map((g) => {
                      const Icon = g.icon;
                      const isSelected = selectedGoal === g.id;
                      return (
                        <button
                          key={g.id}
                          type="button"
                          onClick={() => setSelectedGoal(g.id)}
                          className={`p-3 rounded-2xl border text-left flex items-start gap-3 transition-all ${
                            isSelected
                              ? 'bg-orange-500/10 border-orange-500 text-orange-950 dark:text-orange-100 shadow-sm ring-1 ring-orange-500'
                              : 'bg-white dark:bg-slate-800/60 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700'
                          }`}
                        >
                          <div
                            className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                              isSelected
                                ? 'bg-orange-500 text-white shadow-xs'
                                : 'bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-400'
                            }`}
                          >
                            <Icon className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <span className="font-bold text-xs sm:text-sm block">{g.label}</span>
                            <span className="text-[11px] text-slate-500 dark:text-slate-400 block leading-tight mt-0.5">
                              {g.desc}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Days per week */}
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2.5">
                    2. სავარჯიშო დღეების რაოდენობა კვირაში
                  </label>
                  <div className="grid grid-cols-4 gap-2">
                    {[3, 4, 5, 6].map((num) => (
                      <button
                        key={num}
                        type="button"
                        onClick={() => setDaysCount(num)}
                        className={`py-3 px-2 rounded-2xl border font-bold text-center transition-all ${
                          daysCount === num
                            ? 'bg-orange-600 text-white border-orange-600 shadow-md shadow-orange-600/20'
                            : 'bg-white dark:bg-slate-800/60 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-300'
                        }`}
                      >
                        <span className="text-lg block font-mono">{num}</span>
                        <span className="text-[10px] block opacity-85">დღე</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Equipment & Intensity in 2 columns */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Equipment */}
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                      3. აღჭურვილობა
                    </label>
                    <div className="space-y-1.5">
                      {[
                        { id: 'gym', label: '🏋️‍♂️ სრული დარბაზი (შტანგები & ბლოკები)' },
                        { id: 'dumbbells', label: '🧱 მხოლოდ ჰანტელები (სახლი/დარბაზი)' },
                        { id: 'bodyweight', label: '🤸 საკუთარი წონა / ტურნიკი-ორძელი' },
                      ].map((eq) => (
                        <button
                          key={eq.id}
                          type="button"
                          onClick={() => setEquipment(eq.id as any)}
                          className={`w-full py-2.5 px-3 rounded-xl border text-left text-xs font-bold transition-all ${
                            equipment === eq.id
                              ? 'bg-orange-500/15 border-orange-500 text-orange-600 dark:text-orange-400 ring-1 ring-orange-500/50'
                              : 'bg-white dark:bg-slate-800/60 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-300'
                          }`}
                        >
                          {eq.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Intensity */}
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                      4. ინტენსივობა
                    </label>
                    <div className="grid grid-cols-2 gap-1.5">
                      {(['ზომიერი', 'საშუალო', 'მაღალი', 'ინტენსიური'] as const).map((lvl) => (
                        <button
                          key={lvl}
                          type="button"
                          onClick={() => setIntensity(lvl)}
                          className={`py-2.5 px-3 rounded-xl border text-center text-xs font-bold transition-all ${
                            intensity === lvl
                              ? 'bg-orange-500/15 border-orange-500 text-orange-600 dark:text-orange-400 ring-1 ring-orange-500/50'
                              : 'bg-white dark:bg-slate-800/60 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-300'
                          }`}
                        >
                          {lvl}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Custom Focus Notes */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      5. დამატებითი სურვილები / აქცენტები (სურვილისამებრ)
                    </label>
                    <span className="text-[10px] text-slate-400">მოქნილი</span>
                  </div>
                  <textarea
                    value={focusNotes}
                    onChange={(e) => setFocusNotes(e.target.value)}
                    placeholder="მაგ: განსაკუთრებული აქცენტი ზურგსა და მხრებზე; მოკლე შესვენებები; მუხლის ტრავმის გამო ჩაჯდომების გარეშე..."
                    rows={2}
                    className="w-full p-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800/60 text-xs sm:text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-orange-500 transition-all resize-none"
                  />
                </div>

                {/* Generate Button */}
                <div className="pt-2">
                  <button
                    type="button"
                    disabled={isLoading}
                    onClick={handleGenerate}
                    className="w-full py-4 rounded-2xl bg-gradient-to-r from-orange-600 via-amber-500 to-orange-600 text-white font-extrabold text-sm sm:text-base flex items-center justify-center gap-2 shadow-lg shadow-orange-600/30 hover:shadow-orange-600/40 active:scale-98 transition-all disabled:opacity-50"
                  >
                    {isLoading ? (
                      <>
                        <RefreshCw className="w-5 h-5 animate-spin" />
                        <span>AI აანალიზებს და ქმნის სპლიტს...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-5 h-5" />
                        <span>✨ AI სპლიტის გენერაცია ({daysCount} დღიანი)</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            ) : (
              /* Program Preview & Confirmation View */
              <div className="space-y-6">
                {/* Program Summary Card */}
                <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-br from-orange-500/10 via-amber-500/5 to-transparent border border-orange-500/20 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded-full bg-orange-600 text-white text-[11px] font-bold">
                        {generatedProgram.badge}
                      </span>
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        ინტენსივობა: <b className="text-slate-700 dark:text-slate-200">{generatedProgram.intensity}</b>
                      </span>
                    </div>

                    <span className="text-xs font-mono font-bold text-orange-600 dark:text-orange-400">
                      {generatedProgram.daysPerWeek} სავარჯიშო დღე კვირაში
                    </span>
                  </div>

                  <div>
                    <h3 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white">
                      {generatedProgram.title}
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-0.5">
                      {generatedProgram.tagline}
                    </p>
                  </div>

                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed border-t border-orange-500/10 pt-2.5">
                    {generatedProgram.description}
                  </p>
                </div>

                {/* 7-Days Tab Navigator */}
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                    კვირის განრიგი და ვარჯიშები
                  </label>
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-2 scrollbar-none">
                    {generatedProgram.days.map((day) => {
                      const isSelected = selectedPreviewDayId === day.id;
                      return (
                        <button
                          key={day.id}
                          type="button"
                          onClick={() => setSelectedPreviewDayId(day.id)}
                          className={`px-3 py-2 rounded-xl text-xs font-bold shrink-0 transition-all flex flex-col items-center min-w-[58px] ${
                            isSelected
                              ? 'bg-orange-600 text-white shadow-sm'
                              : day.isRestDay
                              ? 'bg-slate-100 dark:bg-slate-800/50 text-slate-400 dark:text-slate-500 hover:text-slate-700'
                              : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:border-orange-500'
                          }`}
                        >
                          <span className="text-[10px] uppercase font-mono">{day.shortName}</span>
                          <span className="text-[11px] mt-0.5 truncate max-w-[50px]">
                            {day.isRestDay ? 'დასვენება' : `${day.exercises.length} ვარჯ.`}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Active Selected Day Content */}
                {(() => {
                  const day = generatedProgram.days.find((d) => d.id === selectedPreviewDayId) || generatedProgram.days[0];
                  if (!day) return null;

                  if (day.isRestDay) {
                    return (
                      <div className="p-8 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-dashed border-slate-200 dark:border-slate-800 text-center space-y-2">
                        <div className="w-12 h-12 rounded-full bg-slate-200 dark:bg-slate-800 flex items-center justify-center mx-auto text-slate-400">
                          <Calendar className="w-6 h-6" />
                        </div>
                        <h4 className="font-bold text-sm text-slate-700 dark:text-slate-300">
                          {day.name} — დასვენება და აღდგენა
                        </h4>
                        <p className="text-xs text-slate-500 max-w-sm mx-auto">
                          კუნთების ზრდისა და ნერვული სისტემის აღდგენისთვის ეს დღე სრულ დასვენებას ეთმობა.
                        </p>
                      </div>
                    );
                  }

                  return (
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                          {day.name}: <span className="text-orange-500">{day.title}</span>
                        </h4>
                        <span className="text-xs text-slate-400 font-mono">
                          {day.exercises.length} ვარჯიში
                        </span>
                      </div>

                      <div className="grid gap-2.5">
                        {day.exercises.map((ex, idx) => (
                          <div
                            key={ex.id || idx}
                            className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700/60 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2 mb-1">
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-orange-500/15 text-orange-600 dark:text-orange-400">
                                  {ex.muscleGroup}
                                </span>
                                <h5 className="font-bold text-xs sm:text-sm text-slate-900 dark:text-white truncate">
                                  {ex.name}
                                </h5>
                              </div>
                              {ex.tips && ex.tips[0] && (
                                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-tight">
                                  💡 {ex.tips[0]}
                                </p>
                              )}
                            </div>

                            <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                              <span className="text-xs font-mono font-bold px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200">
                                {ex.setsReps || `${ex.defaultSets}×${ex.defaultReps}`}
                              </span>
                              {ex.suggestedWeights && ex.suggestedWeights.length > 0 && (
                                <span className="text-[11px] font-mono font-semibold px-2 py-1 rounded-lg bg-orange-500/10 text-orange-600 dark:text-orange-400 border border-orange-500/20">
                                  ⚖️ {ex.suggestedWeights.join('-')} კგ
                                </span>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })()}

                {/* Confirm & Save Button */}
                <div className="flex flex-col sm:flex-row items-center justify-between gap-2.5 pt-4 border-t border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={handleResetForm}
                    className="w-full sm:w-auto px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-bold transition-colors flex items-center justify-center gap-1.5"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>თავიდან გენერაცია</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleConfirmAndAdd}
                    className="w-full sm:w-auto px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-lg shadow-emerald-600/30 active:scale-95 transition-all"
                  >
                    <Check className="w-4 h-4 stroke-[3]" />
                    <span>დადასტურება & კოლექციაში დამატება</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
