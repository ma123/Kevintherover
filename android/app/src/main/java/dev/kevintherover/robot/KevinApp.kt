package dev.kevintherover.robot

import android.app.Application
import dev.kevintherover.robot.log.KevinLog
import dev.kevintherover.robot.runtime.RobotRuntime

class KevinApp : Application() {
    lateinit var runtime: RobotRuntime
        private set

    override fun onCreate() {
        super.onCreate()
        // Before anything else, so a crash while starting is logged too.
        KevinLog.start(this)
        runtime = RobotRuntime(this)
    }
}
