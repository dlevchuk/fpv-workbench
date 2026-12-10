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
    @Override public void load() { database = new WorkbenchDatabase(getContext(), WorkbenchDatabase.NAME); }
    @PluginMethod public void reset(PluginCall call){
        if(!"ВИДАЛИТИ".equals(call.getString("confirmation"))){call.reject("Confirmation required","INVALID_INPUT");return;}
        getBridge().execute(()->{try{database.reset();
            WorkbenchWidget.refresh(getContext());
            deleteOwned(new java.io.File(getContext().getFilesDir(),"photos"));
            deleteOwned(new java.io.File(getContext().getCacheDir(),"exports"));
            deleteOwned(new java.io.File(getContext().getCacheDir(),"pending-exports"));call.resolve();
        }catch(Exception e){call.reject("Reset incomplete","RESET_FAILED",e);}});
    }
    private void deleteOwned(java.io.File file)throws java.io.IOException{if(!file.exists())return;if(file.isDirectory()){java.io.File[] children=file.listFiles();if(children==null)throw new java.io.IOException("Directory unavailable");for(java.io.File child:children)deleteOwned(child);}if(!file.delete())throw new java.io.IOException("Cannot remove local data");}
    @PluginMethod public void info(PluginCall call){try{android.content.pm.PackageInfo info=getContext().getPackageManager().getPackageInfo(getContext().getPackageName(),0);JSObject result=new JSObject();result.put("version",info.versionName);result.put("build",String.valueOf(android.os.Build.VERSION.SDK_INT>=28?info.getLongVersionCode():info.versionCode));call.resolve(result);}catch(Exception e){call.reject("Version unavailable","VERSION_READ",e);}}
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
            if (WorkbenchDatabase.CABINET.equals(call.getString("key"))) WorkbenchWidget.refresh(getContext());
            call.resolve();
        } catch (WorkbenchDatabase.Conflict error) { call.reject("Дані змінилися. Відкрийте застосунок повторно перед збереженням.", "CONFLICT"); }
        catch (Exception error) { call.reject("Не вдалося зберегти SQLite. Попередні дані залишилися без змін. " + error.getMessage(), "STORAGE_WRITE", error); }
    }
    @PluginMethod public void commit(PluginCall call) {
        getBridge().execute(()->{try{database.commit(call.getArray("changes"),Boolean.TRUE.equals(call.getBoolean("backup")));
            WorkbenchWidget.refresh(getContext()); call.resolve();}
        catch(WorkbenchDatabase.Conflict error){call.reject("Дані змінилися.","CONFLICT");}
        catch(Exception error){call.reject("Відновлення не виконано. Попередні дані збережено.","STORAGE_WRITE",error);}});
    }
    @Override protected void handleOnDestroy() { if (database != null) database.close(); }
}
