package com.dlevchuk.fpvworkbench;

import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(WorkbenchStoragePlugin.class);
        registerPlugin(WorkbenchFilesPlugin.class);
        registerPlugin(WorkbenchUsbPlugin.class);
        registerPlugin(WorkbenchUpdatePlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
    }
}
