package dev.kevintherover.robot.ui

import android.app.Activity
import android.view.WindowManager
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.offset
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalContext
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import dev.kevintherover.robot.R
import dev.kevintherover.robot.runtime.Expression
import dev.kevintherover.robot.runtime.RobotRuntime
import dev.kevintherover.robot.runtime.Screen
import dev.kevintherover.robot.runtime.UiState
import kotlinx.coroutines.delay

private val FieldGreen = Color(0xFF2E5E3E)
private val Cream = Color(0xFFF4EFE4)
private val Ink = Color(0xFF141414)
private val Mint = Color(0xFF9FE3C9)
private val Rust = Color(0xFFC8743A)
private val Sun = Color(0xFFF2C14E)
private val Grotesk = FontFamily(Font(R.font.space_grotesk, FontWeight.Medium))
private val Body = FontFamily(Font(R.font.inter))

@Composable
fun KevinScreen(runtime: RobotRuntime) {
    val state by runtime.ui.collectAsStateWithLifecycle()
    ScreenPower(state.screen)
    when (state.screen) {
        Screen.Setup -> SetupScreen()
        Screen.Working -> MessageScreen("One moment.", state.message)
        Screen.Pairing -> PairingScreen(state)
        Screen.Asleep -> AsleepScreen(onWake = runtime::wakeFromTap)
        Screen.Face -> FaceScreen(state, onToggle = runtime::toggleStatus)
        Screen.Standby -> StandbyScreen(onWake = runtime::resume, onOff = runtime::sleep)
    }
}

/**
 * Standby: the screen stays on, so Android does not put the network to sleep and
 * mission control can still wake Kevin, but at the lowest brightness on a black page.
 * Off: the screen may sleep like any phone's; someone has to be there to wake it anyway.
 */
@Composable
private fun ScreenPower(screen: Screen) {
    val window = (LocalContext.current as? Activity)?.window ?: return
    DisposableEffect(screen) {
        val attributes = window.attributes
        attributes.screenBrightness = if (screen == Screen.Standby) {
            STANDBY_BRIGHTNESS
        } else {
            WindowManager.LayoutParams.BRIGHTNESS_OVERRIDE_NONE
        }
        window.attributes = attributes
        if (screen == Screen.Asleep) {
            window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        } else {
            window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        }
        onDispose { }
    }
}

private const val STANDBY_BRIGHTNESS = 0.01f

@Composable
private fun SetupScreen() {
    MessageScreen(
        title = "Hi. I'm an old phone.",
        body = "This build doesn't know where home is. Add SUPABASE_URL, SUPABASE_ANON_KEY, and WEB_BASE_URL to android/local.properties, then build me again.",
    )
}

@Composable
private fun MessageScreen(title: String, body: String? = null) {
    Column(
        modifier = Modifier.fillMaxSize().background(Cream).padding(28.dp),
        verticalArrangement = Arrangement.Center,
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Text(title, color = Ink, fontFamily = Grotesk, fontSize = 32.sp, textAlign = TextAlign.Center)
        if (!body.isNullOrBlank()) {
            Text(
                body,
                color = Ink,
                fontFamily = Body,
                fontSize = 16.sp,
                textAlign = TextAlign.Center,
                modifier = Modifier.padding(top = 16.dp),
            )
        }
    }
}

