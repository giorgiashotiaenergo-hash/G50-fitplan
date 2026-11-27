import { GoogleGenAI, Type } from '@google/genai';

function createGeminiClient(apiKey) {
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

const VALID_DAY_IDS = [
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
  'sunday',
];

const APP_ACTION_DECLARATIONS = [
  {
    name: 'copy_or_move_day_workout',
    description:
      'Move, copy, or swap the workout (title and exercises) from sourceDayId to targetDayId in the active weekly plan.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        sourceDayId: {
          type: Type.STRING,
          enum: VALID_DAY_IDS,
          description: 'Day ID to take exercises from (e.g. monday).',
        },
        targetDayId: {
          type: Type.STRING,
          enum: VALID_DAY_IDS,
          description: 'Day ID to place exercises into (e.g. todayDayId).',
        },
        mode: {
          type: Type.STRING,
          enum: ['move', 'copy', 'swap'],
          description:
            'move: transfer to targetDayId and make sourceDayId a rest day; copy: duplicate to targetDayId keeping sourceDayId; swap: exchange workouts between both days.',
        },
      },
      required: ['sourceDayId', 'targetDayId', 'mode'],
    },
  },
  {
    name: 'add_exercise',
    description: 'Add a new exercise to a specific day in the user active workout plan.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        dayId: {
          type: Type.STRING,
          enum: VALID_DAY_IDS,
        },
        name: {
          type: Type.STRING,
          description: 'Exercise name in Georgian or standard bilingual gym format.',
        },
        muscleGroup: {
          type: Type.STRING,
          description: 'Target muscle group in Georgian (მკერდი, ზურგი, ფეხები, მხრები, ბიცეფსი, ტრიცეფსი, მუცელი, კარდიო).',
        },
        defaultSets: {
          type: Type.INTEGER,
          description: 'Number of sets (e.g. 3 or 4).',
        },
        defaultReps: {
          type: Type.STRING,
          description: 'Reps or duration text (e.g. "10", "12", "45 წამი").',
        },
        weightKg: {
          type: Type.NUMBER,
          description: 'Optional working weight in kg for all sets.',
        },
        isTimed: {
          type: Type.BOOLEAN,
          description: 'True if plank or cardio timer exercise.',
        },
      },
      required: ['dayId', 'name', 'muscleGroup', 'defaultSets', 'defaultReps'],
    },
  },
  {
    name: 'remove_exercise',
    description: 'Remove an existing exercise from a specific day.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        dayId: {
          type: Type.STRING,
          enum: VALID_DAY_IDS,
        },
        exerciseId: {
          type: Type.STRING,
          description: 'Exact exercise ID if known from appContext.',
        },
        exerciseNameQuery: {
          type: Type.STRING,
          description: 'Name or keyword of the exercise to remove.',
        },
      },
      required: ['dayId'],
    },
  },
  {
    name: 'update_exercise',
    description:
      'Modify an existing exercise (rename, change sets, reps, muscle group, or working weight in kg).',
    parameters: {
      type: Type.OBJECT,
      properties: {
        dayId: {
          type: Type.STRING,
          enum: VALID_DAY_IDS,
        },
        exerciseId: {
          type: Type.STRING,
        },
        exerciseNameQuery: {
          type: Type.STRING,
        },
        newName: {
          type: Type.STRING,
        },
        muscleGroup: {
          type: Type.STRING,
        },
        defaultSets: {
          type: Type.INTEGER,
        },
        defaultReps: {
          type: Type.STRING,
        },
        weightKg: {
          type: Type.NUMBER,
          description: 'New working weight in kg to apply to sets.',
        },
      },
      required: ['dayId'],
    },
  },
  {
    name: 'set_day_rest_or_rename',
    description: 'Rename a day workout title and/or toggle whether a day is a rest day.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        dayId: {
          type: Type.STRING,
          enum: VALID_DAY_IDS,
        },
        isRestDay: {
          type: Type.BOOLEAN,
        },
        title: {
          type: Type.STRING,
        },
      },
      required: ['dayId'],
    },
  },
  {
    name: 'mark_exercise_completed',
    description: 'Mark one exercise or all exercises on a day as completed or not completed.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        dayId: {
          type: Type.STRING,
          enum: VALID_DAY_IDS,
        },
        exerciseId: {
          type: Type.STRING,
        },
        exerciseNameQuery: {
          type: Type.STRING,
        },
        completed: {
          type: Type.BOOLEAN,
        },
        allDay: {
          type: Type.BOOLEAN,
          description: 'Set true to mark/unmark all exercises of the given day.',
        },
      },
      required: ['dayId', 'completed'],
    },
  },
  {
    name: 'switch_day',
    description: 'Navigate / switch the visible day tab in the app to dayId.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        dayId: {
          type: Type.STRING,
          enum: VALID_DAY_IDS,
        },
      },
      required: ['dayId'],
    },
  },
  {
    name: 'update_profile',
    description: 'Update user biometric profile details (weight, height, age, target weight, goal, injuries, name).',
    parameters: {
      type: Type.OBJECT,
      properties: {
        name: { type: Type.STRING },
        weightKg: { type: Type.NUMBER },
        heightCm: { type: Type.NUMBER },
        targetWeightKg: { type: Type.NUMBER },
        age: { type: Type.INTEGER },
        primaryGoal: {
          type: Type.STRING,
          enum: ['hypertrophy', 'strength', 'fat_loss', 'health_mobility', 'endurance'],
        },
        injuriesOrLimitations: { type: Type.STRING },
      },
    },
  },
  {
    name: 'update_daily_habits',
    description: 'Update today water intake (ml), steps, sleep hours, mobility, or clean diet status.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        waterMl: { type: Type.INTEGER },
        addWaterMl: { type: Type.INTEGER },
        steps: { type: Type.INTEGER },
        addSteps: { type: Type.INTEGER },
        sleepHours: { type: Type.NUMBER },
        mobilityDone: { type: Type.BOOLEAN },
        cleanDietDone: { type: Type.BOOLEAN },
      },
    },
  },
  {
    name: 'update_app_settings',
    description: 'Update UI settings: darkMode, soundEnabled, slogansEnabled, coachEnabled, or coachScale (0.55 to 1.85).',
    parameters: {
      type: Type.OBJECT,
      properties: {
        darkMode: { type: Type.BOOLEAN },
        soundEnabled: { type: Type.BOOLEAN },
        slogansEnabled: { type: Type.BOOLEAN },
        coachEnabled: { type: Type.BOOLEAN },
        coachScale: { type: Type.NUMBER },
      },
    },
  },
];

