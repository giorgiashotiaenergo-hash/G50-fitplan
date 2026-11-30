import { Capacitor } from '@capacitor/core';
import { WorkoutProgram, WorkoutDay, Exercise, UserProfile, DailyHabits } from '../types/workout';
import { calculateProfileMetrics, DEFAULT_USER_PROFILE } from './profileCalculator';

function getApiUrl(path: string): string {
  try {
    if (Capacitor.isNativePlatform()) {
      return `https://g50-fitplan.vercel.app${path}`;
    }
  } catch {
    // ignore
  }
  return path;
}

export interface AISplitRequest {
  goal: string;
  daysPerWeek: number;
  intensity: 'ზომიერი' | 'საშუალო' | 'მაღალი' | 'ინტენსიური';
  equipment: 'gym' | 'dumbbells' | 'bodyweight';
  focusNotes?: string;
  userProfile?: UserProfile;
}

export interface AppAIAction {
  type: string;
  args: Record<string, any>;
}

export interface AIAppContext {
  todayDayId: string;
  selectedDayId: string;
  activeProgramTitle: string;
  assistantName?: string;
  assistantPersonaPrompt?: string;
  days: Array<{
    id: string;
    name: string;
    title: string;
    isRestDay: boolean;
    exercises: Array<{
      id: string;
      name: string;
      muscleGroup: string;
      setsReps: string;
      defaultSets: number;
      defaultReps: string;
      weight?: string;
    }>;
  }>;
  dailyHabits?: DailyHabits;
  statsSummary?: {
    weekStart: string;
    completionPercent: number;
    completedExercises: number;
    totalExercises: number;
    totalSetsCompleted: number;
    totalVolumeKg: number;
    archivedWeeksCount: number;
    recentArchives: Array<{
      weekStart: string;
      weekEnd: string;
      completionPercent: number;
      totalVolumeKg: number;
      totalSetsCompleted: number;
      programTitle: string;
    }>;
    weightRecommendations: Array<{
      dayId: string;
      dayName: string;
      exerciseId: string;
      exerciseName: string;
      currentWeightKg: number;
      recommendedWeightKg: number;
      deltaKg: number;
      reason: string;
    }>;
    planInsights: Array<{
      severity: 'positive' | 'attention' | 'warning';
      title: string;
      description: string;
    }>;
    topPRs: Array<{
      exerciseName: string;
      maxWeightKg: number;
    }>;
  };
}

export interface AIChatResult {
  reply: string;
  actions: AppAIAction[];
}

const GEORGIAN_DAYS = [
  { id: 'monday', dayIndex: 1, name: 'ორშაბათი', shortName: 'ორშ' },
  { id: 'tuesday', dayIndex: 2, name: 'სამშაბათი', shortName: 'სამ' },
  { id: 'wednesday', dayIndex: 3, name: 'ოთხშაბათი', shortName: 'ოთხ' },
  { id: 'thursday', dayIndex: 4, name: 'ხუთშაბათი', shortName: 'ხუთ' },
  { id: 'friday', dayIndex: 5, name: 'პარასკევი', shortName: 'პარ' },
  { id: 'saturday', dayIndex: 6, name: 'შაბათი', shortName: 'შაბ' },
  { id: 'sunday', dayIndex: 7, name: 'კვირა', shortName: 'კვი' },
];

export async function requestAIGeneratedSplit(params: AISplitRequest): Promise<WorkoutProgram> {
  try {
    const response = await fetch(getApiUrl('/api/ai/generate-split'), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(params),
    });

    if (response.ok) {
      const data = await response.json();
      if (data && data.title && Array.isArray(data.days) && data.days.length === 7) {
        return {
          ...data,
          id: `ai_split_${Date.now()}`,
          custom: true,
        };
      }
    }
  } catch (err) {
    console.warn('Backend AI endpoint call failed or not available, using smart local generator:', err);
  }

  // Graceful smart local generator fallback
  return generateCuratedAISplit(params);
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  timestamp: number;
  executedSummaries?: string[];
}

export async function requestAIChat(
  message: string,
  history: Array<{ role: 'user' | 'model'; text: string }> = [],
  userProfile?: UserProfile,
  appContext?: AIAppContext
): Promise<AIChatResult> {
  try {
    const response = await fetch(getApiUrl('/api/ai/chat'), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ message, history, userProfile, appContext }),
    });

    if (response.ok) {
      const data = await response.json();
      if (data && (data.reply || (Array.isArray(data.actions) && data.actions.length > 0))) {
        return {
          reply: String(data.reply || ''),
          actions: Array.isArray(data.actions) ? data.actions : [],
        };
      }
    }
  } catch (err) {
    console.warn('Backend AI chat error, using local command/coach engine:', err);
  }

  // Try deterministic local command parser for in-app actions first
  const localActionResult = tryLocalAppActionFallback(message, appContext);
  if (localActionResult) {
    return localActionResult;
  }

  // Resilient Georgian fitness knowledge base fallback
  return {
    reply: getLocalFitnessAdvice(message, userProfile, appContext),
    actions: [],
  };
}

interface DayMatch {
  dayId: string;
  label: string;
  index: number;
}

