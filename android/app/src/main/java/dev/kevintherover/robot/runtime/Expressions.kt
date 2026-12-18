package dev.kevintherover.robot.runtime

import kotlin.math.abs
import kotlin.math.max

/**
 * Kevin's moods. Every one comes from something the phone really knows, so the face
 * tells the people around him what is going on without any text.
 */
enum class Expression {
    /** Nobody has driven for a while. */
    Sleeping,

    /** Paired and awake, waiting for an operator. Looks around now and then. */
    Bored,

    /** A call is being set up. Eyes sweep side to side. */
    Searching,

    /** An operator is here and he stands still. */
    Happy,

    /** An operator just arrived: a wink and a little hop. */
    Hello,

    /** Driving. */
    Focused,

    /** Driving by himself: wide round eyes, so people around know nobody steers. */
    Autopilot,

    /** Driving at full speed. */
    Excited,

    /** The operator's voice comes out of the speaker. */
    Talking,

    /** The operator turned on "Hear": head tilted, listening. */
    Listening,

    /** Phone battery low or phone running hot. */
    Tired,

    /** The motor board went quiet. */
    Worried,

    /** A bump. */
    Scared,

    /** Lying on his side or upside down. */
    Dizzy,
}

/** Everything the face depends on, read once per frame of the runtime. */
data class FaceInputs(
    val linkLive: Boolean,
    val talking: Boolean = false,
    val fallen: Boolean = false,
    val bumped: Boolean = false,
    val boardLost: Boolean = false,
    val greeting: Boolean = false,
    /** Fastest wheel, 0..100, or 0 when no drive arrived lately. */
    val speed: Int = 0,
    /** Auto: he drives himself, or is about to. */
    val auto: Boolean = false,
    val listening: Boolean = false,
    val tired: Boolean = false,
    val calling: Boolean = false,
    /** How long nobody has driven him. */
    val idleMs: Long = 0,
)

/** At or above this wheel speed he gets excited. The web's boost sends 100. */
const val EXCITED_SPEED = 90

/** Waiting longer than this, he falls asleep. Before that he looks around. */
const val BORED_MS = 2 * 60_000L

/**
 * One face at a time, the most important first. Trouble beats everything, because
 * the people next to him should see it; a greeting beats driving, because it is short.
 */
fun chooseExpression(input: FaceInputs): Expression = when {
    input.fallen -> Expression.Dizzy
    input.bumped -> Expression.Scared
    input.boardLost -> Expression.Worried
    input.linkLive && input.auto -> Expression.Autopilot
    input.linkLive && input.greeting -> Expression.Hello
    input.linkLive && input.talking -> Expression.Talking
    input.linkLive && input.speed >= EXCITED_SPEED -> Expression.Excited
    input.linkLive && input.speed > 0 -> Expression.Focused
    input.linkLive && input.listening -> Expression.Listening
    input.tired -> Expression.Tired
    input.linkLive -> Expression.Happy
    input.calling -> Expression.Searching
    input.idleMs < BORED_MS -> Expression.Bored
    else -> Expression.Sleeping
}

/** Fastest wheel of the last drive command, 0..100. */
fun driveSpeed(left: Int, right: Int): Int = max(abs(left), abs(right)).coerceIn(0, 100)

/**
 * Where he looks while turning: -1 is full left, 1 full right, 0 straight ahead.
 * A faster left wheel turns him right, so he looks right. The phone rides with its back
 * camera forward, so the screen faces backwards and his right is the viewer's right too.
 */
fun turnLook(left: Int, right: Int): Float {
    val sum = abs(left) + abs(right)
    if (sum == 0) return 0f
    return ((left - right).toFloat() / sum).coerceIn(-1f, 1f)
}
