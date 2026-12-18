package dev.kevintherover.robot.ui

import android.app.Activity
import android.view.WindowManager
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import dev.kevintherover.robot.R
import dev.kevintherover.robot.runtime.Tone
import dev.kevintherover.robot.runtime.UiState
import dev.kevintherover.robot.runtime.cameraHeadline
import dev.kevintherover.robot.runtime.powerLabel
import kotlinx.coroutines.delay
import java.time.Instant
import java.time.ZoneId
import java.time.format.DateTimeFormatter

private val Night = Color(0xFF0F1412)
private val Card = Color(0xFF1A211E)
private val Line = Color(0xFF2A332F)
private val Paper = Color(0xFFF4EFE4)
private val Muted = Color(0xFFF4EFE4).copy(alpha = 0.6f)
private val Ok = Color(0xFF9FE3C9)
private val Warn = Color(0xFFF2C14E)
private val Red = Color(0xFFE5484D)
private val DisplayFont = FontFamily(Font(R.font.space_grotesk, FontWeight.Medium))
private val BodyFont = FontFamily(Font(R.font.inter))

private val clock = DateTimeFormatter.ofPattern("HH:mm")

/**
 * Camera mode: the phone looks like a security camera, not like Kevin. A dark page with
 * the camera's state, motion today, network and power. After [DIM_AFTER_MS] without a
 * touch the screen goes almost black (the camera keeps working); a tap brings it back.
 */
@Composable
fun CameraScreen(state: UiState) {
    var touchedAt by remember { mutableLongStateOf(System.currentTimeMillis()) }
    var dimmed by remember { mutableStateOf(false) }
    LaunchedEffect(touchedAt) {
        dimmed = false
        delay(DIM_AFTER_MS)
        dimmed = true
    }
    DimScreen(dimmed)

    val headline = cameraHeadline(state.camera)
    val accent = when (headline.tone) {
        Tone.Good -> Ok
        Tone.Live -> Red
        Tone.Warn -> Warn
    }
    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(if (dimmed) Color.Black else Night)
            .clickable(interactionSource = remember { MutableInteractionSource() }, indication = null) {
                touchedAt = System.currentTimeMillis()
            },
    ) {
        if (dimmed) {
            DimmedStatus(headline.title, accent, live = state.camera.live)
        } else {
            CameraStatusPage(state, headline.title, headline.detail, accent)
        }
    }
}

/** Lowest brightness while dimmed; the system's own brightness otherwise. */
@Composable
private fun DimScreen(dimmed: Boolean) {
    val window = (LocalContext.current as? Activity)?.window ?: return
    DisposableEffect(dimmed) {
        val attributes = window.attributes
        attributes.screenBrightness = if (dimmed) DIM_BRIGHTNESS else WindowManager.LayoutParams.BRIGHTNESS_OVERRIDE_NONE
        window.attributes = attributes
        onDispose {
            val restore = window.attributes
            restore.screenBrightness = WindowManager.LayoutParams.BRIGHTNESS_OVERRIDE_NONE
            window.attributes = restore
        }
    }
}

@Composable
private fun CameraStatusPage(state: UiState, title: String, detail: String, accent: Color) {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .statusBarsPadding()
            .navigationBarsPadding()
            .padding(horizontal = 24.dp, vertical = 20.dp),
    ) {
        Row(modifier = Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
            Text(
                "SECURITY CAMERA",
                color = Muted,
                fontFamily = BodyFont,
                fontSize = 12.sp,
                letterSpacing = 2.sp,
                modifier = Modifier.weight(1f),
            )
            if (state.camera.live) LivePill()
        }

        Column(
            modifier = Modifier.weight(1f).fillMaxWidth(),
            verticalArrangement = Arrangement.Center,
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            Lens(accent)
            Text(
                title,
                color = Paper,
                fontFamily = DisplayFont,
                fontSize = 34.sp,
                textAlign = TextAlign.Center,
                modifier = Modifier.padding(top = 24.dp),
            )
            Text(
                detail,
                color = Muted,
                fontFamily = BodyFont,
                fontSize = 15.sp,
                textAlign = TextAlign.Center,
                modifier = Modifier.padding(top = 8.dp),
            )
        }

        val lastAt = state.lastMotionAt
        val motion = when {
            state.motionToday == 0 -> "Nothing in the last 24 hours"
            lastAt != null -> "${state.motionToday} in 24 h · last at ${clock.format(Instant.ofEpochMilli(lastAt).atZone(ZoneId.systemDefault()))}"
            else -> "${state.motionToday} in the last 24 hours"
        }
        val (power, powerOk) = powerLabel(state.battery, state.charging)
        StatusCard {
            StatusRow("Motion", motion, ok = true)
            Divider()
            StatusRow("Network", state.net, ok = state.camera.online)
            Divider()
            StatusRow("Power", power, ok = powerOk)
        }

        state.message?.let { note ->
            Text(
                note,
                color = Night,
                fontFamily = BodyFont,
                fontSize = 13.sp,
                textAlign = TextAlign.Center,
                modifier = Modifier
                    .padding(top = 12.dp)
                    .fillMaxWidth()
                    .background(Warn, RoundedCornerShape(8.dp))
                    .padding(horizontal = 12.dp, vertical = 8.dp),
            )
        }

        Text(
            "The screen dims after 30 seconds to save power. The camera keeps watching. Tap to brighten.",
            color = Muted,
            fontFamily = BodyFont,
            fontSize = 12.sp,
            textAlign = TextAlign.Center,
            modifier = Modifier.fillMaxWidth().padding(top = 16.dp),
        )
        ShareLogs(color = Muted, modifier = Modifier.align(Alignment.CenterHorizontally))
    }
}

