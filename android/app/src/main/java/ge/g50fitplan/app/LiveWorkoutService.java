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
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.RectF;
import android.graphics.Typeface;
import android.graphics.drawable.Icon;
import android.media.MediaMetadata;
import android.media.session.MediaSession;
import android.media.session.PlaybackState;
import android.os.Build;
import android.os.Bundle;
import android.os.IBinder;
import android.text.TextPaint;
import android.text.TextUtils;
import android.view.View;
import android.widget.RemoteViews;

import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.ContextCompat;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.Locale;

public class LiveWorkoutService extends Service {
    public static final String CHANNEL_ID = "g50_live_workout_checklist_v3";
    public static final int MEDIA_NOTIFICATION_ID = 5050;
    public static final int CHECKLIST_NOTIFICATION_ID = 5051;
    public static final String EXTRA_PAYLOAD = "extra_payload";
    public static final String EXTRA_ACTION = "extra_live_action";
    public static final String EXTRA_SET_INDEX = "extra_live_set_index";
    private static final String ACTION_STOP = "ge.g50fitplan.app.STOP_LIVE_WORKOUT";
    private static final String PREFS_NAME = "g50_live_workout_prefs";
    private static final String KEY_LAST_PAYLOAD = "last_payload_json";

    private static final int MAX_SETS_UI = 6;

    @Nullable
    private MediaSession mediaSession;
    private volatile boolean currentIsResting = false;
    private volatile int currentNextIncompleteIdx = 0;

