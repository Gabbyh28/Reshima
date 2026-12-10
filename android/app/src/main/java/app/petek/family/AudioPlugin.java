package app.petek.family;

import android.content.Context;
import android.media.AudioManager;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.HashMap;
import java.util.Map;

/**
 * Android's speech recognizer beeps loudly when it starts and stops listening, and apps cannot
 * change that sound. While the app listens, this lowers the streams those beeps play on, and puts
 * the user's volumes back exactly as they were afterwards (also if the app goes to the background).
 */
@CapacitorPlugin(name = "PetekAudio")
public class AudioPlugin extends Plugin {

    private static final int[] STREAMS = {
        AudioManager.STREAM_MUSIC,
        AudioManager.STREAM_SYSTEM,
        AudioManager.STREAM_NOTIFICATION,
    };

    private final Map<Integer, Integer> saved = new HashMap<>();

    private AudioManager audio() {
        return (AudioManager) getContext().getSystemService(Context.AUDIO_SERVICE);
    }

    @PluginMethod
    public void quiet(PluginCall call) {
        double level = call.getDouble("level", 0.2);
        AudioManager audio = audio();
        synchronized (saved) {
            for (int stream : STREAMS) {
                try {
                    int current = audio.getStreamVolume(stream);
                    if (!saved.containsKey(stream)) saved.put(stream, current);
                    int target = (int) Math.round(audio.getStreamMaxVolume(stream) * level);
                    if (current > target) audio.setStreamVolume(stream, target, 0);
                } catch (SecurityException ignored) {
                    // Do Not Disturb may refuse a change: leave that stream alone.
                }
            }
        }
        call.resolve();
    }

    @PluginMethod
    public void restore(PluginCall call) {
        restoreVolumes();
        call.resolve();
    }

    @Override
    protected void handleOnPause() {
        restoreVolumes();
        super.handleOnPause();
    }

    private void restoreVolumes() {
        AudioManager audio = audio();
        synchronized (saved) {
            for (Map.Entry<Integer, Integer> entry : saved.entrySet()) {
                try {
                    audio.setStreamVolume(entry.getKey(), entry.getValue(), 0);
                } catch (SecurityException ignored) {
                    // As above.
                }
            }
            saved.clear();
        }
    }
}
