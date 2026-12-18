package dev.kevintherover.robot.service

import android.Manifest
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.IBinder
import androidx.core.app.NotificationCompat
import androidx.core.content.ContextCompat
import dev.kevintherover.robot.KevinApp
import dev.kevintherover.robot.R
import dev.kevintherover.robot.boot.Comeback
import dev.kevintherover.robot.log.Log

class RobotService : Service() {
    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        // The notification button ends the mission but keeps Kevin reachable.
        // Turning off for good is a long press on the phone, or "Turn off" in mission control.
        if (intent?.action == ACTION_STOP) {
            (application as KevinApp).runtime.standby()
            return START_STICKY
        }
        if (intent?.action == ACTION_WAKE) {
            (application as KevinApp).runtime.resume()
            return START_STICKY
        }
        val types = foregroundTypes()
        if (Build.VERSION.SDK_INT >= 34 && types == 0) {
            stopSelf()
            return START_NOT_STICKY
        }
        val notification = build(this, standbyShown)
        try {
            if (Build.VERSION.SDK_INT >= 34 || (Build.VERSION.SDK_INT >= 29 && types != 0)) {
                startForeground(NOTIFICATION_ID, notification, types)
            } else {
                startForeground(NOTIFICATION_ID, notification)
            }
        } catch (error: Exception) {
            // A restart from the background may not hold camera or microphone access.
            // Reopening Kevin's screen gets it back (or asks for a tap).
            Log.e(TAG, "startForeground refused", error)
            Comeback.bringBack(applicationContext, "service restart")
            stopSelf()
            return START_NOT_STICKY
        }
        running = true
        // A null intent is the system restarting the service after it killed the process.
        // The runtime is new then, so wake it instead of showing an empty notification.
        if (intent == null) (application as KevinApp).runtime.wake()
        return START_STICKY
    }

    override fun onDestroy() {
        running = false
        super.onDestroy()
    }

    private fun granted(permission: String): Boolean =
        ContextCompat.checkSelfPermission(this, permission) == PackageManager.PERMISSION_GRANTED

    private fun foregroundTypes(): Int {
        if (Build.VERSION.SDK_INT < 29) return 0
        var types = 0
        if (granted(Manifest.permission.CAMERA)) types = types or ServiceInfo.FOREGROUND_SERVICE_TYPE_CAMERA
        if (granted(Manifest.permission.RECORD_AUDIO)) types = types or ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE
        if (granted(Manifest.permission.ACCESS_FINE_LOCATION)) types = types or ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION
        val bluetoothGranted = if (Build.VERSION.SDK_INT >= 31) {
            granted(Manifest.permission.BLUETOOTH_CONNECT)
        } else {
            granted(Manifest.permission.BLUETOOTH)
        }
        if (bluetoothGranted && Build.VERSION.SDK_INT >= 34) {
            types = types or ServiceInfo.FOREGROUND_SERVICE_TYPE_CONNECTED_DEVICE
        }
        return types
    }

    companion object {
        const val ACTION_STOP = "dev.kevintherover.robot.STOP"
        const val ACTION_WAKE = "dev.kevintherover.robot.WAKE"
        private const val TAG = "Kevin"
        private const val CHANNEL = "kevin-awake"
        private const val NOTIFICATION_ID = 7
        @Volatile private var running = false
        @Volatile private var standbyShown = false

        /** Re-posts the notification for awake or standby, if the service is up. */
        fun refresh(context: Context, standby: Boolean) {
            standbyShown = standby
            if (!running) return
            try {
                context.getSystemService(NotificationManager::class.java)
                    .notify(NOTIFICATION_ID, build(context, standby))
            } catch (error: SecurityException) {
                // Notifications refused on Android 13+: the service still runs.
                Log.w(TAG, "notification update refused", error)
            }
        }

        private fun build(context: Context, standby: Boolean): Notification {
            val manager = context.getSystemService(NotificationManager::class.java)
            if (manager.getNotificationChannel(CHANNEL) == null) {
                manager.createNotificationChannel(
                    NotificationChannel(CHANNEL, "Kevin", NotificationManager.IMPORTANCE_LOW).apply {
                        description = "Keeps the camera, microphone, and motor board awake."
                    },
                )
            }
            val stop = PendingIntent.getService(
                context,
                0,
                Intent(context, RobotService::class.java).setAction(if (standby) ACTION_WAKE else ACTION_STOP),
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
            )
            return NotificationCompat.Builder(context, CHANNEL)
                .setSmallIcon(R.drawable.ic_stat_kevin)
                .setContentTitle(if (standby) "Kevin is on standby" else "Kevin is awake")
                .setContentText(
                    if (standby) {
                        "Camera and microphone are off. Mission control can wake me."
                    } else {
                        "Camera, microphone, and the motor board stay on."
                    },
                )
                .setOngoing(true)
                .setForegroundServiceBehavior(NotificationCompat.FOREGROUND_SERVICE_IMMEDIATE)
                .setContentIntent(
                    PendingIntent.getActivity(
                        context,
                        1,
                        Intent(context, dev.kevintherover.robot.MainActivity::class.java)
                            .addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP),
                        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
                    ),
                )
                .addAction(0, if (standby) "Wake" else "Standby", stop)
                .build()
        }
    }
}
