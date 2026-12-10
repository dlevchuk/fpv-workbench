package com.dlevchuk.fpvworkbench;

import android.content.ContentValues;
import android.content.Context;
import android.database.sqlite.SQLiteDoneException;
import android.database.sqlite.SQLiteStatement;
import android.database.sqlite.SQLiteDatabase;
import android.database.sqlite.SQLiteOpenHelper;
import java.nio.charset.StandardCharsets;
import java.util.Objects;

final class WorkbenchDatabase extends SQLiteOpenHelper {
    static final String NAME = "fpv-workbench.db";
    static final String CABINET = "betaflight-vault:v1";
    static final String PLACES = "fpv-weather-places:v1";
    static final int MAX_BYTES = 10 * 1024 * 1024;
    static final class Conflict extends Exception {}

    WorkbenchDatabase(Context context, String name) { super(context, name, null, 1); }
    @Override public void onCreate(SQLiteDatabase db) {
        db.execSQL("CREATE TABLE documents (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL)");
    }
    @Override public void onUpgrade(SQLiteDatabase db, int oldVersion, int newVersion) {
        throw new IllegalStateException("Unsupported database upgrade; existing data is preserved");
    }
    static void validateKey(String key) {
        if (!CABINET.equals(key) && !PLACES.equals(key) && !"fpv-channels:v1".equals(key) && !key.equals("backup:"+CABINET) && !key.equals("backup:"+PLACES) && !key.equals("backup:fpv-channels:v1") && !key.equals("backup:date")) throw new IllegalArgumentException("Unknown document");
    }
    synchronized String read(String key) {
        validateKey(key);
        // Scalar queries avoid CursorWindow's small per-row limit for large CLI histories.
        try (SQLiteStatement statement = getReadableDatabase().compileStatement("SELECT value FROM documents WHERE key = ?")) {
            statement.bindString(1, key);
            return statement.simpleQueryForString();
        } catch (SQLiteDoneException missing) { return null; }
    }
    synchronized void commit(org.json.JSONArray changes, boolean backup) throws Exception {
        SQLiteDatabase db=getWritableDatabase(); db.beginTransaction();
        try {
            for(int i=0;i<changes.length();i++){
                org.json.JSONObject change=changes.getJSONObject(i); if(!change.has("expected"))throw new IllegalArgumentException("Missing expected value");String key=change.getString("key");
                if(key.startsWith("backup:"))throw new IllegalArgumentException("Invalid document"); validateKey(key);
                String expected=change.isNull("expected")?null:change.getString("expected");
                if(!Objects.equals(read(key),expected))throw new Conflict();
            }
            if(backup)for(String key:new String[]{CABINET,PLACES,"fpv-channels:v1"}){String old=read(key);if(old!=null)write("backup:"+key,old,read("backup:"+key));else db.delete("documents","key = ?",new String[]{"backup:"+key});}
            if(backup)write("backup:date",java.time.Instant.now().toString(),read("backup:date"));
            for(int i=0;i<changes.length();i++){org.json.JSONObject c=changes.getJSONObject(i);write(c.getString("key"),c.getString("value"),c.isNull("expected")?null:c.getString("expected"));}
            db.setTransactionSuccessful();
        } finally {db.endTransaction();}
    }
    synchronized void reset() throws Exception {
        SQLiteDatabase db=getWritableDatabase();db.beginTransaction();try{
            db.delete("documents",null,null);
            write(CABINET,"{\"version\":3,\"profile\":{\"name\":\"\"},\"drones\":[]}",null);
            write(PLACES,"[]",null);write("fpv-channels:v1","null",null);db.setTransactionSuccessful();
        }finally{db.endTransaction();}
    }
    synchronized void write(String key, String value, String expected) throws Conflict {
        validateKey(key);
        if (value == null || value.getBytes(StandardCharsets.UTF_8).length > MAX_BYTES) throw new IllegalArgumentException("Ліміт документа — 10 MiB.");
        SQLiteDatabase db = getWritableDatabase();
        db.beginTransaction();
        try {
            if (!Objects.equals(read(key), expected)) throw new Conflict();
            ContentValues values = new ContentValues(); values.put("key", key); values.put("value", value);
            if (db.insertWithOnConflict("documents", null, values, SQLiteDatabase.CONFLICT_REPLACE) == -1) throw new android.database.sqlite.SQLiteException("Document write failed");
            db.setTransactionSuccessful();
        } finally { db.endTransaction(); }
    }
}
