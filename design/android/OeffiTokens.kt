// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

// Erzeugt aus design/tokens/ mit `pnpm tokens`. Nicht von Hand ändern.

package at.oeffi.app.design

import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Shapes
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Immutable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.em
import androidx.compose.ui.unit.sp

val OeffiLightColorScheme = lightColorScheme(
    primary = Color(0xFF0B6A94),
    onPrimary = Color(0xFFFFFFFF),
    primaryContainer = Color(0xFFDCEBF2),
    onPrimaryContainer = Color(0xFF0B4A68),
    inversePrimary = Color(0xFFDCEBF2),
    secondary = Color(0xFF67605A),
    onSecondary = Color(0xFFF6F2EC),
    secondaryContainer = Color(0xFFDCEBF2),
    onSecondaryContainer = Color(0xFF0B4A68),
    tertiary = Color(0xFF0B6A94),
    onTertiary = Color(0xFFFFFFFF),
    tertiaryContainer = Color(0xFFE9E2D9),
    onTertiaryContainer = Color(0xFF1F1B18),
    error = Color(0xFFA80E1A),
    onError = Color(0xFFF6F2EC),
    errorContainer = Color(0xFFF2E7E2),
    onErrorContainer = Color(0xFF1F1B18),
    background = Color(0xFFF6F2EC),
    onBackground = Color(0xFF1F1B18),
    surface = Color(0xFFF6F2EC),
    onSurface = Color(0xFF1F1B18),
    surfaceVariant = Color(0xFFE9E2D9),
    onSurfaceVariant = Color(0xFF67605A),
    surfaceTint = Color(0xFFF6F2EC),
    inverseSurface = Color(0xFF1F1B18),
    inverseOnSurface = Color(0xFFF6F2EC),
    outline = Color(0xFF857D75),
    outlineVariant = Color(0xFFECE5DC),
    surfaceBright = Color(0xFFFFFDFA),
    surfaceDim = Color(0xFFF6F2EC),
    surfaceContainerLowest = Color(0xFFF6F2EC),
    surfaceContainerLow = Color(0xFFFFFDFA),
    surfaceContainer = Color(0xFFFFFDFA),
    surfaceContainerHigh = Color(0xFFFFFDFA),
    surfaceContainerHighest = Color(0xFFE9E2D9),
    scrim = Color(0xFF000000),
)

val OeffiDarkColorScheme = darkColorScheme(
    primary = Color(0xFF7CC6E6),
    onPrimary = Color(0xFF06293A),
    primaryContainer = Color(0xFF24404E),
    onPrimaryContainer = Color(0xFFD5EDF8),
    inversePrimary = Color(0xFF24404E),
    secondary = Color(0xFFB9B0A6),
    onSecondary = Color(0xFF171412),
    secondaryContainer = Color(0xFF24404E),
    onSecondaryContainer = Color(0xFFD5EDF8),
    tertiary = Color(0xFF7CC6E6),
    onTertiary = Color(0xFF06293A),
    tertiaryContainer = Color(0xFF3A342F),
    onTertiaryContainer = Color(0xFFF5EFE8),
    error = Color(0xFFFFA59C),
    onError = Color(0xFF171412),
    errorContainer = Color(0xFF2E2320),
    onErrorContainer = Color(0xFFF5EFE8),
    background = Color(0xFF171412),
    onBackground = Color(0xFFF5EFE8),
    surface = Color(0xFF171412),
    onSurface = Color(0xFFF5EFE8),
    surfaceVariant = Color(0xFF3A342F),
    onSurfaceVariant = Color(0xFFB9B0A6),
    surfaceTint = Color(0xFF171412),
    inverseSurface = Color(0xFFF5EFE8),
    inverseOnSurface = Color(0xFF171412),
    outline = Color(0xFF8F867C),
    outlineVariant = Color(0xFF38322D),
    surfaceBright = Color(0xFF25211E),
    surfaceDim = Color(0xFF171412),
    surfaceContainerLowest = Color(0xFF171412),
    surfaceContainerLow = Color(0xFF25211E),
    surfaceContainer = Color(0xFF25211E),
    surfaceContainerHigh = Color(0xFF25211E),
    surfaceContainerHighest = Color(0xFF3A342F),
    scrim = Color(0xFF000000),
)