function findMentionedDaysInOrder(query: string, appContext?: AIAppContext): DayMatch[] {
  const matches: DayMatch[] = [];
  const todayId = appContext?.todayDayId || 'monday';
  const todayDayObj = GEORGIAN_DAYS.find((d) => d.id === todayId);
  const selectedId = appContext?.selectedDayId || todayId;
  const selectedDayObj = GEORGIAN_DAYS.find((d) => d.id === selectedId);

  const patterns: Array<{ regex: RegExp; dayId: string; label: string }> = [
    { regex: /ორშაბათ[^\s,.;!?]*/gi, dayId: 'monday', label: 'ორშაბათი' },
    { regex: /სამშაბათ[^\s,.;!?]*/gi, dayId: 'tuesday', label: 'სამშაბათი' },
    { regex: /ოთხშაბათ[^\s,.;!?]*/gi, dayId: 'wednesday', label: 'ოთხშაბათი' },
    { regex: /ხუთშაბათ[^\s,.;!?]*/gi, dayId: 'thursday', label: 'ხუთშაბათი' },
    { regex: /პარასკევ[^\s,.;!?]*/gi, dayId: 'friday', label: 'პარასკევი' },
    { regex: /შაბათ[^\s,.;!?]*/gi, dayId: 'saturday', label: 'შაბათი' },
    // Match Sunday carefully so "კვირის გეგმა" doesn't falsely match Sunday
    { regex: /(?:^|[\s,(])კვირ(?:ა|ას|ამ|ის ვარჯიშ[^\s,.;!?]*)(?=$|[\s,.;!?)])/gi, dayId: 'sunday', label: 'კვირა' },
    {
      regex: /(?:დღევანდელ[^\s,.;!?]*|დღეს|დღის ვარჯიშ[^\s,.;!?]*)/gi,
      dayId: todayId,
      label: `დღევანდელი დღე (${todayDayObj?.name || todayId})`,
    },
    {
      regex: /(?:არჩეულ დღე[^\s,.;!?]*|ამ დღე[^\s,.;!?]*)/gi,
      dayId: selectedId,
      label: selectedDayObj?.name || selectedId,
    },
  ];

  for (const p of patterns) {
    p.regex.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = p.regex.exec(query)) !== null) {
      matches.push({ dayId: p.dayId, label: p.label, index: m.index });
    }
  }

  matches.sort((a, b) => a.index - b.index);
  const deduped: DayMatch[] = [];
  for (const item of matches) {
    if (!deduped.some((d) => d.dayId === item.dayId)) {
      deduped.push(item);
    }
  }
  return deduped;
}

