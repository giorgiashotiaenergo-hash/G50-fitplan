package ge.g50fitplan.app;

import android.Manifest;
import android.content.ClipData;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;

import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.FileProvider;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;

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
    private static boolean isRequestingPermission = false;

    @Override
    public void load() {
        super.load();
        activeInstance = this;
        LiveWorkoutService.ensureChannels(getContext());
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
            JSObject err = new JSObject();
            err.put("ok", false);
            err.put("enabled", false);
            err.put("reason", "missing_payload");
            call.resolve(err);
            return;
        }
        String payloadStr = data.toString();

        if (!NotificationManagerCompat.from(getContext()).areNotificationsEnabled()) {
            pendingSyncPayload = payloadStr;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU && !deniedInSession && !isRequestingPermission) {
                isRequestingPermission = true;
                requestPermissionForAlias("notifications", call, "notificationsSyncPermCallback");
                return;
            }
            JSObject ret = new JSObject();
            ret.put("ok", false);
            ret.put("enabled", false);
            ret.put("reason", deniedInSession ? "permission_denied" : "notifications_disabled");
            call.resolve(ret);
            return;
        }

        pendingSyncPayload = null;
        String result = LiveWorkoutService.postNow(getContext(), payloadStr);
        JSObject ret = new JSObject();
        ret.put("ok", "ok".equals(result));
        ret.put("enabled", true);
        ret.put("reason", result);
        call.resolve(ret);
    }

    @PermissionCallback
    private void notificationsSyncPermCallback(PluginCall call) {
        isRequestingPermission = false;
        boolean enabled = getPermissionState("notifications") == PermissionState.GRANTED
            || NotificationManagerCompat.from(getContext()).areNotificationsEnabled();

        JSObject ret = new JSObject();
        if (enabled && pendingSyncPayload != null) {
            deniedInSession = false;
            String result = LiveWorkoutService.postNow(getContext(), pendingSyncPayload);
            pendingSyncPayload = null;
            ret.put("ok", "ok".equals(result));
            ret.put("enabled", true);
            ret.put("reason", result);
        } else {
            if (!enabled) {
                deniedInSession = true;
            }
            pendingSyncPayload = null;
            ret.put("ok", enabled);
            ret.put("enabled", enabled);
            ret.put("reason", enabled ? "ok" : "permission_denied");
        }
        call.resolve(ret);
    }

    @PluginMethod
    public void showReminder(PluginCall call) {
        String title = call.getString("title", "G50 fitplan");
        String body = call.getString("body", "");
        boolean hasWorkout = Boolean.TRUE.equals(call.getBoolean("hasWorkout", false));

        boolean enabled = NotificationManagerCompat.from(getContext()).areNotificationsEnabled();
        if (!enabled) {
            JSObject ret = new JSObject();
            ret.put("ok", false);
            ret.put("enabled", false);
            call.resolve(ret);
            return;
        }

        boolean posted = LiveWorkoutService.showReminderNotification(getContext(), title, body, hasWorkout);
        JSObject ret = new JSObject();
        ret.put("ok", posted);
        ret.put("enabled", true);
        call.resolve(ret);
    }

    @PluginMethod
    public void shareText(PluginCall call) {
        String title = call.getString("title", "G50 fitplan");
        String subject = call.getString("subject", title);
        String text = call.getString("text", "");

        if (text == null || text.isEmpty()) {
            JSObject ret = new JSObject();
            ret.put("ok", false);
            ret.put("error", "empty_text");
            call.resolve(ret);
            return;
        }

        try {
            Intent sendIntent = new Intent(Intent.ACTION_SEND);
            sendIntent.setType("text/plain");
            sendIntent.putExtra(Intent.EXTRA_SUBJECT, subject);
            sendIntent.putExtra(Intent.EXTRA_TEXT, text);

            Intent chooser = Intent.createChooser(sendIntent, title);
            chooser.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(chooser);

            JSObject ret = new JSObject();
            ret.put("ok", true);
            call.resolve(ret);
        } catch (Exception e) {
            JSObject ret = new JSObject();
            ret.put("ok", false);
            ret.put("error", e.getMessage());
            call.resolve(ret);
        }
    }

    private PackageInfo getSelfPackageInfo(Context ctx) throws PackageManager.NameNotFoundException {
        PackageManager pm = ctx.getPackageManager();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            return pm.getPackageInfo(ctx.getPackageName(), PackageManager.PackageInfoFlags.of(0));
        }
        return pm.getPackageInfo(ctx.getPackageName(), 0);
    }

    @PluginMethod
    public void getApkInfo(PluginCall call) {
        JSObject ret = new JSObject();
        try {
            Context ctx = getContext();
            PackageInfo pInfo = getSelfPackageInfo(ctx);
            String versionName = (pInfo.versionName != null && !pInfo.versionName.isEmpty()) ? pInfo.versionName : "1.0.0";
            long versionCode = Build.VERSION.SDK_INT >= Build.VERSION_CODES.P
                ? pInfo.getLongVersionCode()
                : pInfo.versionCode;
            String sourceDir = ctx.getApplicationInfo().sourceDir;
            File srcFile = sourceDir != null ? new File(sourceDir) : null;
            boolean exists = srcFile != null && srcFile.exists() && srcFile.isFile();
            long sizeBytes = exists ? srcFile.length() : 0L;
            String safeVer = versionName.replaceAll("[^a-zA-Z0-9._-]", "");
            String fileName = "G50-fitplan-v" + safeVer + ".apk";

            ret.put("available", exists);
            ret.put("versionName", versionName);
            ret.put("versionCode", versionCode);
            ret.put("sizeBytes", sizeBytes);
            ret.put("fileName", fileName);
        } catch (Exception e) {
            ret.put("available", false);
            ret.put("error", e.getMessage());
        }
        call.resolve(ret);
    }

    @PluginMethod
    public void shareApk(PluginCall call) {
        final String chooserTitle = call.getString("title", "APK ფაილის გაზიარება");
        final Context ctx = getContext();

        new Thread(() -> {
            try {
                PackageInfo pInfo = getSelfPackageInfo(ctx);
                String versionName = (pInfo.versionName != null && !pInfo.versionName.isEmpty()) ? pInfo.versionName : "1.0.0";
                String sourceDir = ctx.getApplicationInfo().sourceDir;
                if (sourceDir == null || sourceDir.isEmpty()) {
                    JSObject err = new JSObject();
                    err.put("ok", false);
                    err.put("error", "apk_source_missing");
                    call.resolve(err);
                    return;
                }

                File srcFile = new File(sourceDir);
                if (!srcFile.exists() || !srcFile.isFile()) {
                    JSObject err = new JSObject();
                    err.put("ok", false);
                    err.put("error", "apk_file_not_found");
                    call.resolve(err);
                    return;
                }

                File outDir = new File(ctx.getCacheDir(), "shared_apk");
                if (!outDir.exists()) {
                    outDir.mkdirs();
                }

                String safeVer = versionName.replaceAll("[^a-zA-Z0-9._-]", "");
                String fileName = "G50-fitplan-v" + safeVer + ".apk";
                File outFile = new File(outDir, fileName);

                File[] existing = outDir.listFiles();
                if (existing != null) {
                    for (File f : existing) {
                        if (!f.getName().equals(fileName)) {
                            f.delete();
                        }
                    }
                }

                if (!outFile.exists() || outFile.length() != srcFile.length()) {
                    try (InputStream in = new FileInputStream(srcFile);
                         OutputStream out = new FileOutputStream(outFile, false)) {
                        byte[] buf = new byte[16384];
                        int len;
                        while ((len = in.read(buf)) > 0) {
                            out.write(buf, 0, len);
                        }
                        out.flush();
                    }
                }

                Uri apkUri = FileProvider.getUriForFile(ctx, ctx.getPackageName() + ".fileprovider", outFile);
                Intent sendIntent = new Intent(Intent.ACTION_SEND);
                sendIntent.setType("application/vnd.android.package-archive");
                sendIntent.putExtra(Intent.EXTRA_STREAM, apkUri);
                sendIntent.putExtra(Intent.EXTRA_SUBJECT, "G50 fitplan v" + versionName + " (Android APK)");
                sendIntent.putExtra(Intent.EXTRA_TEXT, "G50 fitplan Android აპლიკაცია (v" + versionName + ")");
                sendIntent.setClipData(ClipData.newRawUri("G50 fitplan APK", apkUri));
                sendIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);

                Intent chooser = Intent.createChooser(sendIntent, chooserTitle);
                chooser.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_GRANT_READ_URI_PERMISSION);

                Runnable launchChooser = () -> {
                    try {
                        ctx.startActivity(chooser);
                        JSObject ret = new JSObject();
                        ret.put("ok", true);
                        ret.put("fileName", fileName);
                        ret.put("sizeBytes", outFile.length());
                        ret.put("versionName", versionName);
                        call.resolve(ret);
                    } catch (Exception launchErr) {
                        JSObject err = new JSObject();
                        err.put("ok", false);
                        err.put("error", launchErr.getMessage());
                        call.resolve(err);
                    }
                };

                if (getBridge() != null) {
                    getBridge().execute(launchChooser);
                } else {
                    launchChooser.run();
                }
            } catch (Exception e) {
                JSObject err = new JSObject();
                err.put("ok", false);
                err.put("error", e.getMessage());
                call.resolve(err);
            }
        }).start();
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
            deniedInSession = false;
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
        if (isRequestingPermission) {
            JSObject ret = new JSObject();
            ret.put("permission", systemEnabled ? "granted" : "default");
            call.resolve(ret);
            return;
        }
        isRequestingPermission = true;
        requestPermissionForAlias("notifications", call, "notificationsPermCallback");
    }

    @PermissionCallback
    private void notificationsPermCallback(PluginCall call) {
        isRequestingPermission = false;
        JSObject ret = new JSObject();
        if (getPermissionState("notifications") == PermissionState.GRANTED
            || NotificationManagerCompat.from(getContext()).areNotificationsEnabled()) {
            deniedInSession = false;
            ret.put("permission", "granted");
            if (pendingSyncPayload != null) {
                LiveWorkoutService.postNow(getContext(), pendingSyncPayload);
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