/** Farben von öffi.at ohne Rolle in Material 3. */
@Immutable
data class OeffiColors(
    val brand: Color,
    val link: Color,
    val success: Color,
    val successForeground: Color,
    val surfaceInset: Color,
    val noticeConstruction: Color,
    val noticeElevator: Color,
    val noticeStopChange: Color,
    val noticePlanned: Color,
    val tileAcute: Color,
    val tileConstruction: Color,
    val tileElevator: Color,
    val tileStopChange: Color,
    val tilePlanned: Color,
    val tileSuccess: Color,
    val tilePrimary: Color,
    val switchOff: Color,
    val segmentActive: Color,
    val floating: Color,
)

val OeffiLightColors = OeffiColors(
    brand = Color(0xFFE31B36),
    link = Color(0xFF0B6A94),
    success = Color(0xFF1D6B3E),
    successForeground = Color(0xFFFFFFFF),
    surfaceInset = Color(0xFFF6F2EC),
    noticeConstruction = Color(0xFF9A4708),
    noticeElevator = Color(0xFF0F6A66),
    noticeStopChange = Color(0xFF5A544E),
    noticePlanned = Color(0xFF4B4FA8),
    tileAcute = Color(0xFFD5121E),
    tileConstruction = Color(0xFFC25C12),
    tileElevator = Color(0xFF17857F),
    tileStopChange = Color(0xFF756D65),
    tilePlanned = Color(0xFF6266C4),
    tileSuccess = Color(0xFF2A8A50),
    tilePrimary = Color(0xFF0B6A94),
    switchOff = Color(0xFFCFC7BD),
    segmentActive = Color(0xFFFFFDFA),
    floating = Color(0xD9FFFDFA),
)

val OeffiDarkColors = OeffiColors(
    brand = Color(0xFFE31B36),
    link = Color(0xFF7CC6E6),
    success = Color(0xFF7FD3A0),
    successForeground = Color(0xFF171412),
    surfaceInset = Color(0xFF322D29),
    noticeConstruction = Color(0xFFF5AB72),
    noticeElevator = Color(0xFF7FD0CA),
    noticeStopChange = Color(0xFFC4BBB0),
    noticePlanned = Color(0xFFB3B6F5),
    tileAcute = Color(0xFFD5303A),
    tileConstruction = Color(0xFFC25C12),
    tileElevator = Color(0xFF17857F),
    tileStopChange = Color(0xFF756D65),
    tilePlanned = Color(0xFF6266C4),
    tileSuccess = Color(0xFF2A8A50),
    tilePrimary = Color(0xFF0B6A94),
    switchOff = Color(0xFF5A5149),
    segmentActive = Color(0xFF5A5149),
    floating = Color(0xE0322D29),
)

/** Linienfarben, in hell und dunkel gleich. */
object OeffiLineColors {
    val u1 = Color(0xFFE3000F)
    val u2 = Color(0xFFA862A4)
    val u3 = Color(0xFFEF7C00)
    val u4 = Color(0xFF319F49)
    val u6 = Color(0xFF9D6830)
    /** Badner Bahn, fehlt im GTFS-Fahrplan der Wiener Linien. */
    val wlb = Color(0xFF595E9B)
    val tram = Color(0xFFC00808)
    val bus = Color(0xFF0A295D)
    /** Schrift auf der Linienfarbe. */
    val text = Color(0xFFFFFFFF)
    /** Schrift auf Nachtbussen (Fläche wie Bus). */
    val nightText = Color(0xFFFFED00)
}

