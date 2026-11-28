package dev.kevintherover.robot

import android.app.Application
import dev.kevintherover.robot.runtime.RobotRuntime

class KevinApp : Application() {
    lateinit var runtime: RobotRuntime
        private set

    override fun onCreate() {
        super.onCreate()
        runtime = RobotRuntime(this)
    }
}
