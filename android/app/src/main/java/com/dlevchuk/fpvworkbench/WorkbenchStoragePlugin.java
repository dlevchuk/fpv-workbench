package com.dlevchuk.fpvworkbench;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import org.json.JSONObject;

@CapacitorPlugin(name = "WorkbenchStorage")
public class WorkbenchStoragePlugin extends Plugin {
    private WorkbenchDatabase database;
    @Override public void load() { database = new WorkbenchDatabase(getContext(), "fpv-workbench.db"); }
    @PluginMethod public void read(PluginCall call) {
        try {
            String value = database.read(call.getString("key"));
            JSObject result = new JSObject(); result.put("value", value == null ? JSONObject.NULL : value); call.resolve(result);
        } catch (Exception error) { call.reject("Не вдалося прочитати SQLite. Дані не перезаписано.", "STORAGE_READ", error); }
    }
    @PluginMethod public void write(PluginCall call) {
        if (!call.getData().has("expected")) { call.reject("Missing expected value", "INVALID_INPUT"); return; }
        try {
            database.write(call.getString("key"), call.getString("value"), call.getString("expected"));
            call.resolve();
        } catch (WorkbenchDatabase.Conflict error) { call.reject("Дані змінилися. Відкрийте застосунок повторно перед збереженням.", "CONFLICT"); }
        catch (Exception error) { call.reject("Не вдалося зберегти SQLite. Попередні дані залишилися без змін. " + error.getMessage(), "STORAGE_WRITE", error); }
    }
    @PluginMethod public void commit(PluginCall call) {
        getBridge().execute(()->{try{database.commit(call.getArray("changes"),Boolean.TRUE.equals(call.getBoolean("backup")));call.resolve();}
        catch(WorkbenchDatabase.Conflict error){call.reject("Дані змінилися.","CONFLICT");}
        catch(Exception error){call.reject("Відновлення не виконано. Попередні дані збережено.","STORAGE_WRITE",error);}});
    }
    @PluginMethod public void reset(PluginCall call) {
        getBridge().execute(() -> {
            try {
                database.getWritableDatabase().delete("documents", null, null);
                java.io.File photos = new java.io.File(getContext().getFilesDir(), "photos");
                java.io.File[] files = photos.listFiles();
                if (files != null) for (java.io.File file : files) {
                    if (!file.delete()) throw new java.io.IOException("Photo deletion failed");
                }
                call.resolve();
            } catch (Exception error) { call.reject("Не вдалося завершити скидання.", "STORAGE_WRITE", error); }
        });
    }
    @Override protected void handleOnDestroy() { if (database != null) database.close(); }
}
