package com.dlevchuk.fpvworkbench;

import android.content.Context;
import android.content.Intent;
import android.view.View;
import android.view.ViewGroup;
import android.widget.FrameLayout;
import android.widget.TextView;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import org.json.JSONArray;
import org.junit.Test;
import org.junit.runner.RunWith;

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

    @Test public void widgetShowsOnlyBoardLabelAndRecordingActions() {
        var instrumentation = InstrumentationRegistry.getInstrumentation();
        Context context = instrumentation.getTargetContext();
        instrumentation.runOnMainSync(() -> {
            FrameLayout parent = new FrameLayout(context);
            View empty = WorkbenchWidget.views(context, null).apply(context, parent);
            assertText(empty, R.id.widget_board_name, context.getString(R.string.widget_no_board));
            assertEquals(1, ((ViewGroup) empty.findViewById(R.id.widget_last_board)).getChildCount());
            assertText(empty, R.id.widget_record_flight, context.getString(R.string.widget_record_flight));
            assertText(empty, R.id.widget_record_simulator, context.getString(R.string.widget_record_simulator));
            assertTrue(empty.findViewById(R.id.widget_record_flight).hasOnClickListeners());
            assertTrue(empty.findViewById(R.id.widget_record_simulator).hasOnClickListeners());
            assertTrue(empty.findViewById(R.id.widget_last_board).hasOnClickListeners());

            View recent = WorkbenchWidget.views(context, "Actual last board").apply(context, parent);
            assertText(recent, R.id.widget_board_name, "Actual last board");
            assertEquals(1, ((ViewGroup) recent.findViewById(R.id.widget_last_board)).getChildCount());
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
