package dev.kevintherover.robot.ui

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.rotate
import androidx.compose.ui.graphics.drawscope.translate
import dev.kevintherover.robot.runtime.Expression
import kotlin.math.abs
import kotlin.math.cos
import kotlin.math.sin
import kotlinx.coroutines.delay

enum class EyeStyle { Pill, Closed, Arc, Droopy, Swirl }
enum class MouthStyle { Curve, Open, Oval, Wavy, Dots }

/**
 * The shape of one expression. Numbers are in units of the base eye width, so the face
 * scales to any screen. Numbers animate between expressions; styles switch at once.
 */
data class FaceSpec(
    val eyeW: Float = 1f,
    val eyeH: Float = 1.65f,
    /** Up is positive. */
    val eyeLift: Float = 0f,
    /** Head tilt in degrees. */
    val tilt: Float = 0f,
    val left: EyeStyle = EyeStyle.Pill,
    val right: EyeStyle = EyeStyle.Pill,
    val mouth: MouthStyle = MouthStyle.Curve,
    /** Mouth curve: 1 a wide smile, 0 flat, below 0 a gentle frown. */
    val smile: Float = 1f,
    val mouthW: Float = 1f,
    /** For an open mouth: 0 shut, 1 wide. */
    val open: Float = 0f,
    /** Blush on the cheeks, 0..1. Always a little: it is part of who he is. */
    val cheeks: Float = 0.5f,
    /** Worried brows, 0..1. */
    val brows: Float = 0f,
    val blinks: Boolean = true,
    /** Looks around on his own now and then. */
    val glances: Boolean = false,
    val snoozing: Boolean = false,
)

/** Friendly first: even trouble looks soft. Every face keeps the eye shine and cheeks. */
fun faceFor(expression: Expression): FaceSpec = when (expression) {
    Expression.Sleeping -> FaceSpec(
        eyeH = 0.3f, left = EyeStyle.Closed, right = EyeStyle.Closed,
        smile = 0.35f, mouthW = 0.45f, cheeks = 0.3f, blinks = false, snoozing = true,
    )
    // Waiting, but content: open eyes, a small smile, looking around. Never sad.
    Expression.Bored -> FaceSpec(eyeH = 1.5f, smile = 0.6f, mouthW = 0.7f, cheeks = 0.45f, glances = true)
    Expression.Searching -> FaceSpec(eyeW = 0.9f, eyeH = 1.35f, mouth = MouthStyle.Dots, cheeks = 0.4f)
    Expression.Happy -> FaceSpec(cheeks = 0.55f, glances = true)
    Expression.Hello -> FaceSpec(
        right = EyeStyle.Arc, smile = 1.25f, mouthW = 1.15f, cheeks = 0.75f, blinks = false,
    )
    Expression.Focused -> FaceSpec(eyeH = 1.0f, smile = 0.45f, mouthW = 0.8f, cheeks = 0.45f)
    Expression.Autopilot -> FaceSpec(eyeW = 1.35f, eyeH = 1.35f, smile = 0.8f, mouthW = 0.7f, cheeks = 0.7f)
    Expression.Excited -> FaceSpec(eyeW = 1.1f, eyeH = 2.0f, mouth = MouthStyle.Open, open = 1f, cheeks = 0.7f)
    Expression.Talking -> FaceSpec(mouth = MouthStyle.Oval, open = 0.6f, cheeks = 0.55f)
    Expression.Listening -> FaceSpec(tilt = -9f, eyeH = 1.75f, smile = 0.5f, mouthW = 0.55f, cheeks = 0.5f)
    Expression.Tired -> FaceSpec(
        left = EyeStyle.Droopy, right = EyeStyle.Droopy, eyeH = 1.3f,
        smile = -0.25f, mouthW = 0.55f, cheeks = 0.3f, blinks = false,
    )
    Expression.Worried -> FaceSpec(eyeH = 1.5f, brows = 1f, smile = -0.35f, mouthW = 0.55f, cheeks = 0.4f)
    Expression.Scared -> FaceSpec(
        eyeW = 1.15f, eyeH = 2.1f, eyeLift = 0.25f, mouth = MouthStyle.Oval, open = 0.45f,
        cheeks = 0.35f, blinks = false,
    )
    Expression.Dizzy -> FaceSpec(
        left = EyeStyle.Swirl, right = EyeStyle.Swirl, mouth = MouthStyle.Wavy, mouthW = 0.7f,
        cheeks = 0.4f, blinks = false,
    )
}

