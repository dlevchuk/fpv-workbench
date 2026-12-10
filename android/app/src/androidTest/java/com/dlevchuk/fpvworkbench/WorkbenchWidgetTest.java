package com.dlevchuk.fpvworkbench;

import android.content.Context;
import android.content.Intent;
import android.text.format.DateFormat;
import android.view.View;
import android.widget.FrameLayout;
import android.widget.TextView;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import org.json.JSONArray;
import org.junit.Test;
import org.junit.runner.RunWith;
import java.util.Date;

import static org.junit.Assert.*;

@RunWith(AndroidJUnit4.class)
public class WorkbenchWidgetTest {

    @Test public void onlyMostRecentlyOpenedActiveBoardIsShown() throws Exception {
        JSONArray rows = new JSONArray("[" +
            "{\"name\":\"Newest but archived\",\"status\":\"archived\",\"lastOpenedAt\":\"2026-12-10T19:00:00Z\"}," +
            "{\"name\":\"New but unopened\",\"lastOpenedAt\":null}," +
            "{\"name\":\"Invalid timestamp\",\"lastOpenedAt\":\"tomorrow\"}," +
            "{\"name\":\"Earlier\",\"lastOpenedAt\":\"2026-12-10T17:00:00Z\"}," +
            "{\"name\":\"Actual last board\",\"lastOpenedAt\":\"2026-12-10T18:00:00Z\"}]");
        assertEquals("Actual last board", WorkbenchWidget.selectLastBoard(rows));
        assertNull(WorkbenchWidget.selectLastBoard(new JSONArray()));
    }

    @Test public void widgetInflatesWithActualOrEmptyLabels() {
        var instrumentation = InstrumentationRegistry.getInstrumentation();
        Context context = instrumentation.getTargetContext();
        instrumentation.runOnMainSync(() -> {
            FrameLayout parent = new FrameLayout(context);
            View empty = WorkbenchWidget.views(context, null, 0).apply(context, parent);
            assertText(empty, R.id.widget_board_name, context.getString(R.string.widget_no_board));
            assertText(empty, R.id.widget_zip_label, context.getString(R.string.widget_zip_never));
            assertText(empty, R.id.widget_record_flight, context.getString(R.string.widget_record_flight));
            assertText(empty, R.id.widget_record_simulator, context.getString(R.string.widget_record_simulator));
            assertTrue(empty.findViewById(R.id.widget_record_flight).hasOnClickListeners());
            assertTrue(empty.findViewById(R.id.widget_record_simulator).hasOnClickListeners());
            assertTrue(empty.findViewById(R.id.widget_last_board).hasOnClickListeners());

            long savedAt = 1796925600000L;
            View saved = WorkbenchWidget.views(context, "Actual last board", savedAt).apply(context, parent);
            assertText(saved, R.id.widget_board_name, "Actual last board");
            assertText(saved, R.id.widget_zip_label,
                context.getString(R.string.widget_zip_saved, DateFormat.getDateFormat(context).format(new Date(savedAt))));
        });
    }

    @Test public void routesToTheSameExplicitActionsAsLauncherShortcuts() {
        Context context = InstrumentationRegistry.getInstrumentation().getTargetContext();
        for (String action : new String[]{"record-flight", "record-simulator", "last-drone"}) {
            Intent intent = WorkbenchWidget.shortcutIntent(context, action);
            assertEquals(Intent.ACTION_VIEW, intent.getAction());
            assertEquals(MainActivity.class.getName(), intent.getComponent().getClassName());
            assertEquals("com.dlevchuk.fpvworkbench://shortcut/" + action, intent.getDataString());
        }
    }

    private static void assertText(View root, int id, String expected) {
        TextView label = root.findViewById(id);
        assertEquals(expected, label.getText().toString());
    }
}