export async function handleGenerateSplit(body) {
  const { goal, daysPerWeek, intensity, equipment, focusNotes, userProfile } = body || {};

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not set');
  }

  const ai = createGeminiClient(apiKey);

  const userProfileContext = userProfile
    ? `
მომხმარებლის პერსონალური ბიომეტრია და პროფილი:
- სახელი: ${userProfile.name || 'მომხმარებელი'}
- წონა: ${userProfile.weightKg || 80} კგ, სიმაღლე: ${userProfile.heightCm || 180} სმ, ასაკი: ${userProfile.age || 28} წლის, სქესი: ${userProfile.gender || 'male'}
- სამიზნე წონა: ${userProfile.targetWeightKg || 82} კგ
- გამოცდილება: ${userProfile.experienceLevel || 'საშუალო'}
- ჯანმრთელობის შეზღუდვები / ტრავმები: ${userProfile.injuriesOrLimitations || 'არ აქვს'} (სავალდებულოა: თუ მითითებულია ტრავმა ან ტკივილი, კატეგორიულად მოარიდე მავნე მოძრაობებს და შეურჩიე უსაფრთხო, ეფექტური ალტერნატივები!)
- კვებითი პრეფერენცია: ${userProfile.dietaryPreference || 'სტანდარტული'}
`
    : '';

  const prompt = `შექმენი სრულყოფილი, დეტალური 7-დღიანი (ორშაბათი-კვირა) სავარჯიშო სპლიტის პროგრამა ქართულ ენაზე.
მომხმარებლის პარამეტრები:
- ძირითადი მიზანი: ${goal || (userProfile?.primaryGoal ? `მიზანი: ${userProfile.primaryGoal}` : 'კუნთოვანი მასა & ძალა')}
- სავარჯიშო დღეების რაოდენობა კვირაში: ${daysPerWeek || userProfile?.weeklyTrainingDays || 4} დღე (დანარჩენი დღეები აღნიშნე isRestDay: true, title: "დასვენება და აღდგენა", exercises: [])
- ინტენსივობა: ${intensity || 'საშუალო'}
- აღჭურვილობა: ${equipment === 'dumbbells' ? 'მხოლოდ ჰანტელები (სახლი/დარბაზი)' : equipment === 'bodyweight' ? 'საკუთარი წონა / ტურნიკი-ორძელი' : 'სრული დარბაზი (შტანგები, ჰანტელები, ტრენაჟორები)'}
${focusNotes ? `- დამატებითი მოთხოვნები/აქცენტები: ${focusNotes}` : ''}
${userProfileContext}

მოთხოვნები:
1. 7 დღე: monday, tuesday, wednesday, thursday, friday, saturday, sunday.
2. თითოეულ სავარჯიშო დღეს შეურჩიე 3-5 ბაზისური და იზოლირებული ეფექტური ვარჯიში.
3. თითოეულ ვარჯიშს მიუთითე defaultSets (3 ან 4), defaultReps (მაგ. "10", "12", "8"), suggestedWeights (საწყისი რეკომენდებული წონები თითოეული სეტისთვის კგ-ში, მაგ: ["20", "30", "40", "40"]), muscleGroup (ქართულად: მკერდი, ზურგი, ფეხები, მხრები, ბიცეფსი, ტრიცეფსი, მუცელი), და tips (1-2 მოკლე რჩევა ტექნიკაზე).
4. ტექსტი და სახელები უნდა იყოს ქართულ ენაზე (საერთაშორისო ვარჯიშების სახელები შეიძლება შეიცავდეს ინგლისურ ტერმინსაც, მაგ: "Bench Press (შტანგის ჟიმი)").`;

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: prompt,
    config: {
      responseMimeType: 'application/json',
      systemInstruction:
        'შენ ხარ პროფესიონალი ფიტნეს მწვრთნელი და სპორტული მეცნიერების ექსპერტი. შექმენი პროფესიონალური, დაბალანსებული და ტრავმაგამძლე სავარჯიშო პროგრამა ქართულად.',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          tagline: { type: Type.STRING },
          badge: { type: Type.STRING },
          goal: { type: Type.STRING },
          intensity: { type: Type.STRING, enum: ['ზომიერი', 'საშუალო', 'მაღალი', 'ინტენსიური'] },
          daysPerWeek: { type: Type.INTEGER },
          durationWeeks: { type: Type.STRING },
          description: { type: Type.STRING },
          suitableFor: { type: Type.STRING },
          iconName: { type: Type.STRING },
          days: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                id: { type: Type.STRING, enum: VALID_DAY_IDS },
                dayIndex: { type: Type.INTEGER },
                name: { type: Type.STRING },
                shortName: { type: Type.STRING },
                title: { type: Type.STRING },
                isRestDay: { type: Type.BOOLEAN },
                exercises: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      id: { type: Type.STRING },
                      name: { type: Type.STRING },
                      setsReps: { type: Type.STRING },
                      muscleGroup: { type: Type.STRING },
                      defaultSets: { type: Type.INTEGER },
                      defaultReps: { type: Type.STRING },
                      suggestedWeights: { type: Type.ARRAY, items: { type: Type.STRING } },
                      tips: { type: Type.ARRAY, items: { type: Type.STRING } },
                    },
                    required: ['id', 'name', 'setsReps', 'muscleGroup', 'defaultSets', 'defaultReps'],
                  },
                },
              },
              required: ['id', 'dayIndex', 'name', 'shortName', 'title', 'isRestDay', 'exercises'],
            },
          },
        },
        required: [
          'title',
          'tagline',
          'badge',
          'goal',
          'intensity',
          'daysPerWeek',
          'durationWeeks',
          'description',
          'suitableFor',
          'iconName',
          'days',
        ],
      },
    },
  });

  const text = response.text;
  return JSON.parse(text);
}

