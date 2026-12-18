package dev.kevintherover.robot.drive

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import kotlin.math.abs
import kotlin.math.cos
import kotlin.math.sin
import kotlin.random.Random

class RouteTest {
    private val home = GeoPoint(48.32, 17.55)

    private fun at(east: Double, north: Double) = GeoPoint(
        home.lat + north / 111_320.0,
        home.lon + east / (111_320.0 * cos(Math.toRadians(home.lat))),
    )

    @Test
    fun measuresAndPoints() {
        assertEquals(50.0, metersTo(home, at(30.0, 40.0)), 0.01)
        assertEquals(90.0, bearingTo(home, at(10.0, 0.0)), 0.01)
        assertEquals(180.0, bearingTo(home, at(0.0, -10.0)), 0.01)
        assertEquals(315.0, bearingTo(home, at(-10.0, 10.0)), 0.01)
    }

    @Test
    fun comesBackToTheLineInsteadOfDrivingBesideIt() {
        val route = Route(listOf(at(0.0, 40.0))).also { it.begin(home) }
        val left = route.update(at(-4.0, 10.0)) as Route.Step.Go
        assertTrue("${left.bearing}", left.bearing in 20.0..60.0)
        assertTrue(route.update(at(-16.0, 10.0)) is Route.Step.Outside)
    }

    @Test
    fun goesPointByPoint() {
        val route = Route(listOf(at(0.0, 20.0), at(20.0, 20.0))).also { it.begin(home) }
        route.update(at(0.0, 5.0))
        assertEquals(0, route.next)
        assertEquals(35.0, route.metersLeft, 0.1)
        val east = route.update(at(0.0, 18.0)) as Route.Step.Go
        assertEquals(1, route.next)
        assertTrue("${east.bearing}", east.bearing in 60.0..95.0)
        assertEquals(Route.Step.Arrived, route.update(at(19.0, 21.0)))
    }

    @Test
    fun aPointPassedALittleAsideStillCounts() {
        val route = Route(listOf(at(0.0, 20.0), at(0.0, 60.0))).also { it.begin(home) }
        route.update(at(4.5, 21.0))
        assertEquals(1, route.next)
    }

    @Test
    fun findsNorthOnlyForwardAndStraight() {
        val finder = NorthFinder()
        fun walk(forward: Boolean, meters: Int, yaw: (Int) -> Double, from: Long) = repeat(meters) {
            val p = at(it.toDouble(), 0.0)
            finder.observe(Place(p.lat, p.lon, 3.0, from + it * 1_000L), yaw(it), forward)
        }
        walk(false, 10, { 10.0 }, 0)
        assertNull(finder.offset(10_000))
        // Yaw 10 while moving east (90): north is 80 further.
        walk(true, 10, { 10.0 }, 20_000)
        assertEquals(80.0, finder.offset(30_000)!!, 0.5)
        assertNull("too old", finder.offset(30_000 + 6 * 60_000))
        finder.forget()
        walk(true, 12, { it * 30.0 }, 600_000)
        assertNull("a circle says nothing", finder.offset(612_000))
    }

    @Test
    fun aGpsJumpIsNotADirection() {
        val finder = NorthFinder()
        finder.observe(Place(home.lat, home.lon, 3.0, 0), 0.0, true)
        val far = at(30.0, 0.0)
        finder.observe(Place(far.lat, far.lon, 3.0, 2_000), 0.0, true)
        assertNull(finder.offset(2_000))
    }

    /** A rough world: late wheels, slipping turns, a pull, a drifting gyroscope, and wandering late GPS. */
    private inner class World(seed: Int, val slip: Double, val pull: Int, facing: Double, val error: Double = 1.5) {
        val random = Random(seed)
        val pilot = Pilot()
        var now = 100_000L
        var east = 0.0
        var north = 0.0
        var heading = facing
        val gyroZero = random.nextDouble(0.0, 360.0)
        var drift = 0.0
        val driftRate = random.nextDouble(-0.02, 0.02)
        var errE = random.nextDouble(-1.0, 1.0) * error
        var errN = random.nextDouble(-1.0, 1.0) * error
        var place: Place? = null
        var gps = true
        var blocked = false
        var lost = 0.0
        val late = ArrayDeque(List(4) { 0 to 0 })
        val trail = ArrayDeque<Triple<Long, Double, Double>>()
        var farthest = 0.0

        fun sense() = PilotSense(now, linkLive = true, boardReady = true, yaw = (heading - gyroZero + drift + 720) % 360, place = place)

        fun step(): Wheels {
            now += 50
            pilot.heard(now)
            trail.addLast(Triple(now, east, north))
            while (trail.size > 11) trail.removeFirst()
            if (now % 1_000 == 0L) {
                // The error wanders like real GPS: slowly, and back towards its middle.
                errE += (random.nextDouble() - 0.5) * 0.8 - errE * 0.03
                errN += (random.nextDouble() - 0.5) * 0.8 - errN * 0.03
                val (_, e, n) = trail.first()
                if (gps) at(e + errE, n + errN).let { place = Place(it.lat, it.lon, 4.0, now) }
            }
            val wheels = pilot.tick(sense())
            late.addLast(wheels.left to wheels.right)
            val (l, r) = late.removeFirst()
            if ((l != 0 || r != 0) && !blocked) {
                val left = if (l == 0) 0.0 else (l + pull) / 100.0 * 1.4
                val right = r / 100.0 * 1.4
                heading = (heading + (left - right) / 0.22 * 57.3 * slip * 0.05 + 360) % 360
                val forward = (left + right) / 2 * 0.05
                east += forward * sin(Math.toRadians(heading))
                north += forward * cos(Math.toRadians(heading))
            }
            drift += driftRate * 0.05
            farthest = maxOf(farthest, Math.hypot(east, north))
            return wheels
        }

        fun run(ms: Long, until: () -> Boolean = { false }): World {
            val end = now + ms
            while (now < end && !until()) step()
            return this
        }

        fun start(vararg points: GeoPoint, speed: Int = 40): World {
            run(2_000)
            pilot.startRoute("a", speed, points.toList(), sense())
            return this
        }

        fun ended() = pilot.status.mode != PilotMode.Auto
        fun off(point: GeoPoint) = metersTo(at(east, north), point)
    }

