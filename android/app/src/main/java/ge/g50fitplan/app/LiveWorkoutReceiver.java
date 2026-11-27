package ge.g50fitplan.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

public class LiveWorkoutReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        if (intent == null) return;
        String action = intent.getStringExtra(LiveWorkoutService.EXTRA_ACTION);
        int setIndex = intent.getIntExtra(LiveWorkoutService.EXTRA_SET_INDEX, -1);
        LiveWorkoutPlugin.dispatchAction(action, setIndex);
    }
}