/**
 * Kevin's whole face, animated: soft tweens between moods, blinks at random (sometimes
 * twice), glances around when idle, eyes follow the steering, a hop when an operator
 * arrives, swirling eyes when he is on his side.
 */
@Composable
fun KevinFace(
    expression: Expression,
    look: Float,
    ink: Color,
    mint: Color,
    shine: Color,
    blush: Color,
    modifier: Modifier = Modifier,
) {
    val spec = faceFor(expression)
    val soft = tween<Float>(260)
    val eyeW by animateFloatAsState(spec.eyeW, soft, label = "eyeW")
    val eyeH by animateFloatAsState(spec.eyeH, soft, label = "eyeH")
    val eyeLift by animateFloatAsState(spec.eyeLift, soft, label = "eyeLift")
    val tilt by animateFloatAsState(spec.tilt, tween(420), label = "tilt")
    val smile by animateFloatAsState(spec.smile, soft, label = "smile")
    val mouthW by animateFloatAsState(spec.mouthW, soft, label = "mouthW")
    val cheeks by animateFloatAsState(spec.cheeks, tween(500), label = "cheeks")
    val brows by animateFloatAsState(spec.brows, soft, label = "brows")

    var blink by remember { mutableStateOf(false) }
    LaunchedEffect(spec.blinks) {
        blink = false
        while (spec.blinks) {
            delay((2_000L..6_000L).random())
            blink = true
            delay(120)
            blink = false
            if ((0..4).random() == 0) {
                // Now and then a quick double blink: small, but it makes him feel alive.
                delay(150)
                blink = true
                delay(110)
                blink = false
            }
        }
    }

    var glance by remember { mutableFloatStateOf(0f) }
    LaunchedEffect(spec.glances) {
        glance = 0f
        while (spec.glances) {
            delay((3_000L..7_000L).random())
            glance = ((-70..70).random() / 100f)
            delay((1_000L..2_000L).random())
            glance = 0f
        }
    }

    val sweep = remember { Animatable(0f) }
    val swirl = remember { Animatable(0f) }
    val hop = remember { Animatable(0f) }
    var mouthOpen by remember { mutableFloatStateOf(spec.open) }
    LaunchedEffect(expression) {
        when (expression) {
            Expression.Searching -> {
                sweep.snapTo(0f)
                sweep.animateTo(1f, infiniteRepeatable(tween(1_400, easing = LinearEasing), RepeatMode.Restart))
            }
            Expression.Dizzy -> swirl.animateTo(
                swirl.value + 1f,
                infiniteRepeatable(tween(1_200, easing = LinearEasing), RepeatMode.Restart),
            )
            Expression.Hello -> {
                hop.snapTo(0f)
                hop.animateTo(1f, tween(150))
                hop.animateTo(0f, spring(dampingRatio = 0.35f, stiffness = Spring.StiffnessMediumLow))
            }
            Expression.Talking -> while (true) {
                // The mouth moves while the operator's voice plays.
                mouthOpen = (35..100).random() / 100f
                delay(110)
            }
            else -> Unit
        }
    }
    val open = if (expression == Expression.Talking) mouthOpen else spec.open

    val searching = expression == Expression.Searching
    val lookTarget = when {
        abs(look) > 0.05f -> look
        else -> glance
    }
    val eased by animateFloatAsState(lookTarget, tween(220), label = "look")
    val lookNow = if (searching) sin(sweep.value * 2f * Math.PI.toFloat()) * 0.8f else eased

    Canvas(modifier = modifier) {
        drawKevinFace(
            spec = spec,
            eyeW = eyeW,
            eyeH = if (blink) 0.18f else eyeH,
            blinking = blink,
            eyeLift = eyeLift,
            tilt = tilt,
            smile = smile,
            mouthW = mouthW,
            open = open,
            cheeks = cheeks,
            brows = brows,
            look = lookNow,
            swirl = swirl.value,
            hop = hop.value,
            ink = ink,
            mint = mint,
            shine = shine,
            blush = blush,
        )
    }
}

