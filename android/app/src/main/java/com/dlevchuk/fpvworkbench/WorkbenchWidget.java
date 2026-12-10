package com.dlevchuk.fpvworkbench;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.widget.RemoteViews;
import org.json.JSONArray;
import org.json.JSONObject;
import java.time.Instant;
import java.time.format.DateTimeParseException;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** A read-only view of local cabinet state and recording shortcuts. */
public final class WorkbenchWidget extends AppWidgetProvider {
    private static final ExecutorService UPDATES = Executors.newSingleThreadExecutor();
    private static final String SHORTCUT = "com.dlevchuk.fpvworkbench://shortcut/";

    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        PendingResult pending = goAsync();
        UPDATES.execute(() -> {
            try { render(context, manager, ids); }
            catch (RuntimeException ignored) { /* Launcher errors cannot affect cabinet data. */ }
            finally { if (pending != null) pending.finish(); }
        });
    }

    static void refresh(Context context) {
        Context app = context.getApplicationContext();
        UPDATES.execute(() -> {
            try {
                AppWidgetManager manager = AppWidgetManager.getInstance(app);
                if (manager != null) render(app, manager, manager.getAppWidgetIds(new ComponentName(app, WorkbenchWidget.class)));
            } catch (RuntimeException ignored) { /* A widget is optional. */ }
        });
    }

    private static void render(Context context, AppWidgetManager manager, int[] ids) {
        if (ids.length == 0) return;
        String board = lastBoardName(context);
        manager.updateAppWidget(ids, views(context, board));
    }

    static RemoteViews views(Context context, String board) {
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.workbench_widget);
        views.setTextViewText(R.id.widget_board_name, board == null ? context.getString(R.string.widget_no_board) : board);
        views.setOnClickPendingIntent(R.id.widget_record_flight, shortcut(context, 1, "record-flight"));
        views.setOnClickPendingIntent(R.id.widget_record_simulator, shortcut(context, 2, "record-simulator"));
        views.setOnClickPendingIntent(R.id.widget_last_board, shortcut(context, 3, "last-drone"));
        return views;
    }

    private static PendingIntent shortcut(Context context, int code, String action) {
        return PendingIntent.getActivity(context, code, shortcutIntent(context, action),
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    static Intent shortcutIntent(Context context, String action) {
        return new Intent(context, MainActivity.class)
            .setAction(Intent.ACTION_VIEW).setData(Uri.parse(SHORTCUT + action));
    }

    private static String lastBoardName(Context context) {
        if (!context.getDatabasePath(WorkbenchDatabase.NAME).isFile()) return null;
        try (WorkbenchDatabase database = new WorkbenchDatabase(context, WorkbenchDatabase.NAME)) {
            String cabinet = database.read(WorkbenchDatabase.CABINET);
            return cabinet == null ? null : selectLastBoard(new JSONObject(cabinet).optJSONArray("drones"));
        } catch (Exception ignored) { return null; }
    }

    static String selectLastBoard(JSONArray drones) {
        if (drones == null) return null;
        String last = null;
        Instant timestamp = null;
        for (int i = 0; i < drones.length(); i++) {
            JSONObject drone = drones.optJSONObject(i);
            if (drone == null || "archived".equals(drone.optString("status"))) continue;
            String name = drone.optString("name", "").trim();
            if (name.isEmpty()) continue;
            try {
                Instant opened = Instant.parse(drone.optString("lastOpenedAt", ""));
                if (timestamp == null || opened.isAfter(timestamp)) {
                    timestamp = opened;
                    last = name;
                }
            } catch (DateTimeParseException ignored) { /* An unopened board is not recent. */ }
        }
        return last;
    }
}
