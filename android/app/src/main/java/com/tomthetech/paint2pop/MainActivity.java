package com.tomthetech.paint2pop;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(EmailStlPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
