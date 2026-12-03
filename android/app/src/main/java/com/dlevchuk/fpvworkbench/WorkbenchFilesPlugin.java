package com.dlevchuk.fpvworkbench;

import android.app.Activity;
import android.content.ClipData;
import android.content.Intent;
import android.net.Uri;
import androidx.activity.result.ActivityResult;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.FileInputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.UUID;

@CapacitorPlugin(name = "WorkbenchFiles")
public class WorkbenchFilesPlugin extends Plugin {
    @PluginMethod public void open(PluginCall call) {
        try {
            NativeTextFiles.limit(call.getString("kind"));
            Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*");
            launch(call, intent, "opened");
        } catch (Exception error) { call.reject("Не вдалося відкрити вибір файлу.", "FILE_OPEN", error); }
    }
    @ActivityCallback private void opened(PluginCall call, ActivityResult result) {
        if (call == null) return;
        if (result.getResultCode() != Activity.RESULT_OK) { cancelled(call); return; }
        Uri uri = result.getData() == null ? null : result.getData().getData();
        if (!isDocumentUri(uri)) { call.reject("Файл недоступний через системний провайдер.", "FILE_READ"); return; }
        getBridge().execute(() -> {
        try (InputStream stream = getContext().getContentResolver().openInputStream(uri)) {
            String text = NativeTextFiles.read(stream, NativeTextFiles.limit(call.getString("kind")));
            JSObject response = new JSObject(); response.put("text", text); response.put("cancelled", false); call.resolve(response);
        } catch (Exception error) { call.reject("Не вдалося прочитати UTF-8 файл. " + error.getMessage(), "FILE_READ", error); }
        });
    }
    @PluginMethod public void save(PluginCall call) {
        try {
            byte[] bytes = NativeTextFiles.bytes(call.getString("text"));
            String mime = NativeTextFiles.mime(call.getString("mime"));
            String name = NativeTextFiles.name(call.getString("name"));
            File directory = new File(getContext().getCacheDir(), "pending-exports");
            if (!directory.isDirectory() && !directory.mkdirs()) throw new java.io.IOException("Cache unavailable");
            File pending = new File(directory, UUID.randomUUID().toString());
            try (FileOutputStream stream = new FileOutputStream(pending)) { stream.write(bytes); }
            // Do not put a multi-megabyte export into Android's saved activity state.
            call.getData().remove("text"); call.getData().put("pendingFile", pending.getName());
            Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                .setType(mime).putExtra(Intent.EXTRA_TITLE, name);
            launch(call, intent, "saved");
        } catch (Exception error) { call.reject("Не вдалося підготувати експорт. " + error.getMessage(), "FILE_SAVE", error); }
    }
    @ActivityCallback private void saved(PluginCall call, ActivityResult result) {
        if (call == null) return;
        getBridge().execute(() -> {
        File pending;
        try { pending = new File(new File(getContext().getCacheDir(), "pending-exports"), NativeTextFiles.name(call.getString("pendingFile"))); }
        catch (Exception error) { call.reject("Експорт недоступний. Повторіть збереження.", "FILE_SAVE", error); return; }
        try {
            if (result.getResultCode() != Activity.RESULT_OK) { cancelled(call); return; }
            Uri uri = result.getData() == null ? null : result.getData().getData();
            if (!isDocumentUri(uri)) { call.reject("Місце збереження недоступне через системний провайдер.", "FILE_SAVE"); return; }
            try (InputStream source = new FileInputStream(pending); OutputStream stream = getContext().getContentResolver().openOutputStream(uri)) {
                if (stream == null) throw new java.io.IOException("Файл недоступний.");
                byte[] buffer = new byte[8192]; int count;
                while ((count = source.read(buffer)) != -1) stream.write(buffer, 0, count);
                stream.flush();
            }
            JSObject response = new JSObject(); response.put("cancelled", false); call.resolve(response);
        } catch (Exception error) { call.reject("Не вдалося записати файл.", "FILE_SAVE", error); }
        finally { pending.delete(); }
        });
    }
    @PluginMethod public void share(PluginCall call) {
        try {
            File directory = new File(getContext().getCacheDir(), "exports");
            if (!directory.isDirectory() && !directory.mkdirs()) throw new java.io.IOException("Cache unavailable");
            File[] previous = directory.listFiles();
            if (previous != null) for (File file : previous) if (file.lastModified() < System.currentTimeMillis() - 86400000L) file.delete();
            File file = new File(directory, UUID.randomUUID() + "-" + NativeTextFiles.name(call.getString("name")));
            try (FileOutputStream stream = new FileOutputStream(file)) { stream.write(NativeTextFiles.bytes(call.getString("text"))); }
            call.getData().remove("text");
            Uri uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", file);
            Intent intent = new Intent(Intent.ACTION_SEND).setType(NativeTextFiles.mime(call.getString("mime")))
                .putExtra(Intent.EXTRA_STREAM, uri).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            intent.setClipData(ClipData.newRawUri("Export", uri));
            launch(call, Intent.createChooser(intent, "Поділитися файлом").addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION), "shared");
        } catch (Exception error) { call.reject("Не вдалося відкрити меню «Поділитися».", "FILE_SHARE", error); }
    }
    @ActivityCallback private void shared(PluginCall call, ActivityResult result) { if (call != null) call.resolve(); }
    static boolean isDocumentUri(Uri uri) { return uri != null && "content".equals(uri.getScheme()); }
    private void launch(PluginCall call, Intent intent, String callback) {
        getBridge().executeOnMainThread(() -> {
            try { startActivityForResult(call, intent, callback); }
            catch (Exception error) { call.reject("Системний діалог недоступний.", "FILE_ACTIVITY", error); }
        });
    }
    private void cancelled(PluginCall call) { JSObject response = new JSObject(); response.put("cancelled", true); call.resolve(response); }
}
