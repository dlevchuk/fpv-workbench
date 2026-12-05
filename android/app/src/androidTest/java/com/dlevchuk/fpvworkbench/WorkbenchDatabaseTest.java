package com.dlevchuk.fpvworkbench;

import static org.junit.Assert.*;
import android.content.Context;
import android.net.Uri;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.core.app.ActivityScenario;
import androidx.test.platform.app.InstrumentationRegistry;
import java.util.UUID;
import org.junit.After;
import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;

@RunWith(AndroidJUnit4.class)
public class WorkbenchDatabaseTest {
    private Context context;
    private String name;
    private WorkbenchDatabase database;
    @Before public void create() {
        context = InstrumentationRegistry.getInstrumentation().getTargetContext();
        name = "test-" + UUID.randomUUID() + ".db";
        database = new WorkbenchDatabase(context, name);
    }
    @After public void cleanup() { database.close(); context.deleteDatabase(name); }
    @Test public void activityRegistersStorageFilesAndLocationPlugins() {
        try (ActivityScenario<MainActivity> scenario = ActivityScenario.launch(MainActivity.class)) {
            scenario.onActivity(activity -> {
                assertNotNull(activity.getBridge().getPlugin("WorkbenchStorage"));
                assertNotNull(activity.getBridge().getPlugin("WorkbenchFiles"));
                assertNotNull(activity.getBridge().getPlugin("Geolocation"));
            });
        }
    }
    @Test public void documentPickerRejectsRawFilePaths() {
        assertTrue(WorkbenchFilesPlugin.isDocumentUri(Uri.parse("content://provider/document/1")));
        assertFalse(WorkbenchFilesPlugin.isDocumentUri(Uri.parse("file:///data/private.db")));
        assertFalse(WorkbenchFilesPlugin.isDocumentUri(Uri.parse("https://example.com/data")));
        assertFalse(WorkbenchFilesPlugin.isDocumentUri(null));
    }
    @Test public void persistsExactDocumentAcrossReopen() throws Exception {
        String raw = "{\"cli\":\"# Україна 🚁\\r\\nset x = 1\\r\\n\"}";
        database.write(WorkbenchDatabase.CABINET, raw, null);
        database.close(); database = new WorkbenchDatabase(context, name);
        assertEquals(raw, database.read(WorkbenchDatabase.CABINET));
        assertNull(database.read(WorkbenchDatabase.PLACES));
    }
    @Test public void rejectsStaleWritersAndRollsBackWithoutReplacingData() throws Exception {
        database.write(WorkbenchDatabase.CABINET, "first", null);
        try (WorkbenchDatabase other = new WorkbenchDatabase(context, name)) {
            other.write(WorkbenchDatabase.CABINET, "second", "first");
            assertThrows(WorkbenchDatabase.Conflict.class, () -> database.write(WorkbenchDatabase.CABINET, "stale", "first"));
        }
        assertEquals("second", database.read(WorkbenchDatabase.CABINET));
        database.write(WorkbenchDatabase.CABINET, "third", "second");
        assertEquals("third", database.read(WorkbenchDatabase.CABINET));
    }
    @Test public void readsHistoriesLargerThanACursorWindow() throws Exception {
        String large = "x".repeat(3 * 1024 * 1024);
        database.write(WorkbenchDatabase.CABINET, large, null);
        database.close(); database = new WorkbenchDatabase(context, name);
        assertEquals(large, database.read(WorkbenchDatabase.CABINET));
    }
    @Test public void invalidWritesPreserveOtherDocuments() throws Exception {
        database.write(WorkbenchDatabase.PLACES, "[]", null);
        assertThrows(IllegalArgumentException.class, () -> database.write("unknown", "x", null));
        assertThrows(IllegalArgumentException.class, () -> database.write(WorkbenchDatabase.CABINET, "x".repeat(WorkbenchDatabase.MAX_BYTES + 1), null));
        assertEquals("[]", database.read(WorkbenchDatabase.PLACES));
        assertNull(database.read(WorkbenchDatabase.CABINET));
    }
    @Test public void atomicRestoreBacksUpAllDocumentsAndRollsBackAnInvalidSecondWrite() throws Exception {
        database.write(WorkbenchDatabase.CABINET,"cabinet",null);database.write(WorkbenchDatabase.PLACES,"places",null);
        org.json.JSONArray changes=new org.json.JSONArray();
        changes.put(new org.json.JSONObject().put("key",WorkbenchDatabase.CABINET).put("value","new cabinet").put("expected","cabinet"));
        changes.put(new org.json.JSONObject().put("key",WorkbenchDatabase.PLACES).put("value","x".repeat(WorkbenchDatabase.MAX_BYTES+1)).put("expected","places"));
        assertThrows(IllegalArgumentException.class,()->database.commit(changes,true));
        assertEquals("cabinet",database.read(WorkbenchDatabase.CABINET));assertEquals("places",database.read(WorkbenchDatabase.PLACES));assertNull(database.read("backup:"+WorkbenchDatabase.CABINET));
        changes.getJSONObject(1).put("value","new places");database.commit(changes,true);
        assertEquals("new cabinet",database.read(WorkbenchDatabase.CABINET));assertEquals("new places",database.read(WorkbenchDatabase.PLACES));assertEquals("cabinet",database.read("backup:"+WorkbenchDatabase.CABINET));assertEquals("places",database.read("backup:"+WorkbenchDatabase.PLACES));
    }
    @Test public void explicitResetClearsCurrentAndBackupDocumentsWithoutLegacyResurrection() throws Exception {
        database.write(WorkbenchDatabase.CABINET,"private",null);database.write(WorkbenchDatabase.PLACES,"places",null);database.write("backup:"+WorkbenchDatabase.CABINET,"old private",null);database.reset();
        assertEquals("[]",database.read(WorkbenchDatabase.PLACES));assertEquals("null",database.read("fpv-channels:v1"));assertNull(database.read("backup:"+WorkbenchDatabase.CABINET));assertTrue(database.read(WorkbenchDatabase.CABINET).contains("\"drones\":[]"));
    }
}