private fun DrawScope.drawKevinFace(
    spec: FaceSpec,
    eyeW: Float,
    eyeH: Float,
    blinking: Boolean,
    eyeLift: Float,
    tilt: Float,
    smile: Float,
    mouthW: Float,
    open: Float,
    cheeks: Float,
    brows: Float,
    look: Float,
    swirl: Float,
    hop: Float,
    ink: Color,
    mint: Color,
    shine: Color,
    blush: Color,
) {
    val unit = minOf(size.width, size.height * 0.8f)
    val cx = size.width / 2f
    val cy = size.height * 0.44f - hop * unit * 0.05f
    val base = unit * 0.13f
    val gap = unit * 0.2f
    val stroke = unit * 0.045f
    val line = Stroke(width = stroke, cap = StrokeCap.Round)

    rotate(tilt, pivot = Offset(cx, cy)) {
        // Cheeks first, so nothing else is ever hidden under them.
        val cheekW = base * 1.7f
        val cheekH = base * 0.95f
        val cheekY = cy + unit * 0.07f
        for (side in listOf(-1f, 1f)) {
            drawOval(
                blush.copy(alpha = (cheeks * 0.8f).coerceIn(0f, 1f)),
                topLeft = Offset(cx + side * (gap + base * 1.45f) - cheekW / 2f, cheekY - cheekH / 2f),
                size = Size(cheekW, cheekH),
            )
        }

        translate(left = look * base * 0.9f) {
            val eyeY = cy - unit * 0.055f - eyeLift * base
            val ew = base * eyeW
            val eh = base * eyeH
            drawEye(spec.left, cx - gap, eyeY, ew, eh, stroke, swirl, ink, mint, shine, blinking)
            drawEye(spec.right, cx + gap, eyeY, ew, eh, stroke, -swirl, ink, mint, shine, blinking)

            if (brows > 0.02f) {
                val top = eyeY - base * 1.65f / 2f - base * 0.55f
                val raise = base * 0.4f * brows
                val browInk = ink.copy(alpha = brows.coerceIn(0f, 1f))
                val browLine = Stroke(width = stroke * 0.75f, cap = StrokeCap.Round)
                // Inner ends up: worried, never angry.
                drawLine(browInk, Offset(cx - gap - ew * 0.75f, top), Offset(cx - gap + ew * 0.6f, top - raise), browLine.width, StrokeCap.Round)
                drawLine(browInk, Offset(cx + gap + ew * 0.75f, top), Offset(cx + gap - ew * 0.6f, top - raise), browLine.width, StrokeCap.Round)
            }

            if (spec.snoozing) {
                // A small "z" above the right eye.
                val z = unit * 0.05f
                val zx = cx + gap + base
                val zy = eyeY - unit * 0.12f
                val zPath = Path().apply {
                    moveTo(zx, zy)
                    lineTo(zx + z, zy)
                    lineTo(zx, zy + z)
                    lineTo(zx + z, zy + z)
                }
                drawPath(zPath, ink, style = Stroke(width = stroke * 0.5f, cap = StrokeCap.Round))
            }
        }

        translate(left = look * base * 0.35f) {
            val mouthY = cy + unit * 0.12f
            val half = unit * 0.22f * mouthW
            when (spec.mouth) {
                MouthStyle.Curve -> {
                    val path = Path().apply {
                        moveTo(cx - half, mouthY)
                        quadraticTo(cx, mouthY + unit * 0.17f * smile, cx + half, mouthY)
                    }
                    drawPath(path, ink, style = line)
                }
                MouthStyle.Open -> {
                    val h = unit * 0.17f * open
                    val path = Path().apply {
                        moveTo(cx - half, mouthY)
                        lineTo(cx + half, mouthY)
                        quadraticTo(cx + half * 0.9f, mouthY + h, cx, mouthY + h)
                        quadraticTo(cx - half * 0.9f, mouthY + h, cx - half, mouthY)
                        close()
                    }
                    drawPath(path, ink)
                    drawPath(path, ink, style = Stroke(width = stroke * 0.6f, cap = StrokeCap.Round))
                }
                MouthStyle.Oval -> {
                    val w = unit * 0.13f
                    val h = (unit * 0.16f * open).coerceAtLeast(stroke)
                    drawOval(ink, topLeft = Offset(cx - w / 2f, mouthY + unit * 0.02f - h / 2f), size = Size(w, h))
                }
                MouthStyle.Wavy -> {
                    val step = half * 2f / 4f
                    val amp = unit * 0.025f
                    val path = Path().apply {
                        moveTo(cx - half, mouthY)
                        for (i in 0 until 4) {
                            val x0 = cx - half + step * i
                            quadraticTo(x0 + step / 2f, mouthY + if (i % 2 == 0) -amp else amp, x0 + step, mouthY)
                        }
                    }
                    drawPath(path, ink, style = line)
                }
                MouthStyle.Dots -> for (i in -1..1) {
                    drawCircle(ink, radius = stroke * 0.7f, center = Offset(cx + i * unit * 0.07f, mouthY + unit * 0.02f))
                }
            }
        }
    }
}

