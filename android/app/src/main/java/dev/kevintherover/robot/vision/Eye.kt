package dev.kevintherover.robot.vision

import android.content.Context

/** What a patch of the picture is, for a robot that has to drive there. */
enum class Ground {
    /** Path, soil, short grass. */
    Free,
    /** High grass, bushes: he gets through, or he does not. */
    Rough,
    /** Wall, tree, stone. */
    Obstacle,
    /** People, animals, and cars: anything that can step or drive into his way. */
    Living,
    Water,
    /** The model is not sure. Counts as blocked. */
    Unknown,
    ;

    val blocks: Boolean get() = this != Free && this != Rough
}

/** One picture for the model: upright, RGB, one byte a colour, row by row from the top. */
class EyePicture(val width: Int, val height: Int, val rgb: ByteArray)

/** The model's answer: one [Ground] for each cell, row by row from the top left. Covers the whole picture. */
class GroundMap(val cols: Int, val rows: Int, val cells: Array<Ground>) {
    init {
        require(cols > 0 && rows > 0 && cells.size == cols * rows)
    }

    operator fun get(col: Int, row: Int): Ground = cells[row * cols + col]
}

/**
 * A model that sees the ground. Called on one thread of its own, never two calls at once.
 * It only says what is where; how far that is and what to do about it is decided in
 * Clearance.kt and Pilot.kt.
 */
interface Eye {
    /** For the log and mission control, such as "pp-mobileseg-tiny 1". */
    val name: String
    /** The picture size it wants. */
    val width: Int
    val height: Int

    /** Null when it could not tell anything from this picture. */
    fun look(picture: EyePicture): GroundMap?

    fun close() = Unit
}

/**
 * THE PLACE FOR THE MODEL. Return an [Eye] here and everything else comes alive: the
 * camera tap, the distances, the log, mission control, and, once switched to brake,
 * stopping. Null: no model yet, no picture is touched, and Auto drives as without eyes.
 */
@Suppress("UNUSED_PARAMETER")
fun createEye(context: Context): Eye? = null
