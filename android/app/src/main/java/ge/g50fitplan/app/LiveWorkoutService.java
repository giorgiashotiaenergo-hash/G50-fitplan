package ge.g50fitplan.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.ServiceInfo;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Color;
import android.os.Build;
import android.os.IBinder;
import android.util.LruCache;
import android.view.View;
import android.widget.RemoteViews;

import androidx.annotation.Nullable;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.ContextCompat;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.Collections;
import java.util.HashSet;
import java.util.Locale;
import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public class LiveWorkoutService extends Service {
    public static final String CHANNEL_ID = "g50_live_workout_v5";
    public static final String REMINDER_CHANNEL_ID = "g50_daily_reminders_v3";
    public static final int NOTIFICATION_ID = 5050;
    public static final int LEGACY_CHECKLIST_ID = 5051;
    public static final int REMINDER_NOTIFICATION_ID = 5052;
    public static final String EXTRA_PAYLOAD = "extra_payload";
    public static final String EXTRA_ACTION = "extra_live_action";
    public static final String EXTRA_SET_INDEX = "extra_live_set_index";
    private static final String ACTION_STOP = "ge.g50fitplan.app.STOP_LIVE_WORKOUT";
    private static final String PREFS_NAME = "g50_live_workout_prefs";
    private static final String KEY_LAST_PAYLOAD = "last_payload_json";
    public static volatile String lastPostStatus = "idle";

    private static final int MAX_SETS_UI = 6;
    private static final LruCache<String, Bitmap[]> FRAME_CACHE = new LruCache<>(6);
    private static final Set<String> FETCHING_VIDEO_IDS = Collections.synchronizedSet(new HashSet<>());
    private static final ExecutorService FRAME_EXECUTOR = Executors.newSingleThreadExecutor();

    public static String postNow(Context context, String payloadJson) {
        if (context == null || payloadJson == null) {
            lastPostStatus = "missing_context_or_payload";
            return lastPostStatus;
        }
        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        prefs.edit().putString(KEY_LAST_PAYLOAD, payloadJson).apply();

        ensureChannels(context);

        if (!NotificationManagerCompat.from(context).areNotificationsEnabled()) {
            lastPostStatus = "notifications_disabled";
            return lastPostStatus;
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null) {
                NotificationChannel ch = nm.getNotificationChannel(CHANNEL_ID);
                if (ch != null && ch.getImportance() == NotificationManager.IMPORTANCE_NONE) {
                    lastPostStatus = "live_channel_disabled";
                    return lastPostStatus;
                }
            }
        }

        WorkoutData data = parsePayload(payloadJson);
        Notification notification = buildChecklistNotification(context, data);

        try {
            NotificationManagerCompat nmCompat = NotificationManagerCompat.from(context);
            nmCompat.notify(NOTIFICATION_ID, notification);
            nmCompat.cancel(LEGACY_CHECKLIST_ID);
        } catch (SecurityException sec) {
            lastPostStatus = "security_exception:" + sec.getMessage();
            return lastPostStatus;
        } catch (Exception e) {
            lastPostStatus = "notify_error:" + e.getMessage();
            return lastPostStatus;
        }

        Intent intent = new Intent(context, LiveWorkoutService.class);
        intent.putExtra(EXTRA_PAYLOAD, payloadJson);
        try {
            ContextCompat.startForegroundService(context, intent);
        } catch (Exception ignored) {
            try {
                context.startService(intent);
            } catch (Exception ignored2) {
            }
        }
        lastPostStatus = "ok";
        return lastPostStatus;
    }

    public static String showReminderNotificationDetailed(
        Context context,
        String title,
        String body,
        boolean hasWorkout
    ) {
        if (context == null) return "missing_context";
        ensureChannels(context);
        if (!NotificationManagerCompat.from(context).areNotificationsEnabled()) {
            return "notifications_disabled";
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null) {
                NotificationChannel ch = nm.getNotificationChannel(REMINDER_CHANNEL_ID);
                if (ch != null && ch.getImportance() == NotificationManager.IMPORTANCE_NONE) {
                    return "reminder_channel_disabled";
                }
            }
        }

        String resolvedTitle = (title != null && !title.trim().isEmpty()) ? title.trim() : "G50 fitplan";
        String resolvedBody = (body != null && !body.trim().isEmpty()) ? body.trim() : "დღევანდელი ვარჯიშის შეხსენება";

        NotificationCompat.Builder builder = new NotificationCompat.Builder(context, REMINDER_CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_stat_workout)
            .setContentTitle(resolvedTitle)
            .setContentText(resolvedBody)
            .setStyle(new NotificationCompat.BigTextStyle().bigText(resolvedBody))
            .setAutoCancel(true)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setCategory(NotificationCompat.CATEGORY_REMINDER)
            .setContentIntent(buildActivityIntent(context, "open_today", -1, 600));

        if (hasWorkout) {
            builder.addAction(
                R.drawable.ic_media_check,
                "▶ ვარჯიშის დაწყება",
                buildActivityIntent(context, "start_today", -1, 601)
            );
        }

        try {
            NotificationManagerCompat.from(context).notify(REMINDER_NOTIFICATION_ID, builder.build());
            return "ok";
        } catch (SecurityException sec) {
            return "security_exception:" + sec.getMessage();
        } catch (Exception e) {
            return "notify_error:" + e.getMessage();
        }
    }

    public static boolean showReminderNotification(
        Context context,
        String title,
        String body,
        boolean hasWorkout
    ) {
        return "ok".equals(showReminderNotificationDetailed(context, title, body, hasWorkout));
    }

    public static void stop(Context context) {
        if (context == null) return;
        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        prefs.edit().remove(KEY_LAST_PAYLOAD).apply();

        Intent intent = new Intent(context, LiveWorkoutService.class);
        intent.setAction(ACTION_STOP);
        try {
            context.stopService(intent);
        } catch (Exception ignored) {
        }
        NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) {
            nm.cancel(NOTIFICATION_ID);
            nm.cancel(LEGACY_CHECKLIST_ID);
        }
    }

    @Override
    public void onCreate() {
        super.onCreate();
        ensureChannels(this);
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent != null && ACTION_STOP.equals(intent.getAction())) {
            stopForegroundCompat();
            NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null) {
                nm.cancel(NOTIFICATION_ID);
                nm.cancel(LEGACY_CHECKLIST_ID);
            }
            stopSelf();
            return START_NOT_STICKY;
        }

        ensureChannels(this);

        String payloadJson = intent != null ? intent.getStringExtra(EXTRA_PAYLOAD) : null;
        if (payloadJson == null) {
            SharedPreferences prefs = getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
            payloadJson = prefs.getString(KEY_LAST_PAYLOAD, null);
        }

        WorkoutData data = parsePayload(payloadJson);
        Notification checklistNotification = buildChecklistNotification(this, data);

        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
                startForeground(
                    NOTIFICATION_ID,
                    checklistNotification,
                    ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE
                );
            } else {
                startForeground(NOTIFICATION_ID, checklistNotification);
            }
        } catch (Exception e) {
            try {
                startForeground(NOTIFICATION_ID, checklistNotification);
            } catch (Exception ignored) {
            }
        }

        try {
            if (NotificationManagerCompat.from(this).areNotificationsEnabled()) {
                NotificationManagerCompat.from(this).notify(NOTIFICATION_ID, checklistNotification);
            }
        } catch (SecurityException ignored) {
        }

        return START_NOT_STICKY;
    }

    @Nullable
    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    private void stopForegroundCompat() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
            stopForeground(STOP_FOREGROUND_REMOVE);
        } else {
            stopForeground(true);
        }
    }

    public static void ensureChannels(Context context) {
        if (context == null || Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;

        // Clean up legacy channels so Samsung One UI never preserves muted/broken state
        String[] legacyChannels = {
            "g50_live_workout",
            "g50_live_workout_v2",
            "g50_live_workout_v3",
            "g50_live_workout_v4",
            "g50_daily_reminders",
            "g50_daily_reminders_v2"
        };
        for (String oldId : legacyChannels) {
            try {
                if (nm.getNotificationChannel(oldId) != null) {
                    nm.deleteNotificationChannel(oldId);
                }
            } catch (Exception ignored) {
            }
        }

        // Note: Do NOT setSound(null, null) on IMPORTANCE_HIGH channel — Samsung One UI classifies
        // soundless channels as "Silent" and hides them from Lock Screen by default.
        // Repeated set/timer updates stay silent via .setOnlyAlertOnce(true) on the notification itself.
        NotificationChannel liveChannel = new NotificationChannel(
            CHANNEL_ID,
            "აქტიური ვარჯიშის ჩექლისტი",
            NotificationManager.IMPORTANCE_HIGH
        );
        liveChannel.setDescription("ვარჯიშის ჩექლისტი და მართვა გარე ეკრანზე და შეტყობინებების დაფაზე");
        liveChannel.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
        liveChannel.setShowBadge(false);
        liveChannel.enableVibration(false);
        liveChannel.enableLights(false);
        nm.createNotificationChannel(liveChannel);

        NotificationChannel reminderChannel = new NotificationChannel(
            REMINDER_CHANNEL_ID,
            "დღის ვარჯიშის შეხსენებები",
            NotificationManager.IMPORTANCE_HIGH
        );
        reminderChannel.setDescription("ყოველდღიური ვარჯიშის და დასვენების დღის შეხსენებები");
        reminderChannel.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
        reminderChannel.setShowBadge(true);
        nm.createNotificationChannel(reminderChannel);
    }

    private static class WorkoutData {
        String exerciseName = "G50 fitplan";
        String muscleGroup = "";
        String dayTitle = "";
        String setsRepsTarget = "";
        boolean exerciseCompleted = false;
        int exerciseIndex = 0;
        int totalExercises = 1;
        boolean hasPrev = false;
        boolean hasNext = false;
        boolean isResting = false;
        int restSecondsLeft = 0;
        boolean hasInstruction = true;
        boolean showInstructionBox = false;
        boolean showDetailsBox = false;
        String instructionText = "";
        String youtubeVideoId = "";
        int nextIncompleteIdx = 0;
        int totalSets = 0;
        int completedSetsCount = 0;
        JSONArray setsArray = new JSONArray();
    }

    private static WorkoutData parsePayload(@Nullable String payloadJson) {
        WorkoutData d = new WorkoutData();
        if (payloadJson != null) {
            try {
                JSONObject obj = new JSONObject(payloadJson);
                d.exerciseName = obj.optString("exerciseName", d.exerciseName);
                d.muscleGroup = obj.optString("muscleGroup", "");
                d.dayTitle = obj.optString("dayTitle", "");
                d.setsRepsTarget = obj.optString("setsRepsTarget", "");
                d.exerciseCompleted = obj.optBoolean("exerciseCompleted", false);
                d.exerciseIndex = obj.optInt("exerciseIndex", 0);
                d.totalExercises = Math.max(1, obj.optInt("totalExercises", 1));
                d.hasPrev = obj.optBoolean("hasPrev", d.exerciseIndex > 0);
                d.hasNext = obj.optBoolean("hasNext", d.exerciseIndex + 1 < d.totalExercises);
                d.isResting = obj.optBoolean("isResting", false);
                d.restSecondsLeft = Math.max(0, obj.optInt("restSecondsLeft", 0));
                d.hasInstruction = obj.optBoolean("hasInstruction", true);
                d.showInstructionBox = obj.optBoolean("showInstructionBox", false);
                d.showDetailsBox = obj.optBoolean("showDetailsBox", false);
                d.instructionText = obj.optString("instructionText", "");
                d.youtubeVideoId = obj.optString("youtubeVideoId", "").replaceAll("[^a-zA-Z0-9_-]", "");
                d.nextIncompleteIdx = Math.max(0, obj.optInt("nextSetNumber", 1) - 1);
                JSONArray arr = obj.optJSONArray("sets");
                if (arr != null) d.setsArray = arr;

                int completedCalc = 0;
                for (int i = 0; i < d.setsArray.length(); i++) {
                    JSONObject s = d.setsArray.optJSONObject(i);
                    if (s != null && s.optBoolean("completed", false)) {
                        completedCalc++;
                    }
                }
                int parsedTotal = obj.optInt("totalSets", 0);
                d.totalSets = Math.max(1, parsedTotal > 0 ? parsedTotal : Math.max(1, d.setsArray.length()));
                int parsedCompleted = obj.optInt("completedSetsCount", -1);
                d.completedSetsCount = parsedCompleted >= 0 ? Math.min(parsedCompleted, d.totalSets) : Math.min(completedCalc, d.totalSets);
            } catch (Exception ignored) {
            }
        }
        return d;
    }

    private static Bitmap downloadScaledFrame(String urlStr) {
        HttpURLConnection conn = null;
        InputStream in = null;
        try {
            URL url = new URL(urlStr);
            conn = (HttpURLConnection) url.openConnection();
            conn.setConnectTimeout(4500);
            conn.setReadTimeout(4500);
            conn.setInstanceFollowRedirects(true);
            conn.setRequestMethod("GET");
            if (conn.getResponseCode() != HttpURLConnection.HTTP_OK) {
                return null;
            }
            in = conn.getInputStream();
            Bitmap raw = BitmapFactory.decodeStream(in);
            if (raw == null) return null;
            Bitmap scaled = Bitmap.createScaledBitmap(raw, 144, 108, true);
            if (scaled != raw) {
                raw.recycle();
            }
            return scaled;
        } catch (Exception ignored) {
            return null;
        } finally {
            if (in != null) {
                try {
                    in.close();
                } catch (Exception ignored) {
                }
            }
            if (conn != null) {
                conn.disconnect();
            }
        }
    }

    private static void fetchYoutubeMotionFramesAsync(Context context, String videoId) {
        if (context == null || videoId == null || videoId.isEmpty()) return;
        if (FRAME_CACHE.get(videoId) != null) return;
        if (!FETCHING_VIDEO_IDS.add(videoId)) return;

        final Context appCtx = context.getApplicationContext();
        FRAME_EXECUTOR.execute(() -> {
            try {
                Bitmap[] frames = new Bitmap[3];
                String[] urls = {
                    "https://img.youtube.com/vi/" + videoId + "/1.jpg",
                    "https://img.youtube.com/vi/" + videoId + "/2.jpg",
                    "https://img.youtube.com/vi/" + videoId + "/3.jpg"
                };
                Bitmap fallback = null;
                for (int i = 0; i < 3; i++) {
                    frames[i] = downloadScaledFrame(urls[i]);
                    if (frames[i] != null && fallback == null) {
                        fallback = frames[i];
                    }
                }
                if (fallback != null) {
                    for (int i = 0; i < 3; i++) {
                        if (frames[i] == null) {
                            frames[i] = fallback;
                        }
                    }
                    FRAME_CACHE.put(videoId, frames);

                    SharedPreferences prefs = appCtx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
                    String latestPayload = prefs.getString(KEY_LAST_PAYLOAD, null);
                    if (latestPayload != null) {
                        WorkoutData latest = parsePayload(latestPayload);
                        if (latest.showInstructionBox && videoId.equals(latest.youtubeVideoId)) {
                            if (NotificationManagerCompat.from(appCtx).areNotificationsEnabled()) {
                                Notification updated = buildChecklistNotification(appCtx, latest);
                                try {
                                    NotificationManagerCompat.from(appCtx).notify(NOTIFICATION_ID, updated);
                                } catch (SecurityException ignored) {
                                }
                            }
                        }
                    }
                }
            } finally {
                FETCHING_VIDEO_IDS.remove(videoId);
            }
        });
    }

    private static String getActiveSetTargetLabel(WorkoutData d) {
        int idx = Math.min(d.nextIncompleteIdx, Math.max(0, d.setsArray.length() - 1));
        if (idx >= 0 && idx < d.setsArray.length()) {
            JSONObject sObj = d.setsArray.optJSONObject(idx);
            if (sObj != null) {
                String w = sObj.optString("weightLabel", "");
                String r = sObj.optString("repsLabel", "");
                if (!w.isEmpty() && !r.isEmpty()) return w + " ×" + r;
                if (!w.isEmpty()) return w;
                if (!r.isEmpty()) return "×" + r;
            }
        }
        return "";
    }

    private static String formatActiveSubtitle(WorkoutData d) {
        String restStr = String.format(Locale.US, "%02d:%02d", d.restSecondsLeft / 60, d.restSecondsLeft % 60);
        int setTotal = Math.max(1, d.totalSets);
        int currentApproach = Math.min(d.nextIncompleteIdx + 1, setTotal);
        if (d.showInstructionBox && !d.instructionText.isEmpty()) {
            return "ℹ " + d.instructionText;
        }
        if (d.isResting) {
            return "⏳ შესვენება: " + restStr + " • შემდეგი: მისვლა " + currentApproach + "/" + setTotal;
        }
        if (d.exerciseCompleted || d.completedSetsCount >= setTotal) {
            return "✓ შესრულდა ყველა (" + d.completedSetsCount + "/" + setTotal + ") • ვარჯიში " + (d.exerciseIndex + 1) + "/" + d.totalExercises;
        }
        String activeSummary = getActiveSetTargetLabel(d);
        String prefix = activeSummary.isEmpty() ? "" : (activeSummary + " • ");
        return prefix + "შესრულდა " + d.completedSetsCount + "/" + setTotal + " • ვარჯ. " + (d.exerciseIndex + 1) + "/" + d.totalExercises;
    }

    private static Notification buildChecklistNotification(Context ctx, WorkoutData d) {
        String restStr = String.format(Locale.US, "%02d:%02d", d.restSecondsLeft / 60, d.restSecondsLeft % 60);
        int totalSetsAll = Math.max(1, d.totalSets);
        int completedSets = Math.min(d.completedSetsCount, totalSetsAll);
        int remainingSets = Math.max(0, totalSetsAll - completedSets);
        int currentApproach = Math.min(d.nextIncompleteIdx + 1, totalSetsAll);
        boolean allSetsDone = d.exerciseCompleted || completedSets >= totalSetsAll;
        String activeSummary = getActiveSetTargetLabel(d);

        String collapsedSub = formatActiveSubtitle(d);
        String collapsedTitle = allSetsDone
            ? (d.exerciseName + " • ✓ " + totalSetsAll + "/" + totalSetsAll)
            : (d.exerciseName + " • მისვლა " + currentApproach + "/" + totalSetsAll);
        String fallbackTitle = d.exerciseName + " (" + (d.exerciseIndex + 1) + "/" + d.totalExercises + ")";

        try {
            int setCount = Math.min(MAX_SETS_UI, d.setsArray.length());
            String pkg = ctx.getPackageName();

            RemoteViews collapsed = new RemoteViews(pkg, R.layout.notification_workout_collapsed);
            collapsed.setTextViewText(R.id.collapsed_title, collapsedTitle);
            collapsed.setTextViewText(R.id.collapsed_subtitle, collapsedSub);

            collapsed.setInt(
                R.id.collapsed_checkbox,
                "setBackgroundResource",
                d.exerciseCompleted ? R.drawable.bg_notif_checkbox_checked : R.drawable.bg_notif_checkbox_unchecked
            );
            collapsed.setTextViewText(R.id.collapsed_checkbox, d.exerciseCompleted ? "✓" : "");
            collapsed.setOnClickPendingIntent(R.id.collapsed_checkbox, buildActionBroadcast(ctx, "toggle_exercise", -1, 101));
            collapsed.setOnClickPendingIntent(R.id.collapsed_body, buildActivityIntent(ctx, "open_app", -1, 102));
            collapsed.setOnClickPendingIntent(R.id.collapsed_btn_prev, buildActionBroadcast(ctx, "prev_exercise", -1, 103));
            collapsed.setTextColor(R.id.collapsed_btn_prev, Color.parseColor(d.hasPrev ? "#FFFFFF" : "#475569"));
            collapsed.setOnClickPendingIntent(
                R.id.collapsed_btn_primary,
                buildActionBroadcast(ctx, d.isResting ? "skip_rest" : "toggle_set", d.isResting ? -1 : d.nextIncompleteIdx, 104)
            );
            collapsed.setTextViewText(R.id.collapsed_btn_primary, d.isResting ? "⏭" : "✓");
            collapsed.setOnClickPendingIntent(R.id.collapsed_btn_next, buildActionBroadcast(ctx, "next_exercise", -1, 105));

            RemoteViews expanded = new RemoteViews(pkg, R.layout.notification_workout_expanded);
            expanded.setTextViewText(R.id.tv_exercise_name, d.exerciseName);

            String primarySub = d.muscleGroup.isEmpty()
                ? ("მისვლა " + currentApproach + "/" + totalSetsAll)
                : (d.muscleGroup + " • მისვლა " + currentApproach + "/" + totalSetsAll);
            if (allSetsDone) {
                primarySub = (d.muscleGroup.isEmpty() ? "" : (d.muscleGroup + " • ")) + "✓ ყველა მისვლა (" + completedSets + "/" + totalSetsAll + ")";
            }
            expanded.setTextViewText(R.id.tv_muscle_group, primarySub);

            expanded.setInt(
                R.id.btn_toggle_exercise,
                "setBackgroundResource",
                d.exerciseCompleted ? R.drawable.bg_notif_checkbox_checked : R.drawable.bg_notif_checkbox_unchecked
            );
            expanded.setTextViewText(R.id.btn_toggle_exercise, d.exerciseCompleted ? "✓" : "");
            expanded.setOnClickPendingIntent(R.id.btn_toggle_exercise, buildActionBroadcast(ctx, "toggle_exercise", -1, 201));
            expanded.setOnClickPendingIntent(R.id.header_info_box, buildActivityIntent(ctx, "open_app", -1, 202));

            // Compact icon-only instruction button so full exercise name stays visible
            expanded.setViewVisibility(R.id.btn_instruction, (d.hasInstruction || !d.instructionText.isEmpty()) ? View.VISIBLE : View.GONE);
            expanded.setTextViewText(R.id.btn_instruction, d.showInstructionBox ? "✕" : "▶");
            expanded.setOnClickPendingIntent(
                R.id.btn_instruction,
                (!d.instructionText.isEmpty() || !d.youtubeVideoId.isEmpty())
                    ? buildActionBroadcast(ctx, "toggle_instruction", -1, 203)
                    : buildActivityIntent(ctx, "open_instruction", -1, 203)
            );

            // Expandable Extra Details Drawer (toggled via bottom 1/6 ▾ pill)
            expanded.setViewVisibility(R.id.layout_details_box, d.showDetailsBox ? View.VISIBLE : View.GONE);
            if (d.showDetailsBox) {
                String badgeText = allSetsDone
                    ? ("✓ შესრულდა " + completedSets + " / სულ " + totalSetsAll)
                    : ("მისვლა " + currentApproach + " / სულ " + totalSetsAll);
                expanded.setTextViewText(R.id.tv_set_status_badge, badgeText);
                expanded.setTextColor(R.id.tv_set_status_badge, Color.parseColor(allSetsDone ? "#34D399" : "#FB923C"));

                String targetDetail = (activeSummary.isEmpty() ? "" : (activeSummary + " • "))
                    + "შესრ. " + completedSets + " • დარჩა " + remainingSets;
                expanded.setTextViewText(R.id.tv_set_target_detail, targetDetail);

                int progressPct = Math.round((completedSets * 100f) / totalSetsAll);
                expanded.setProgressBar(R.id.pb_sets_progress, 100, progressPct, false);
                expanded.setTextViewText(R.id.tv_sets_progress_pct, progressPct + "%");

                StringBuilder extraInfo = new StringBuilder();
                if (!d.dayTitle.isEmpty()) extraInfo.append(d.dayTitle);
                if (!d.setsRepsTarget.isEmpty()) {
                    if (extraInfo.length() > 0) extraInfo.append(" • ");
                    extraInfo.append("გეგმა: ").append(d.setsRepsTarget);
                }
                if (extraInfo.length() == 0 && !d.muscleGroup.isEmpty()) {
                    extraInfo.append(d.muscleGroup);
                }
                expanded.setTextViewText(R.id.tv_details_extra, extraInfo.toString());
                expanded.setOnClickPendingIntent(R.id.btn_open_app_details, buildActivityIntent(ctx, "open_app", -1, 207));
            }

            boolean showBox = d.showInstructionBox && (!d.instructionText.isEmpty() || !d.youtubeVideoId.isEmpty());
            expanded.setViewVisibility(R.id.layout_instruction_box, showBox ? View.VISIBLE : View.GONE);
            if (showBox) {
                expanded.setTextViewText(
                    R.id.tv_instruction_text,
                    d.instructionText.isEmpty() ? "დააჭირეთ ვიდეოს სანახავად" : d.instructionText
                );
                expanded.setViewVisibility(R.id.btn_open_video, d.hasInstruction ? View.VISIBLE : View.GONE);
                expanded.setOnClickPendingIntent(R.id.btn_open_video, buildActivityIntent(ctx, "open_instruction", -1, 206));

                if (!d.youtubeVideoId.isEmpty()) {
                    Bitmap[] frames = FRAME_CACHE.get(d.youtubeVideoId);
                    if (frames != null && frames.length == 3) {
                        expanded.setViewVisibility(R.id.vf_exercise_preview, View.VISIBLE);
                        expanded.setImageViewBitmap(R.id.iv_preview_0, frames[0]);
                        expanded.setImageViewBitmap(R.id.iv_preview_1, frames[1]);
                        expanded.setImageViewBitmap(R.id.iv_preview_2, frames[2]);
                    } else {
                        expanded.setViewVisibility(R.id.vf_exercise_preview, View.GONE);
                        fetchYoutubeMotionFramesAsync(ctx, d.youtubeVideoId);
                    }
                } else {
                    expanded.setViewVisibility(R.id.vf_exercise_preview, View.GONE);
                }
            } else {
                expanded.setViewVisibility(R.id.vf_exercise_preview, View.GONE);
            }

            expanded.setViewVisibility(R.id.layout_rest_bar, d.isResting ? View.VISIBLE : View.GONE);
            if (d.isResting) {
                expanded.setTextViewText(R.id.tv_rest_timer, "⏳ შესვენება: " + restStr);
                expanded.setOnClickPendingIntent(R.id.btn_add_rest, buildActionBroadcast(ctx, "add_rest_15", -1, 204));
                expanded.setOnClickPendingIntent(R.id.btn_skip_rest, buildActionBroadcast(ctx, "skip_rest", -1, 205));
            }

            int[] boxIds = {
                R.id.btn_set_0, R.id.btn_set_1, R.id.btn_set_2,
                R.id.btn_set_3, R.id.btn_set_4, R.id.btn_set_5
            };
            int[] checkIds = {
                R.id.tv_set_check_0, R.id.tv_set_check_1, R.id.tv_set_check_2,
                R.id.tv_set_check_3, R.id.tv_set_check_4, R.id.tv_set_check_5
            };
            int[] numIds = {
                R.id.tv_set_num_0, R.id.tv_set_num_1, R.id.tv_set_num_2,
                R.id.tv_set_num_3, R.id.tv_set_num_4, R.id.tv_set_num_5
            };
            int[] repsIds = {
                R.id.tv_set_reps_0, R.id.tv_set_reps_1, R.id.tv_set_reps_2,
                R.id.tv_set_reps_3, R.id.tv_set_reps_4, R.id.tv_set_reps_5
            };

            expanded.setViewVisibility(R.id.layout_sets_row2, setCount > 4 ? View.VISIBLE : View.GONE);

            for (int i = 0; i < MAX_SETS_UI; i++) {
                if (i >= setCount) {
                    expanded.setViewVisibility(boxIds[i], View.GONE);
                    continue;
                }
                expanded.setViewVisibility(boxIds[i], View.VISIBLE);

                JSONObject sObj = d.setsArray.optJSONObject(i);
                boolean done = sObj != null && sObj.optBoolean("completed", false);
                String wLabel = sObj != null ? sObj.optString("weightLabel", "") : "";
                String rLabel = sObj != null ? sObj.optString("repsLabel", "") : "";

                boolean isTargetNext = !done && i == d.nextIncompleteIdx;
                int bgRes = done
                    ? R.drawable.bg_notif_set_checked
                    : (isTargetNext ? R.drawable.bg_notif_set_active : R.drawable.bg_notif_set_unchecked);

                expanded.setInt(boxIds[i], "setBackgroundResource", bgRes);
                expanded.setInt(
                    checkIds[i],
                    "setBackgroundResource",
                    done ? R.drawable.bg_notif_checkbox_checked : R.drawable.bg_notif_checkbox_unchecked
                );
                expanded.setTextViewText(checkIds[i], done ? "✓" : "");

                String titlePart = wLabel.isEmpty() ? String.valueOf(i + 1) : ((i + 1) + " • " + wLabel);
                expanded.setTextViewText(numIds[i], titlePart);
                expanded.setTextColor(numIds[i], Color.parseColor(done ? "#A7F3D0" : (isTargetNext ? "#FFFFFF" : "#E2E8F0")));

                if (!rLabel.isEmpty()) {
                    expanded.setViewVisibility(repsIds[i], View.VISIBLE);
                    expanded.setTextViewText(repsIds[i], "×" + rLabel);
                    expanded.setTextColor(repsIds[i], Color.parseColor(done ? "#6EE7B7" : "#CBD5E1"));
                } else {
                    expanded.setViewVisibility(repsIds[i], View.GONE);
                }

                expanded.setOnClickPendingIntent(boxIds[i], buildActionBroadcast(ctx, "toggle_set", i, 300 + i));
            }

            expanded.setTextColor(R.id.btn_prev_exercise, Color.parseColor(d.hasPrev ? "#FFFFFF" : "#475569"));
            expanded.setOnClickPendingIntent(R.id.btn_prev_exercise, buildActionBroadcast(ctx, "prev_exercise", -1, 401));
            expanded.setTextViewText(
                R.id.tv_exercise_counter,
                (d.exerciseIndex + 1) + " / " + d.totalExercises + (d.showDetailsBox ? " ▲" : " ▾")
            );
            expanded.setTextColor(R.id.tv_exercise_counter, Color.parseColor(d.showDetailsBox ? "#FFFFFF" : "#FDBA74"));
            expanded.setOnClickPendingIntent(R.id.tv_exercise_counter, buildActionBroadcast(ctx, "toggle_details", -1, 402));
            expanded.setTextViewText(R.id.btn_next_exercise, d.hasNext ? "შემდეგი ▶" : "🏆 დასრულება");
            expanded.setOnClickPendingIntent(R.id.btn_next_exercise, buildActionBroadcast(ctx, "next_exercise", -1, 403));

            return new NotificationCompat.Builder(ctx, CHANNEL_ID)
                .setSmallIcon(R.drawable.ic_stat_workout)
                .setContentTitle(collapsedTitle)
                .setContentText(collapsedSub)
                .setOngoing(true)
                .setOnlyAlertOnce(true)
                .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
                .setPriority(NotificationCompat.PRIORITY_HIGH)
                .setCategory(NotificationCompat.CATEGORY_WORKOUT)
                .setStyle(new NotificationCompat.DecoratedCustomViewStyle())
                .setCustomContentView(collapsed)
                .setCustomBigContentView(expanded)
                .setContentIntent(buildActivityIntent(ctx, "open_app", -1, 501))
                .build();
        } catch (Exception ignored) {
            return new NotificationCompat.Builder(ctx, CHANNEL_ID)
                .setSmallIcon(R.drawable.ic_stat_workout)
                .setContentTitle(fallbackTitle)
                .setContentText(collapsedSub)
                .setStyle(new NotificationCompat.BigTextStyle().bigText(
                    collapsedSub + (d.instructionText.isEmpty() ? "" : ("\nℹ " + d.instructionText))
                ))
                .setOngoing(true)
                .setOnlyAlertOnce(true)
                .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
                .setPriority(NotificationCompat.PRIORITY_HIGH)
                .setCategory(NotificationCompat.CATEGORY_WORKOUT)
                .setContentIntent(buildActivityIntent(ctx, "open_app", -1, 501))
                .addAction(R.drawable.ic_media_prev, "◀ წინა", buildActionBroadcast(ctx, "prev_exercise", -1, 103))
                .addAction(
                    d.isResting ? R.drawable.ic_media_next : R.drawable.ic_media_check,
                    d.isResting ? "⏭ მოხსნა" : "✓ სეტი",
                    buildActionBroadcast(ctx, d.isResting ? "skip_rest" : "toggle_set", d.isResting ? -1 : d.nextIncompleteIdx, 104)
                )
                .addAction(R.drawable.ic_media_next, d.hasNext ? "შემდეგი ▶" : "🏆 დასრულება", buildActionBroadcast(ctx, "next_exercise", -1, 105))
                .build();
        }
    }

    private static PendingIntent buildActionBroadcast(Context ctx, String action, int setIndex, int requestCode) {
        Intent intent = new Intent(ctx, LiveWorkoutReceiver.class);
        intent.setAction("ge.g50fitplan.app.ACTION_" + action + "_" + setIndex);
        intent.putExtra(EXTRA_ACTION, action);
        intent.putExtra(EXTRA_SET_INDEX, setIndex);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            flags |= PendingIntent.FLAG_IMMUTABLE;
        }
        return PendingIntent.getBroadcast(ctx, requestCode, intent, flags);
    }

    private static PendingIntent buildActivityIntent(Context ctx, String action, int setIndex, int requestCode) {
        Intent intent = new Intent(ctx, MainActivity.class);
        intent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        intent.putExtra(EXTRA_ACTION, action);
        intent.putExtra(EXTRA_SET_INDEX, setIndex);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            flags |= PendingIntent.FLAG_IMMUTABLE;
        }
        return PendingIntent.getActivity(ctx, requestCode, intent, flags);
    }
}
