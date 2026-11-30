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
import android.graphics.Color;
import android.os.Build;
import android.os.IBinder;
import android.view.View;
import android.widget.RemoteViews;

import androidx.annotation.Nullable;
import androidx.core.app.NotificationCompat;
import androidx.core.content.ContextCompat;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.Locale;

public class LiveWorkoutService extends Service {
    public static final String CHANNEL_ID = "g50_live_workout_checklist_v2";
    public static final int NOTIFICATION_ID = 5050;
    public static final String EXTRA_PAYLOAD = "extra_payload";
    public static final String EXTRA_ACTION = "extra_live_action";
    public static final String EXTRA_SET_INDEX = "extra_live_set_index";
    private static final String ACTION_STOP = "ge.g50fitplan.app.STOP_LIVE_WORKOUT";
    private static final String PREFS_NAME = "g50_live_workout_prefs";
    private static final String KEY_LAST_PAYLOAD = "last_payload_json";

    private static final int MAX_SETS_UI = 6;

    public static void startOrUpdate(Context context, String payloadJson) {
        if (context == null || payloadJson == null) return;
        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        prefs.edit().putString(KEY_LAST_PAYLOAD, payloadJson).apply();

        Intent intent = new Intent(context, LiveWorkoutService.class);
        intent.putExtra(EXTRA_PAYLOAD, payloadJson);
        try {
            ContextCompat.startForegroundService(context, intent);
        } catch (Exception ignored) {
            // Fallback if Android restricts background FGS start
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
            nm.cancel(NOTIFICATION_ID);
        }
    }

    @Override
    public void onCreate() {
        super.onCreate();
        ensureNotificationChannel();
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent != null && ACTION_STOP.equals(intent.getAction())) {
            stopForegroundCompat();
            stopSelf();
            return START_NOT_STICKY;
        }

