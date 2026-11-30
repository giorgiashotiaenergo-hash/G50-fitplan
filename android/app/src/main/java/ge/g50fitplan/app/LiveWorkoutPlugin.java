package ge.g50fitplan.app;

import android.Manifest;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;

import androidx.core.app.NotificationManagerCompat;

import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

@CapacitorPlugin(
    name = "LiveWorkout",
    permissions = {
        @Permission(
            alias = "notifications",
            strings = { Manifest.permission.POST_NOTIFICATIONS }
        )
    }
)
public class LiveWorkoutPlugin extends Plugin {
    private static LiveWorkoutPlugin activeInstance;
    private static String pendingAction = null;
    private static int pendingSetIndex = -1;
    private static String pendingSyncPayload = null;
    private static boolean deniedInSession = false;

    @Override
    public void load() {
        super.load();
        activeInstance = this;
        flushPendingAction();
    }

    @Override
    protected void handleOnDestroy() {
        if (activeInstance == this) {
            activeInstance = null;
        }
        super.handleOnDestroy();
    }

    @PluginMethod
    public void sync(PluginCall call) {
        JSObject data = call.getData();
        if (data == null) {
            call.reject("Missing workout payload");
            return;
        }
        String payloadStr = data.toString();

        if (!NotificationManagerCompat.from(getContext()).areNotificationsEnabled()) {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU && !deniedInSession) {
                pendingSyncPayload = payloadStr;
                requestPermissionForAlias("notifications", call, "notificationsSyncPermCallback");
                return;
            }
            call.resolve();
            return;
        }

        LiveWorkoutService.startOrUpdate(getContext(), payloadStr);
        call.resolve();
    }

    @PermissionCallback
    private void notificationsSyncPermCallback(PluginCall call) {
        boolean enabled = getPermissionState("notifications") == PermissionState.GRANTED
            || NotificationManagerCompat.from(getContext()).areNotificationsEnabled();

        if (enabled && pendingSyncPayload != null) {
            deniedInSession = false;
            LiveWorkoutService.startOrUpdate(getContext(), pendingSyncPayload);
            pendingSyncPayload = null;
        } else if (!enabled) {
            deniedInSession = true;
            pendingSyncPayload = null;
        }
        call.resolve();
    }

    @PluginMethod
    public void clear(PluginCall call) {
        pendingSyncPayload = null;
        LiveWorkoutService.stop(getContext());
        call.resolve();
    }

    @PluginMethod
    public void consumePendingAction(PluginCall call) {
        JSObject ret = new JSObject();
        if (pendingAction != null) {
            ret.put("action", pendingAction);
            ret.put("setIndex", pendingSetIndex);
            pendingAction = null;
            pendingSetIndex = -1;
        }
        call.resolve(ret);
    }

    @PluginMethod
    public void checkNotificationPermission(PluginCall call) {
        JSObject ret = new JSObject();
        boolean systemEnabled = NotificationManagerCompat.from(getContext()).areNotificationsEnabled();
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) {
            ret.put("permission", systemEnabled ? "granted" : "denied");
            call.resolve(ret);
            return;
        }
        PermissionState capState = getPermissionState("notifications");
        if (capState == PermissionState.GRANTED && systemEnabled) {
            ret.put("permission", "granted");
        } else if (capState == PermissionState.DENIED || !systemEnabled) {
            ret.put("permission", deniedInSession || capState == PermissionState.DENIED ? "denied" : "default");
        } else {
            ret.put("permission", "default");
        }
        call.resolve(ret);
    }

    @PluginMethod
    public void requestNotificationPermission(PluginCall call) {
        deniedInSession = false;
        boolean systemEnabled = NotificationManagerCompat.from(getContext()).areNotificationsEnabled();
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) {
            JSObject ret = new JSObject();
            ret.put("permission", systemEnabled ? "granted" : "denied");
            call.resolve(ret);
            return;
        }
        if (getPermissionState("notifications") == PermissionState.GRANTED && systemEnabled) {
            JSObject ret = new JSObject();
            ret.put("permission", "granted");
            call.resolve(ret);
            return;
        }
        requestPermissionForAlias("notifications", call, "notificationsPermCallback");
    }

    @PermissionCallback
    private void notificationsPermCallback(PluginCall call) {
        JSObject ret = new JSObject();
        if (getPermissionState("notifications") == PermissionState.GRANTED
            || NotificationManagerCompat.from(getContext()).areNotificationsEnabled()) {
            deniedInSession = false;
            ret.put("permission", "granted");
            if (pendingSyncPayload != null) {
                LiveWorkoutService.startOrUpdate(getContext(), pendingSyncPayload);
                pendingSyncPayload = null;
            }
        } else {
            deniedInSession = true;
            ret.put("permission", "denied");
        }
        call.resolve(ret);
    }

    @PluginMethod
    public void openNotificationSettings(PluginCall call) {
        try {
            Intent intent = new Intent();
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                intent.setAction(Settings.ACTION_APP_NOTIFICATION_SETTINGS);
                intent.putExtra(Settings.EXTRA_APP_PACKAGE, getContext().getPackageName());
            } else {
                intent.setAction(Settings.ACTION_APPLICATION_DETAILS_SETTINGS);
                intent.setData(Uri.fromParts("package", getContext().getPackageName(), null));
            }
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
        } catch (Exception ignored) {
        }
        call.resolve();
    }

    public static void handleLaunchIntent(Intent intent) {
        if (intent == null) return;
        String action = intent.getStringExtra(LiveWorkoutService.EXTRA_ACTION);
        int setIndex = intent.getIntExtra(LiveWorkoutService.EXTRA_SET_INDEX, -1);
        if (action != null && !action.isEmpty()) {
            intent.removeExtra(LiveWorkoutService.EXTRA_ACTION);
            intent.removeExtra(LiveWorkoutService.EXTRA_SET_INDEX);
            dispatchAction(action, setIndex);
        }
    }

    public static void dispatchAction(String action, int setIndex) {
        if (action == null || action.isEmpty()) return;
        LiveWorkoutPlugin instance = activeInstance;
        if (instance == null || instance.getBridge() == null) {
            pendingAction = action;
            pendingSetIndex = setIndex;
            return;
        }
        JSObject payload = new JSObject();
        payload.put("action", action);
        if (setIndex >= 0) {
            payload.put("setIndex", setIndex);
        }
        instance.getBridge().execute(() -> instance.notifyListeners("workoutAction", payload));
    }

    private void flushPendingAction() {
        if (pendingAction != null) {
            String act = pendingAction;
            int idx = pendingSetIndex;
            pendingAction = null;
            pendingSetIndex = -1;
            dispatchAction(act, idx);
        }
    }
}