    @Test
    fun drivesThePointsOnAnyGroundFacingAnyWay() {
        var runs = 0
        val bad = mutableListOf<String>()
        val end = at(25.0, 0.0)
        for (seed in 1..6) for (slip in listOf(0.3, 0.6, 1.0)) for (pull in listOf(-8, 0, 8)) for (speed in listOf(25, 40, 60)) {
            val world = World(seed, slip, pull, facing = seed * 60.0)
            world.start(at(0.0, 25.0), at(25.0, 25.0), end, speed = speed).run(600_000, world::ended)
            runs += 1
            val status = world.pilot.status
            if (status.reason != PilotReason.Arrived || world.off(end) > 6.0) {
                bad += "seed $seed slip $slip pull $pull speed $speed: ${status.reason} at ${status.point}, ${world.off(end)} m off"
            }
        }
        assertTrue("${bad.size} of $runs: ${bad.take(8)}", bad.isEmpty())
    }

    @Test
    fun afterADriveByHandHeGoesStraightToThePoint() {
        val world = World(3, 0.6, 0, facing = 90.0)
        repeat(300) {
            world.pilot.drive(40, 40, world.now)
            world.step()
        }
        world.pilot.release()
        assertTrue(world.pilot.status.north)
        val to = at(world.east + 20, world.north)
        world.start(to)
        world.run(3_000)
        assertEquals(null, world.pilot.status.phase)
        world.run(120_000, world::ended)
        assertEquals(PilotReason.Arrived, world.pilot.status.reason)
    }

    @Test
    fun waitsForGpsThenGoesOnThenGivesUp() {
        val world = World(2, 0.6, 0, facing = 0.0).start(at(0.0, 60.0)).run(25_000)
        world.gps = false
        world.run(4_500)
        assertEquals("gps", world.pilot.status.phase)
        assertTrue(!world.step().moving)
        world.gps = true
        world.run(2_000)
        assertTrue(world.step().moving)
        world.gps = false
        world.run(30_000)
        assertEquals(PilotMode.Paused to PilotReason.Gps, world.pilot.status.let { it.mode to it.reason })
        assertTrue(world.pilot.status.canResume)
    }

    @Test
    fun noticesThatHeIsStuck() {
        val world = World(4, 0.6, 0, facing = 0.0, error = 0.5).start(at(0.0, 60.0)).run(25_000)
        world.blocked = true
        world.run(60_000, world::ended)
        assertEquals(PilotReason.Stuck, world.pilot.status.reason)
    }

    @Test
    fun neverFindsNorthStaysClose() {
        val world = World(5, 0.6, 0, facing = 0.0).start(at(0.0, 60.0))
        world.blocked = true
        world.run(120_000, world::ended)
        assertEquals(PilotReason.North, world.pilot.status.reason)
    }

    @Test
    fun goesOnToTheSamePointAfterTheOperatorDrove() {
        val world = World(6, 0.6, 0, facing = 0.0).start(at(0.0, 20.0), at(20.0, 20.0))
        world.run(200_000) { world.pilot.status.point == 2 }
        world.run(3_000)
        repeat(60) {
            world.pilot.drive(30, 30, world.now)
            world.step()
        }
        world.pilot.release()
        world.run(1_000)
        assertEquals(PilotReason.TakenOver, world.pilot.status.reason)
        assertEquals(2, world.pilot.status.point)
        world.pilot.resume("b", world.sense())
        world.run(200_000, world::ended)
        assertEquals(PilotReason.Arrived, world.pilot.status.reason)
        assertTrue(world.off(at(20.0, 20.0)) < 6.0)
    }

    @Test
    fun refusesWhatItCannotDo() {
        val far = World(1, 0.6, 0, 0.0).start(at(0.0, 150.0))
        assertEquals(PilotReason.Far, far.pilot.status.reason)
        val blind = World(1, 0.6, 0, 0.0).apply { gps = false }.start(at(0.0, 20.0))
        assertEquals(PilotReason.Gps, blind.pilot.status.reason)
        val long = World(1, 0.6, 0, 0.0).start(*Array(8) { at(if (it % 2 == 0) 60.0 else 0.0, 0.0) })
        assertEquals(PilotReason.Far, long.pilot.status.reason)
        assertTrue(abs(far.north) < 0.01)
    }
}