function tryLocalAppActionFallback(message: string, appContext?: AIAppContext): AIChatResult | null {
  const q = message.toLowerCase().trim();
  const todayId = appContext?.todayDayId || 'monday';
  const selectedId = appContext?.selectedDayId || todayId;
  const mentionedDays = findMentionedDaysInOrder(message, appContext);

  // 1. Move / Copy / Swap workout between days
  const isSwap = /გაცვალ|შეუცვალე ადგილ/.test(q);
  const isCopy = /დააკოპირ|გადააკოპირ|დუბლ/.test(q);
  const isMove = /გადმოიტან|გადაიტან|გადმოსვ|გადასვ|გადმოწი|გადაწი/.test(q);

  if ((isMove || isCopy || isSwap) && mentionedDays.length >= 2) {
    const source = mentionedDays[0];
    const target = mentionedDays[1];
    const mode = isSwap ? 'swap' : isCopy ? 'copy' : 'move';
    return {
      reply: `შესრულდა დაუყოვნებლივ! ${source.label}-ის ვარჯიში ${
        mode === 'swap' ? `გაიცვალა ${target.label}-თან` : mode === 'copy' ? `დაკოპირდა ${target.label}-ზე` : `გადმოტანილია ${target.label}-ზე`
      }.`,
      actions: [
        {
          type: 'copy_or_move_day_workout',
          args: {
            sourceDayId: source.dayId,
            targetDayId: target.dayId,
            mode,
          },
        },
        {
          type: 'switch_day',
          args: { dayId: target.dayId },
        },
      ],
    };
  }

  // 2. Single mentioned day + "გადმოიტანე/გადაიტანე" -> move into today/selected day
  if ((isMove || isCopy) && mentionedDays.length === 1) {
    const source = mentionedDays[0];
    const targetDayId = source.dayId !== todayId ? todayId : selectedId;
    if (source.dayId !== targetDayId) {
      const targetName = GEORGIAN_DAYS.find((d) => d.id === targetDayId)?.name || targetDayId;
      return {
        reply: `შესრულდა! ${source.label}-ის ვარჯიში ${isCopy ? 'დაკოპირდა' : 'გადმოტანილია'} ${targetName}-ზე.`,
        actions: [
          {
            type: 'copy_or_move_day_workout',
            args: {
              sourceDayId: source.dayId,
              targetDayId,
              mode: isCopy ? 'copy' : 'move',
            },
          },
          {
            type: 'switch_day',
            args: { dayId: targetDayId },
          },
        ],
      };
    }
  }

  // 3. Mark day as rest day
  if (/დასვენებ(?:ის დღე|ად|ა გახადე|ა დააყენე)/.test(q)) {
    const target = mentionedDays[0]?.dayId || selectedId;
    const targetName = GEORGIAN_DAYS.find((d) => d.id === target)?.name || target;
    return {
      reply: `${targetName} დაყენდა დასვენების დღედ.`,
      actions: [
        {
          type: 'set_day_rest_or_rename',
          args: { dayId: target, isRestDay: true },
        },
      ],
    };
  }

  // 4. Mark all day exercises completed / uncompleted
  if (/(?:ყველა ვარჯიშ|დღევანდელი ვარჯიშ|დღე).*(?:დაასრულე|დასრულებულ|შესრულებულ|მონიშნე)/.test(q)) {
    const target = mentionedDays[0]?.dayId || todayId;
    const targetName = GEORGIAN_DAYS.find((d) => d.id === target)?.name || target;
    return {
      reply: `${targetName}-ის ყველა ვარჯიში მონიშნულია შესრულებულად! 💪`,
      actions: [
        {
          type: 'mark_exercise_completed',
          args: { dayId: target, completed: true, allDay: true },
        },
      ],
    };
  }

  // 5. Switch day tab
  if (/^(?:გადადი|გახსენი|მაჩვენე)/.test(q) && mentionedDays.length === 1) {
    return {
      reply: `გახსნილია ${mentionedDays[0].label}.`,
      actions: [
        {
          type: 'switch_day',
          args: { dayId: mentionedDays[0].dayId },
        },
      ],
    };
  }

  // 6. Water / Steps logging
  const waterMatch = q.match(/(\d+)\s*(?:მლ|ml|ლიტრ|ლ)/);
  if (waterMatch && /წყალ/.test(q)) {
    let ml = Number(waterMatch[1]);
    if (/ლიტრ|\bლ\b/.test(waterMatch[0]) && ml <= 10) ml *= 1000;
    const isAdd = /დაამატ|დავლიე|მივიღე/.test(q);
    return {
      reply: `წყლის რაოდენობა განახლდა (${isAdd ? '+' : ''}${ml} მლ). 💧`,
      actions: [
        {
          type: 'update_daily_habits',
          args: isAdd ? { addWaterMl: ml } : { waterMl: ml },
        },
      ],
    };
  }

  const stepsMatch = q.match(/(\d{3,6})/);
  if (stepsMatch && /ნაბიჯ/.test(q)) {
    const steps = Number(stepsMatch[1]);
    const isAdd = /დაამატ/.test(q);
    return {
      reply: `ნაბიჯების რაოდენობა განახლდა (${steps}). 👟`,
      actions: [
        {
          type: 'update_daily_habits',
          args: isAdd ? { addSteps: steps } : { steps },
        },
      ],
    };
  }

  // 7. Body weight update in profile
  const weightMatch = q.match(/(\d+(?:[.,]\d+)?)\s*(?:კგ|kg)/);
  if (weightMatch && /ჩემი წონა|წონა შეცვალე|წონა გახდა|წონა დააყენე/.test(q)) {
    const kg = Number(weightMatch[1].replace(',', '.'));
    return {
      reply: `შენი პროფილის წონა განახლდა: ${kg} კგ.`,
      actions: [
        {
          type: 'update_profile',
          args: { weightKg: kg },
        },
      ],
    };
  }

  // 8. Theme / Coach settings
  if (/მუქ(?:ი| თემა)|dark/i.test(q) && /თემა|ჩართე|გადართე/.test(q)) {
    return {
      reply: 'მუქი თემა ჩართულია 🌙',
      actions: [{ type: 'update_app_settings', args: { darkMode: true } }],
    };
  }
  if (/ღია(?: თემა)?|ნათელ(?:ი| თემა)|light/i.test(q) && /თემა|ჩართე|გადართე/.test(q)) {
    return {
      reply: 'ღია თემა ჩართულია ☀️',
      actions: [{ type: 'update_app_settings', args: { darkMode: false } }],
    };
  }
  if (/ანიმაცია|ჟორა/.test(q) && /გაადიდ|უფრო დიდ/.test(q)) {
    return {
      reply: 'ანიმაციის ზომა გაიზარდა!',
      actions: [{ type: 'update_app_settings', args: { coachScale: 1.35 } }],
    };
  }
  if (/ანიმაცია|ჟორა/.test(q) && /დააპატარავ|პატარა/.test(q)) {
    return {
      reply: 'ანიმაციის ზომა შემცირდა!',
      actions: [{ type: 'update_app_settings', args: { coachScale: 0.75 } }],
    };
  }

  // 9. Apply Zhora progressive overload weight recommendations directly
  const recs = appContext?.statsSummary?.weightRecommendations || [];
  if (
    recs.length > 0 &&
    /(?:გაუზარდ|მოუმატ|გაზარდ|ჩასვ|განაახლ).*(?:წონ|კგ)|ყველა წონა გაზარდ/.test(q) &&
    !/როგორ/.test(q)
  ) {
    const actions: AppAIAction[] = recs.map((r) => ({
      type: 'update_exercise',
      args: {
        dayId: r.dayId,
        exerciseId: r.exerciseId,
        weightKg: r.recommendedWeightKg,
      },
    }));
    const listText = recs
      .map((r) => `• **${r.exerciseName}** (${r.dayName}): ${r.currentWeightKg} კგ → **${r.recommendedWeightKg} კგ** (+${r.deltaKg} კგ)`)
      .join('\n');
    return {
      reply: `შესრულდა! შენი სტატისტიკის მიხედვით წონები გაიზარდა ${recs.length} ვარჯიშზე:\n\n${listText}`,
      actions,
    };
  }

  return null;
}

