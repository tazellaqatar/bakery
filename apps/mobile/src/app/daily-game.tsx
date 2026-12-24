import { useEffect, useState } from "react";
import { useRouter } from "expo-router";
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Image } from "expo-image";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  gamePrizeLabel,
  puddingByIdFrom,
  qatarLongDate,
  type DailyGamePrize,
  type DailyGameState,
} from "@bakery/shared";
import { Colors, Fonts, Radius, Shadow, ShadowStrong } from "@/constants/theme";
import { useMenu } from "@/context/menu";
import { useSession } from "@/context/session";
import { PillButton } from "@/components/cta";
import { BackIcon } from "@/components/icons";
import { Logo } from "@/components/logo";
import { Screen } from "@/components/screen";
import { getDailyGame, playDailyGame } from "@/lib/daily-game";
import { productImage } from "@/lib/product-images";

const CONFETTI = [
  { x: -88, y: -74, color: Colors.pink },
  { x: 86, y: -68, color: Colors.butter },
  { x: -104, y: 18, color: Colors.raspberry },
  { x: 102, y: 24, color: Colors.leaf },
  { x: -58, y: 86, color: Colors.pink },
  { x: 62, y: 84, color: Colors.butter },
  { x: 0, y: -102, color: Colors.raspberry },
];