    public static void startOrUpdate(Context context, String payloadJson) {
        if (context == null || payloadJson == null) return;
        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        prefs.edit().putString(KEY_LAST_PAYLOAD, payloadJson).apply();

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
            nm.cancel(MEDIA_NOTIFICATION_ID);
            nm.cancel(CHECKLIST_NOTIFICATION_ID);
        }
    }

    @Override
    public void onCreate() {
        super.onCreate();
        ensureNotificationChannel();
        initMediaSession();
    }

    @Override
    public void onDestroy() {
        releaseMediaSession();
        super.onDestroy();
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent != null && ACTION_STOP.equals(intent.getAction())) {
            releaseMediaSession();
            stopForegroundCompat();
            NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null) {
                nm.cancel(MEDIA_NOTIFICATION_ID);
                nm.cancel(CHECKLIST_NOTIFICATION_ID);
            }
            stopSelf();
            return START_NOT_STICKY;
        }

        ensureNotificationChannel();
        if (mediaSession == null) {
            initMediaSession();
        }

        String payloadJson = intent != null ? intent.getStringExtra(EXTRA_PAYLOAD) : null;
        if (payloadJson == null) {
            SharedPreferences prefs = getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
            payloadJson = prefs.getString(KEY_LAST_PAYLOAD, null);
        }

        WorkoutData data = parsePayload(payloadJson);
        currentIsResting = data.isResting;
        currentNextIncompleteIdx = data.nextIncompleteIdx;

        updateMediaSession(data);
        Notification mediaNotification = buildMediaPlayerNotification(data);
        Notification checklistNotification = buildChecklistNotification(data);

        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
                startForeground(
                    MEDIA_NOTIFICATION_ID,
                    mediaNotification,
                    ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK | ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE
                );
            } else {
                startForeground(MEDIA_NOTIFICATION_ID, mediaNotification);
            }
        } catch (Exception e) {
            startForeground(MEDIA_NOTIFICATION_ID, mediaNotification);
        }

        try {
            NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null && NotificationManagerCompat.from(this).areNotificationsEnabled()) {
                nm.notify(MEDIA_NOTIFICATION_ID, mediaNotification);
                nm.notify(CHECKLIST_NOTIFICATION_ID, checklistNotification);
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

    private void initMediaSession() {
        try {
            mediaSession = new MediaSession(this, "G50FitplanLiveWorkout");
            mediaSession.setSessionActivity(buildActivityIntent("open_app", -1, 500));
            mediaSession.setCallback(new MediaSession.Callback() {
                @Override
                public void onSkipToPrevious() {
                    LiveWorkoutPlugin.dispatchAction("prev_exercise", -1);
                }

                @Override
                public void onPlay() {
                    handlePrimaryMediaTap();
                }

                @Override
                public void onPause() {
                    handlePrimaryMediaTap();
                }

                @Override
                public void onSkipToNext() {
                    LiveWorkoutPlugin.dispatchAction("next_exercise", -1);
                }

                @Override
                public void onCustomAction(@NonNull String action, @Nullable Bundle extras) {
                    LiveWorkoutPlugin.dispatchAction(action, -1);
                }
            });
            mediaSession.setActive(true);
        } catch (Exception ignored) {
            mediaSession = null;
        }
    }

    private void handlePrimaryMediaTap() {
        if (currentIsResting) {
            LiveWorkoutPlugin.dispatchAction("skip_rest", -1);
        } else {
            LiveWorkoutPlugin.dispatchAction("toggle_set", currentNextIncompleteIdx);
        }
    }

    private void releaseMediaSession() {
        if (mediaSession != null) {
            try {
                mediaSession.setActive(false);
                mediaSession.release();
            } catch (Exception ignored) {
            }
            mediaSession = null;
        }
    }

    private void stopForegroundCompat() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
            stopForeground(STOP_FOREGROUND_REMOVE);
        } else {
            stopForeground(true);
        }
    }

    private void ensureNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel channel = new NotificationChannel(
                CHANNEL_ID,
                "აქტიური ვარჯიშის პლეიერი და ჩექლისტი",
                NotificationManager.IMPORTANCE_DEFAULT
            );
            channel.setDescription("ვარჯიშის მართვა გარე ეკრანზე აუდიო პლეიერის და ჩექლისტის სახით");
            channel.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
            channel.setShowBadge(false);
            channel.enableVibration(false);
            channel.setSound(null, null);
            NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null) {
                nm.createNotificationChannel(channel);
            }
        }
    }

    private static class WorkoutData {
        String exerciseName = "G50 fitplan";
        String muscleGroup = "";
        boolean exerciseCompleted = false;
        int exerciseIndex = 0;
        int totalExercises = 1;
        boolean hasPrev = false;
        boolean hasNext = false;
        boolean isResting = false;
        int restSecondsLeft = 0;
        boolean hasInstruction = true;
        boolean showInstructionBox = false;
        String instructionText = "";
        int nextIncompleteIdx = 0;
        JSONArray setsArray = new JSONArray();
    }

    private WorkoutData parsePayload(@Nullable String payloadJson) {
        WorkoutData d = new WorkoutData();
        if (payloadJson != null) {
            try {
                JSONObject obj = new JSONObject(payloadJson);
                d.exerciseName = obj.optString("exerciseName", d.exerciseName);
                d.muscleGroup = obj.optString("muscleGroup", "");
                d.exerciseCompleted = obj.optBoolean("exerciseCompleted", false);
                d.exerciseIndex = obj.optInt("exerciseIndex", 0);
                d.totalExercises = Math.max(1, obj.optInt("totalExercises", 1));
                d.hasPrev = obj.optBoolean("hasPrev", d.exerciseIndex > 0);
                d.hasNext = obj.optBoolean("hasNext", d.exerciseIndex + 1 < d.totalExercises);
                d.isResting = obj.optBoolean("isResting", false);
                d.restSecondsLeft = Math.max(0, obj.optInt("restSecondsLeft", 0));
                d.hasInstruction = obj.optBoolean("hasInstruction", true);
                d.showInstructionBox = obj.optBoolean("showInstructionBox", false);
                d.instructionText = obj.optString("instructionText", "");
                d.nextIncompleteIdx = Math.max(0, obj.optInt("nextSetNumber", 1) - 1);
                JSONArray arr = obj.optJSONArray("sets");
                if (arr != null) d.setsArray = arr;
            } catch (Exception ignored) {
            }
        }
        return d;
    }

    private String formatActiveSubtitle(WorkoutData d) {
        String restStr = String.format(Locale.US, "%02d:%02d", d.restSecondsLeft / 60, d.restSecondsLeft % 60);
        int setCount = Math.max(1, Math.min(MAX_SETS_UI, d.setsArray.length()));
        if (d.showInstructionBox && !d.instructionText.isEmpty()) {
            return "ℹ " + d.instructionText;
        }
        if (d.isResting) {
            return "⏳ შესვენება: " + restStr + " • შემდეგი: სეტი " + Math.min(d.nextIncompleteIdx + 1, setCount) + "/" + setCount;
        }
        if (d.exerciseCompleted) {
            return "✓ ყველა სეტი შესრულდა (" + setCount + "/" + setCount + ")";
        }
        String activeSummary = "";
        if (d.nextIncompleteIdx < d.setsArray.length()) {
            JSONObject sObj = d.setsArray.optJSONObject(d.nextIncompleteIdx);
            if (sObj != null) {
                String w = sObj.optString("weightLabel", "");
                String r = sObj.optString("repsLabel", "");
                if (!w.isEmpty() && !r.isEmpty()) activeSummary = " • " + w + " ×" + r;
                else if (!w.isEmpty()) activeSummary = " • " + w;
                else if (!r.isEmpty()) activeSummary = " • ×" + r;
            }
        }
        String musclePrefix = d.muscleGroup.isEmpty() ? "" : (d.muscleGroup + " • ");
        return musclePrefix + "სეტი " + Math.min(d.nextIncompleteIdx + 1, setCount) + "/" + setCount + activeSummary;
    }

    private void updateMediaSession(WorkoutData d) {
        if (mediaSession == null) return;
        try {
            int setCount = Math.max(1, Math.min(MAX_SETS_UI, d.setsArray.length()));
            int completedCount = 0;
            for (int i = 0; i < d.setsArray.length(); i++) {
                JSONObject sObj = d.setsArray.optJSONObject(i);
                if (sObj != null && sObj.optBoolean("completed", false)) {
                    completedCount++;
                }
            }

            long durationMs = setCount * 1000L;
            long positionMs = Math.min(durationMs, completedCount * 1000L);
            String title = d.exerciseName + " (" + (d.exerciseIndex + 1) + "/" + d.totalExercises + ")";
            String artist = formatActiveSubtitle(d);
            String album = "G50 fitplan • " + completedCount + "/" + setCount + " სეტი";

            Bitmap coverBitmap = buildCoverBitmap(d, completedCount, setCount);

            MediaMetadata.Builder metaBuilder = new MediaMetadata.Builder()
                .putString(MediaMetadata.METADATA_KEY_TITLE, title)
                .putString(MediaMetadata.METADATA_KEY_ARTIST, artist)
                .putString(MediaMetadata.METADATA_KEY_ALBUM, album)
                .putLong(MediaMetadata.METADATA_KEY_DURATION, durationMs)
                .putBitmap(MediaMetadata.METADATA_KEY_ALBUM_ART, coverBitmap);
            mediaSession.setMetadata(metaBuilder.build());

            long actions = PlaybackState.ACTION_SKIP_TO_PREVIOUS
                | PlaybackState.ACTION_PLAY
                | PlaybackState.ACTION_PAUSE
                | PlaybackState.ACTION_PLAY_PAUSE
                | PlaybackState.ACTION_SKIP_TO_NEXT;

            PlaybackState.Builder stateBuilder = new PlaybackState.Builder()
                .setActions(actions)
                .setState(PlaybackState.STATE_PLAYING, positionMs, 1.0f);

            stateBuilder.addCustomAction(
                new PlaybackState.CustomAction.Builder(
                    "toggle_exercise",
                    d.exerciseCompleted ? "მოხსნა" : "დასრულება",
                    R.drawable.ic_media_done
                ).build()
            );
            stateBuilder.addCustomAction(
                new PlaybackState.CustomAction.Builder(
                    "toggle_instruction",
                    "ინსტრუქცია",
                    R.drawable.ic_media_info
                ).build()
            );

            mediaSession.setPlaybackState(stateBuilder.build());
            mediaSession.setActive(true);
        } catch (Exception ignored) {
        }
    }

    private Bitmap buildCoverBitmap(WorkoutData d, int completedCount, int setCount) {
        int size = 512;
        Bitmap bmp = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888);
        Canvas canvas = new Canvas(bmp);

        // Background
        canvas.drawColor(Color.parseColor("#0B1221"));

        Paint borderPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        borderPaint.setStyle(Paint.Style.STROKE);
        borderPaint.setStrokeWidth(6f);
        borderPaint.setColor(Color.parseColor("#EA580C"));
        canvas.drawRoundRect(new RectF(10f, 10f, size - 10f, size - 10f), 28f, 28f, borderPaint);

        TextPaint labelPaint = new TextPaint(Paint.ANTI_ALIAS_FLAG);
        labelPaint.setColor(Color.parseColor("#FB923C"));
        labelPaint.setTextSize(24f);
        labelPaint.setTypeface(Typeface.create(Typeface.DEFAULT, Typeface.BOLD));
        canvas.drawText("G50 FITPLAN • " + (d.exerciseIndex + 1) + " / " + d.totalExercises, 32f, 54f, labelPaint);

        // Exercise title
        TextPaint titlePaint = new TextPaint(Paint.ANTI_ALIAS_FLAG);
        titlePaint.setColor(Color.WHITE);
        titlePaint.setTextSize(34f);
        titlePaint.setTypeface(Typeface.create(Typeface.DEFAULT, Typeface.BOLD));
        CharSequence ellipTitle = TextUtils.ellipsize(d.exerciseName, titlePaint, size - 64f, TextUtils.TruncateAt.END);
        canvas.drawText(ellipTitle, 0, ellipTitle.length(), 32f, 104f, titlePaint);

        // Muscle subtitle
        TextPaint subPaint = new TextPaint(Paint.ANTI_ALIAS_FLAG);
        subPaint.setColor(Color.parseColor("#94A3B8"));
        subPaint.setTextSize(23f);
        String subStr = d.muscleGroup.isEmpty()
            ? ("შესრულებულია: " + completedCount + " / " + setCount)
            : (d.muscleGroup + " • " + completedCount + "/" + setCount + " სეტი");
        CharSequence ellipSub = TextUtils.ellipsize(subStr, subPaint, size - 64f, TextUtils.TruncateAt.END);
        canvas.drawText(ellipSub, 0, ellipSub.length(), 32f, 140f, subPaint);

        // Rest or Instruction banner
        float yCursor = 166f;
        if (d.isResting) {
            String restStr = String.format(Locale.US, "%02d:%02d", d.restSecondsLeft / 60, d.restSecondsLeft % 60);
            Paint restBg = new Paint(Paint.ANTI_ALIAS_FLAG);
            restBg.setColor(Color.parseColor("#2E160B"));
            canvas.drawRoundRect(new RectF(32f, yCursor, size - 32f, yCursor + 54f), 14f, 14f, restBg);
            Paint restStroke = new Paint(Paint.ANTI_ALIAS_FLAG);
            restStroke.setStyle(Paint.Style.STROKE);
            restStroke.setStrokeWidth(2.5f);
            restStroke.setColor(Color.parseColor("#EA580C"));
            canvas.drawRoundRect(new RectF(32f, yCursor, size - 32f, yCursor + 54f), 14f, 14f, restStroke);

            TextPaint restText = new TextPaint(Paint.ANTI_ALIAS_FLAG);
            restText.setColor(Color.parseColor("#FDBA74"));
            restText.setTextSize(25f);
            restText.setTypeface(Typeface.create(Typeface.DEFAULT, Typeface.BOLD));
            canvas.drawText("⏳ შესვენება: " + restStr, 50f, yCursor + 36f, restText);
            yCursor += 70f;
        } else if (d.showInstructionBox && !d.instructionText.isEmpty()) {
            Paint tipBg = new Paint(Paint.ANTI_ALIAS_FLAG);
            tipBg.setColor(Color.parseColor("#162033"));
            canvas.drawRoundRect(new RectF(32f, yCursor, size - 32f, yCursor + 66f), 14f, 14f, tipBg);
            TextPaint tipPaint = new TextPaint(Paint.ANTI_ALIAS_FLAG);
            tipPaint.setColor(Color.parseColor("#E2E8F0"));
            tipPaint.setTextSize(21f);
            CharSequence tipEllip = TextUtils.ellipsize("ℹ " + d.instructionText, tipPaint, size - 92f, TextUtils.TruncateAt.END);
            canvas.drawText(tipEllip, 0, tipEllip.length(), 46f, yCursor + 41f, tipPaint);
            yCursor += 82f;
        }

        // Draw up to 6 set chips in a clean grid (2 columns)
        Paint boxBg = new Paint(Paint.ANTI_ALIAS_FLAG);
        Paint boxStroke = new Paint(Paint.ANTI_ALIAS_FLAG);
        boxStroke.setStyle(Paint.Style.STROKE);
        boxStroke.setStrokeWidth(2.5f);

        TextPaint chipMain = new TextPaint(Paint.ANTI_ALIAS_FLAG);
        chipMain.setTextSize(23f);
        chipMain.setTypeface(Typeface.create(Typeface.DEFAULT, Typeface.BOLD));

        TextPaint chipSub = new TextPaint(Paint.ANTI_ALIAS_FLAG);
        chipSub.setTextSize(19f);

        int count = Math.min(MAX_SETS_UI, d.setsArray.length());
        float colWidth = (size - 64f - 16f) / 2f;
        float rowHeight = 76f;

        for (int i = 0; i < count; i++) {
            int row = i / 2;
            int col = i % 2;
            float left = 32f + col * (colWidth + 16f);
            float top = yCursor + row * (rowHeight + 12f);
            if (top + rowHeight > size - 20f) break;

            JSONObject sObj = d.setsArray.optJSONObject(i);
            boolean done = sObj != null && sObj.optBoolean("completed", false);
            boolean isNext = !done && i == d.nextIncompleteIdx;
            String wLabel = sObj != null ? sObj.optString("weightLabel", "") : "";
            String rLabel = sObj != null ? sObj.optString("repsLabel", "") : "";

            boxBg.setColor(Color.parseColor(done ? "#064E3B" : (isNext ? "#2E160B" : "#162033")));
            boxStroke.setColor(Color.parseColor(done ? "#10B981" : (isNext ? "#EA580C" : "#334155")));

            RectF rect = new RectF(left, top, left + colWidth, top + rowHeight);
            canvas.drawRoundRect(rect, 14f, 14f, boxBg);
            canvas.drawRoundRect(rect, 14f, 14f, boxStroke);

            String head = (done ? "✓ " : "") + "სეტი " + (i + 1);
            chipMain.setColor(Color.parseColor(done ? "#A7F3D0" : "#FFFFFF"));
            canvas.drawText(head, left + 14f, top + 30f, chipMain);

            String detail = (!wLabel.isEmpty() ? wLabel : "—") + (!rLabel.isEmpty() ? (" ×" + rLabel) : "");
            chipSub.setColor(Color.parseColor(done ? "#6EE7B7" : "#CBD5E1"));
            canvas.drawText(detail, left + 14f, top + 59f, chipSub);
        }

        return bmp;
    }

    private Notification buildMediaPlayerNotification(WorkoutData d) {
        String title = d.exerciseName + " (" + (d.exerciseIndex + 1) + "/" + d.totalExercises + ")";
        String subtitle = formatActiveSubtitle(d);

        Notification.Builder builder = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
            ? new Notification.Builder(this, CHANNEL_ID)
            : new Notification.Builder(this);

        builder.setSmallIcon(R.drawable.ic_stat_workout)
            .setContentTitle(title)
            .setContentText(subtitle)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setVisibility(Notification.VISIBILITY_PUBLIC)
            .setCategory(Notification.CATEGORY_WORKOUT)
            .setContentIntent(buildActivityIntent("open_app", -1, 500));

        Notification.Action prevAction = new Notification.Action.Builder(
            Icon.createWithResource(this, R.drawable.ic_media_prev),
            "წინა",
            buildActionBroadcast("prev_exercise", -1, 103)
        ).build();

        Notification.Action primaryAction = new Notification.Action.Builder(
            Icon.createWithResource(this, d.isResting ? R.drawable.ic_media_next : R.drawable.ic_media_check),
            d.isResting ? "მოხსნა" : "სეტი ✓",
            buildActionBroadcast(d.isResting ? "skip_rest" : "toggle_set", d.isResting ? -1 : d.nextIncompleteIdx, 104)
        ).build();

        Notification.Action nextAction = new Notification.Action.Builder(
            Icon.createWithResource(this, R.drawable.ic_media_next),
            "შემდეგი",
            buildActionBroadcast("next_exercise", -1, 105)
        ).build();

        Notification.Action doneAction = new Notification.Action.Builder(
            Icon.createWithResource(this, R.drawable.ic_media_done),
            "ვარჯიში",
            buildActionBroadcast("toggle_exercise", -1, 106)
        ).build();

        Notification.Action infoAction = new Notification.Action.Builder(
            Icon.createWithResource(this, R.drawable.ic_media_info),
            "ინსტრუქცია",
            buildActionBroadcast("toggle_instruction", -1, 107)
        ).build();

        builder.addAction(prevAction);
        builder.addAction(primaryAction);
        builder.addAction(nextAction);
        builder.addAction(doneAction);
        builder.addAction(infoAction);

        Notification.MediaStyle mediaStyle = new Notification.MediaStyle()
            .setShowActionsInCompactView(0, 1, 2);
        if (mediaSession != null) {
            mediaStyle.setMediaSession(mediaSession.getSessionToken());
        }
        builder.setStyle(mediaStyle);

        return builder.build();
    }

    private Notification buildChecklistNotification(WorkoutData d) {
        String restStr = String.format(Locale.US, "%02d:%02d", d.restSecondsLeft / 60, d.restSecondsLeft % 60);
        int setCount = Math.min(MAX_SETS_UI, d.setsArray.length());

        RemoteViews collapsed = new RemoteViews(getPackageName(), R.layout.notification_workout_collapsed);
        collapsed.setTextViewText(R.id.collapsed_title, d.exerciseName + " (" + (d.exerciseIndex + 1) + "/" + d.totalExercises + ")");

        String collapsedSub = formatActiveSubtitle(d);
        collapsed.setTextViewText(R.id.collapsed_subtitle, collapsedSub);

        collapsed.setInt(
            R.id.collapsed_checkbox,
            "setBackgroundResource",
            d.exerciseCompleted ? R.drawable.bg_notif_checkbox_checked : R.drawable.bg_notif_checkbox_unchecked
        );
        collapsed.setTextViewText(R.id.collapsed_checkbox, d.exerciseCompleted ? "✓" : "");
        collapsed.setOnClickPendingIntent(R.id.collapsed_checkbox, buildActionBroadcast("toggle_exercise", -1, 101));
        collapsed.setOnClickPendingIntent(R.id.collapsed_body, buildActivityIntent("open_app", -1, 102));
        collapsed.setOnClickPendingIntent(R.id.collapsed_btn_prev, buildActionBroadcast("prev_exercise", -1, 103));
        collapsed.setTextColor(R.id.collapsed_btn_prev, Color.parseColor(d.hasPrev ? "#FFFFFF" : "#475569"));
        collapsed.setOnClickPendingIntent(
            R.id.collapsed_btn_primary,
            buildActionBroadcast(d.isResting ? "skip_rest" : "toggle_set", d.isResting ? -1 : d.nextIncompleteIdx, 104)
        );
        collapsed.setTextViewText(R.id.collapsed_btn_primary, d.isResting ? "⏭" : "✓");
        collapsed.setOnClickPendingIntent(R.id.collapsed_btn_next, buildActionBroadcast("next_exercise", -1, 105));

        RemoteViews expanded = new RemoteViews(getPackageName(), R.layout.notification_workout_expanded);
        expanded.setTextViewText(R.id.tv_exercise_name, d.exerciseName);
        expanded.setTextViewText(
            R.id.tv_muscle_group,
            d.muscleGroup.isEmpty() ? ("ვარჯიში " + (d.exerciseIndex + 1) + "/" + d.totalExercises) : d.muscleGroup
        );
        expanded.setInt(
            R.id.btn_toggle_exercise,
            "setBackgroundResource",
            d.exerciseCompleted ? R.drawable.bg_notif_checkbox_checked : R.drawable.bg_notif_checkbox_unchecked
        );
        expanded.setTextViewText(R.id.btn_toggle_exercise, d.exerciseCompleted ? "✓" : "");
        expanded.setOnClickPendingIntent(R.id.btn_toggle_exercise, buildActionBroadcast("toggle_exercise", -1, 201));
        expanded.setOnClickPendingIntent(R.id.header_info_box, buildActivityIntent("open_app", -1, 202));

        expanded.setViewVisibility(R.id.btn_instruction, (d.hasInstruction || !d.instructionText.isEmpty()) ? View.VISIBLE : View.GONE);
        expanded.setTextViewText(R.id.btn_instruction, d.showInstructionBox ? "✕ დახურვა" : "▶ ინსტრუქცია");
        expanded.setOnClickPendingIntent(
            R.id.btn_instruction,
            !d.instructionText.isEmpty()
                ? buildActionBroadcast("toggle_instruction", -1, 203)
                : buildActivityIntent("open_instruction", -1, 203)
        );

        boolean showBox = d.showInstructionBox && !d.instructionText.isEmpty();
        expanded.setViewVisibility(R.id.layout_instruction_box, showBox ? View.VISIBLE : View.GONE);
        if (showBox) {
            expanded.setTextViewText(R.id.tv_instruction_text, d.instructionText);
            expanded.setViewVisibility(R.id.btn_open_video, d.hasInstruction ? View.VISIBLE : View.GONE);
            expanded.setOnClickPendingIntent(R.id.btn_open_video, buildActivityIntent("open_instruction", -1, 206));
        }

        expanded.setViewVisibility(R.id.layout_rest_bar, d.isResting ? View.VISIBLE : View.GONE);
        if (d.isResting) {
            expanded.setTextViewText(R.id.tv_rest_timer, "⏳ შესვენება: " + restStr);
            expanded.setOnClickPendingIntent(R.id.btn_add_rest, buildActionBroadcast("add_rest_15", -1, 204));
            expanded.setOnClickPendingIntent(R.id.btn_skip_rest, buildActionBroadcast("skip_rest", -1, 205));
        }

        int[] boxIds = {
            R.id.btn_set_0, R.id.btn_set_1, R.id.btn_set_2,
            R.id.btn_set_3, R.id.btn_set_4, R.id.btn_set_5
        };
        int[] numIds = {
            R.id.tv_set_num_0, R.id.tv_set_num_1, R.id.tv_set_num_2,
            R.id.tv_set_num_3, R.id.tv_set_num_4, R.id.tv_set_num_5
        };
        int[] weightIds = {
            R.id.tv_set_weight_0, R.id.tv_set_weight_1, R.id.tv_set_weight_2,
            R.id.tv_set_weight_3, R.id.tv_set_weight_4, R.id.tv_set_weight_5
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
            expanded.setTextViewText(numIds[i], done ? "✓" : String.valueOf(i + 1));
            expanded.setTextColor(numIds[i], Color.parseColor(done ? "#6EE7B7" : "#CBD5E1"));

            if (!wLabel.isEmpty()) {
                expanded.setViewVisibility(weightIds[i], View.VISIBLE);
                expanded.setTextViewText(weightIds[i], wLabel);
                expanded.setTextColor(weightIds[i], Color.parseColor(done ? "#A7F3D0" : "#FFFFFF"));
            } else {
                expanded.setViewVisibility(weightIds[i], View.GONE);
            }

            if (!rLabel.isEmpty()) {
                expanded.setViewVisibility(repsIds[i], View.VISIBLE);
                expanded.setTextViewText(repsIds[i], "×" + rLabel);
                expanded.setTextColor(repsIds[i], Color.parseColor(done ? "#6EE7B7" : "#94A3B8"));
            } else {
                expanded.setViewVisibility(repsIds[i], View.GONE);
            }

            expanded.setOnClickPendingIntent(boxIds[i], buildActionBroadcast("toggle_set", i, 300 + i));
        }

        expanded.setTextColor(R.id.btn_prev_exercise, Color.parseColor(d.hasPrev ? "#FFFFFF" : "#475569"));
        expanded.setOnClickPendingIntent(R.id.btn_prev_exercise, buildActionBroadcast("prev_exercise", -1, 401));
        expanded.setTextViewText(R.id.tv_exercise_counter, (d.exerciseIndex + 1) + " / " + d.totalExercises);
        expanded.setOnClickPendingIntent(R.id.tv_exercise_counter, buildActivityIntent("open_app", -1, 402));
        expanded.setTextViewText(R.id.btn_next_exercise, d.hasNext ? "შემდეგი ▶" : "🏆 დასრულება");
        expanded.setOnClickPendingIntent(R.id.btn_next_exercise, buildActionBroadcast("next_exercise", -1, 403));

        return new NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_stat_workout)
            .setContentTitle(d.exerciseName + " (" + (d.exerciseIndex + 1) + "/" + d.totalExercises + ")")
            .setContentText(collapsedSub)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setPriority(NotificationCompat.PRIORITY_DEFAULT)
            .setCategory(NotificationCompat.CATEGORY_WORKOUT)
            .setStyle(new NotificationCompat.DecoratedCustomViewStyle())
            .setCustomContentView(collapsed)
            .setCustomBigContentView(expanded)
            .setContentIntent(buildActivityIntent("open_app", -1, 501))
            .build();
    }

    private PendingIntent buildActionBroadcast(String action, int setIndex, int requestCode) {
        Intent intent = new Intent(this, LiveWorkoutReceiver.class);
        intent.setAction("ge.g50fitplan.app.ACTION_" + action + "_" + setIndex);
        intent.putExtra(EXTRA_ACTION, action);
        intent.putExtra(EXTRA_SET_INDEX, setIndex);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            flags |= PendingIntent.FLAG_IMMUTABLE;
        }
        return PendingIntent.getBroadcast(this, requestCode, intent, flags);
    }

    private PendingIntent buildActivityIntent(String action, int setIndex, int requestCode) {
        Intent intent = new Intent(this, MainActivity.class);
        intent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        intent.putExtra(EXTRA_ACTION, action);
        intent.putExtra(EXTRA_SET_INDEX, setIndex);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            flags |= PendingIntent.FLAG_IMMUTABLE;
        }
        return PendingIntent.getActivity(this, requestCode, intent, flags);
    }
}