function getLocalFitnessAdvice(
  query: string,
  userProfile?: UserProfile,
  appContext?: AIAppContext
): string {
  const p = userProfile || DEFAULT_USER_PROFILE;
  const metrics = calculateProfileMetrics(p);
  const q = query.toLowerCase();
  const ss = appContext?.statsSummary;

  if (
    ss &&
    (q.includes('სტატისტიკ') ||
      q.includes('ტონაჟ') ||
      q.includes('არქივ') ||
      q.includes('ისტორი') ||
      q.includes('გეგმა') ||
      q.includes('შემომთავაზ') ||
      q.includes('შემიმოწმ') ||
      q.includes('რა წონებ'))
  ) {
    const recBlock =
      ss.weightRecommendations.length > 0
        ? `📈 **ჩემი შემოთავაზებული წონების გაზრდა (${ss.weightRecommendations.length} ვარჯიში):**\n` +
          ss.weightRecommendations
            .slice(0, 5)
            .map(
              (r) =>
                `• **${r.exerciseName}** (${r.dayName}): ${r.currentWeightKg} კგ → **${r.recommendedWeightKg} კგ** (+${r.deltaKg} კგ)\n  _${r.reason}_`
            )
            .join('\n') +
          `\n\n💡 _მომწერე „გაუზარდე წონები რეკომენდაციით“ და დაუყოვნებლივ ჩავასწორებ გეგმაში!_`
        : `⚖️ **წონების პროგრესია:** მიმდინარე ეტაპზე დასრულე დაგეგმილი სეტები 100%-ით და ავტომატურად შემოგთავაზებ +1–5 კგ ზრდას.`;

    const insightBlock =
      ss.planInsights.length > 0
        ? `\n\n🧭 **გეგმის კონტროლი:**\n` +
          ss.planInsights.map((i) => `• **${i.title}** — ${i.description}`).join('\n')
        : '';

    const archiveBlock =
      ss.recentArchives.length > 0
        ? `\n\n🗂️ **ბოლო არქივული კვირები:**\n` +
          ss.recentArchives
            .slice(0, 3)
            .map((a) => `• ${a.weekStart}–${a.weekEnd}: ${a.completionPercent}% • ${a.totalVolumeKg.toLocaleString()} კგ`)
            .join('\n')
        : '';

    return `📊 **შენი სტატისტიკისა და გეგმის ანალიზი:**

• მიმდინარე კვირა (${ss.weekStart}): **${ss.completionPercent}%** (${ss.completedExercises}/${ss.totalExercises} ვარჯიში), **${ss.totalSetsCompleted} სეტი**, ტონაჟი: **${ss.totalVolumeKg.toLocaleString()} კგ**
• შენახული არქივული კვირები: **${ss.archivedWeeksCount}**

${recBlock}${insightBlock}${archiveBlock}`;
  }

  if (q.includes('ჭამ') || q.includes('კვებ') || q.includes('დიეტ') || q.includes('ცილ') || q.includes('პროტეინ') || q.includes('კალორ')) {
    return `🥗 **პერსონალური კვების რეკომენდაცია ${p.name}-სთვის:**

თქვენი ბიომეტრიის გათვალისწინებით (წონა: ${p.weightKg || 80} კგ, სიმაღლე: ${p.heightCm || 180} სმ, ასაკი: ${p.age || 28}):
• **სამიზნე დღიური კალორიები:** ~**${metrics.targetCalories} კკალ** (TDEE: ${metrics.tdee} კკალ)
• **დღიური ცილის მოთხოვნა:** ~**${metrics.targetProteinGrams} გრამი ცილა** დღეში
• **დღიური წყლის ნორმა:** ~**${metrics.targetWaterLiters} ლიტრი** წყალი

1. **ვარჯიშის წინ (1.5 - 2 საათით ადრე):**
   - მიიღეთ რთული ნახშირწყლები (შვრია, ბრინჯი, წიწიბურა, ბანანი) და მსუბუქი ცილა (ქათამი, კვერცხი).
   - მოერიდეთ მძიმე ცხიმებს, რათა ენერგია მონელებაზე არ დაიხარჯოს.

2. **ვარჯიშის შემდეგ (45 წუთის განმავლობაში):**
   - ორგანიზმს სჭირდება ცილები (25-35 გრამი) კუნთოვანი ბოჭკოების აღსადგენად.
   - სწრაფი ნახშირწყლები გლიკოგენის დონის აღსადგენად (ბანანი, თეთრი ბრინჯი ან პროტეინის შეიკი).`;
  }

  if (q.includes('წონ') || q.includes('მომატებ') || q.includes('პროგრეს') || q.includes('გადატვირთვ')) {
    return `📈 **როგორ მოვუმატოთ სამუშაო წონებს სწორად (Progressive Overload):**

1. **მცირე ნაბიჯების პრინციპი:**
   - ნუ ეცდებით ერთბაშად 10-15 კგ-ის მომატებას. გამოიყენეთ მცირე ბლინები: +1.25 კგ ან +2.5 კგ ყოველ 1-2 კვირაში.

2. **2-გამეორების წესი:**
   - როდესაც დაგეგმილი სეტების (მაგ. 3×10) ბოლო სეტზე თავისუფლად აკეთებთ 12 გამეორებას იდეალური ტექნიკით — მომდევნო ვარჯიშზე თამამად მოუმატეთ წონა.

3. **ტექნიკა ყოველთვის წინ უსწრებს წონას:**
   - თუ წონის მომატებისას ტექნიკა ირღვევა (ეგო ლიფტინგი), ტრავმის რისკი იზრდება, ხოლო სამიზნე კუნთი ნაკლებად იტვირთება.

4. **შესვენება სეტებს შორის:**
   - მძიმე ბაზისურ ვარჯიშებზე დაისვენეთ 2-3 წუთი სრული ATP აღდგენისთვის!`;
  }

  if (q.includes('მხარ') || q.includes('მუხლ') || q.includes('ტრავმ') || q.includes('ტკივილ') || q.includes('სახს')) {
    return `🛡️ **სახსრებისა და ტრავმების პრევენცია:**

1. **მხრების დაცვა Bench Press-ის დროს:**
   - ბეჭები მუდმივად უკან და დაბლა გქონდეთ შეკრული (Retraction & Depression).
   - იდაყვები არ გაშალოთ 90 გრადუსით (T-პოზიცია) — დაიჭირეთ 45-60 გრადუსიანი კუთხე ტანთან.

2. **მუხლების დაცვა ჩაჯდომებისას:**
   - მუხლები მიმართეთ ზუსტად ფეხის თითების გასწვრივ, არ დაუშვათ მუხლების შიგნით ჩაზნექა (Valgus collapse).
   - წონა გაანაწილეთ მთლიან ტერფზე და განსაკუთრებით ქუსლებზე.

3. **გახურება:**
   - არასდროს დაიწყოთ მძიმე წონებით. გააკეთეთ 1-2 გასახურებელი სეტი ცარიელი შტანგით ან მსუბუქი წონით.
   - თუ რომელიმე ვარჯიშზე მკვეთრ ტკივილს გრძნობთ, დაუყოვნებლივ ჩაანაცვლეთ ჰანტელებით ან ბლოკური ტრენაჟორით!`;
  }

  if (q.includes('კრეატინ') || q.includes('დანამატ')) {
    return `⚡ **კრეატინისა და დანამატების მიღების წესი:**

1. **კრეატინ მონოჰიდრატი (Creatine Monohydrate):**
   - ყველაზე მეცნიერულად დადასტურებული და უსაფრთხო დანამატი ძალისა და ენერგიისთვის.
   - დოზა: **5 გრამი ყოველდღე** (არ არის საჭირო ე.წ. "ჩატვირთვის" ფაზა).
   - მიიღეთ წყალთან ან წვენთან ერთად დღის ნებისმიერ დროს (ვარჯიშის შემდეგ იდეალურია).
   - აუცილებლად დალიეთ ბევრი წყალი დღის განმავლობაში.

2. **შრატის პროტეინი (Whey Protein):**
   - გამოიყენეთ, თუ ჩვეულებრივი საკვებიდან (ხორცი, თევზი, კვერცხი) ვერ იღებთ საკმარის ცილას. 1 კოვზი (25-30გ) ვარჯიშის შემდეგ.`;
  }

  return `🏋️‍♂️ **მწვრთნელის რჩევა:**

თქვენს მიერ დასმული კითხვა ძალიან მნიშვნელოვანია შედეგების მისაღწევად!

• **თანმიმდევრულობა (Consistency):** კვირაში 3-4 რეგულარული ვარჯიში გაცილებით მეტ შედეგს მოგცემთ, ვიდრე 1-2 გადატვირთული დღე.
• **ძილი და აღდგენა:** კუნთი იზრდება არა დარბაზში, არამედ ძილის დროს (7-8 საათი ხარისხიანი ძილი გადამწყვეტია).
• **სპლიტების შერჩევა:** თუ გსურთ ახალი, დაბალანსებული სავარჯიშო გეგმის შედგენა, გადადით გვერდითა ტაბზე **"სპლიტების გენერატორი"**, სადაც AI შეადგენს 7-დღიან გეგმას და 1 დაწკაპუნებით ჩაამატებთ თქვენს კოლექციაში!

თუ გაქვთ კონკრეტული შეკითხვა რომელიმე ვარჯიშზე ან კვებაზე, მომწერეთ და დეტალურად გაგარკვევთ!`;
}