@Composable
private fun PairingScreen(state: UiState) {
    Column(
        modifier = Modifier.fillMaxSize().background(Mint).statusBarsPadding().padding(28.dp),
        verticalArrangement = Arrangement.Center,
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Canvas(modifier = Modifier.size(140.dp, 90.dp)) {
            val w = size.width
            val eyeW = w * 0.11f
            val eyeH = eyeW * 1.65f
            val radius = CornerRadius(eyeW / 2f, eyeW / 2f)
            drawRoundRect(Ink, topLeft = Offset(w * 0.3f - eyeW / 2f, 0f), size = Size(eyeW, eyeH), cornerRadius = radius)
            drawRoundRect(Ink, topLeft = Offset(w * 0.7f - eyeW / 2f, 0f), size = Size(eyeW, eyeH), cornerRadius = radius)
            val path = Path().apply {
                moveTo(w * 0.25f, size.height * 0.62f)
                quadraticTo(w * 0.5f, size.height * 1.0f, w * 0.75f, size.height * 0.62f)
            }
            drawPath(path, Ink, style = Stroke(width = w * 0.05f, cap = StrokeCap.Round))
        }
        Text(
            "Hi. I'm an old phone.",
            color = Ink,
            fontFamily = Grotesk,
            fontSize = 30.sp,
            textAlign = TextAlign.Center,
            modifier = Modifier.padding(top = 20.dp),
        )
        Text(
            "Type this into mission control, under Add robot.",
            color = Ink,
            fontFamily = Body,
            fontSize = 16.sp,
            textAlign = TextAlign.Center,
            modifier = Modifier.padding(top = 10.dp, bottom = 24.dp),
        )
        Column(
            modifier = Modifier
                .border(3.dp, Ink)
                .background(Cream)
                .padding(horizontal = 22.dp, vertical = 14.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            Text("PAIR CODE", color = Ink, fontFamily = Body, fontSize = 12.sp, letterSpacing = 2.sp)
            Text(
                state.code ?: "······",
                color = Ink,
                fontFamily = Grotesk,
                fontSize = 52.sp,
                letterSpacing = 8.sp,
            )
        }
        Text(
            "It lasts 15 minutes. I'll make a new one when it expires.",
            color = Ink,
            fontFamily = Body,
            fontSize = 14.sp,
            textAlign = TextAlign.Center,
            modifier = Modifier.padding(top = 20.dp),
        )
        state.message?.let { note ->
            Text(
                note,
                color = Ink,
                fontFamily = Body,
                fontSize = 14.sp,
                textAlign = TextAlign.Center,
                modifier = Modifier
                    .padding(top = 16.dp)
                    .border(2.dp, Ink)
                    .background(Sun)
                    .padding(horizontal = 10.dp, vertical = 6.dp),
            )
        }
    }
}

@Composable
private fun StandbyScreen(onWake: () -> Unit, onOff: () -> Unit) {
    // The text drifts once a minute so a dark screen left for days does not burn it in.
    var shift by remember { mutableStateOf(0) }
    LaunchedEffect(Unit) {
        while (true) {
            delay(60_000)
            shift = (-40..40).random()
        }
    }
    Column(
        modifier = Modifier.fillMaxSize().background(Color.Black).padding(28.dp).offset(y = shift.dp),
        verticalArrangement = Arrangement.Center,
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Text("Standby", color = Cream.copy(alpha = 0.45f), fontFamily = Grotesk, fontSize = 28.sp)
        Text(
            "Camera and microphone are off. Mission control can wake me.",
            color = Cream.copy(alpha = 0.35f),
            fontFamily = Body,
            fontSize = 14.sp,
            textAlign = TextAlign.Center,
            modifier = Modifier.padding(top = 10.dp),
        )
        Button(
            onClick = onWake,
            modifier = Modifier.padding(top = 28.dp),
            colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF1E1E1E), contentColor = Cream),
        ) {
            Text("Wake me", fontFamily = Grotesk, fontSize = 16.sp)
        }
        // A long press, so a bump in the field cannot turn Kevin off for good.
        Text(
            "Hold to turn off",
            color = Cream.copy(alpha = 0.35f),
            fontFamily = Body,
            fontSize = 14.sp,
            modifier = Modifier
                .padding(top = 20.dp)
                .border(1.dp, Cream.copy(alpha = 0.2f))
                .pointerInput(Unit) { detectTapGestures(onLongPress = { onOff() }) }
                .padding(horizontal = 16.dp, vertical = 10.dp),
        )
    }
}

@Composable
private fun AsleepScreen(onWake: () -> Unit) {
    Column(
        modifier = Modifier.fillMaxSize().background(Mint).padding(28.dp),
        verticalArrangement = Arrangement.Center,
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Text("I'm asleep.", color = Ink, fontFamily = Grotesk, fontSize = 36.sp)
        Button(
            onClick = onWake,
            modifier = Modifier.padding(top = 24.dp),
            colors = ButtonDefaults.buttonColors(containerColor = FieldGreen, contentColor = Cream),
        ) {
            Text("Wake me", fontFamily = Grotesk, fontSize = 18.sp)
        }
    }
}

@Composable
private fun FaceScreen(state: UiState, onToggle: () -> Unit) {
    var blink by remember { mutableStateOf(false) }
    var mouthOpen by remember { mutableStateOf(0.6f) }
    LaunchedEffect(state.expression) {
        while (true) {
            delay((2_000L..6_000L).random())
            if (state.expression == Expression.Happy || state.expression == Expression.Talking) {
                blink = true
                delay(140)
                blink = false
            }
        }
    }
    androidx.compose.runtime.LaunchedEffect(state.expression) {
        // The mouth moves while the operator's voice plays.
        while (state.expression == Expression.Talking) {
            mouthOpen = (35..100).random() / 100f
            delay(110)
        }
        mouthOpen = 0.6f
    }
    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(Mint)
            .clickable(onClick = onToggle),
    ) {
        Canvas(modifier = Modifier.fillMaxSize()) {
            drawFace(state.expression, blink, mouthOpen)
        }
        Column(
            modifier = Modifier
                .align(Alignment.BottomCenter)
                .navigationBarsPadding()
                .padding(16.dp)
                .fillMaxWidth(),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            if (state.statusShown) {
                Row(
                    modifier = Modifier
                        .border(2.dp, Ink)
                        .background(Cream)
                        .padding(horizontal = 12.dp, vertical = 8.dp),
                    horizontalArrangement = Arrangement.spacedBy(14.dp),
                ) {
                    StatusChip(state.ble, ok = state.ble == "Board connected")
                    StatusChip(state.net, ok = state.net != "No network")
                    StatusChip(state.operator, ok = state.operator == "Operator here")
                }
            }
            state.message?.let { note ->
                Text(
                    note,
                    color = Ink,
                    fontFamily = Body,
                    fontSize = 13.sp,
                    textAlign = TextAlign.Center,
                    modifier = Modifier
                        .padding(top = 8.dp)
                        .border(2.dp, Ink)
                        .background(Sun)
                        .padding(horizontal = 10.dp, vertical = 6.dp),
                )
            }
        }
    }
}