/** Textstile. Die Schrift Inter bringt die App selbst mit. */
@Immutable
class OeffiText(fontFamily: FontFamily) {
    /** Seitentitel. */
    val pageTitle = TextStyle(fontFamily = fontFamily, fontSize = 33.sp, fontWeight = FontWeight(700), lineHeight = 1.15.em, letterSpacing = (-0.02).em)
    /** Titel einer Störung, Titel in Dialogen. */
    val headingLg = TextStyle(fontFamily = fontFamily, fontSize = 26.sp, fontWeight = FontWeight(700), lineHeight = 1.2.em, letterSpacing = (-0.015).em)
    /** Überschrift eines Bereichs. */
    val heading = TextStyle(fontFamily = fontFamily, fontSize = 20.sp, fontWeight = FontWeight(600), lineHeight = 1.3.em, letterSpacing = 0.em)
    /** Titel einer Meldungskarte, Titelleiste. */
    val cardTitle = TextStyle(fontFamily = fontFamily, fontSize = 16.sp, fontWeight = FontWeight(600), lineHeight = 1.35.em, letterSpacing = 0.em)
    /** Fließtext. */
    val bodyLg = TextStyle(fontFamily = fontFamily, fontSize = 16.sp, fontWeight = FontWeight(400), lineHeight = 1.5.em, letterSpacing = 0.em)
    /** Kurztext, Zeit und Hinweise in Listen. */
    val body = TextStyle(fontFamily = fontFamily, fontSize = 13.sp, fontWeight = FontWeight(400), lineHeight = 1.5.em, letterSpacing = 0.em)
    /** Hervorgehobene Beschriftung, Filter-Pille. */
    val label = TextStyle(fontFamily = fontFamily, fontSize = 13.sp, fontWeight = FontWeight(600), lineHeight = 1.5.em, letterSpacing = 0.em)
    /** Button. */
    val button = TextStyle(fontFamily = fontFamily, fontSize = 16.sp, fontWeight = FontWeight(600), lineHeight = 1.5.em, letterSpacing = 0.em)
    /** Beschriftung der Navigation. */
    val navLabel = TextStyle(fontFamily = fontFamily, fontSize = 12.sp, fontWeight = FontWeight(500), lineHeight = 1.5.em, letterSpacing = 0.em)
    /** Linien-Badge. */
    val lineBadge = TextStyle(fontFamily = fontFamily, fontSize = 13.sp, fontWeight = FontWeight(700), lineHeight = 1.em, letterSpacing = 0.em)
    /** Großer Linien-Badge links in der Meldungskarte. */
    val lineBadgeLg = TextStyle(fontFamily = fontFamily, fontSize = 16.sp, fontWeight = FontWeight(700), lineHeight = 1.em, letterSpacing = 0.em)
}

fun oeffiTypography(text: OeffiText) = Typography(
    displayLarge = text.pageTitle,
    displayMedium = text.pageTitle,
    displaySmall = text.pageTitle,
    headlineLarge = text.pageTitle,
    headlineMedium = text.headingLg,
    headlineSmall = text.headingLg,
    titleLarge = text.heading,
    titleMedium = text.cardTitle,
    titleSmall = text.label,
    bodyLarge = text.bodyLg,
    bodyMedium = text.body,
    bodySmall = text.body,
    labelLarge = text.button,
    labelMedium = text.label,
    labelSmall = text.navLabel,
)

/** Abstände, benannt nach ihrer Größe. */
object OeffiSpace {
    val dp3 = 3.dp
    val dp5 = 5.dp
    val dp8 = 8.dp
    val dp13 = 13.dp
    val dp16 = 16.dp
    val dp21 = 21.dp
    val dp34 = 34.dp
    val dp55 = 55.dp
}

object OeffiRadius {
    /** Linien-Badge. */
    val xs = 8.dp
    /** Großer Linien-Badge, Symbolkachel in Karten. */
    val sm = 10.dp
    /** Symbolkachel in Listen. */
    val md = 13.dp
    /** Kurzmeldung, Felder. */
    val lg = 21.dp
    /** Karten und Listen. */
    val xl = 26.dp
    /** Navigation und Dialoge. */
    val xl2 = 34.dp
}

val OeffiShapes = Shapes(
    extraSmall = RoundedCornerShape(OeffiRadius.xs),
    small = RoundedCornerShape(OeffiRadius.md),
    medium = RoundedCornerShape(OeffiRadius.xl),
    large = RoundedCornerShape(OeffiRadius.xl),
    extraLarge = RoundedCornerShape(OeffiRadius.xl2),
)
