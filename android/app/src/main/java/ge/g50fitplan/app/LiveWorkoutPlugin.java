package ge.g50fitplan.app;

import android.Manifest;
import android.content.Intent;
import android.os.Build;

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
        LiveWorkoutService.startOrUpdate(getContext(), data.toString());
        call.resolve();
    }

    @PluginMethod
    public void clear(PluginCall call) {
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
    public void requestNotificationPermission(PluginCall call) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) {
            JSObject ret = new JSObject();
            ret.put(
                "permission",
                androidx.core.app.NotificationManagerCompat.from(getContext()).areNotificationsEnabled()
                    ? "granted"
                    : "denied"
            );
            call.resolve(ret);
            return;
        }
        if (getPermissionState("notifications") == PermissionState.GRANTED
            && androidx.core.app.NotificationManagerCompat.from(getContext()).areNotificationsEnabled()) {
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
            || androidx.core.app.NotificationManagerCompat.from(getContext()).areNotificationsEnabled()) {
            ret.put("permission", "granted");
        } else {
            ret.put("permission", "denied");
        }
        call.resolve(ret);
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