/** A camera lens with a slowly breathing ring in the state's colour. */
@Composable
private fun Lens(accent: Color) {
    val pulse by rememberInfiniteTransition(label = "lens").animateFloat(
        initialValue = 0.35f,
        targetValue = 1f,
        animationSpec = infiniteRepeatable(tween(1_600), RepeatMode.Reverse),
        label = "ring",
    )
    Canvas(modifier = Modifier.size(148.dp)) {
        val r = size.minDimension / 2f
        drawCircle(accent.copy(alpha = 0.18f * pulse), radius = r)
        drawCircle(accent.copy(alpha = pulse), radius = r * 0.86f, style = Stroke(width = r * 0.05f))
        drawCircle(Card, radius = r * 0.7f)
        drawCircle(Line, radius = r * 0.5f)
        drawCircle(Color.Black, radius = r * 0.34f)
        // A glint, so it reads as glass.
        drawCircle(Paper.copy(alpha = 0.55f), radius = r * 0.08f, center = Offset(center.x - r * 0.13f, center.y - r * 0.13f))
    }
}

@Composable
private fun LivePill() {
    Row(
        modifier = Modifier
            .background(Red, RoundedCornerShape(50))
            .padding(horizontal = 10.dp, vertical = 4.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Box(Modifier.size(7.dp).background(Paper, CircleShape))
        Text(
            "LIVE",
            color = Paper,
            fontFamily = BodyFont,
            fontWeight = FontWeight.SemiBold,
            fontSize = 12.sp,
            letterSpacing = 1.sp,
            modifier = Modifier.padding(start = 6.dp),
        )
    }
}

@Composable
private fun StatusCard(content: @Composable () -> Unit) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .background(Card, RoundedCornerShape(14.dp))
            .border(1.dp, Line, RoundedCornerShape(14.dp))
            .padding(horizontal = 16.dp, vertical = 6.dp),
    ) { content() }
}

@Composable
private fun StatusRow(label: String, value: String, ok: Boolean) {
    Row(
        modifier = Modifier.fillMaxWidth().padding(vertical = 10.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Box(Modifier.size(8.dp).background(if (ok) Ok else Warn, CircleShape))
        Text(label, color = Muted, fontFamily = BodyFont, fontSize = 14.sp, modifier = Modifier.padding(start = 10.dp).weight(1f))
        Text(value, color = Paper, fontFamily = BodyFont, fontSize = 14.sp, textAlign = TextAlign.End)
    }
}

@Composable
private fun Divider() {
    Spacer(Modifier.fillMaxWidth().height(1.dp).background(Line))
}

/** Nearly black; one line that drifts once a minute so days of it do not burn in. */
@Composable
private fun DimmedStatus(title: String, accent: Color, live: Boolean) {
    var shift by remember { mutableStateOf(0 to 0) }
    LaunchedEffect(Unit) {
        while (true) {
            delay(60_000)
            shift = (-60..60).random() to (-120..120).random()
        }
    }
    Row(
        modifier = Modifier
            .fillMaxSize()
            .offset(x = shift.first.dp, y = shift.second.dp)
            .alpha(0.45f),
        horizontalArrangement = Arrangement.Center,
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Box(Modifier.size(8.dp).background(if (live) Red else accent, CircleShape))
        Text(title, color = Paper, fontFamily = BodyFont, fontSize = 14.sp, modifier = Modifier.padding(start = 8.dp))
    }
}

private const val DIM_AFTER_MS = 30_000L
private const val DIM_BRIGHTNESS = 0.01f
