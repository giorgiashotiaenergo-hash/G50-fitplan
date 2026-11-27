package ge.g50fitplan.app;

import android.content.Intent;
import android.os.Bundle;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(LiveWorkoutPlugin.class);
        super.onCreate(savedInstanceState);
        LiveWorkoutPlugin.handleLaunchIntent(getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        LiveWorkoutPlugin.handleLaunchIntent(intent);
    }
}