export default function DailyGameScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { menu } = useMenu();
  const { token, ready: sessionReady, customer } = useSession();

  const [state, setState] = useState<DailyGameState | null>(null);
  const [revealOverride, setRevealOverride] = useState<DailyGamePrize | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);

  // Animated values live in state so no ref `.current` is read during render.
  const [cardScale] = useState(() => new Animated.Value(1));
  const [pulse] = useState(() => new Animated.Value(1));
  const [burst] = useState(() => new Animated.Value(0));
  const [prizeOpacity] = useState(() => new Animated.Value(0));

  const loading = sessionReady && Boolean(token) && !state && !error;
  const prize = revealOverride ?? state?.gift ?? (state?.today?.revealed ? state.today.prize : null);
  const todayRevealed = Boolean(revealOverride || state?.today?.revealed);
  const isClaimed = Boolean(prize && !state?.gift && prize.claimedOrderId);
  const flavor = prize ? puddingByIdFrom(menu.flavors, prize.prizeFlavor) : null;

  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled()
      .then(setReduceMotion)
      .catch(() => {});
  }, []);

  // Ambient breathing pulse on the sealed gift card (stops once revealed).
  useEffect(() => {
    if (reduceMotion || todayRevealed) {
      pulse.stopAnimation();
      pulse.setValue(1);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1.025,
          duration: 1400,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 1,
          duration: 1400,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [reduceMotion, todayRevealed, pulse]);

  useEffect(() => {
    if (!sessionReady || !token) return;
    let cancelled = false;
    void (async () => {
      const result = await getDailyGame(token);
      if (cancelled) return;
      if (result.ok && result.state) {
        setState(result.state);
        if (result.state.today?.revealed) {
          burst.setValue(1);
          prizeOpacity.setValue(1);
        }
        setError(null);
      } else {
        setError(result.error ?? "Could not load today's game.");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [sessionReady, token, burst, prizeOpacity]);

  const play = async () => {
    if (!token || playing || todayRevealed) return;
    setPlaying(true);
    setError(null);
    // Anticipation: a quick squash before the reveal.
    if (!reduceMotion) {
      Animated.timing(cardScale, {
        toValue: 0.94,
        duration: 90,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }).start();
    }
    const result = await playDailyGame(token);
    if (!result.ok || !result.prize) {
      Animated.timing(cardScale, {
        toValue: 1,
        duration: 180,
        useNativeDriver: true,
      }).start();
      setError(result.error ?? "Could not reveal today's treat.");
      setPlaying(false);
      return;
    }
    setRevealOverride(result.prize);
    if (result.state) setState(result.state);
    setPlaying(false);

    if (!reduceMotion) {
      // Primary: bouncy scale pop. Secondary: confetti burst. Ambient: label fade.
      Animated.sequence([
        Animated.timing(cardScale, {
          toValue: 0.92,
          duration: 70,
          useNativeDriver: true,
        }),
        Animated.spring(cardScale, {
          toValue: 1,
          friction: 7,
          tension: 210,
          useNativeDriver: true,
        }),
      ]).start();
      burst.setValue(0);
      prizeOpacity.setValue(0);
      Animated.parallel([
        Animated.timing(burst, {
          toValue: 1,
          duration: 520,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.sequence([
          Animated.delay(120),
          Animated.timing(prizeOpacity, {
            toValue: 1,
            duration: 260,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
        ]),
      ]).start();
    } else {
      cardScale.setValue(1);
      burst.setValue(1);
      prizeOpacity.setValue(1);
    }
  };

  return (
    <Screen edges={["top", "bottom"]}>
      <View style={[styles.headerRow, { paddingTop: insets.top + 6 }]}>
        <Pressable
          onPress={() => router.back()}
          style={({ pressed }) => [styles.backButton, pressed && { opacity: 0.7 }]}
          accessibilityRole="button"
          accessibilityLabel="Go back"
        >
          <BackIcon color={Colors.ink} size={18} />
        </Pressable>
        <View style={styles.headerBrand}>
          <Logo scale={0.8} />
        </View>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: 40 + insets.bottom }]}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.eyebrow}>Daily game · Doha</Text>
        <Text style={styles.title}>Your free treat drop.</Text>
        <Text style={styles.sub}>
          One tap a day reveals a free cookie, pudding or cinnamon roll. We&apos;ll add it to your
          next box for 0 QAR.
        </Text>

        {loading ? (
          <View style={styles.card}>
            <Text style={styles.cardHint}>Checking today&apos;s game...</Text>
          </View>
        ) : !customer || !token ? (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Sign in to play.</Text>
            <Text style={styles.cardHint}>
              Your daily free treat lives in your account, so we know which box to add it to.
            </Text>
            <PillButton
              label="Sign in with WhatsApp"
              onPress={() => router.push("/account")}
              style={styles.cardButton}
            />
          </View>
        ) : state && !state.eligible ? (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>One box to unlock it.</Text>
            <Text style={styles.cardHint}>
              Order your first box, then come back tomorrow for your daily free-treat game.
            </Text>
            <PillButton
              label="Build your first box"
              onPress={() => router.push("/shop")}
              style={styles.cardButton}
            />
          </View>
        ) : prize ? (
          <View style={styles.revealWrap}>
            {!reduceMotion ? (
              <View style={styles.confettiLayer} pointerEvents="none" aria-hidden={true}>
                {CONFETTI.map((dot, index) => {
                  const translate = burst.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0, 1],
                  });
                  return (
                    <Animated.View
                      key={index}
                      style={[
                        styles.confettiDot,
                        {
                          backgroundColor: dot.color,
                          transform: [
                            { translateX: Animated.multiply(translate, dot.x) },
                            { translateY: Animated.multiply(translate, dot.y) },
                            { scale: translate },
                          ],
                          opacity: translate,
                        },
                      ]}
                    />
                  );
                })}
              </View>
            ) : null}

            <Animated.View style={[styles.card, styles.revealCard, { transform: [{ scale: cardScale }] }]}>
              <Text style={styles.revealEyebrow}>
                {isClaimed ? "Already added to a box" : "You won a free add-on!"}
              </Text>
              <Animated.View style={[styles.prizeBody, { opacity: prizeOpacity }]}>
                <View style={styles.prizeImageWrap}>
                  <Image
                    cachePolicy="memory-disk"
                    source={productImage(
                      prize.prizeFlavor,
                      flavor?.formatDetails?.[prize.prizeFormat]?.image ?? flavor?.image,
                      "hero"
                    )}
                    style={styles.prizeImage}
                    contentFit="contain"
                  />
                </View>
                <Text style={styles.prizeName}>{gamePrizeLabel(prize, menu)}</Text>
                <Text style={styles.prizeSub}>
                  {isClaimed
                    ? "This gift is on its way in your box. A new game drops tomorrow at 10am."
                    : "Free with your next box - no points needed. Pick your box size and we'll add it automatically."}
                </Text>
                <View style={styles.freePill}>
                  <Text style={styles.freePillText}>0 QAR · FREE ADD-ON</Text>
                </View>
              </Animated.View>
            </Animated.View>

            {!isClaimed ? (
              <PillButton
                label="Add it to my next box"
                onPress={() => router.push("/box")}
                style={styles.cardButton}
              />
            ) : (
              <PillButton
                label="See my boxes"
                variant="outline"
                onPress={() => router.navigate("/orders")}
                style={styles.cardButton}
              />
            )}
            <Text style={styles.footnote}>Next game drops tomorrow at 10am Doha time.</Text>
          </View>
        ) : (
          <View style={styles.card}>
            <Animated.View style={{ transform: [{ scale: reduceMotion ? 1 : pulse }] }}>
              <Pressable
                onPress={() => void play()}
                disabled={playing}
                style={({ pressed }) => [styles.sealedCard, pressed && { opacity: 0.9 }]}
                accessibilityRole="button"
                accessibilityLabel="Tap to reveal today's free treat"
              >
                <Text style={styles.sealedEmoji} aria-hidden={true}>
                  🎁
                </Text>
                <Text style={styles.sealedTitle}>
                  {playing ? "Opening..." : "Tap to reveal"}
                </Text>
                <Text style={styles.sealedHint}>
                  {qatarLongDate(state?.today?.gameDate ?? "")} · one surprise treat
                </Text>
              </Pressable>
            </Animated.View>
            {error ? <Text style={styles.errorText}>{error}</Text> : null}
            <Text style={styles.footnote}>
              Your prize is added as a free extra slot to the next box you order.
            </Text>
          </View>
        )}

        <View style={styles.rulesCard}>
          <Text style={styles.rulesTitle}>How it works</Text>
          <Text style={styles.rulesBody}>
            {"1. Order a box to unlock the game.\n2. Every day at 10am we'll remind you to tap and reveal.\n3. Your free cookie, pudding or cinnamon roll joins your next box automatically.\n4. A new surprise every Doha day."}
          </Text>
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingBottom: 10,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: Radius.pill,
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: Colors.line,
    alignItems: "center",
    justifyContent: "center",
    ...Shadow,
  },
  headerBrand: { flex: 1, alignItems: "center" },
  headerSpacer: { width: 40 },
  content: { paddingHorizontal: 20, paddingTop: 6 },
  eyebrow: {
    fontFamily: Fonts.sansBold,
    fontSize: 10,
    letterSpacing: 2,
    textTransform: "uppercase",
    color: Colors.raspberryInk,
  },
  title: {
    fontFamily: Fonts.display,
    fontSize: 34,
    lineHeight: 37,
    letterSpacing: -1.2,
    color: Colors.ink,
    marginTop: 8,
  },
  sub: {
    fontFamily: Fonts.sans,
    fontSize: 13.5,
    lineHeight: 20,
    color: Colors.inkSoft,
    marginTop: 8,
  },
  card: {
    marginTop: 20,
    backgroundColor: Colors.white,
    borderRadius: 30,
    borderWidth: 1,
    borderColor: Colors.line,
    padding: 22,
    alignItems: "center",
    ...Shadow,
  },
  cardTitle: {
    fontFamily: Fonts.display,
    fontSize: 24,
    color: Colors.ink,
    textAlign: "center",
  },
  cardHint: {
    fontFamily: Fonts.sans,
    fontSize: 13,
    lineHeight: 19,
    color: Colors.inkSoft,
    textAlign: "center",
    marginTop: 8,
  },
  cardButton: { marginTop: 18, alignSelf: "stretch" },
  sealedCard: {
    width: "100%",
    backgroundColor: Colors.brown,
    borderRadius: 26,
    paddingVertical: 44,
    paddingHorizontal: 20,
    alignItems: "center",
    ...ShadowStrong,
  },
  sealedEmoji: { fontSize: 54, marginBottom: 14 },
  sealedTitle: {
    fontFamily: Fonts.display,
    fontSize: 28,
    color: Colors.cream,
    letterSpacing: -0.8,
  },
  sealedHint: {
    fontFamily: Fonts.sansMedium,
    fontSize: 12,
    color: "rgba(253,248,245,0.7)",
    marginTop: 8,
    textAlign: "center",
  },
  revealWrap: { marginTop: 20, alignItems: "center" },
  revealCard: { width: "100%", backgroundColor: Colors.butter, borderColor: "transparent" },
  revealEyebrow: {
    fontFamily: Fonts.sansBold,
    fontSize: 11,
    letterSpacing: 1.8,
    textTransform: "uppercase",
    color: Colors.raspberryInk,
  },
  prizeBody: { alignItems: "center", width: "100%" },
  prizeImageWrap: {
    width: 168,
    height: 168,
    borderRadius: 84,
    backgroundColor: Colors.paper,
    marginTop: 16,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    ...Shadow,
  },
  prizeImage: { width: "88%", height: "88%" },
  prizeName: {
    fontFamily: Fonts.display,
    fontSize: 28,
    letterSpacing: -0.8,
    color: Colors.ink,
    textAlign: "center",
    marginTop: 16,
  },
  prizeSub: {
    fontFamily: Fonts.sans,
    fontSize: 13,
    lineHeight: 19,
    color: Colors.inkSoft,
    textAlign: "center",
    marginTop: 8,
    maxWidth: 280,
  },
  freePill: {
    marginTop: 14,
    backgroundColor: Colors.ink,
    borderRadius: Radius.pill,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  freePillText: {
    fontFamily: Fonts.sansBold,
    fontSize: 10,
    letterSpacing: 1.2,
    color: Colors.pink,
  },
  confettiLayer: {
    position: "absolute",
    top: 130,
    left: "50%",
    width: 0,
    height: 0,
    zIndex: 2,
  },
  confettiDot: {
    position: "absolute",
    width: 10,
    height: 10,
    borderRadius: 5,
    marginLeft: -5,
    marginTop: -5,
  },
  footnote: {
    fontFamily: Fonts.sansMedium,
    fontSize: 11,
    lineHeight: 16,
    color: Colors.inkSoft,
    textAlign: "center",
    marginTop: 14,
  },
  errorText: {
    fontFamily: Fonts.sansSemi,
    fontSize: 12.5,
    color: Colors.raspberryInk,
    textAlign: "center",
    marginTop: 12,
  },
  rulesCard: {
    marginTop: 18,
    backgroundColor: Colors.blush,
    borderRadius: 24,
    padding: 18,
  },
  rulesTitle: {
    fontFamily: Fonts.sansBold,
    fontSize: 13,
    color: Colors.ink,
  },
  rulesBody: {
    fontFamily: Fonts.sans,
    fontSize: 12.5,
    lineHeight: 20,
    color: Colors.inkSoft,
    marginTop: 8,
  },
});
