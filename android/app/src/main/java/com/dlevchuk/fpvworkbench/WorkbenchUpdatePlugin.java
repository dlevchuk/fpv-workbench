package com.dlevchuk.fpvworkbench;

import android.content.ClipData;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.content.pm.Signature;
import android.net.Uri;
import android.os.Build;
import android.os.SystemClock;
import android.provider.Settings;
import androidx.core.content.FileProvider;
import androidx.core.content.pm.PackageInfoCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Arrays;
import java.util.concurrent.atomic.AtomicBoolean;

@CapacitorPlugin(name = "WorkbenchUpdate")
public class WorkbenchUpdatePlugin extends Plugin {
    private static final String APK_TYPE = "application/vnd.android.package-archive";
    private static final int READ = Intent.FLAG_GRANT_READ_URI_PERMISSION;
    private static final long LIFETIME = 20 * 60 * 1000L;
    private final AtomicBoolean downloading = new AtomicBoolean();
    private volatile Pending pending;
    private record Pending(String tag, File file, long build, long expires) {}
    private static final class InvalidUpdate extends IOException {
        InvalidUpdate(String reason) { super(reason); }
    }

    @Override public void load() {
        // A process restart never reuses a previously downloaded candidate.
        if (pending == null) cleanPrevious();
    }

    @PluginMethod public void prepare(PluginCall call) {
        String tag = call.getString("tag");
        try { UpdateAssets.apkName(tag); }
        catch (IllegalArgumentException error) { call.reject("Invalid tag", "UPDATE_INVALID"); return; }
        if (!downloading.compareAndSet(false, true)) {
            call.reject("Update already downloading", "UPDATE_BUSY");
            return;
        }
        new Thread(() -> {
            File stage = null;
            JSObject result = null;
            String code = "UPDATE_DOWNLOAD";
            try {
                pending = null;
                cleanPrevious();
                long deadline = SystemClock.elapsedRealtime() + 120_000;
                var manifest = new ByteArrayOutputStream();
                download(UpdateAssets.asset(tag, true), manifest, UpdateAssets.HASH_MAX, deadline, null);
                byte[] expected;
                try {
                    expected = UpdateAssets.checksum(new String(manifest.toByteArray(), StandardCharsets.US_ASCII),
                            UpdateAssets.apkName(tag));
                } catch (IOException error) { throw new InvalidUpdate("Invalid checksum file"); }
                stage = File.createTempFile("update-download-", ".apk", getContext().getCacheDir());
                MessageDigest digest = MessageDigest.getInstance("SHA-256");
                try (FileOutputStream output = new FileOutputStream(stage)) {
                    if (download(UpdateAssets.asset(tag, false), output, UpdateAssets.APK_MAX, deadline, digest) == 0) {
                        throw new IOException("Empty APK");
                    }
                }
                if (!MessageDigest.isEqual(expected, digest.digest())) {
                    throw new InvalidUpdate("Checksum mismatch");
                }
                long build;
                try { build = verifyPackage(stage, tag); }
                catch (Exception error) { throw new InvalidUpdate("APK identity mismatch"); }
                File directory = providerDirectory();
                if (!directory.exists() && !directory.mkdir()) throw new IOException("Update cache unavailable");
                File committed = new File(directory, UpdateAssets.apkName(tag));
                if (committed.exists() || !stage.renameTo(committed)) throw new IOException("Update cache unavailable");
                pending = new Pending(tag, committed, build, SystemClock.elapsedRealtime() + LIFETIME);
                result = new JSObject();
                result.put("build", Long.toString(build));
            } catch (Exception error) {
                if (error instanceof InvalidUpdate) code = "UPDATE_INVALID";
            } finally {
                if (stage != null) stage.delete();
                downloading.set(false);
            }
            if (result != null) call.resolve(result);
            else call.reject("Could not download a verified update", code);
        }, "workbench-update-download").start();
    }

