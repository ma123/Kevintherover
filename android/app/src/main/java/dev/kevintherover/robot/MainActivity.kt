package dev.kevintherover.robot

import android.Manifest
import android.annotation.SuppressLint
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.PowerManager
import android.provider.Settings
import android.view.WindowManager
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.core.content.ContextCompat
import dev.kevintherover.robot.boot.Comeback
import dev.kevintherover.robot.log.Log
import dev.kevintherover.robot.ui.KevinScreen

class MainActivity : ComponentActivity() {
    private val permissions = registerForActivityResult(
        ActivityResultContracts.RequestMultiplePermissions(),
    ) {
        runtime().wake()
        askBatteryOnce()
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        setContent { KevinScreen(runtime = runtime()) }
        val missing = neededPermissions().filter { permission ->
            ContextCompat.checkSelfPermission(this, permission) != PackageManager.PERMISSION_GRANTED
        }
        if (missing.isEmpty()) {
            runtime().wake()
            askBatteryOnce()
        } else {
            permissions.launch(missing.toTypedArray())
        }
    }

    override fun onResume() {
        super.onResume()
        // In the foreground, Android lets the service start even if it was refused in the background.
        runtime().ensureForeground()
        Comeback.clear(this)
        askOverlayOnce()
    }

    private fun runtime() = (application as KevinApp).runtime

    private fun neededPermissions(): List<String> {
        val names = mutableListOf(
            Manifest.permission.CAMERA,
            Manifest.permission.RECORD_AUDIO,
            // Android 12+ ignores a request for fine location without coarse.
            Manifest.permission.ACCESS_FINE_LOCATION,
            Manifest.permission.ACCESS_COARSE_LOCATION,
        )
        if (Build.VERSION.SDK_INT >= 33) {
            names += Manifest.permission.POST_NOTIFICATIONS
            names += Manifest.permission.READ_BASIC_PHONE_STATE
        }
        if (Build.VERSION.SDK_INT >= 31) {
            names += Manifest.permission.BLUETOOTH_SCAN
            names += Manifest.permission.BLUETOOTH_CONNECT
        }
        return names
    }

    /**
     * A long drive with the screen on can still be throttled by battery optimisation.
     * Ask once; if the person says no, Kevin does not nag.
     */
    @SuppressLint("BatteryLife")
    private fun askBatteryOnce() {
        val prefs = getSharedPreferences(PREFS, MODE_PRIVATE)
        if (prefs.getBoolean(ASKED_BATTERY, false)) return
        val power = getSystemService(PowerManager::class.java) ?: return
        if (power.isIgnoringBatteryOptimizations(packageName)) return
        prefs.edit().putBoolean(ASKED_BATTERY, true).apply()
        val intent = Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS)
            .setData(Uri.parse("package:$packageName"))
        try {
            startActivity(intent)
        } catch (error: Exception) {
            Log.e(TAG, "battery settings", error)
        }
    }

    /**
     * "Display over other apps" lets Kevin reopen his screen after the phone restarts, so
     * he comes back with his camera without anyone tapping. Asked once, after the
     * permissions and the battery question, so only one settings screen opens at a time.
     */
    private fun askOverlayOnce() {
        if (Settings.canDrawOverlays(this)) return
        val prefs = getSharedPreferences(PREFS, MODE_PRIVATE)
        if (prefs.getBoolean(ASKED_OVERLAY, false)) return
        val missing = neededPermissions().any { permission ->
            ContextCompat.checkSelfPermission(this, permission) != PackageManager.PERMISSION_GRANTED
        }
        if (missing) return
        val power = getSystemService(PowerManager::class.java)
        val batterySettled = prefs.getBoolean(ASKED_BATTERY, false) ||
            power?.isIgnoringBatteryOptimizations(packageName) == true
        if (!batterySettled) return
        prefs.edit().putBoolean(ASKED_OVERLAY, true).apply()
        val intent = Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION)
            .setData(Uri.parse("package:$packageName"))
        try {
            startActivity(intent)
        } catch (error: Exception) {
            Log.e(TAG, "overlay settings", error)
        }
    }

    private companion object {
        const val TAG = "Kevin"
        const val PREFS = "kevin-robot"
        const val ASKED_BATTERY = "asked-battery"
        const val ASKED_OVERLAY = "asked-overlay"
    }
}
