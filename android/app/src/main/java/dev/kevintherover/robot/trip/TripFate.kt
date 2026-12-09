package dev.kevintherover.robot.trip

/** What the uploader does with a finished trip. */
enum class TripFate { Upload, Wait, Drop }

/**
 * A trip goes only to the robot that recorded it. When a robot is removed from an
 * account, the phone registers as a new robot, and a new owner can pair it; record_trip()
 * files a trip under whichever robot is calling, so the old owner's routes would land in
 * the new owner's account. Such a trip can no longer reach its owner (the server dropped
 * their robot and its trips), so it is dropped. Before the phone is paired, trips wait.
 */
fun tripFate(tripRobotId: String, currentRobotId: String?): TripFate = when (currentRobotId) {
    null -> TripFate.Wait
    tripRobotId -> TripFate.Upload
    else -> TripFate.Drop
}