    @PluginMethod public void openInstallSettings(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            try {
                ready(call);
                if (!getContext().getPackageManager().canRequestPackageInstalls()) {
                    getActivity().startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                            Uri.parse("package:" + getContext().getPackageName())));
                }
                call.resolve();
            } catch (Exception error) { call.reject("Install settings unavailable", "UPDATE_INSTALL"); }
        });
    }

    @SuppressWarnings("deprecation")
    @PluginMethod public void install(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            try {
                Pending item = ready(call);
                PackageManager pm = getContext().getPackageManager();
                if (!pm.canRequestPackageInstalls()) {
                    JSObject result = new JSObject();
                    result.put("needsPermission", true);
                    call.resolve(result);
                    return;
                }
                if (item.build() <= PackageInfoCompat.getLongVersionCode(pm.getPackageInfo(getContext().getPackageName(), 0))) {
                    throw new IOException("Update is not newer");
                }
                Uri uri = FileProvider.getUriForFile(getContext(), authority(), item.file());
                Intent install = new Intent(Intent.ACTION_INSTALL_PACKAGE).setDataAndType(uri, APK_TYPE)
                        .addFlags(READ);
                ResolveInfo system = pm.resolveActivity(install,
                        PackageManager.MATCH_DEFAULT_ONLY | PackageManager.MATCH_SYSTEM_ONLY);
                if (system == null || system.activityInfo == null) throw new IOException("System installer unavailable");
                install.setClassName(system.activityInfo.packageName, system.activityInfo.name);
                install.setClipData(ClipData.newRawUri("Update APK", uri));
                getActivity().startActivity(install);
                JSObject result = new JSObject();
                result.put("needsPermission", false);
                call.resolve(result);
            } catch (Exception error) { call.reject("Installer unavailable", "UPDATE_INSTALL"); }
        });
    }

    private Pending ready(PluginCall call) throws IOException {
        Pending item = pending;
        if (downloading.get() || item == null || !item.tag().equals(call.getString("tag"))
                || !item.file().isFile() || SystemClock.elapsedRealtime() >= item.expires()) {
            throw new IOException("No verified APK");
        }
        return item;
    }

    @SuppressWarnings("deprecation")
    private long verifyPackage(File apk, String tag) throws Exception {
        PackageManager pm = getContext().getPackageManager();
        int flags = Build.VERSION.SDK_INT >= 28 ? PackageManager.GET_SIGNING_CERTIFICATES : PackageManager.GET_SIGNATURES;
        String packageName = getContext().getPackageName();
        PackageInfo installed = pm.getPackageInfo(packageName, flags);
        PackageInfo archive = pm.getPackageArchiveInfo(apk.getAbsolutePath(), flags);
        if (archive == null) throw new IOException("Unreadable package");
        long build = PackageInfoCompat.getLongVersionCode(archive);
        if (!UpdateAssets.isNewVersion(packageName, PackageInfoCompat.getLongVersionCode(installed),
                archive.packageName, build, archive.versionName, tag)
                || !UpdateAssets.matchingSigners(signers(installed), signers(archive))) {
            throw new IOException("Unexpected update identity");
        }
        return build;
    }

    @SuppressWarnings("deprecation")
    private static byte[][] signers(PackageInfo info) {
        Signature[] signatures = Build.VERSION.SDK_INT >= 28
                ? (info.signingInfo == null ? null : info.signingInfo.getApkContentsSigners()) : info.signatures;
        return signatures == null ? new byte[0][] : Arrays.stream(signatures).map(Signature::toByteArray).toArray(byte[][]::new);
    }

    private static long download(URI source, OutputStream output, long limit, long deadline,
            MessageDigest digest) throws IOException {
        URI uri = source;
        for (int redirects = 0; redirects <= 1; redirects++) {
            if (SystemClock.elapsedRealtime() >= deadline) throw new IOException("Update download timed out");
            HttpURLConnection connection = (HttpURLConnection) uri.toURL().openConnection();
            connection.setInstanceFollowRedirects(false);
            connection.setConnectTimeout(12_000);
            connection.setReadTimeout(12_000);
            connection.setUseCaches(false);
            connection.setRequestProperty("Accept-Encoding", "identity");
            try {
                int status = connection.getResponseCode();
                if (redirects == 0 && (status == 301 || status == 302 || status == 303 || status == 307 || status == 308)) {
                    uri = UpdateAssets.redirect(connection.getHeaderField("Location"));
                    continue;
                }
                if (status != 200) throw new IOException("Release download failed");
                long length = connection.getContentLengthLong();
                if (length > limit) throw new IOException("Update file too large");
                try (InputStream input = connection.getInputStream()) {
                    long read = UpdateAssets.transfer(input, output, limit, deadline, SystemClock::elapsedRealtime, digest);
                    if (length >= 0 && read != length) throw new IOException("Incomplete update");
                    return read;
                }
            } finally { connection.disconnect(); }
        }
        throw new IOException("Unexpected update redirect");
    }

    private File providerDirectory() { return new File(getContext().getCacheDir(), "verified-update"); }
    private String authority() { return getContext().getPackageName() + ".updatefiles"; }
    private void cleanPrevious() {
        File[] staged = getContext().getCacheDir().listFiles((dir, name) -> name.startsWith("update-download-"));
        if (staged != null) for (File file : staged) file.delete();
        File[] verified = providerDirectory().listFiles();
        if (verified == null) return;
        for (File file : verified) {
            try {
                Uri uri = FileProvider.getUriForFile(getContext(), authority(), file);
                getContext().revokeUriPermission(uri, READ);
            } catch (IllegalArgumentException ignored) {}
            file.delete();
        }
    }
}
