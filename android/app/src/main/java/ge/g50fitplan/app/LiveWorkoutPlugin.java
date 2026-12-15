package ge.g50fitplan.app;

import android.Manifest;
import android.app.ActivityManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.content.ClipData;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.os.PowerManager;
import android.provider.MediaStore;
import android.provider.Settings;

import androidx.core.app.ActivityCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.ContextCompat;
import androidx.core.content.FileProvider;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;

import com.getcapacitor.JSArray;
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
    private long permRequestStartedAt = 0L;
    private boolean lastHadRationaleBeforePrompt = false;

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

        boolean hasOsPerm = Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU
            || ContextCompat.checkSelfPermission(getContext(), Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED;
        if (!hasOsPerm || !NotificationManagerCompat.from(getContext()).areNotificationsEnabled()) {
            pendingSyncPayload = payloadStr;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU && !hasOsPerm && !deniedInSession && !isRequestingPermission) {
                isRequestingPermission = true;
                permRequestStartedAt = System.currentTimeMillis();
                lastHadRationaleBeforePrompt = getActivity() != null
                    && ActivityCompat.shouldShowRequestPermissionRationale(getActivity(), Manifest.permission.POST_NOTIFICATIONS);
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

        String result = LiveWorkoutService.showReminderNotificationDetailed(getContext(), title, body, hasWorkout);
        JSObject ret = new JSObject();
        ret.put("ok", "ok".equals(result));
        ret.put("enabled", !"notifications_disabled".equals(result));
        ret.put("reason", result);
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
                sendIntent.setType("*/*");
                sendIntent.putExtra(Intent.EXTRA_MIME_TYPES, new String[]{
                    "application/vnd.android.package-archive",
                    "application/octet-stream"
                });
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
    public void saveApkToDownloads(PluginCall call) {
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

                String safeVer = versionName.replaceAll("[^a-zA-Z0-9._-]", "");
                String fileName = "G50-fitplan-v" + safeVer + ".apk";

                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    ContentValues values = new ContentValues();
                    values.put(MediaStore.Downloads.DISPLAY_NAME, fileName);
                    values.put(MediaStore.Downloads.MIME_TYPE, "application/vnd.android.package-archive");
                    values.put(MediaStore.Downloads.IS_PENDING, 1);

                    ContentResolver resolver = ctx.getContentResolver();
                    Uri collection = MediaStore.Downloads.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY);
                    Uri itemUri = resolver.insert(collection, values);
                    if (itemUri == null) {
                        JSObject err = new JSObject();
                        err.put("ok", false);
                        err.put("error", "mediastore_insert_failed");
                        call.resolve(err);
                        return;
                    }

                    try (InputStream in = new FileInputStream(srcFile);
                         OutputStream out = resolver.openOutputStream(itemUri)) {
                        if (out == null) throw new Exception("openOutputStream returned null");
                        byte[] buf = new byte[16384];
                        int len;
                        while ((len = in.read(buf)) > 0) {
                            out.write(buf, 0, len);
                        }
                        out.flush();
                    }

                    values.clear();
                    values.put(MediaStore.Downloads.IS_PENDING, 0);
                    resolver.update(itemUri, values, null, null);
                } else {
                    File downloadsDir = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS);
                    if (!downloadsDir.exists()) downloadsDir.mkdirs();
                    File outFile = new File(downloadsDir, fileName);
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

                JSObject ret = new JSObject();
                ret.put("ok", true);
                ret.put("fileName", fileName);
                ret.put("sizeBytes", srcFile.length());
                ret.put("versionName", versionName);
                call.resolve(ret);
            } catch (Exception e) {
                JSObject err = new JSObject();
                err.put("ok", false);
                err.put("error", e.getMessage());
                call.resolve(err);
            }
        }).start();
    }

    @PluginMethod
    public void saveTextFileToDownloads(PluginCall call) {
        final String rawFileName = call.getString("fileName", "g50-fitplan-export.json");
        final String content = call.getString("content", "");
        final String mimeType = call.getString("mimeType", "application/json");
        final Context ctx = getContext();

        if (content == null || content.isEmpty()) {
            JSObject err = new JSObject();
            err.put("ok", false);
            err.put("error", "empty_content");
            call.resolve(err);
            return;
        }

        final String safeFileName = (rawFileName != null && !rawFileName.trim().isEmpty())
            ? rawFileName.trim().replaceAll("[\\\\/:*?\"<>|]+", "_")
            : "g50-fitplan-export.json";

        new Thread(() -> {
            try {
                byte[] bytes = content.getBytes("UTF-8");
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    ContentValues values = new ContentValues();
                    values.put(MediaStore.Downloads.DISPLAY_NAME, safeFileName);
                    values.put(MediaStore.Downloads.MIME_TYPE, mimeType != null && !mimeType.isEmpty() ? mimeType : "application/json");
                    values.put(MediaStore.Downloads.IS_PENDING, 1);

                    ContentResolver resolver = ctx.getContentResolver();
                    Uri collection = MediaStore.Downloads.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY);
                    Uri itemUri = resolver.insert(collection, values);
                    if (itemUri == null) {
                        JSObject err = new JSObject();
                        err.put("ok", false);
                        err.put("error", "mediastore_insert_failed");
                        call.resolve(err);
                        return;
                    }

                    try (OutputStream out = resolver.openOutputStream(itemUri)) {
                        if (out == null) throw new Exception("openOutputStream returned null");
                        out.write(bytes);
                        out.flush();
                    }

                    values.clear();
                    values.put(MediaStore.Downloads.IS_PENDING, 0);
                    resolver.update(itemUri, values, null, null);
                } else {
                    File downloadsDir = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS);
                    if (!downloadsDir.exists()) downloadsDir.mkdirs();
                    File outFile = new File(downloadsDir, safeFileName);
                    try (OutputStream out = new FileOutputStream(outFile, false)) {
                        out.write(bytes);
                        out.flush();
                    }
                }

                JSObject ret = new JSObject();
                ret.put("ok", true);
                ret.put("fileName", safeFileName);
                ret.put("sizeBytes", (long) bytes.length);
                call.resolve(ret);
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

    private boolean canShowNotificationRuntimeDialog(Context ctx) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) return false;
        boolean osGranted = ContextCompat.checkSelfPermission(ctx, Manifest.permission.POST_NOTIFICATIONS)
            == PackageManager.PERMISSION_GRANTED;
        if (osGranted) return false;
        PermissionState capState = getPermissionState("notifications");
        boolean shouldShowRationale = getActivity() != null
            && ActivityCompat.shouldShowRequestPermissionRationale(getActivity(), Manifest.permission.POST_NOTIFICATIONS);
        return shouldShowRationale
            || capState != PermissionState.DENIED;
    }

    @PluginMethod
    public void checkNotificationPermission(PluginCall call) {
        Context ctx = getContext();
        JSObject ret = new JSObject();
        boolean systemEnabled = NotificationManagerCompat.from(ctx).areNotificationsEnabled();
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) {
            ret.put("permission", systemEnabled ? "granted" : "denied");
            call.resolve(ret);
            return;
        }
        boolean osGranted = ContextCompat.checkSelfPermission(ctx, Manifest.permission.POST_NOTIFICATIONS)
            == PackageManager.PERMISSION_GRANTED;
        if (osGranted && systemEnabled) {
            deniedInSession = false;
            ret.put("permission", "granted");
        } else if (!osGranted && !deniedInSession && canShowNotificationRuntimeDialog(ctx)) {
            ret.put("permission", "default");
        } else {
            ret.put("permission", "denied");
        }
        call.resolve(ret);
    }

    @PluginMethod
    public void requestNotificationPermission(PluginCall call) {
        Context ctx = getContext();
        deniedInSession = false;
        boolean systemEnabled = NotificationManagerCompat.from(ctx).areNotificationsEnabled();
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) {
            JSObject ret = new JSObject();
            ret.put("permission", systemEnabled ? "granted" : "denied");
            ret.put("osGranted", true);
            ret.put("systemEnabled", systemEnabled);
            ret.put("dialogSuppressed", !systemEnabled);
            call.resolve(ret);
            return;
        }
        boolean osGranted = ContextCompat.checkSelfPermission(ctx, Manifest.permission.POST_NOTIFICATIONS)
            == PackageManager.PERMISSION_GRANTED;
        if (osGranted && systemEnabled) {
            isRequestingPermission = false;
            JSObject ret = new JSObject();
            ret.put("permission", "granted");
            ret.put("osGranted", true);
            ret.put("systemEnabled", true);
            ret.put("dialogSuppressed", false);
            call.resolve(ret);
            return;
        }
        if (osGranted) {
            isRequestingPermission = false;
            // Runtime permission already granted, but master notifications switch was turned off in Settings
            JSObject ret = new JSObject();
            ret.put("permission", "denied");
            ret.put("osGranted", true);
            ret.put("systemEnabled", false);
            ret.put("dialogSuppressed", true);
            call.resolve(ret);
            return;
        }
        if (isRequestingPermission) {
            if (permRequestStartedAt > 0 && (System.currentTimeMillis() - permRequestStartedAt) > 8000L) {
                isRequestingPermission = false;
            } else {
                JSObject ret = new JSObject();
                ret.put("permission", "default");
                ret.put("osGranted", false);
                ret.put("systemEnabled", systemEnabled);
                ret.put("dialogSuppressed", false);
                call.resolve(ret);
                return;
            }
        }
        isRequestingPermission = true;
        permRequestStartedAt = System.currentTimeMillis();
        lastHadRationaleBeforePrompt = getActivity() != null
            && ActivityCompat.shouldShowRequestPermissionRationale(getActivity(), Manifest.permission.POST_NOTIFICATIONS);
        requestPermissionForAlias("notifications", call, "notificationsPermCallback");
    }

    @PermissionCallback
    private void notificationsPermCallback(PluginCall call) {
        Context ctx = getContext();
        isRequestingPermission = false;
        long elapsed = permRequestStartedAt > 0 ? (System.currentTimeMillis() - permRequestStartedAt) : 1000L;
        permRequestStartedAt = 0L;

        boolean osGranted = Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU
            || ContextCompat.checkSelfPermission(ctx, Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED;
        boolean systemEnabled = NotificationManagerCompat.from(ctx).areNotificationsEnabled();
        boolean enabled = osGranted && systemEnabled;
        boolean hasRationaleAfter = getActivity() != null
            && ActivityCompat.shouldShowRequestPermissionRationale(getActivity(), Manifest.permission.POST_NOTIFICATIONS);
        boolean dialogSuppressed = !osGranted
            && (elapsed < 550L || (!lastHadRationaleBeforePrompt && !hasRationaleAfter));

        JSObject ret = new JSObject();
        ret.put("osGranted", osGranted);
        ret.put("systemEnabled", systemEnabled);
        ret.put("dialogSuppressed", dialogSuppressed);

        if (enabled) {
            deniedInSession = false;
            ret.put("permission", "granted");
            if (pendingSyncPayload != null) {
                LiveWorkoutService.postNow(ctx, pendingSyncPayload);
                pendingSyncPayload = null;
            }
        } else {
            deniedInSession = true;
            ret.put("permission", "denied");
        }
        call.resolve(ret);
    }

    private JSObject buildDiagnosticIssue(
        String key,
        String severity,
        String title,
        String description,
        String settingTarget
    ) {
        JSObject obj = new JSObject();
        obj.put("key", key);
        obj.put("severity", severity);
        obj.put("title", title);
        obj.put("description", description);
        obj.put("settingTarget", settingTarget);
        return obj;
    }

    @PluginMethod
    public void getSystemDiagnostics(PluginCall call) {
        Context ctx = getContext();
        LiveWorkoutService.ensureChannels(ctx);

        String pkg = ctx.getPackageName();
        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        PowerManager pm = (PowerManager) ctx.getSystemService(Context.POWER_SERVICE);
        ActivityManager am = (ActivityManager) ctx.getSystemService(Context.ACTIVITY_SERVICE);

        boolean postNotificationsGranted = Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU
            || ContextCompat.checkSelfPermission(ctx, Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED;
        boolean appNotificationsEnabled = NotificationManagerCompat.from(ctx).areNotificationsEnabled();

        boolean liveChannelEnabled = true;
        int liveChannelImportance = 4;
        boolean liveChannelLockscreenPublic = true;
        boolean reminderChannelEnabled = true;
        int reminderChannelImportance = 4;

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && nm != null) {
            NotificationChannel liveCh = nm.getNotificationChannel(LiveWorkoutService.CHANNEL_ID);
            if (liveCh != null) {
                liveChannelImportance = liveCh.getImportance();
                liveChannelEnabled = liveChannelImportance != NotificationManager.IMPORTANCE_NONE;
                liveChannelLockscreenPublic = liveCh.getLockscreenVisibility() != Notification.VISIBILITY_SECRET;
            }
            NotificationChannel remCh = nm.getNotificationChannel(LiveWorkoutService.REMINDER_CHANNEL_ID);
            if (remCh != null) {
                reminderChannelImportance = remCh.getImportance();
                reminderChannelEnabled = reminderChannelImportance != NotificationManager.IMPORTANCE_NONE;
            }
        }

        boolean lockscreenNotificationsEnabled = true;
        boolean lockscreenPrivateContentAllowed = true;
        try {
            ContentResolver cr = ctx.getContentResolver();
            lockscreenNotificationsEnabled = Settings.Secure.getInt(cr, "lock_screen_show_notifications", 1) != 0;
            lockscreenPrivateContentAllowed = Settings.Secure.getInt(cr, "lock_screen_allow_private_notifications", 1) != 0;
        } catch (Exception ignored) {
        }

        boolean batteryUnrestricted = true;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M && pm != null) {
            try {
                batteryUnrestricted = pm.isIgnoringBatteryOptimizations(pkg);
            } catch (Exception ignored) {
            }
        }

        boolean backgroundRestricted = false;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P && am != null) {
            try {
                backgroundRestricted = am.isBackgroundRestricted();
            } catch (Exception ignored) {
            }
        }

        boolean dndActive = false;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M && nm != null) {
            try {
                int filter = nm.getCurrentInterruptionFilter();
                dndActive = filter != NotificationManager.INTERRUPTION_FILTER_ALL
                    && filter != NotificationManager.INTERRUPTION_FILTER_UNKNOWN;
            } catch (Exception ignored) {
            }
        }

        JSArray issues = new JSArray();
        JSObject firstCritical = null;
        JSObject firstAny = null;

        boolean canRequestRuntimePrompt = canShowNotificationRuntimeDialog(ctx);
        if (!postNotificationsGranted || !appNotificationsEnabled) {
            JSObject issue;
            if (!postNotificationsGranted && canRequestRuntimePrompt) {
                issue = buildDiagnosticIssue(
                    "app_notifications",
                    "critical",
                    "საჭიროა შეტყობინებების ნებართვის დადასტურება",
                    "დააჭირეთ ღილაკს და ეკრანზე გამოსულ ფანჯარაში აირჩიეთ Allow (დაშვება)",
                    "request_runtime"
                );
            } else if (!postNotificationsGranted) {
                issue = buildDiagnosticIssue(
                    "app_notifications",
                    "critical",
                    "შეტყობინებები დაბლოკილია Android-ის მიერ (Restricted settings)",
                    "თუ Notifications გადამრთველი ნაცრისფერია: გახსენით App Info → ზედა მარჯვენა ⋮ → «შეზღუდული პარამეტრების დაშვება» (Allow restricted settings) და შემდეგ ჩართეთ Notifications",
                    "app_details"
                );
            } else {
                issue = buildDiagnosticIssue(
                    "app_notifications",
                    "critical",
                    "აპის შეტყობინებები გამორთულია",
                    "ჩართეთ შეტყობინებების უფლება G50 fitplan-ისთვის სისტემურ პარამეტრებში",
                    "app_notifications"
                );
            }
            issues.put(issue);
            if (firstCritical == null) firstCritical = issue;
            if (firstAny == null) firstAny = issue;
        }

        if (!liveChannelEnabled) {
            JSObject issue = buildDiagnosticIssue(
                "live_channel",
                "critical",
                "ვარჯიშის ჩექლისტის არხი გათიშულია",
                "შეტყობინებების კატეგორია «აქტიური ვარჯიშის ჩექლისტი» გამორთულია",
                "live_channel"
            );
            issues.put(issue);
            if (firstCritical == null) firstCritical = issue;
            if (firstAny == null) firstAny = issue;
        } else if (liveChannelImportance < NotificationManager.IMPORTANCE_DEFAULT) {
            JSObject issue = buildDiagnosticIssue(
                "live_channel_low",
                "warning",
                "ვარჯიშის არხი ჩუმ რეჟიმზეა",
                "გაზარდეთ არხის პრიორიტეტი (Alert / High), რომ Samsung-მა არ დამალოს",
                "live_channel"
            );
            issues.put(issue);
            if (firstAny == null) firstAny = issue;
        }

        if (!reminderChannelEnabled) {
            JSObject issue = buildDiagnosticIssue(
                "reminder_channel",
                "critical",
                "დღის შეხსენებების არხი გათიშულია",
                "ჩართეთ «დღის ვარჯიშის შეხსენებები» კატეგორია",
                "reminder_channel"
            );
            issues.put(issue);
            if (firstCritical == null) firstCritical = issue;
            if (firstAny == null) firstAny = issue;
        }

        if (backgroundRestricted) {
            JSObject issue = buildDiagnosticIssue(
                "background_restricted",
                "critical",
                "ბატარეა / ფონური მუშაობა შეზღუდულია",
                "Samsung ბლოკავს ფონურ ჩექლისტს — გადართეთ Battery → Unrestricted",
                "battery"
            );
            issues.put(issue);
            if (firstCritical == null) firstCritical = issue;
            if (firstAny == null) firstAny = issue;
        } else if (!batteryUnrestricted) {
            JSObject issue = buildDiagnosticIssue(
                "battery_optimized",
                "warning",
                "ბატარეის ოპტიმიზაცია ჩართულია",
                "Samsung Galaxy-ზე ჩაკეცვისას რომ არ გაითიშოს, დაუშვით Unrestricted / Allow",
                "battery"
            );
            issues.put(issue);
            if (firstAny == null) firstAny = issue;
        }

        if (!lockscreenNotificationsEnabled || !lockscreenPrivateContentAllowed || !liveChannelLockscreenPublic) {
            JSObject issue = buildDiagnosticIssue(
                "lockscreen",
                "warning",
                "გარე (დაბლოკილი) ეკრანის ჩვენება შეზღუდულია",
                "ჩართეთ Lock screen notifications → Show content, რომ ჩექლისტი დაბლოკილ ეკრანზეც ჩანდეს",
                !liveChannelLockscreenPublic ? "live_channel" : "lockscreen"
            );
            issues.put(issue);
            if (firstAny == null) firstAny = issue;
        }

        if (dndActive) {
            JSObject issue = buildDiagnosticIssue(
                "dnd",
                "warning",
                "ჩართულია Do Not Disturb / რეჟიმი",
                "DND რეჟიმი შეიძლება მალავდეს შეტყობინებებს — დაუშვით გამონაკლისი",
                "dnd"
            );
            issues.put(issue);
            if (firstAny == null) firstAny = issue;
        }

        JSObject ret = new JSObject();
        ret.put("postNotificationsGranted", postNotificationsGranted);
        ret.put("appNotificationsEnabled", appNotificationsEnabled);
        ret.put("canRequestRuntimePrompt", canRequestRuntimePrompt);
        ret.put("liveChannelEnabled", liveChannelEnabled);
        ret.put("liveChannelImportance", liveChannelImportance);
        ret.put("liveChannelLockscreenPublic", liveChannelLockscreenPublic);
        ret.put("reminderChannelEnabled", reminderChannelEnabled);
        ret.put("reminderChannelImportance", reminderChannelImportance);
        ret.put("lockscreenNotificationsEnabled", lockscreenNotificationsEnabled);
        ret.put("lockscreenPrivateContentAllowed", lockscreenPrivateContentAllowed);
        ret.put("batteryUnrestricted", batteryUnrestricted);
        ret.put("backgroundRestricted", backgroundRestricted);
        ret.put("dndActive", dndActive);
        ret.put("allCriticalReady", firstCritical == null);
        ret.put("allOptimal", issues.length() == 0);
        ret.put("issues", issues);
        JSObject chosenBlocking = firstCritical != null ? firstCritical : firstAny;
        if (chosenBlocking != null) {
            ret.put("firstBlockingIssue", chosenBlocking);
        }
        ret.put("lastPostStatus", LiveWorkoutService.lastPostStatus);
        ret.put("deviceModel", Build.MANUFACTURER + " " + Build.MODEL);
        ret.put("androidVersion", Build.VERSION.RELEASE + " (SDK " + Build.VERSION.SDK_INT + ")");
        call.resolve(ret);
    }

    private boolean launchFirstResolvableIntent(Context ctx, Intent... candidates) {
        PackageManager pm = ctx.getPackageManager();
        for (Intent intent : candidates) {
            if (intent == null) continue;
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            try {
                if (intent.resolveActivity(pm) != null) {
                    ctx.startActivity(intent);
                    return true;
                }
            } catch (Exception ignored) {
            }
        }
        for (Intent intent : candidates) {
            if (intent == null) continue;
            try {
                intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                ctx.startActivity(intent);
                return true;
            } catch (Exception ignored) {
            }
        }
        return false;
    }

    @PluginMethod
    public void openSpecificSetting(PluginCall call) {
        String target = call.getString("target", "app_notifications");
        Context ctx = getContext();
        String pkg = ctx.getPackageName();
        LiveWorkoutService.ensureChannels(ctx);

        Intent appNotifIntent = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
            ? new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, pkg)
            : new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS).setData(Uri.fromParts("package", pkg, null));

        Intent appDetailsIntent = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS)
            .setData(Uri.fromParts("package", pkg, null));

        boolean opened;
        switch (target != null ? target : "app_notifications") {
            case "live_channel":
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    Intent chIntent = new Intent(Settings.ACTION_CHANNEL_NOTIFICATION_SETTINGS)
                        .putExtra(Settings.EXTRA_APP_PACKAGE, pkg)
                        .putExtra(Settings.EXTRA_CHANNEL_ID, LiveWorkoutService.CHANNEL_ID);
                    opened = launchFirstResolvableIntent(ctx, chIntent, appNotifIntent, appDetailsIntent);
                } else {
                    opened = launchFirstResolvableIntent(ctx, appNotifIntent, appDetailsIntent);
                }
                break;

            case "reminder_channel":
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    Intent chIntent = new Intent(Settings.ACTION_CHANNEL_NOTIFICATION_SETTINGS)
                        .putExtra(Settings.EXTRA_APP_PACKAGE, pkg)
                        .putExtra(Settings.EXTRA_CHANNEL_ID, LiveWorkoutService.REMINDER_CHANNEL_ID);
                    opened = launchFirstResolvableIntent(ctx, chIntent, appNotifIntent, appDetailsIntent);
                } else {
                    opened = launchFirstResolvableIntent(ctx, appNotifIntent, appDetailsIntent);
                }
                break;

            case "battery":
                Intent reqIgnoreIntent = Build.VERSION.SDK_INT >= Build.VERSION_CODES.M
                    ? new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS)
                        .setData(Uri.parse("package:" + pkg))
                    : null;
                Intent batteryListIntent = Build.VERSION.SDK_INT >= Build.VERSION_CODES.M
                    ? new Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS)
                    : null;
                opened = launchFirstResolvableIntent(ctx, reqIgnoreIntent, batteryListIntent, appDetailsIntent);
                break;

            case "lockscreen":
                Intent lockIntent = new Intent("android.settings.LOCK_SCREEN_SETTINGS");
                Intent notifSettingsIntent = new Intent("android.settings.NOTIFICATION_SETTINGS");
                Intent securityIntent = new Intent(Settings.ACTION_SECURITY_SETTINGS);
                opened = launchFirstResolvableIntent(ctx, lockIntent, notifSettingsIntent, appNotifIntent, securityIntent);
                break;

            case "dnd":
                Intent zenPriority = new Intent("android.settings.ZEN_MODE_PRIORITY_SETTINGS");
                Intent zenMode = new Intent("android.settings.ZEN_MODE_SETTINGS");
                Intent policyAccess = Build.VERSION.SDK_INT >= Build.VERSION_CODES.M
                    ? new Intent(Settings.ACTION_NOTIFICATION_POLICY_ACCESS_SETTINGS)
                    : null;
                Intent soundIntent = new Intent(Settings.ACTION_SOUND_SETTINGS);
                opened = launchFirstResolvableIntent(ctx, zenPriority, zenMode, policyAccess, soundIntent);
                break;

            case "app_details":
                opened = launchFirstResolvableIntent(ctx, appDetailsIntent);
                break;

            case "app_notifications":
            default:
                opened = launchFirstResolvableIntent(ctx, appNotifIntent, appDetailsIntent);
                break;
        }

        JSObject ret = new JSObject();
        ret.put("ok", opened);
        ret.put("target", target);
        call.resolve(ret);
    }

    @PluginMethod
    public void openNotificationSettings(PluginCall call) {
        Context ctx = getContext();
        String pkg = ctx.getPackageName();
        boolean postGranted = Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU
            || ContextCompat.checkSelfPermission(ctx, Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED;
        Intent appNotifIntent = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
            ? new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, pkg)
            : new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS).setData(Uri.fromParts("package", pkg, null));
        Intent appDetailsIntent = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS)
            .setData(Uri.fromParts("package", pkg, null));
        if (!postGranted) {
            // On Samsung One UI / Android 13+, App Info is where ⋮ -> Allow restricted settings unlocks the greyed-out toggle
            launchFirstResolvableIntent(ctx, appDetailsIntent, appNotifIntent);
        } else {
            launchFirstResolvableIntent(ctx, appNotifIntent, appDetailsIntent);
        }
        call.resolve();
    }

    private static String toHexColor(int color) {
        return String.format("#%06X", (0xFFFFFF & color));
    }

    private static int blendHex(int colorA, int colorB, float ratioB) {
        float ratioA = 1f - ratioB;
        int r = Math.round(android.graphics.Color.red(colorA) * ratioA + android.graphics.Color.red(colorB) * ratioB);
        int g = Math.round(android.graphics.Color.green(colorA) * ratioA + android.graphics.Color.green(colorB) * ratioB);
        int b = Math.round(android.graphics.Color.blue(colorA) * ratioA + android.graphics.Color.blue(colorB) * ratioB);
        return android.graphics.Color.rgb(
            Math.max(0, Math.min(255, r)),
            Math.max(0, Math.min(255, g)),
            Math.max(0, Math.min(255, b))
        );
    }

    @PluginMethod
    public void getSystemThemeColors(PluginCall call) {
        Context ctx = getContext();
        JSObject ret = new JSObject();
        if (ctx == null) {
            ret.put("available", false);
            call.resolve(ret);
            return;
        }

        int nightFlags = ctx.getResources().getConfiguration().uiMode
            & android.content.res.Configuration.UI_MODE_NIGHT_MASK;
        boolean isDark = nightFlags == android.content.res.Configuration.UI_MODE_NIGHT_YES;
        ret.put("isDark", isDark);

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            try {
                int c50 = ContextCompat.getColor(ctx, android.R.color.system_accent1_50);
                int c100 = ContextCompat.getColor(ctx, android.R.color.system_accent1_100);
                int c200 = ContextCompat.getColor(ctx, android.R.color.system_accent1_200);
                int c300 = ContextCompat.getColor(ctx, android.R.color.system_accent1_300);
                int c400 = ContextCompat.getColor(ctx, android.R.color.system_accent1_400);
                int c500 = ContextCompat.getColor(ctx, android.R.color.system_accent1_500);
                int c600 = ContextCompat.getColor(ctx, android.R.color.system_accent1_600);
                int c700 = ContextCompat.getColor(ctx, android.R.color.system_accent1_700);
                int c800 = ContextCompat.getColor(ctx, android.R.color.system_accent1_800);
                int c900 = ContextCompat.getColor(ctx, android.R.color.system_accent1_900);
                int c950 = blendHex(c900, android.graphics.Color.BLACK, 0.45f);

                ret.put("available", true);
                ret.put("source", "material_you");
                ret.put("c50", toHexColor(c50));
                ret.put("c100", toHexColor(c100));
                ret.put("c200", toHexColor(c200));
                ret.put("c300", toHexColor(c300));
                ret.put("c400", toHexColor(c400));
                ret.put("c500", toHexColor(c500));
                ret.put("c600", toHexColor(c600));
                ret.put("c700", toHexColor(c700));
                ret.put("c800", toHexColor(c800));
                ret.put("c900", toHexColor(c900));
                ret.put("c950", toHexColor(c950));
                ret.put("primary", toHexColor(c600));
                ret.put("accent", toHexColor(c500));
                call.resolve(ret);
                return;
            } catch (Exception ignored) {
            }
        }

        int accentColor = 0xFF2563EB;
        try {
            android.util.TypedValue tv = new android.util.TypedValue();
            if (ctx.getTheme().resolveAttribute(android.R.attr.colorAccent, tv, true)) {
                accentColor = tv.data;
            }
        } catch (Exception ignored) {
        }
        ret.put("available", true);
        ret.put("source", "android_accent");
        ret.put("primary", toHexColor(blendHex(accentColor, android.graphics.Color.BLACK, 0.12f)));
        ret.put("accent", toHexColor(accentColor));
        ret.put("c50", toHexColor(blendHex(accentColor, android.graphics.Color.WHITE, 0.90f)));
        ret.put("c100", toHexColor(blendHex(accentColor, android.graphics.Color.WHITE, 0.80f)));
        ret.put("c200", toHexColor(blendHex(accentColor, android.graphics.Color.WHITE, 0.65f)));
        ret.put("c300", toHexColor(blendHex(accentColor, android.graphics.Color.WHITE, 0.45f)));
        ret.put("c400", toHexColor(blendHex(accentColor, android.graphics.Color.WHITE, 0.22f)));
        ret.put("c500", toHexColor(accentColor));
        ret.put("c600", toHexColor(blendHex(accentColor, android.graphics.Color.BLACK, 0.14f)));
        ret.put("c700", toHexColor(blendHex(accentColor, android.graphics.Color.BLACK, 0.28f)));
        ret.put("c800", toHexColor(blendHex(accentColor, android.graphics.Color.BLACK, 0.42f)));
        ret.put("c900", toHexColor(blendHex(accentColor, android.graphics.Color.BLACK, 0.58f)));
        ret.put("c950", toHexColor(blendHex(accentColor, android.graphics.Color.BLACK, 0.76f)));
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