/**
 * High-quality algorithmic fallback generator that creates a customized 7-day Georgian routine
 * based on the user's exact selections if the API server is unreachable.
 */
export function generateCuratedAISplit(params: AISplitRequest): WorkoutProgram {
  const { goal, daysPerWeek, intensity, equipment, focusNotes } = params;
  const programId = `ai_split_${Date.now()}`;

  let programTitle = 'AI პერსონალური სპლიტი';
  let tagline = 'ხელოვნური ინტელექტის მიერ გენერირებული სავარჯიშო სისტემა';
  let description = 'სპეციალურად თქვენს მიზნებზე, დღეების რაოდენობასა და აღჭურვილობაზე მორგებული სპლიტი.';

  if (goal.includes('მასა') || goal.includes('Hypertrophy')) {
    programTitle = `AI მასის ზრდა (${daysPerWeek} დღიანი)`;
    tagline = 'მაქსიმალური ჰიპერტროფია და კუნთების პროგრესირებადი დატვირთვა';
  } else if (goal.includes('ძალა') || goal.includes('Strength')) {
    programTitle = `AI ძალისმიერი სპლიტი (${daysPerWeek} დღიანი)`;
    tagline = 'ძირითადი ბაზისური მოძრაობები და ძალის ზრდა';
  } else if (goal.includes('ცხიმი') || goal.includes('Shred')) {
    programTitle = `AI რელიეფი & ცხიმის წვა (${daysPerWeek} დღიანი)`;
    tagline = 'მაღალი მეტაბოლური ტემპი და კუნთების გამოკვეთა';
  } else if (equipment === 'dumbbells') {
    programTitle = `AI ჰანტელების სპლიტი (${daysPerWeek} დღიანი)`;
    tagline = 'ეფექტური სახლის ვარჯიშები მხოლოდ ჰანტელებით';
  }

  const generatedDays: WorkoutDay[] = GEORGIAN_DAYS.map((d) => {
    let isWorkoutDay = false;
    let dayTitle = 'დასვენება და აღდგენა';
    let exercises: Exercise[] = [];

    if (daysPerWeek === 3) {
      // Mon, Wed, Fri
      if (d.id === 'monday') {
        isWorkoutDay = true;
        dayTitle = 'A დღე: მკერდი + ზურგი + ბიცეფსი';
        exercises = [
          {
            id: `${programId}_mon_1`,
            name: equipment === 'dumbbells' ? 'ჰანტელების ჟიმი დახრილ სკამზე' : 'Bench Press (შტანგის ჟიმი)',
            setsReps: '4×10',
            muscleGroup: 'მკერდი',
            defaultSets: 4,
            defaultReps: '10',
            suggestedWeights: ['20', '30', '40', '40'],
            tips: ['ბეჭები უკან და დაბლა შეკუმშეთ', 'იდაყვები 45-60 გრადუსით ტანთან'],
          },
          {
            id: `${programId}_mon_2`,
            name: equipment === 'dumbbells' ? 'ჰანტელის ამოწევა ცალი ხელით' : 'შტანგის ამოწევა დახრილში (Barbell Row)',
            setsReps: '4×10',
            muscleGroup: 'ზურგი',
            defaultSets: 4,
            defaultReps: '10',
            suggestedWeights: ['25', '35', '45', '45'],
            tips: ['ზურგი გამართული სწორი ხაზით', 'მოზიდვა მიმართეთ მუცლისკენ'],
          },
          {
            id: `${programId}_mon_3`,
            name: 'ჰანტელების აწევა ბიცეფსზე (Dumbbell Bicep Curl)',
            setsReps: '3×12',
            muscleGroup: 'ბიცეფსი',
            defaultSets: 3,
            defaultReps: '12',
            suggestedWeights: ['10', '12.5', '15'],
            tips: ['იდაყვები უძრავად ტანის გვერდით', 'მაქსიმალური პიკური შეკუმშვა ზედა წერტილში'],
          },
        ];
      } else if (d.id === 'wednesday') {
        isWorkoutDay = true;
        dayTitle = 'B დღე: ფეხები + მხრები';
        exercises = [
          {
            id: `${programId}_wed_1`,
            name: equipment === 'dumbbells' ? 'Goblet Squat (ჰანტელით ჩაჯდომა)' : 'Barbell Squat (ჩაჯდომები შტანგით)',
            setsReps: '4×10',
            muscleGroup: 'ფეხები',
            defaultSets: 4,
            defaultReps: '10',
            suggestedWeights: ['30', '40', '50', '50'],
            tips: ['მუხლები მიმართული ფეხის თითების გასწვრივ', 'წონა ქუსლებზე'],
          },
          {
            id: `${programId}_wed_2`,
            name: 'Romanian Deadlift (ფეხის უკანა კუნთები)',
            setsReps: '3×12',
            muscleGroup: 'ფეხები',
            defaultSets: 3,
            defaultReps: '12',
            suggestedWeights: ['25', '35', '40'],
            tips: ['მენჯი უკან წაიღეთ', 'მუხლებში მცირე მოხრა'],
          },
          {
            id: `${programId}_wed_3`,
            name: 'Overhead Dumbbell Press (მხრების ჟიმი)',
            setsReps: '4×10',
            muscleGroup: 'მხრები',
            defaultSets: 4,
            defaultReps: '10',
            suggestedWeights: ['12.5', '15', '17.5', '20'],
            tips: ['მუცლის კუნთები დაჭიმული', 'მოძრაობა კონტროლირებადი'],
          },
        ];
      } else if (d.id === 'friday') {
        isWorkoutDay = true;
        dayTitle = 'C დღე: მთლიანი ტანი & კორი (Full Body & Core)';
        exercises = [
          {
            id: `${programId}_fri_1`,
            name: 'Deadlift (ამოწევა შტანგით ან ჰანტელებით)',
            setsReps: '4×8',
            muscleGroup: 'ზურგი',
            defaultSets: 4,
            defaultReps: '8',
            suggestedWeights: ['40', '50', '60', '70'],
            tips: ['ზურგის სწორი პოზიცია', 'ამოწევა ფეხების ძალით'],
          },
          {
            id: `${programId}_fri_2`,
            name: 'Dips / Tricep Pushdown (ტრიცეფსი)',
            setsReps: '3×12',
            muscleGroup: 'ტრიცეფსი',
            defaultSets: 3,
            defaultReps: '12',
            suggestedWeights: ['15', '20', '25'],
            tips: ['მხრები არ აიჩეჩოთ', 'იდაყვები არ გაშალოთ ზედმეტად გარეთ'],
          },
          {
            id: `${programId}_fri_3`,
            name: 'Hanging Leg Raise (ფეხების აწევა ტურნიკზე)',
            setsReps: '3×15',
            muscleGroup: 'მუცელი',
            defaultSets: 3,
            defaultReps: '15',
            suggestedWeights: ['0', '0', '0'],
            tips: ['ინერციის გარეშე', 'მენჯის ახვევა ზევით'],
          },
        ];
      }
    } else if (daysPerWeek === 5) {
      // 5-day split: Mon (Chest), Tue (Back), Wed (Shoulders/Arms), Fri (Legs), Sat (Upper/Core)
      if (d.id === 'monday') {
        isWorkoutDay = true;
        dayTitle = 'მკერდი & ტრიცეფსი';
        exercises = [
          {
            id: `${programId}_m5_1`,
            name: 'Bench Press (ჰორიზონტალური ჟიმი)',
            setsReps: '4×10',
            muscleGroup: 'მკერდი',
            defaultSets: 4,
            defaultReps: '10',
            suggestedWeights: ['30', '40', '50', '50'],
            tips: ['ბეჭები შეკრული', 'მყარი საყრდენი ტერფებით'],
          },
          {
            id: `${programId}_m5_2`,
            name: 'Incline Dumbbell Press (დახრილი ჟიმი)',
            setsReps: '3×12',
            muscleGroup: 'მკერდი',
            defaultSets: 3,
            defaultReps: '12',
            suggestedWeights: ['15', '17.5', '20'],
            tips: ['სკამის კუთხე 30 გრადუსი'],
          },
          {
            id: `${programId}_m5_3`,
            name: 'Tricep Rope Pushdown (ბლოკზე თოკით)',
            setsReps: '4×12',
            muscleGroup: 'ტრიცეფსი',
            defaultSets: 4,
            defaultReps: '12',
            suggestedWeights: ['15', '20', '22.5', '25'],
            tips: ['ქვედა წერტილში თოკის გაშლა'],
          },
        ];
      } else if (d.id === 'tuesday') {
        isWorkoutDay = true;
        dayTitle = 'ზურგი & ბიცეფსი';
        exercises = [
          {
            id: `${programId}_t5_1`,
            name: 'Lat Pulldown / Pull-ups (ჩამოწევა/ტურნიკი)',
            setsReps: '4×10',
            muscleGroup: 'ზურგი',
            defaultSets: 4,
            defaultReps: '10',
            suggestedWeights: ['35', '45', '50', '55'],
            tips: ['იდაყვებით ქვემოთ დახრა'],
          },
          {
            id: `${programId}_t5_2`,
            name: 'Seated Cable Row (ჰორიზონტალური ბლოკი)',
            setsReps: '3×12',
            muscleGroup: 'ზურგი',
            defaultSets: 3,
            defaultReps: '12',
            suggestedWeights: ['35', '40', '45'],
            tips: ['მკერდი წინ, ზურგი გამართული'],
          },
          {
            id: `${programId}_t5_3`,
            name: 'Barbell Bicep Curl (შტანგა ბიცეფსზე)',
            setsReps: '4×10',
            muscleGroup: 'ბიცეფსი',
            defaultSets: 4,
            defaultReps: '10',
            suggestedWeights: ['15', '20', '25', '25'],
            tips: ['ტანის რწევის გარეშე'],
          },
        ];
      } else if (d.id === 'wednesday') {
        isWorkoutDay = true;
        dayTitle = 'მხრები & ტრაპეცია';
        exercises = [
          {
            id: `${programId}_w5_1`,
            name: 'Military Overhead Press (შტანგის ჟიმი ზემოთ)',
            setsReps: '4×8',
            muscleGroup: 'მხრები',
            defaultSets: 4,
            defaultReps: '8',
            suggestedWeights: ['20', '25', '30', '35'],
            tips: ['მუცლის პრესი მუდმივად დაჭიმული'],
          },
          {
            id: `${programId}_w5_2`,
            name: 'Lateral Raises (განგაშლა გვერდზე)',
            setsReps: '4×15',
            muscleGroup: 'მხრები',
            defaultSets: 4,
            defaultReps: '15',
            suggestedWeights: ['6', '8', '10', '10'],
            tips: ['არ აიჩეჩოთ მხრები, მართეთ იდაყვები'],
          },
        ];
      } else if (d.id === 'friday') {
        isWorkoutDay = true;
        dayTitle = 'ფეხები & წვივები';
        exercises = [
          {
            id: `${programId}_f5_1`,
            name: 'Leg Press (ფეხებით წოლჭიმი)',
            setsReps: '4×12',
            muscleGroup: 'ფეხები',
            defaultSets: 4,
            defaultReps: '12',
            suggestedWeights: ['60', '80', '100', '110'],
            tips: ['მუხლები ბოლომდე არ ჩაკეტოთ ზედა წერტილში'],
          },
          {
            id: `${programId}_f5_2`,
            name: 'Leg Extension & Curl სუპერსეტი',
            setsReps: '3×15',
            muscleGroup: 'ფეხები',
            defaultSets: 3,
            defaultReps: '15',
            suggestedWeights: ['25', '35', '40'],
            tips: ['კონტროლირებადი დაშვება'],
          },
        ];
      } else if (d.id === 'saturday') {
        isWorkoutDay = true;
        dayTitle = 'მკლავები & მუცლის პრესი';
        exercises = [
          {
            id: `${programId}_s5_1`,
            name: 'Hammer Curls (ჩაქუჩები ბიცეფსზე)',
            setsReps: '3×12',
            muscleGroup: 'ბიცეფსი',
            defaultSets: 3,
            defaultReps: '12',
            suggestedWeights: ['10', '12.5', '15'],
            tips: ['ბრაქიალისის და წინამხრის მაქსიმალური დატვირთვა'],
          },
          {
            id: `${programId}_s5_2`,
            name: 'Skull Crushers (ფრანგული ჟიმი)',
            setsReps: '3×12',
            muscleGroup: 'ტრიცეფსი',
            defaultSets: 3,
            defaultReps: '12',
            suggestedWeights: ['15', '20', '25'],
            tips: ['იდაყვები პარალელური'],
          },
          {
            id: `${programId}_s5_3`,
            name: 'Plank & Cable Woodchoppers',
            setsReps: '3×30 წმ',
            muscleGroup: 'მუცელი',
            defaultSets: 3,
            defaultReps: '30წმ',
            suggestedWeights: ['0', '0', '0'],
            isTimed: true,
            tips: ['კორი მყარი სწორი ხაზით'],
          },
        ];
      }
    } else {
      // Default 4-day Upper/Lower or Classic Split
      if (d.id === 'monday') {
        isWorkoutDay = true;
        dayTitle = 'ზედა ტანი A (მკერდი, ზურგი, მხრები)';
        exercises = [
          {
            id: `${programId}_d1_1`,
            name: equipment === 'dumbbells' ? 'ჰანტელების ჟიმი სწორ სკამზე' : 'შტანგის ჟიმი (Bench Press)',
            setsReps: '4×10',
            muscleGroup: 'მკერდი',
            defaultSets: 4,
            defaultReps: '10',
            suggestedWeights: ['25', '35', '45', '45'],
            tips: ['მკერდის კუნთების სრული გაწელვა ქვედა ფაზაში'],
          },
          {
            id: `${programId}_d1_2`,
            name: 'ზურგის ბლოკის ჩამოწევა (Lat Pulldown)',
            setsReps: '4×10',
            muscleGroup: 'ზურგი',
            defaultSets: 4,
            defaultReps: '10',
            suggestedWeights: ['35', '45', '50', '55'],
            tips: ['იდაყვები მართეთ ქვემოთ და უკან'],
          },
          {
            id: `${programId}_d1_3`,
            name: 'მხრების განგაშლა ჰანტელებით (Lateral Raises)',
            setsReps: '4×12',
            muscleGroup: 'მხრები',
            defaultSets: 4,
            defaultReps: '12',
            suggestedWeights: ['7.5', '10', '10', '12.5'],
            tips: ['არ დაიხმაროთ სხეულის ინერცია'],
          },
        ];
      } else if (d.id === 'tuesday') {
        isWorkoutDay = true;
        dayTitle = 'ქვედა ტანი A (კვადრიცეფსი, წვივები, პრესი)';
        exercises = [
          {
            id: `${programId}_d2_1`,
            name: equipment === 'dumbbells' ? 'ჩაჯდომები ჰანტელებით' : 'შტანგით ჩაჯდომა (Back Squat)',
            setsReps: '4×10',
            muscleGroup: 'ფეხები',
            defaultSets: 4,
            defaultReps: '10',
            suggestedWeights: ['35', '45', '55', '60'],
            tips: ['მუხლები არ შეაერთოთ შიგნით'],
          },
          {
            id: `${programId}_d2_2`,
            name: 'Walking Lunges (ნაბიჯები ჰანტელებით)',
            setsReps: '3×12',
            muscleGroup: 'ფეხები',
            defaultSets: 3,
            defaultReps: '12',
            suggestedWeights: ['10', '12.5', '15'],
            tips: ['90 გრადუსიანი კუთხე წინა მუხლში'],
          },
          {
            id: `${programId}_d2_3`,
            name: 'მუცლის პრესი (Crunches / Leg Raises)',
            setsReps: '3×15',
            muscleGroup: 'მუცელი',
            defaultSets: 3,
            defaultReps: '15',
            suggestedWeights: ['0', '0', '0'],
            tips: ['მუცლის მაქსიმალური დაჭიმულობა'],
          },
        ];
      } else if (d.id === 'thursday') {
        isWorkoutDay = true;
        dayTitle = 'ზედა ტანი B (ჰორიზონტალური წევა, ჟიმი, ხელები)';
        exercises = [
          {
            id: `${programId}_d3_1`,
            name: 'Incline Dumbbell Press (დახრილი ჟიმი)',
            setsReps: '4×10',
            muscleGroup: 'მკერდი',
            defaultSets: 4,
            defaultReps: '10',
            suggestedWeights: ['17.5', '20', '22.5', '25'],
            tips: ['მკერდის ზედა ნაწილის აქტივაცია'],
          },
          {
            id: `${programId}_d3_2`,
            name: 'ჰანტელის ამოწევა ზურგზე (Single Arm Row)',
            setsReps: '3×12',
            muscleGroup: 'ზურგი',
            defaultSets: 3,
            defaultReps: '12',
            suggestedWeights: ['15', '20', '22.5'],
            tips: ['მოძრაობა იწყება ბეჭის შეკუმშვით'],
          },
          {
            id: `${programId}_d3_3`,
            name: 'ბიცეფსი + ტრიცეფსი სუპერსეტი',
            setsReps: '3×12',
            muscleGroup: 'ბიცეფსი',
            defaultSets: 3,
            defaultReps: '12',
            suggestedWeights: ['12.5', '15', '17.5'],
            tips: ['სრული ამპლიტუდა და პიკური შეკუმშვა'],
          },
        ];
      } else if (d.id === 'friday') {
        isWorkoutDay = true;
        dayTitle = 'ქვედა ტანი B (დუნდულები, უკანა კუნთები, კორი)';
        exercises = [
          {
            id: `${programId}_d4_1`,
            name: 'Romanian Deadlift (რუმინული ამოწევა)',
            setsReps: '4×10',
            muscleGroup: 'ფეხები',
            defaultSets: 4,
            defaultReps: '10',
            suggestedWeights: ['30', '40', '50', '55'],
            tips: ['ზურგი სწორ მდგომარეობაში'],
          },
          {
            id: `${programId}_d4_2`,
            name: 'Hip Thrust (მენჯის აწევა სკამიდან)',
            setsReps: '3×12',
            muscleGroup: 'ფეხები',
            defaultSets: 3,
            defaultReps: '12',
            suggestedWeights: ['30', '45', '55'],
            tips: ['ზედა წერტილში 1 წამიანი პაუზა'],
          },
          {
            id: `${programId}_d4_3`,
            name: 'პლანკა (Plank Core Hold)',
            setsReps: '3×45 წმ',
            muscleGroup: 'მუცელი',
            defaultSets: 3,
            defaultReps: '45წმ',
            suggestedWeights: ['0', '0', '0'],
            isTimed: true,
            tips: ['მენჯი არ ჩამოაგდოთ დაბლა'],
          },
        ];
      }
    }

    return {
      id: d.id,
      dayIndex: d.dayIndex,
      name: d.name,
      shortName: d.shortName,
      title: dayTitle,
      isRestDay: !isWorkoutDay,
      exercises,
    };
  });

  return {
    id: programId,
    title: programTitle,
    tagline,
    badge: 'FitPlan AI',
    goal: goal || 'კუნთების ბალანსირებული განვითარება',
    intensity: intensity || 'საშუალო',
    daysPerWeek,
    durationWeeks: '8 კვირა',
    description: focusNotes
      ? `${description} გათვალისწინებულია თქვენი მითითება: "${focusNotes}".`
      : description,
    suitableFor: 'ყველა დონის ათლეტისთვის, ვინც ეძებს თანამედროვე და მეცნიერულად გათვლილ სპლიტს.',
    iconName: 'Sparkles',
    days: generatedDays,
    custom: true,
  };
}