        String payloadJson = intent != null ? intent.getStringExtra(EXTRA_PAYLOAD) : null;
        if (payloadJson == null) {
            SharedPreferences prefs = getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
            payloadJson = prefs.getString(KEY_LAST_PAYLOAD, null);
        }
        Notification notification = buildNotification(payloadJson);

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
            startForeground(NOTIFICATION_ID, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE);
        } else {
            startForeground(NOTIFICATION_ID, notification);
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

    private void ensureNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel channel = new NotificationChannel(
                CHANNEL_ID,
                "აქტიური ვარჯიშის ჩექლისტი",
                NotificationManager.IMPORTANCE_DEFAULT
            );
            channel.setDescription("ვარჯიშის მიმდინარე სეტები და მართვა გარე ეკრანზე");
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

    private Notification buildNotification(@Nullable String payloadJson) {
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

        if (payloadJson != null) {
            try {
                JSONObject obj = new JSONObject(payloadJson);
                exerciseName = obj.optString("exerciseName", exerciseName);
                muscleGroup = obj.optString("muscleGroup", "");
                exerciseCompleted = obj.optBoolean("exerciseCompleted", false);
                exerciseIndex = obj.optInt("exerciseIndex", 0);
                totalExercises = Math.max(1, obj.optInt("totalExercises", 1));
                hasPrev = obj.optBoolean("hasPrev", exerciseIndex > 0);
                hasNext = obj.optBoolean("hasNext", exerciseIndex + 1 < totalExercises);
                isResting = obj.optBoolean("isResting", false);
                restSecondsLeft = Math.max(0, obj.optInt("restSecondsLeft", 0));
                hasInstruction = obj.optBoolean("hasInstruction", true);
                showInstructionBox = obj.optBoolean("showInstructionBox", false);
                instructionText = obj.optString("instructionText", "");
                nextIncompleteIdx = Math.max(0, obj.optInt("nextSetNumber", 1) - 1);
                JSONArray arr = obj.optJSONArray("sets");
                if (arr != null) setsArray = arr;
            } catch (Exception ignored) {
            }
        }

        String restStr = String.format(Locale.US, "%02d:%02d", restSecondsLeft / 60, restSecondsLeft % 60);
        int setCount = Math.min(MAX_SETS_UI, setsArray.length());

        // Collapsed RemoteViews
        RemoteViews collapsed = new RemoteViews(getPackageName(), R.layout.notification_workout_collapsed);
        collapsed.setTextViewText(R.id.collapsed_title, exerciseName + " (" + (exerciseIndex + 1) + "/" + totalExercises + ")");

        String collapsedSub;
        if (isResting) {
            collapsedSub = "⏳ შესვენება: " + restStr;
        } else if (exerciseCompleted) {
            collapsedSub = "✓ ყველა სეტი შესრულდა (" + setCount + "/" + setCount + ")";
        } else {
            String activeSummary = "";
            if (nextIncompleteIdx < setsArray.length()) {
                JSONObject sObj = setsArray.optJSONObject(nextIncompleteIdx);
                if (sObj != null) {
                    String w = sObj.optString("weightLabel", "");
                    String r = sObj.optString("repsLabel", "");
                    if (!w.isEmpty() && !r.isEmpty()) activeSummary = " • " + w + " ×" + r;
                    else if (!w.isEmpty()) activeSummary = " • " + w;
                    else if (!r.isEmpty()) activeSummary = " • ×" + r;
                }
            }
            collapsedSub = "სეტი " + Math.min(nextIncompleteIdx + 1, Math.max(1, setCount)) + "/" + Math.max(1, setCount) + activeSummary;
        }
        collapsed.setTextViewText(R.id.collapsed_subtitle, collapsedSub);

        collapsed.setInt(
            R.id.collapsed_checkbox,
            "setBackgroundResource",
            exerciseCompleted ? R.drawable.bg_notif_checkbox_checked : R.drawable.bg_notif_checkbox_unchecked
        );
        collapsed.setTextViewText(R.id.collapsed_checkbox, exerciseCompleted ? "✓" : "");
        collapsed.setOnClickPendingIntent(R.id.collapsed_checkbox, buildActionBroadcast("toggle_exercise", -1, 101));
        collapsed.setOnClickPendingIntent(R.id.collapsed_body, buildActivityIntent("open_app", -1, 102));
        collapsed.setOnClickPendingIntent(R.id.collapsed_btn_prev, buildActionBroadcast("prev_exercise", -1, 103));
        collapsed.setTextColor(R.id.collapsed_btn_prev, Color.parseColor(hasPrev ? "#FFFFFF" : "#475569"));
        collapsed.setOnClickPendingIntent(
            R.id.collapsed_btn_primary,
            buildActionBroadcast(isResting ? "skip_rest" : "toggle_set", isResting ? -1 : nextIncompleteIdx, 104)
        );
        collapsed.setTextViewText(R.id.collapsed_btn_primary, isResting ? "⏭" : "✓");
        collapsed.setOnClickPendingIntent(R.id.collapsed_btn_next, buildActionBroadcast("next_exercise", -1, 105));

        // Expanded RemoteViews (mirrors in-app ExerciseCard screenshot + Prev/Next switcher)
        RemoteViews expanded = new RemoteViews(getPackageName(), R.layout.notification_workout_expanded);
        expanded.setTextViewText(R.id.tv_exercise_name, exerciseName);
        expanded.setTextViewText(
            R.id.tv_muscle_group,
            muscleGroup.isEmpty() ? ("ვარჯიში " + (exerciseIndex + 1) + "/" + totalExercises) : muscleGroup
        );
        expanded.setInt(
            R.id.btn_toggle_exercise,
            "setBackgroundResource",
            exerciseCompleted ? R.drawable.bg_notif_checkbox_checked : R.drawable.bg_notif_checkbox_unchecked
        );
        expanded.setTextViewText(R.id.btn_toggle_exercise, exerciseCompleted ? "✓" : "");
        expanded.setOnClickPendingIntent(R.id.btn_toggle_exercise, buildActionBroadcast("toggle_exercise", -1, 201));
        expanded.setOnClickPendingIntent(R.id.header_info_box, buildActivityIntent("open_app", -1, 202));

        expanded.setViewVisibility(R.id.btn_instruction, (hasInstruction || !instructionText.isEmpty()) ? View.VISIBLE : View.GONE);
        expanded.setTextViewText(R.id.btn_instruction, showInstructionBox ? "✕ დახურვა" : "▶ ინსტრუქცია");
        expanded.setOnClickPendingIntent(
            R.id.btn_instruction,
            !instructionText.isEmpty()
                ? buildActionBroadcast("toggle_instruction", -1, 203)
                : buildActivityIntent("open_instruction", -1, 203)
        );

        boolean showBox = showInstructionBox && !instructionText.isEmpty();
        expanded.setViewVisibility(R.id.layout_instruction_box, showBox ? View.VISIBLE : View.GONE);
        if (showBox) {
            expanded.setTextViewText(R.id.tv_instruction_text, instructionText);
            expanded.setViewVisibility(R.id.btn_open_video, hasInstruction ? View.VISIBLE : View.GONE);
            expanded.setOnClickPendingIntent(R.id.btn_open_video, buildActivityIntent("open_instruction", -1, 206));
        }

        // Rest strip
        expanded.setViewVisibility(R.id.layout_rest_bar, isResting ? View.VISIBLE : View.GONE);
        if (isResting) {
            expanded.setTextViewText(R.id.tv_rest_timer, "⏳ შესვენება: " + restStr);
            expanded.setOnClickPendingIntent(R.id.btn_add_rest, buildActionBroadcast("add_rest_15", -1, 204));
            expanded.setOnClickPendingIntent(R.id.btn_skip_rest, buildActionBroadcast("skip_rest", -1, 205));
        }

        // Set Boxes 0..5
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

            JSONObject sObj = setsArray.optJSONObject(i);
            boolean done = sObj != null && sObj.optBoolean("completed", false);
            String wLabel = sObj != null ? sObj.optString("weightLabel", "") : "";
            String rLabel = sObj != null ? sObj.optString("repsLabel", "") : "";

            boolean isTargetNext = !done && i == nextIncompleteIdx;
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

        // Bottom Prev / Counter / Next switcher bar
        expanded.setTextColor(R.id.btn_prev_exercise, Color.parseColor(hasPrev ? "#FFFFFF" : "#475569"));
        expanded.setOnClickPendingIntent(R.id.btn_prev_exercise, buildActionBroadcast("prev_exercise", -1, 401));
        expanded.setTextViewText(R.id.tv_exercise_counter, (exerciseIndex + 1) + " / " + totalExercises);
        expanded.setOnClickPendingIntent(R.id.tv_exercise_counter, buildActivityIntent("open_app", -1, 402));
        expanded.setTextViewText(R.id.btn_next_exercise, hasNext ? "შემდეგი ▶" : "🏆 დასრულება");
        expanded.setOnClickPendingIntent(R.id.btn_next_exercise, buildActionBroadcast("next_exercise", -1, 403));

        return new NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_stat_workout)
            .setContentTitle(exerciseName + " (" + (exerciseIndex + 1) + "/" + totalExercises + ")")
            .setContentText(collapsedSub)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setSilent(true)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setPriority(NotificationCompat.PRIORITY_DEFAULT)
            .setCategory(NotificationCompat.CATEGORY_WORKOUT)
            .setStyle(new NotificationCompat.DecoratedCustomViewStyle())
            .setCustomContentView(collapsed)
            .setCustomBigContentView(expanded)
            .setContentIntent(buildActivityIntent("open_app", -1, 500))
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