export async function handleAIChat(body) {
  const { message, history, userProfile, appContext } = body || {};

  if (!message || typeof message !== 'string') {
    throw new Error('Message is required');
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not set');
  }

  const ai = createGeminiClient(apiKey);

  const userProfileContext = userProfile
    ? `
აქტიური მომხმარებლის პერსონალური პროფილი:
- სახელი: ${userProfile.name || 'მომხმარებელი'}
- წონა: ${userProfile.weightKg || 80} კგ, სიმაღლე: ${userProfile.heightCm || 180} სმ, ასაკი: ${userProfile.age || 28} წლის, სქესი: ${userProfile.gender || 'male'}
- ძირითადი მიზანი: ${userProfile.primaryGoal || 'კუნთოვანი მასა'} (სამიზნე წონა: ${userProfile.targetWeightKg || 82} კგ)
- გამოცდილების დონე: ${userProfile.experienceLevel || 'საშუალო'}
- ტრავმები / ჯანმრთელობის შეზღუდვები: ${userProfile.injuriesOrLimitations || 'არ აქვს'}
- კვებითი პრეფერენცია: ${userProfile.dietaryPreference || 'სტანდარტული'}`
    : '';

  const statsContextText = appContext?.statsSummary
    ? `
სტატისტიკა და ისტორიული არქივი (Weekly Stats & Progressive Overload):
- მიმდინარე კვირა (${appContext.statsSummary.weekStart}): შესრულება ${appContext.statsSummary.completionPercent}% (${appContext.statsSummary.completedExercises}/${appContext.statsSummary.totalExercises} ვარჯიში), სეტები: ${appContext.statsSummary.totalSetsCompleted}, ჯამური ტონაჟი: ${appContext.statsSummary.totalVolumeKg} კგ
- არქივული კვირების რაოდენობა: ${appContext.statsSummary.archivedWeeksCount}
- ბოლო არქივული კვირები: ${JSON.stringify(appContext.statsSummary.recentArchives || [], null, 0)}
- წონის გაზრდის რეკომენდაციები (Progressive Overload): ${JSON.stringify(appContext.statsSummary.weightRecommendations || [], null, 0)}
- გეგმის კონტროლის სიგნალები: ${JSON.stringify(appContext.statsSummary.planInsights || [], null, 0)}
- პირადი რეკორდები (PR): ${JSON.stringify(appContext.statsSummary.topPRs || [], null, 0)}`
    : '';

  const liveAppContextText = appContext
    ? `
აპლიკაციის მიმდინარე ლაივ მონაცემები (App State):
- დღევანდელი კალენდარული დღე (todayDayId): "${appContext.todayDayId}"
- ამჟამად ეკრანზე არჩეული დღე (selectedDayId): "${appContext.selectedDayId}"
- აქტიური პროგრამა: "${appContext.activeProgramTitle || 'სავარჯიშო გეგმა'}"
- დღიური ჩვევები: წყალი ${appContext.dailyHabits?.waterMl ?? 0}/${appContext.dailyHabits?.waterGoalMl ?? 2500} მლ, ნაბიჯები ${appContext.dailyHabits?.steps ?? 0}/${appContext.dailyHabits?.stepsGoal ?? 10000}, ძილი ${appContext.dailyHabits?.sleepHours ?? 8} სთ
- კვირის 7 დღე და ვარჯიშები:
${JSON.stringify(appContext.days || [], null, 0)}
${statsContextText}`
    : '';

  const assistantPersonaLine = appContext?.assistantPersonaPrompt
    ? appContext.assistantPersonaPrompt
    : `შენ ხარ FitPlan GE-ის პირადი ელიტარული ფიტნეს მწვრთნელი ${appContext?.assistantName || 'ჟორა'}.`;

  const systemInstruction = `${assistantPersonaLine} ამავდროულად ხარ აპლიკაციის სრული ინტერაქტიული მმართველი.
${userProfileContext}
${liveAppContextText}

უკიდურესად მნიშვნელოვანი წესი (App Action Tools):
- თუ მომხმარებელი გთხოვს აპლიკაციაში არსებული ნებისმიერი მონაცემის შეცვლას, გადატანას, გადმოტანას, გაცვლას, დამატებას, წაშლას, წონების/სეტების კორექტირებას, დღის შეცვლას, ვარჯიშის მონიშვნას, პროფილის ან წყლის/ნაბიჯების განახლებას ან პარამეტრების შეცვლას — **დაუყოვნებლივ გამოიძახე შესაბამისი tool ფუნქცია(ები)**!
- არასდროს უთხრა მომხმარებელს "ხელით გააკეთე" ან "მე არ მაქვს წვდომა". შენ გაქვს სრული პირდაპირი წვდომა აპლიკაციის მონაცემებზე tool ფუნქციების საშუალებით.
- სტატისტიკაზე, წონების გაზრდაზე ან გეგმის კონტროლზე კითხვისას გამოიყენე ზუსტი რიცხვები statsSummary-დან (მიმდინარე ტონაჟი, შესრულება %, არქივი, PR, weightRecommendations, planInsights). თუ მომხმარებელი დაგეთანხმება წონების გაზრდაზე, დაუყოვნებლივ გამოიძახე update_exercise თითოეული შესაბამისი ვარჯიშისთვის!
- სიტყვა „დღევანდელი დღე“ / „დღეს“ ყოველთვის ნიშნავს todayDayId-ს ("${appContext?.todayDayId || 'monday'}").
- სიტყვა „გადმოიტანე“ / „გადაიტანე“ ჩვეულებრივ ნიშნავს mode: "move"-ს; „დააკოპირე“ ნიშნავს "copy"-ს; „გაცვალე“ ნიშნავს "swap"-ს.
- ჩვეულებრივ ფიტნეს კითხვებზე (ტექნიკა, კვება, დანამატები) უპასუხე მოკლედ, მკაფიოდ და პროფესიონალურად ქართულ ენაზე.`;

  const contents = [];

  if (Array.isArray(history)) {
    for (const turn of history) {
      if (turn.role === 'user' && turn.text) {
        contents.push({ role: 'user', parts: [{ text: turn.text }] });
      } else if (turn.role === 'model' && turn.text) {
        contents.push({ role: 'model', parts: [{ text: turn.text }] });
      }
    }
  }

  contents.push({ role: 'user', parts: [{ text: message }] });

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents,
    config: {
      systemInstruction,
      tools: [{ functionDeclarations: APP_ACTION_DECLARATIONS }],
    },
  });

  const actions = Array.isArray(response.functionCalls)
    ? response.functionCalls.map((fc) => ({
        type: fc.name,
        args: fc.args || {},
      }))
    : [];

  return {
    reply: response.text || '',
    actions,
  };
}