private fun DrawScope.drawEye(
    style: EyeStyle,
    x: Float,
    y: Float,
    ew: Float,
    eh: Float,
    stroke: Float,
    swirl: Float,
    ink: Color,
    mint: Color,
    shine: Color,
    blinking: Boolean,
) {
    val line = Stroke(width = stroke, cap = StrokeCap.Round)
    when (style) {
        EyeStyle.Pill -> {
            val h = eh.coerceAtLeast(stroke * 0.8f)
            drawRoundRect(ink, topLeft = Offset(x - ew / 2f, y - h / 2f), size = Size(ew, h), cornerRadius = CornerRadius(ew / 2f, minOf(ew, h) / 2f))
            if (!blinking && h > ew * 0.9f) drawShine(x, y, ew, h, shine)
        }
        EyeStyle.Closed -> {
            // Content, sleepy curve: a smile for an eye.
            val path = Path().apply {
                moveTo(x - ew * 0.75f, y)
                quadraticTo(x, y + ew * 0.55f, x + ew * 0.75f, y)
            }
            drawPath(path, ink, style = line)
        }
        EyeStyle.Arc -> {
            // The wink.
            val path = Path().apply {
                moveTo(x - ew * 0.8f, y + ew * 0.25f)
                quadraticTo(x, y - ew * 0.65f, x + ew * 0.8f, y + ew * 0.25f)
            }
            drawPath(path, ink, style = line)
        }
        EyeStyle.Droopy -> {
            // Heavy lids: the lower part of the eye under a flat, slightly slanted lid.
            val h = eh.coerceAtLeast(stroke)
            drawRoundRect(ink, topLeft = Offset(x - ew / 2f, y - h / 2f), size = Size(ew, h), cornerRadius = CornerRadius(ew / 2f, ew / 2f))
            drawRect(mint, topLeft = Offset(x - ew, y - h / 2f - stroke), size = Size(ew * 2f, h * 0.55f + stroke))
            drawLine(ink, Offset(x - ew * 0.75f, y - h * 0.05f + stroke * 0.3f), Offset(x + ew * 0.75f, y - h * 0.05f), stroke * 0.8f, StrokeCap.Round)
        }
        EyeStyle.Swirl -> {
            // Gentle spirals rather than crosses: dizzy, not hurt.
            val turns = 2.2f
            val points = 48
            val path = Path()
            for (i in 0..points) {
                val t = i / points.toFloat()
                val angle = (t * turns + swirl) * 2f * Math.PI.toFloat()
                val r = ew * 0.85f * t
                val px = x + cos(angle) * r
                val py = y + sin(angle) * r
                if (i == 0) path.moveTo(px, py) else path.lineTo(px, py)
            }
            drawPath(path, ink, style = Stroke(width = stroke * 0.65f, cap = StrokeCap.Round))
        }
    }
}

/** The shine in each eye: the one detail that makes the face feel alive. */
private fun DrawScope.drawShine(x: Float, y: Float, ew: Float, eh: Float, shine: Color) {
    drawCircle(shine, radius = ew * 0.2f, center = Offset(x + ew * 0.14f, y - eh / 2f + ew * 0.42f))
}