@Composable
private fun StatusChip(label: String, ok: Boolean) {
    Row(verticalAlignment = Alignment.CenterVertically) {
        Box(
            modifier = Modifier
                .size(8.dp)
                .background(if (ok) FieldGreen else Rust, CircleShape),
        )
        Text(label, color = Ink, fontFamily = Body, fontSize = 12.sp, modifier = Modifier.padding(start = 6.dp))
    }
}

/**
 * The whole screen is Kevin's face, in the same look as the website: two small rounded
 * eyes and a wide smile in ink on mint. Sizes follow the screen so the face reads from
 * across a field, on any phone, in portrait or landscape.
 */
private fun androidx.compose.ui.graphics.drawscope.DrawScope.drawFace(
    expression: Expression,
    blink: Boolean,
    mouthOpen: Float,
) {
    val unit = minOf(size.width, size.height * 0.8f)
    val cx = size.width / 2f
    val cy = size.height * 0.44f
    val eyeW = unit * 0.13f
    val eyeGap = unit * 0.2f
    val eyeTop = cy - unit * 0.16f
    val stroke = unit * 0.045f
    val eyeH = when {
        expression == Expression.Sleeping -> eyeW * 0.22f
        blink -> eyeW * 0.16f
        expression == Expression.Scared -> eyeW * 2.1f
        else -> eyeW * 1.65f
    }
    val eyeWidth = if (expression == Expression.Scared) eyeW * 1.15f else eyeW
    val eyeY = if (expression == Expression.Scared) eyeTop - eyeW * 0.25f else eyeTop + (eyeW * 1.65f - eyeH) / 2f
    val radius = CornerRadius(eyeWidth / 2f, eyeWidth / 2f)
    drawRoundRect(Ink, topLeft = Offset(cx - eyeGap - eyeWidth / 2f, eyeY), size = Size(eyeWidth, eyeH), cornerRadius = radius)
    drawRoundRect(Ink, topLeft = Offset(cx + eyeGap - eyeWidth / 2f, eyeY), size = Size(eyeWidth, eyeH), cornerRadius = radius)

    val mouthY = cy + unit * 0.12f
    val mouthHalf = unit * 0.22f
    when (expression) {
        Expression.Talking -> {
            val h = unit * 0.16f * mouthOpen
            drawOval(Ink, topLeft = Offset(cx - mouthHalf * 0.55f, mouthY - h / 2f), size = Size(mouthHalf * 1.1f, h.coerceAtLeast(stroke)))
        }
        Expression.Scared -> {
            val r = unit * 0.07f
            drawOval(Ink, topLeft = Offset(cx - r, mouthY - r * 0.6f), size = Size(r * 2f, r * 2.2f))
        }
        Expression.Sleeping -> {
            val path = Path().apply {
                moveTo(cx - mouthHalf * 0.45f, mouthY)
                quadraticTo(cx, mouthY + unit * 0.035f, cx + mouthHalf * 0.45f, mouthY)
            }
            drawPath(path, Ink, style = Stroke(width = stroke, cap = StrokeCap.Round))
            // A small "z" above the right eye while nobody is driving.
            val z = unit * 0.05f
            val zx = cx + eyeGap + eyeW
            val zy = eyeTop - unit * 0.12f
            val zPath = Path().apply {
                moveTo(zx, zy)
                lineTo(zx + z, zy)
                lineTo(zx, zy + z)
                lineTo(zx + z, zy + z)
            }
            drawPath(zPath, Ink, style = Stroke(width = stroke * 0.5f, cap = StrokeCap.Round))
        }
        Expression.Happy -> {
            val path = Path().apply {
                moveTo(cx - mouthHalf, mouthY)
                quadraticTo(cx, mouthY + unit * 0.17f, cx + mouthHalf, mouthY)
            }
            drawPath(path, Ink, style = Stroke(width = stroke, cap = StrokeCap.Round))
        }
    }
}
