package dev.kevintherover.robot.boot

import android.app.Application
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.provider.Settings
import androidx.core.app.NotificationCompat
import dev.kevintherover.robot.MainActivity
import dev.kevintherover.robot.R
import dev.kevintherover.robot.log.Log
import dev.kevintherover.robot.runtime.RobotRuntime

/**
 * Brings Kevin back after the phone restarts, after an app update, and after Android
 * kills the app.
 *
 * Android does not let an app start the camera or microphone from the background, and
 * since Android 15 not even right after boot. Kevin needs both, so he comes back by
 * opening his own screen: allowed when "Display over other apps" is on. Without it he
 * posts a notification, and one tap brings him back.
 *
 * A Kevin who was turned off on purpose (long press, or "Turn off" in mission control)
 * stays off.
 */
object Comeback {
    private const val TAG = "Kevin"
    private const val CHANNEL = "kevin-comeback"
    private const val NOTIFICATION_ID = 8

    fun turnedOff(context: Context): Boolean =
        context.getSharedPreferences(RobotRuntime.PREFS, Application.MODE_PRIVATE)
            .getBoolean(RobotRuntime.STOPPED, false)

    /** Opens Kevin's screen if Android allows it from here; otherwise asks for a tap. */
    fun bringBack(context: Context, why: String) {
        if (turnedOff(context)) {
            Log.i(TAG, "$why: turned off, staying off")
            return
        }
        if (Settings.canDrawOverlays(context)) {
            try {
                context.startActivity(screenIntent(context))
                Log.i(TAG, "$why: screen opened")
                return
            } catch (error: Exception) {
                Log.e(TAG, "$why: could not open the screen", error)
            }
        }
        askForTap(context)
    }

    private fun screenIntent(context: Context): Intent =
        Intent(context, MainActivity::class.java)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)

    private fun askForTap(context: Context) {
        try {
            val manager = context.getSystemService(NotificationManager::class.java) ?: return
            if (manager.getNotificationChannel(CHANNEL) == null) {
                manager.createNotificationChannel(
                    NotificationChannel(CHANNEL, "Kevin restart", NotificationManager.IMPORTANCE_HIGH).apply {
                        description = "When Kevin can't come back by himself after a restart."
                    },
                )
            }
            val open = PendingIntent.getActivity(
                context,
                2,
                screenIntent(context),
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
            )
            val notification = NotificationCompat.Builder(context, CHANNEL)
                .setSmallIcon(R.drawable.ic_stat_kevin)
                .setContentTitle("Kevin needs a tap")
                .setContentText("The phone restarted. Tap to bring Kevin back.")
                .setPriority(NotificationCompat.PRIORITY_HIGH)
                .setContentIntent(open)
                .setAutoCancel(true)
                .build()
            manager.notify(NOTIFICATION_ID, notification)
        } catch (error: SecurityException) {
            // Notifications refused on Android 13+: nothing left to try from here.
            Log.w(TAG, "comeback notification refused", error)
        }
    }

    /** Kevin's screen is up: the tap notification is no longer needed. */
    fun clear(context: Context) {
        context.getSystemService(NotificationManager::class.java)?.cancel(NOTIFICATION_ID)
    }
}

/** Phone restarted, or a new version of the app was installed. */
class BootReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        when (intent.action) {
            Intent.ACTION_BOOT_COMPLETED,
            Intent.ACTION_MY_PACKAGE_REPLACED,
            // Some makers (HTC, older Xiaomi) send their own boot broadcast.
            "android.intent.action.QUICKBOOT_POWERON",
            -> Comeback.bringBack(context.applicationContext, intent.action ?: "boot")
        }
    }
}
