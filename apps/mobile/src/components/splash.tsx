import { useEffect, useState } from "react";
import { Animated, Easing, Image, StyleSheet, Text, View } from "react-native";
import { Colors, Fonts } from "@/constants/theme";
import { SPLASH_IMAGE } from "@/lib/product-images";

const LOGO_BADGE = require("../../assets/images/logo-badge.png");

/** Brand splash: pink field, round badge + wordmark, pudding resting on a brown table. */
export function SplashOverlay({ ready = true }: { ready?: boolean }) {
  const [opacity] = useState(() => new Animated.Value(1));
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    if (!ready) return;
    const timer = setTimeout(() => {
      Animated.timing(opacity, {
        toValue: 0,
        duration: 380,
        easing: Easing.bezier(0.32, 0.72, 0, 1),
        useNativeDriver: true,
      }).start(() => setVisible(false));
    }, 1000);
    return () => clearTimeout(timer);
  }, [ready, opacity]);

  if (!visible) return null;

  return (
    <Animated.View pointerEvents="none" style={[styles.wrap, { opacity }]}>
      <View style={styles.glowOne} />
      <View style={styles.glowTwo} />

      <View style={styles.brandWrap}>
        <Image source={LOGO_BADGE} style={styles.badge} resizeMode="contain" />
        <Text style={styles.wordmark}>gotta love dough</Text>
        <Text style={styles.tagline}>Burnt top - Molten middle - Doha, Qatar</Text>
      </View>

      <View style={styles.table} />
      <Image source={SPLASH_IMAGE} style={styles.hero} resizeMode="contain" />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: Colors.pink,
    overflow: "hidden",
    zIndex: 100,
  },
  glowOne: {
    position: "absolute",
    width: 320,
    height: 320,
    borderRadius: 160,
    backgroundColor: "rgba(255,255,255,0.28)",
    top: -120,
    right: -110,
  },
  glowTwo: {
    position: "absolute",
    width: 240,
    height: 240,
    borderRadius: 120,
    backgroundColor: "rgba(236,129,187,0.35)",
    top: 120,
    left: -130,
  },
  brandWrap: {
    position: "absolute",
    top: "22%",
    left: 0,
    right: 0,
    alignItems: "center",
  },
  badge: { width: 128, height: 128, marginBottom: 4 },
  wordmark: {
    fontFamily: Fonts.logo,
    fontSize: 42,
    lineHeight: 46,
    letterSpacing: -1.4,
    color: Colors.ink,
  },
  tagline: {
    fontFamily: Fonts.sansBold,
    fontSize: 10,
    letterSpacing: 1.8,
    textTransform: "uppercase",
    color: Colors.raspberryInk,
    marginTop: 10,
  },
  table: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    height: 150,
    backgroundColor: Colors.brown,
    borderTopLeftRadius: 34,
    borderTopRightRadius: 34,
  },
  hero: {
    position: "absolute",
    bottom: 62,
    alignSelf: "center",
    width: 250,
    height: 250,
  },
});
