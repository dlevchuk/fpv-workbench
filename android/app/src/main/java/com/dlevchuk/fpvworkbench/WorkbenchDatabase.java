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
    private static void validateKey(String key) {
        if (!CABINET.equals(key) && !PLACES.equals(key)) throw new IllegalArgumentException("Unknown document");
    }
    synchronized String read(String key) {
        validateKey(key);
        // Scalar queries avoid CursorWindow's small per-row limit for large CLI histories.
        try (SQLiteStatement statement = getReadableDatabase().compileStatement("SELECT value FROM documents WHERE key = ?")) {
            statement.bindString(1, key);
            return statement.simpleQueryForString();
        } catch (SQLiteDoneException missing) { return null; }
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
