package dev.kevintherover.robot.runtime

import dev.kevintherover.robot.ui.faceFor
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class ExpressionsTest {
    private val live = FaceInputs(linkLive = true)

    @Test
    fun troubleComesFirst() {
        assertEquals(Expression.Dizzy, chooseExpression(live.copy(fallen = true, bumped = true, talking = true)))
        assertEquals(Expression.Scared, chooseExpression(live.copy(bumped = true, boardLost = true)))
        assertEquals(Expression.Worried, chooseExpression(live.copy(boardLost = true, greeting = true)))
    }

    @Test
    fun drivingHimselfHasAFaceOfItsOwn() {
        assertEquals(Expression.Autopilot, chooseExpression(live.copy(auto = true, speed = 40, talking = true)))
        assertEquals(Expression.Autopilot, chooseExpression(live.copy(auto = true)))
        assertEquals(Expression.Scared, chooseExpression(live.copy(auto = true, bumped = true)))
        assertTrue(faceFor(Expression.Autopilot) != faceFor(Expression.Focused))
    }

    @Test
    fun greetingThenTalkingThenDriving() {
        assertEquals(Expression.Hello, chooseExpression(live.copy(greeting = true, talking = true, speed = 100)))
        assertEquals(Expression.Talking, chooseExpression(live.copy(talking = true, speed = 100)))
        assertEquals(Expression.Excited, chooseExpression(live.copy(speed = EXCITED_SPEED)))
        assertEquals(Expression.Focused, chooseExpression(live.copy(speed = 40, listening = true)))
        assertEquals(Expression.Listening, chooseExpression(live.copy(listening = true, tired = true)))
        assertEquals(Expression.Tired, chooseExpression(live.copy(tired = true)))
        assertEquals(Expression.Happy, chooseExpression(live))
    }

    @Test
    fun withoutAnOperatorHeWaitsThenSleeps() {
        val alone = FaceInputs(linkLive = false)
        assertEquals(Expression.Searching, chooseExpression(alone.copy(calling = true)))
        assertEquals(Expression.Bored, chooseExpression(alone.copy(idleMs = 10_000)))
        assertEquals(Expression.Sleeping, chooseExpression(alone.copy(idleMs = BORED_MS)))
        // Talking or driving needs a live operator.
        assertEquals(Expression.Bored, chooseExpression(alone.copy(talking = true, speed = 100)))
    }

    @Test
    fun looksWhereHeTurns() {
        assertEquals(0f, turnLook(0, 0), 0f)
        assertEquals(0f, turnLook(60, 60), 0f)
        assertEquals(1f, turnLook(100, -100), 0f)
        assertEquals(-1f, turnLook(-100, 100), 0f)
        assertTrue(turnLook(80, 40) > 0f)
        assertEquals(100, driveSpeed(-100, 20))
    }

    @Test
    fun everyFaceKeepsItsCheeks() {
        for (expression in Expression.entries) {
            assertTrue("$expression lost its cheeks", faceFor(expression).cheeks > 0f)
        }
    }
}
